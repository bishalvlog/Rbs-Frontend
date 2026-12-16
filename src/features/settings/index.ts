/** Public surface of the settings feature: the layout (navigation, report list), the section list and redirects. */
export { NAV_SECTIONS, type LayoutSettingsDto, type NavEntryDto, type NavSection, type ReportEntryDto } from './api';
export { AdminRedirect, SettingsIndexRedirect } from './components/SettingsRedirects';
export { useLayoutSettings } from './hooks';
export { applyNavLayout, applyReportLayout, LOCKED_NAV_KEYS, type LaidOutNavItem } from './layout';
export { adminRedirectTarget, SETTINGS_PERMS, SETTINGS_SECTIONS, settingsHome } from './sections';
