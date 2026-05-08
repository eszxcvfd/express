import apiClient from './client';
import {
  UserResponse,
  CreateUserRequest,
  UpdateUserRequest,
  ChangeRoleRequest,
  ChangeStatusRequest,
  ChangePasswordRequest,
} from '@wms/shared';

export interface ListUsersResponse {
  ok: boolean;
  data: UserResponse[];
  meta: {
    total: number;
    page: number;
    limit: number;
  };
}

export const listUsersApi = async (params?: {
  status?: string;
  role?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ListUsersResponse> => {
  const response = await apiClient.get<ListUsersResponse>('/api/v1/users', { params });
  return response.data;
};

export const createUserApi = async (data: CreateUserRequest): Promise<{ ok: boolean; data: UserResponse }> => {
  const response = await apiClient.post<{ ok: boolean; data: UserResponse }>('/api/v1/users', data);
  return response.data;
};

export const getUserApi = async (id: string): Promise<{ ok: boolean; data: UserResponse }> => {
  const response = await apiClient.get<{ ok: boolean; data: UserResponse }>(`/api/v1/users/${id}`);
  return response.data;
};

export const updateUserApi = async (id: string, data: UpdateUserRequest): Promise<{ ok: boolean; data: UserResponse }> => {
  const response = await apiClient.patch<{ ok: boolean; data: UserResponse }>(`/api/v1/users/${id}`, data);
  return response.data;
};

export const changeUserRoleApi = async (id: string, data: ChangeRoleRequest): Promise<{ ok: boolean; message: string }> => {
  const response = await apiClient.patch<{ ok: boolean; message: string }>(`/api/v1/users/${id}/role`, data);
  return response.data;
};

export const changeStatusApi = async (id: string, data: ChangeStatusRequest): Promise<{ ok: boolean; message: string }> => {
  const response = await apiClient.patch<{ ok: boolean; message: string }>(`/api/v1/users/${id}/status`, data);
  return response.data;
};

export const changePasswordApi = async (id: string, data: ChangePasswordRequest): Promise<{ ok: boolean; message: string }> => {
  const response = await apiClient.patch<{ ok: boolean; message: string }>(`/api/v1/users/${id}/password`, data);
  return response.data;
};
