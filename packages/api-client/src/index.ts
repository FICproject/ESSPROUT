import axios, { type AxiosInstance } from 'axios';
import type { ApiResponse, JobSummary } from '@essprout/types';

export function createApiClient(baseURL: string, getToken?: () => string | null): AxiosInstance {
  const client = axios.create({
    baseURL,
    withCredentials: true,
    headers: { 'Content-Type': 'application/json' },
  });

  client.interceptors.request.use((config) => {
    const token = getToken?.();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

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
