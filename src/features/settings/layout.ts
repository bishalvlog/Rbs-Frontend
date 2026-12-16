import type { NavEntryDto, NavSection, ReportEntryDto } from './api';

/** Navigation entries that can never be hidden: the settings entry is the only way back to this editor. */
export const LOCKED_NAV_KEYS: readonly string[] = ['settings'];

interface SavedEntry {
  key: string;
  label?: string | null;
  hidden: boolean;
  section?: NavSection | null;
}

/** A default item merged with what was saved for it (if anything). */
export interface MergedRow<T> {
  key: string;
  item: T;
  /** The custom name as typed, or null for the default (translated) name. */
  customLabel: string | null;
  hidden: boolean;
  /** The chosen section, or null for the item's default section. */
  section: NavSection | null;
}

/**
 * Every default item in effective order: saved entries first in their saved order, then the items the saved layout
 * does not mention, in their default order. Unknown and repeated saved keys are ignored.
 */
export function mergeLayout<T>(
  defaults: readonly T[],
  keyOf: (item: T) => string,
  saved: readonly SavedEntry[] | undefined,
  locked: readonly string[] = [],
): MergedRow<T>[] {
  const byKey = new Map(defaults.map((d) => [keyOf(d), d]));
  const seen = new Set<string>();
  const rows: MergedRow<T>[] = [];
  for (const e of saved ?? []) {
    const item = byKey.get(e.key);
    if (!item || seen.has(e.key)) continue;
    seen.add(e.key);
    rows.push({
      key: e.key,
      item,
      customLabel: e.label?.trim() || null,
      hidden: e.hidden && !locked.includes(e.key),
      section: e.section ?? null,
    });
  }
  for (const item of defaults) {
    const key = keyOf(item);
    if (!seen.has(key)) rows.push({ key, item, customLabel: null, hidden: false, section: null });
  }
  return rows;
}

export type LaidOutNavItem<T> = T & { customLabel?: string };

/**
 * The navigation in its saved order with custom names and sections; hidden items are left out except the settings
 * entry. Permission filtering is applied on top by the caller: hiding never grants access.
 */
export function applyNavLayout<T extends { id: string; section: NavSection }>(
  defaults: readonly T[],
  nav: readonly NavEntryDto[] | undefined,
): LaidOutNavItem<T>[] {
  return mergeLayout(defaults, (d) => d.id, nav, LOCKED_NAV_KEYS)
    .filter((r) => !r.hidden)
    .map((r) => ({
      ...r.item,
      section: r.section ?? r.item.section,
      ...(r.customLabel ? { customLabel: r.customLabel } : {}),
    }));
}

export interface CatalogReport {
  key: string;
  /** Default title from the server catalog (translate it). */
  title: string;
}

export const catalogList = (catalog: Record<string, string> | undefined): CatalogReport[] =>
  Object.entries(catalog ?? {}).map(([key, title]) => ({ key, title }));

/** The report list in its saved order with custom names; hidden reports are left out (they still open by URL). */
export function applyReportLayout(
  catalog: Record<string, string> | undefined,
  reports: readonly ReportEntryDto[] | undefined,
): (CatalogReport & { customLabel?: string })[] {
  return mergeLayout(catalogList(catalog), (r) => r.key, reports)
    .filter((r) => !r.hidden)
    .map((r) => ({ ...r.item, ...(r.customLabel ? { customLabel: r.customLabel } : {}) }));
}
