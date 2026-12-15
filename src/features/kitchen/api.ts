import { http } from '@/api/client';
import type { KitchenStationDto, KotDto, KotStatus } from '@/api/types';

export const kitchenApi = {
  board: (station: string) => http.get<KotDto[]>('/kots', { params: { station: station || undefined } }),
  stations: () => http.get<KitchenStationDto[]>('/kitchen-stations/active'),
  setStatus: (id: number, status: KotStatus) => http.patch<KotDto>(`/kots/${id}/status`, { status }),
  markPrinted: (id: number) => http.post<void>(`/kots/${id}/printed`),
};
