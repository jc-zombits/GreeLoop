import { describe, expect, it } from 'vitest';
import { exchangeStatus, formatDate, mapListItem, toNumber } from '@/lib/mappers';
import { isProtectedRoute, safeRedirect } from '@/lib/routes';
import { session } from '@/lib/session';
import type { ApiItemListItem } from '@/types/api';

describe('rutas', () => {
  it.each(['/items', '/items/new', '/items/abc/edit', '/exchanges/1/chat', '/dashboard', '/company-dashboard'])(
    'protege %s',
    (path) => expect(isProtectedRoute(path)).toBe(true)
  );
  it.each(['/', '/explore', '/items/abc', '/categories', '/auth', '/profiles'])('deja pública %s', (path) =>
    expect(isProtectedRoute(path)).toBe(false)
  );
  it('solo redirige dentro del sitio', () => {
    expect(safeRedirect('/items/new?x=1')).toBe('/items/new?x=1');
    ['//malo.com', '/\\malo.com', 'https://malo.com', 'javascript:alert(1)', '', null].forEach((target) =>
      expect(safeRedirect(target)).toBeNull()
    );
  });
});

describe('sesión', () => {
  it('guarda solo el tipo de cuenta en la cookie y limpia claves antiguas', () => {
    localStorage.setItem('token', 'antiguo');
    session.save({ access_token: 'secreto', refresh_token: 'r' }, 'company');
    expect(document.cookie).toContain('auth_token=company');
    expect(document.cookie).not.toContain('secreto');

    session.clear();
    expect(localStorage.length).toBe(0);
    expect(document.cookie).not.toContain('auth_token=company');
  });
});

describe('conversión de datos', () => {
  it('convierte los decimales que el backend envía como texto', () => {
    expect(toNumber('250000.0')).toBe(250000);
    expect(toNumber('0')).toBe(0);
    [null, undefined, '', 'abc'].forEach((value) => expect(toNumber(value)).toBeUndefined());
  });

  it('adapta un ítem de la lista', () => {
    const item = mapListItem({
      id: '1', title: 'Bici', condition: 'good', estimated_value: '100', city: 'Cali', state: null,
      status: 'available', view_count: 3, interest_count: 1, created_at: '2026-12-17T00:00:00Z',
      primary_image_url: null, owner_username: 'ana', owner_rating: null, category_name: 'Otros',
      condition_display: 'Bueno', status_display: 'Disponible',
    } as unknown as ApiItemListItem);
    expect(item).toMatchObject({ name: 'Bici', location: 'Cali', estimatedValue: 100, images: [], condition: 'Bueno' });
  });

  it('tolera estados y fechas desconocidos', () => {
    expect(exchangeStatus('completed').label).toBe('Completado');
    expect(exchangeStatus('otro').label).toBe('otro');
    expect(formatDate(null)).toBe('');
    expect(formatDate('no es fecha')).toBe('');
  });
});
