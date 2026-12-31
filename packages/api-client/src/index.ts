import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse, AuthUser, JobSummary, LocationNode } from '@essprout/types';

export interface AuthSessionTokens {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface ApiClientOptions {
  baseURL: string;
  getToken?: () => string | null;
  getRefreshToken?: () => string | null;
  onTokensRefreshed?: (tokens: { accessToken: string; refreshToken: string }) => void;
  onAuthFailure?: () => void;
}

export function createApiClient(
  baseURLOrOptions: string | ApiClientOptions,
  getTokenLegacy?: () => string | null
): AxiosInstance {
  const opts: ApiClientOptions =
    typeof baseURLOrOptions === 'string'
      ? { baseURL: baseURLOrOptions, getToken: getTokenLegacy }
      : baseURLOrOptions;

  const client = axios.create({
    baseURL: opts.baseURL,
    withCredentials: true,
    timeout: 15000,
    headers: { 'Content-Type': 'application/json' },
  });

  client.interceptors.request.use((config) => {
    const token = opts.getToken?.();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  let refreshPromise: Promise<string | null> | null = null;

  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
      if (
        error.response?.status === 401 &&
        !original?._retry &&
        opts.getRefreshToken &&
        !original.url?.includes('/auth/refresh') &&
        !original.url?.includes('/auth/login')
      ) {
        original._retry = true;
        const refreshToken = opts.getRefreshToken();
        if (!refreshToken) {
          opts.onAuthFailure?.();
          return Promise.reject(error);
        }

        if (!refreshPromise) {
          refreshPromise = axios
            .post<ApiResponse<{ accessToken: string; refreshToken: string }>>(
              `${opts.baseURL}/auth/refresh`,
              { refreshToken }
            )
            .then((res) => {
              const data = res.data?.data;
              if (data?.accessToken && data?.refreshToken) {
                opts.onTokensRefreshed?.(data);
                return data.accessToken;
              }
              opts.onAuthFailure?.();
              return null;
            })
            .catch(() => {
              opts.onAuthFailure?.();
              return null;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newAccessToken = await refreshPromise;
        if (newAccessToken) {
          original.headers.Authorization = `Bearer ${newAccessToken}`;
          return client(original);
        }
      }
      return Promise.reject(error);
    }
  );

  return client;
}

export async function fetchPublishedJobs(
  client: AxiosInstance,
  params?: Record<string, string | number | undefined>
): Promise<ApiResponse<JobSummary[]>> {
  const { data } = await client.get<ApiResponse<JobSummary[]>>('/jobs', { params });
  return data;
}

export async function fetchJobLocations(client: AxiosInstance): Promise<ApiResponse<string[]>> {
  const { data } = await client.get<ApiResponse<string[]>>('/jobs/locations');
  return data;
}

export async function fetchLocationMaster(
  client: AxiosInstance,
  params?: { state?: string; district?: string; q?: string }
): Promise<ApiResponse<LocationNode[]>> {
  const { data } = await client.get<ApiResponse<LocationNode[]>>('/locations', { params });
  return data;
}
