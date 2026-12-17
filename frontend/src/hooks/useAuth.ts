'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import api, { ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/mappers';
import { isProtectedRoute } from '@/lib/routes';
import { session, SessionUserType } from '@/lib/session';
import { User, Company, LoginForm, RegisterForm, CompanyRegisterForm } from '@/types';
import type { UserProfilePayload } from '@/types/api';

interface AuthContextType {
  user: User | Company | null;
  loading: boolean;
  error: string | null;
  userType: 'user' | 'company' | null;
  isAdmin: boolean;
  login: (credentials: LoginForm, type?: 'user' | 'company') => Promise<void>;
  register: (userData: RegisterForm | CompanyRegisterForm, type?: 'user' | 'company') => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (userData: UserProfilePayload) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userType, setUserType] = useState<'user' | 'company' | null>(null);

  const loadAccount = async (type: SessionUserType) => {
    const account = type === 'company' ? await api.companyAuth.me() : await api.auth.me();
    setUser(account);
    setUserType(type);
  };

  // Restaurar la sesión guardada al cargar la aplicación
  useEffect(() => {
    const restore = async () => {
      if (!session.getAccessToken()) {
        session.clear(); // quita la cookie o claves de versiones anteriores
        setLoading(false);
        return;
      }
      try {
        await loadAccount(session.getUserType());
      } catch (err) {
        // Un fallo de red o del servidor no cierra la sesión
        if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
          session.clear();
        } else {
          setError(errorMessage(err, 'No se pudo recuperar la sesión'));
        }
      } finally {
        setLoading(false);
      }
    };
    restore();
  }, []);

  // El refresh token venció o fue revocado
  useEffect(
    () =>
      session.onExpired(() => {
        setUser(null);
        setUserType(null);
        const { pathname, search } = window.location;
        if (isProtectedRoute(pathname)) {
          window.location.href = `/auth?mode=login&redirect=${encodeURIComponent(pathname + search)}`;
        }
      }),
    []
  );

  // Ejecuta una acción de autenticación con los estados de carga y error comunes
  const run = async (action: () => Promise<void>, fallback: string) => {
    setLoading(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      const message = errorMessage(err, fallback);
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  };

  const login = (credentials: LoginForm, type: SessionUserType = 'user') =>
    run(async () => {
      if (type === 'company') {
        session.save(await api.companyAuth.login(credentials), 'company');
      } else {
        session.save((await api.auth.login(credentials)).tokens, 'user');
      }
      await loadAccount(type);
    }, 'Error al iniciar sesión');

  const register = (userData: RegisterForm | CompanyRegisterForm, type: SessionUserType = 'user') =>
    run(async () => {
      if (type === 'company') {
        session.save(await api.companyAuth.register(userData as CompanyRegisterForm), 'company');
      } else {
        session.save((await api.auth.register(userData as RegisterForm)).tokens, 'user');
      }
      await loadAccount(type);
    }, 'Error al registrarse');

  const logout = async () => {
    try {
      await (userType === 'company' ? api.companyAuth.logout() : api.auth.logout());
    } catch {
      // Aunque el servidor no responda, la sesión local se cierra
    }
    session.clear();
    window.location.href = '/';
  };

  const updateUser = async (userData: UserProfilePayload) => {
    if (userType === 'company') {
      throw new Error('La edición del perfil de empresa aún no está disponible');
    }
    await api.users.updateProfile(userData);
    setUser(await api.auth.me());
  };

  const contextValue: AuthContextType = {
    user,
    loading,
    error,
    userType,
    isAdmin: !!(user && (user as User).is_admin && userType === 'user'),
    login,
    register,
    logout,
    updateUser
  };

  return React.createElement(
    AuthContext.Provider,
    { value: contextValue },
    children
  );
}

export const useRequireAuth = () => {
  const { user, loading } = useAuth();
  
  useEffect(() => {
    if (!loading && !user) {
      window.location.href = '/auth';
    }
  }, [user, loading]);
  
  return { isAuthenticated: !!user, loading };
};
