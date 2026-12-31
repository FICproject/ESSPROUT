import AsyncStorage from '@react-native-async-storage/async-storage';
import { createApiClient } from '@essprout/api-client';
import { ENV } from '../config/env';

const ACCESS_TOKEN_KEY = 'essprout_candidate_access_token';
const REFRESH_TOKEN_KEY = 'essprout_candidate_refresh_token';
const USER_KEY = 'essprout_candidate_user';

let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;
let authFailureHandler: (() => void) | null = null;

export function setAuthFailureHandler(handler: () => void) {
  authFailureHandler = handler;
}

export async function loadStoredTokens() {
  const [accessToken, refreshToken, userJson] = await AsyncStorage.multiGet([
    ACCESS_TOKEN_KEY,
    REFRESH_TOKEN_KEY,
    USER_KEY,
  ]);
  memoryAccessToken = accessToken[1];
  memoryRefreshToken = refreshToken[1];
  return {
    accessToken: memoryAccessToken,
    refreshToken: memoryRefreshToken,
    user: userJson[1] ? JSON.parse(userJson[1]) : null,
  };
}

export async function saveSession(
  accessToken: string,
  refreshToken: string,
  user: unknown
) {
  memoryAccessToken = accessToken;
  memoryRefreshToken = refreshToken;
  await AsyncStorage.multiSet([
    [ACCESS_TOKEN_KEY, accessToken],
    [REFRESH_TOKEN_KEY, refreshToken],
    [USER_KEY, JSON.stringify(user)],
  ]);
}

export async function clearSession() {
  memoryAccessToken = null;
  memoryRefreshToken = null;
  await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY]);
}

export const apiClient = createApiClient({
  baseURL: ENV.API_BASE_URL,
  getToken: () => memoryAccessToken,
  getRefreshToken: () => memoryRefreshToken,
  onTokensRefreshed: async (tokens) => {
    memoryAccessToken = tokens.accessToken;
    memoryRefreshToken = tokens.refreshToken;
    await AsyncStorage.multiSet([
      [ACCESS_TOKEN_KEY, tokens.accessToken],
      [REFRESH_TOKEN_KEY, tokens.refreshToken],
    ]);
  },
  onAuthFailure: () => {
    clearSession();
    authFailureHandler?.();
  },
});
