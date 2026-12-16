import { http, refreshClient } from '@/api/client';
import type { LoginResponse, MeDto, PinUserDto, UserMenuDto } from '@/api/types';

export const authApi = {
  login: (body: { username: string; password: string; rememberMe: boolean }) =>
    http.post<LoginResponse>('/auth/login', body),
  pinLogin: (body: { userId: number; pin: string }) => http.post<LoginResponse>('/auth/pin-login', body),
  me: () => http.get<MeDto>('/auth/me'),
  menu: () => http.get<UserMenuDto[]>('/auth/menu'),
  logout: () => refreshClient.post('/auth/logout'),
  pinUsers: (outletId: number) => http.get<PinUserDto[]>('/auth/pin-users', { params: { outletId } }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    http.post<void>('/auth/change-password', body),
  changePin: (body: { currentPassword: string; newPin: string }) => http.post<void>('/auth/change-pin', body),
};
