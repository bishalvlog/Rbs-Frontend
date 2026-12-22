import { http } from '@/api/client';
import type {
  AuditLogDto,
  DiscountDto,
  DiscountType,
  KitchenStationDto,
  OutletSettingsDto,
  Paged,
  PaymentMethod,
  PermissionDto,
  PrinterDto,
  RoleDto,
  StaffDto,
  TableDto,
  TaxDto,
  UserDto,
} from '@/api/types';
import type { OutletImageKind } from '@/shared/lib/outletImages';

export type OutletSettingsInput = Omit<
  OutletSettingsDto,
  'outletId' | 'currencyCode' | 'currentFiscalYear' | 'logoUrl' | 'bannerUrl' | 'paymentMethods' | 'paymentQrUrl'
>;
export interface StationInput {
  code: string;
  name: string;
  isActive: boolean;
}
export interface PrinterInput {
  name: string;
  address: string | null;
  kitchenStationId: number | null;
  paperWidthMm: number;
  isActive: boolean;
}
export interface TaxInput {
  name: string;
  rate: number;
  isInclusive: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
}
export interface TableInput {
  tableNo: string;
  area: string;
  capacity: number;
  sortOrder: number;
}
export interface DiscountInput {
  name: string;
  code: string | null;
  discountType: DiscountType;
  value: number;
  minBillAmount: number;
  maxDiscountAmount: number | null;
  validFrom: string;
  validTo: string | null;
  requiresApproval: boolean;
  isActive: boolean;
  allOutlets: boolean;
}
export interface CreateUserInput {
  username: string;
  email: string | null;
  roleId: number;
  staffId: number | null;
  password: string;
  pin: string | null;
}
export interface UpdateUserInput {
  email: string | null;
  roleId: number;
  staffId: number | null;
  isActive: boolean;
}
export interface RoleInput {
  name: string;
  description: string | null;
  permissions: string[];
}
export interface StaffInput {
  fullName: string;
  designation: string | null;
  phone: string | null;
  joinDate: string | null;
  isActive: boolean;
}
export interface OutletInput {
  name: string;
  address: string | null;
  phone: string | null;
  panVatNo: string | null;
}
export interface AuditFilter {
  from?: string;
  to?: string;
  user?: string;
  action?: string;
  entity?: string;
  page: number;
  pageSize: number;
}

const crud = <T, I>(path: string) => ({
  list: () => http.get<T[]>(path),
  save: (id: number | undefined, body: I) => (id ? http.put<T>(`${path}/${id}`, body) : http.post<T>(path, body)),
});

export const adminApi = {
  settings: () => http.get<OutletSettingsDto>('/settings/outlet'),
  saveSettings: (body: OutletSettingsInput) => http.put<OutletSettingsDto>('/settings/outlet', body),
  uploadImage: (kind: OutletImageKind, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return http.put<OutletSettingsDto>(`/settings/outlet/${kind}`, form);
  },
  savePaymentMethods: (methods: PaymentMethod[]) =>
    http.put<OutletSettingsDto>('/settings/payment-methods', { methods }),
  deleteImage: (kind: OutletImageKind) => http.delete<OutletSettingsDto>(`/settings/outlet/${kind}`),
  createOutlet: (body: OutletInput) => http.post<OutletSettingsDto>('/outlets', body),
  stations: crud<KitchenStationDto, StationInput>('/kitchen-stations'),
  printers: {
    ...crud<PrinterDto, PrinterInput>('/printers'),
    remove: (id: number) => http.delete<void>(`/printers/${id}`),
  },
  taxes: crud<TaxDto, TaxInput>('/taxes'),
  tables: { ...crud<TableDto, TableInput>('/tables'), remove: (id: number) => http.delete<void>(`/tables/${id}`) },
  discounts: {
    list: () => http.get<DiscountDto[]>('/discounts', { params: { activeOnly: false } }),
    save: crud<DiscountDto, DiscountInput>('/discounts').save,
  },
  users: {
    list: () => http.get<UserDto[]>('/users'),
    create: (body: CreateUserInput) => http.post<UserDto>('/users', body),
    update: (id: number, body: UpdateUserInput) => http.put<UserDto>(`/users/${id}`, body),
    resetPassword: (id: number, temporaryPassword: string) =>
      http.post<void>(`/users/${id}/reset-password`, { temporaryPassword }),
    setPin: (id: number, pin: string) => http.post<void>(`/users/${id}/pin`, { pin }),
    signOutEverywhere: (id: number) => http.post<void>(`/users/${id}/sign-out-everywhere`),
    setPhoto: (id: number, file: File) => {
      const form = new FormData();
      form.append('file', file);
      return http.put<UserDto>(`/users/${id}/photo`, form);
    },
    removePhoto: (id: number) => http.delete<UserDto>(`/users/${id}/photo`),
  },
  roles: crud<RoleDto, RoleInput>('/roles'),
  permissions: () => http.get<PermissionDto[]>('/permissions'),
  staff: crud<StaffDto, StaffInput>('/staff'),
  audit: (f: AuditFilter) => http.get<Paged<AuditLogDto>>('/audit-logs', { params: f }),
  auditActions: () => http.get<string[]>('/audit-logs/actions'),
  auditEntities: () => http.get<string[]>('/audit-logs/entities'),
};
