import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiClient,
  clearSession,
  loadStoredTokens,
  saveSession,
  setAuthFailureHandler,
} from '../services/api';

export interface UserSession {
  id: string;
  email: string;
  fullName?: string;
  role: string;
  phone?: string;
}

interface AuthContextValue {
  user: UserSession | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setAuthFailureHandler(() => setUser(null));
    loadStoredTokens()
      .then((session) => {
        if (session.accessToken && session.user) {
          setUser(session.user);
        }
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await apiClient.post('/auth/login', { email, password });
    const payload = data?.data ?? data;
    await saveSession(payload.accessToken, payload.refreshToken, payload.user);
    setUser(payload.user);
  }, []);

  const register = useCallback(
    async (payload: { fullName: string; email: string; phone: string; password: string }) => {
      const { data } = await apiClient.post('/auth/register/candidate', payload);
      const result = data?.data ?? data;
      if (result?.accessToken && result?.user) {
        await saveSession(result.accessToken, result.refreshToken, result.user);
        setUser(result.user);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore logout network errors
    } finally {
      await clearSession();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
