import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api, { ApiError } from '@/lib/api';
import { session } from '@/lib/session';

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const tokenOf = (init: RequestInit) => (init.headers as Record<string, string>).Authorization;

function mockFetch(handler: Handler) {
  const mock = vi.fn(async (url: string, init: RequestInit = {}) => handler(url, init));
  vi.stubGlobal('fetch', mock);
  return mock;
}

const refreshCalls = (mock: ReturnType<typeof mockFetch>) =>
  mock.mock.calls.filter(([url]) => url.includes('/refresh'));

describe('apiClient: sesión', () => {
  beforeEach(() => {
    session.clear();
    session.save({ access_token: 'viejo', refresh_token: 'r1', expires_in: 1800 }, 'user');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('renueva una sola vez aunque fallen varias peticiones a la vez', async () => {
    const mock = mockFetch((url, init) => {
      if (url.includes('/refresh')) return json({ access_token: 'nuevo', refresh_token: 'r2', expires_in: 1800 });
      return tokenOf(init) === 'Bearer nuevo' ? json([]) : json({ detail: 'Token inválido' }, 401);
    });

    await Promise.all([api.users.getMyItems(), api.users.getMyExchanges(), api.users.getStats()]);

    expect(refreshCalls(mock)).toHaveLength(1);
    expect(session.getAccessToken()).toBe('nuevo');
    expect(session.getRefreshToken()).toBe('r2');
  });

  it('renueva antes de enviar si el token está por vencer', async () => {
    session.save({ access_token: 'viejo', refresh_token: 'r1', expires_in: 5 }, 'user');
    const mock = mockFetch((url) =>
      url.includes('/refresh') ? json({ access_token: 'nuevo', refresh_token: 'r2', expires_in: 1800 }) : json([])
    );

    await api.users.getMyItems();

    expect(mock.mock.calls[0][0]).toContain('/refresh');
    expect(tokenOf(mock.mock.calls[1][1]!)).toBe('Bearer nuevo');
  });

  it('cierra la sesión y avisa si ya no se puede renovar', async () => {
    mockFetch(() => json({ detail: 'Token inválido' }, 401));
    const expired = vi.fn();
    const stop = session.onExpired(expired);

    await expect(api.users.getMyItems()).rejects.toMatchObject({ status: 401 });

    expect(expired).toHaveBeenCalledTimes(1);
    expect(session.getAccessToken()).toBeNull();
    stop();
  });

  it('conserva la sesión si la renovación falla por la red', async () => {
    mockFetch((url) => {
      if (url.includes('/refresh')) throw new TypeError('Failed to fetch');
      return json({ detail: 'Token inválido' }, 401);
    });

    await expect(api.users.getMyItems()).rejects.toBeInstanceOf(ApiError);

    expect(session.getRefreshToken()).toBe('r1');
  });

  it('usa el refresh de empresas en cuentas de empresa', async () => {
    session.save({ access_token: 'viejo', refresh_token: 'r1' }, 'company');
    const mock = mockFetch((url, init) => {
      if (url.includes('/refresh')) return json({ access_token: 'nuevo', refresh_token: 'r2' });
      return tokenOf(init) === 'Bearer nuevo' ? json([]) : json({}, 401);
    });

    await api.users.getMyItems();

    expect(refreshCalls(mock)[0][0]).toContain('/company-auth/refresh');
  });
});

describe('apiClient: errores', () => {
  beforeEach(() => session.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('muestra el detalle que envía el backend', async () => {
    mockFetch(() => json({ detail: 'El email ya está registrado' }, 400));
    await expect(api.categories.list()).rejects.toThrow('El email ya está registrado');
  });

  it('resume los errores de validación por campo', async () => {
    mockFetch(() => json({ detail: [{ loc: ['body', 'title'], msg: 'Value error, muy corto' }] }, 422));
    await expect(api.categories.list()).rejects.toThrow('title: muy corto');
  });

  it('no muestra detalles internos en errores 500', async () => {
    mockFetch(() => json({ detail: 'psycopg2 ...' }, 500));
    await expect(api.categories.list()).rejects.toThrow('Error interno del servidor');
  });

  it('distingue la falta de conexión', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    await expect(api.categories.list()).rejects.toMatchObject({ status: 0 });
  });
});
