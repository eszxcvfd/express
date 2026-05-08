import apiClient from './client';
import { LoginRequest, UserResponse } from '@wms/shared';

export interface AuthResponse {
  ok: boolean;
  data: {
    token: string;
    user: UserResponse;
  };
  message?: string;
}

export const loginApi = async (data: LoginRequest): Promise<AuthResponse> => {
  const response = await apiClient.post<AuthResponse>('/api/v1/auth/login', data);
  return response.data;
};

export const logoutApi = async (): Promise<{ ok: boolean }> => {
  const response = await apiClient.post<{ ok: boolean }>('/api/v1/auth/logout');
  return response.data;
};

export const getMeApi = async (): Promise<{ ok: boolean; data: UserResponse }> => {
  const response = await apiClient.get<{ ok: boolean; data: UserResponse }>('/api/v1/auth/me');
  return response.data;
};
