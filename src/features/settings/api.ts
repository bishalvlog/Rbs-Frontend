import { http } from '@/api/client';

// Declared by hand until the backend's OpenAPI spec includes /settings/layout (then switch to src/api/types.ts).

/** Sidebar sections a navigation entry can be placed in. */
export type NavSection = 'Service' | 'Money' | 'Back office';

export const NAV_SECTIONS: readonly NavSection[] = ['Service', 'Money', 'Back office'];

/** One sidebar entry as saved: its position is its index in the list. */
export interface NavEntryDto {
  key: string;
  label?: string | null;
  hidden: boolean;
  section?: NavSection | null;
}

/** One report in the reports list as saved: its position is its index in the list. */
export interface ReportEntryDto {
  key: string;
  label?: string | null;
  hidden: boolean;
}

/** GET/PUT /settings/layout. Empty arrays mean the app defaults. */
export interface LayoutSettingsDto {
  nav: NavEntryDto[];
  reports: ReportEntryDto[];
}

/** Limits the server enforces (400 Problem Details otherwise); the editors use them as input limits. */
export const NAV_LABEL_MAX = 40;
export const REPORT_LABEL_MAX = 60;

export const settingsApi = {
  layout: () => http.get<LayoutSettingsDto>('/settings/layout'),
  saveLayout: (body: LayoutSettingsDto) => http.put<LayoutSettingsDto>('/settings/layout', body),
};
