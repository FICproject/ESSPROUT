import { createApiClient, type AuthSessionTokens } from '@essprout/api-client';
import type { AuthUser } from '@essprout/types';

export const API_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:5000/api/v1`
    : 'http://localhost:5000/api/v1');
const STORAGE_KEY = 'essprout_candidate_session';

export function getSession(): AuthSessionTokens | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthSessionTokens) : null;
  } catch {
    return null;
  }
}

export function setSession(session: AuthSessionTokens): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function getStoredUser(): AuthUser | null {
  return getSession()?.user ?? null;
}

export const candidateApi = createApiClient({
  baseURL: API_URL,
  getToken: () => getSession()?.accessToken ?? null,
  getRefreshToken: () => getSession()?.refreshToken ?? null,
  onTokensRefreshed: (tokens) => {
    const current = getSession();
    if (current) {
      setSession({ ...current, ...tokens });
    }
  },
  onAuthFailure: () => {
    clearSession();
  },
});
