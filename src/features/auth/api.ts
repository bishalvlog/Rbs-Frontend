import { http, refreshClient } from '@/api/client';
import type { LoginResponse, MeDto, PinUserDto } from '@/api/types';

export const authApi = {
  login: (body: { username: string; password: string; rememberMe: boolean }) =>
    http.post<LoginResponse>('/auth/login', body),
  pinLogin: (body: { userId: number; pin: string }) => http.post<LoginResponse>('/auth/pin-login', body),
  me: () => http.get<MeDto>('/auth/me'),
  logout: () => refreshClient.post('/auth/logout'),
  pinUsers: (outletId: number) => http.get<PinUserDto[]>('/auth/pin-users', { params: { outletId } }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    http.post<void>('/auth/change-password', body),
  changePin: (body: { currentPassword: string; newPin: string }) => http.post<void>('/auth/change-pin', body),
  setPhoto: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return http.put<MeDto>('/auth/photo', form);
  },
  removePhoto: () => http.delete<MeDto>('/auth/photo'),
  setLanguage: (language: string) => http.put<void>('/auth/language', { language }),
};
