// Única fuente de verdad de la sesión en el navegador. Ningún otro módulo debe
// leer o escribir tokens en localStorage ni la cookie auth_token.

export type SessionUserType = 'user' | 'company';

interface SessionTokens {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
}

const ACCESS = 'access_token';
const REFRESH = 'refresh_token';
const USER_TYPE = 'user_type';
const EXPIRES_AT = 'access_token_expires_at';
const LEGACY_KEYS = ['token', 'auth_token'];
const COOKIE = 'auth_token';
const COOKIE_DAYS = 7; // igual que REFRESH_TOKEN_EXPIRE_DAYS en el backend
const EXPIRED_EVENT = 'greenloop:session-expired';

const hasWindow = () => typeof window !== 'undefined';
const read = (key: string) => (hasWindow() ? localStorage.getItem(key) : null);

const writeCookie = (value: string, maxAge: number) => {
  document.cookie = `${COOKIE}=${value};max-age=${maxAge};path=/;SameSite=Lax`;
};

export const session = {
  getAccessToken: () => read(ACCESS),
  getRefreshToken: () => read(REFRESH),
  getUserType: (): SessionUserType => (read(USER_TYPE) === 'company' ? 'company' : 'user'),

  /** El access token vence en menos de 30 segundos. */
  isExpiring(): boolean {
    const expiresAt = Number(read(EXPIRES_AT));
    return expiresAt > 0 && Date.now() > expiresAt - 30_000;
  },

  save(tokens: SessionTokens, userType: SessionUserType) {
    localStorage.setItem(ACCESS, tokens.access_token);
    localStorage.setItem(REFRESH, tokens.refresh_token);
    localStorage.setItem(USER_TYPE, userType);
    if (tokens.expires_in) {
      localStorage.setItem(EXPIRES_AT, String(Date.now() + tokens.expires_in * 1000));
    } else {
      localStorage.removeItem(EXPIRES_AT);
    }
    writeCookie(userType, COOKIE_DAYS * 24 * 60 * 60);
  },

  clear() {
    if (!hasWindow()) return;
    [ACCESS, REFRESH, USER_TYPE, EXPIRES_AT, ...LEGACY_KEYS].forEach((key) => localStorage.removeItem(key));
    writeCookie('', 0);
  },

  /** La sesión ya no se puede renovar: se limpia y se avisa a la aplicación. */
  expire() {
    if (!hasWindow()) return;
    session.clear();
    window.dispatchEvent(new Event(EXPIRED_EVENT));
  },

  onExpired(listener: () => void): () => void {
    window.addEventListener(EXPIRED_EVENT, listener);
    return () => window.removeEventListener(EXPIRED_EVENT, listener);
  },
};
