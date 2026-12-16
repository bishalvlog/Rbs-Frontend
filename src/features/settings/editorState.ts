import type { NavEntryDto, NavSection, ReportEntryDto } from './api';
import type { MergedRow } from './layout';

/** One editable row of the navigation or reports editor. */
export interface EditorRow {
  key: string;
  /** Custom name as typed; blank means the default name. */
  label: string;
  hidden: boolean;
  /** Navigation only: the section the entry is shown in. */
  section?: NavSection;
}

export function toEditorRows<T>(
  merged: readonly MergedRow<T>[],
  defaultSection?: (item: T) => NavSection,
): EditorRow[] {
  return merged.map((r) => ({
    key: r.key,
    label: r.customLabel ?? '',
    hidden: r.hidden,
    ...(defaultSection ? { section: r.section ?? defaultSection(r.item) } : {}),
  }));
}

/** Moves a row up (delta -1) or down (+1); out-of-range moves leave the list as it is. */
export function moveRow(rows: readonly EditorRow[], index: number, delta: -1 | 1): EditorRow[] {
  const to = index + delta;
  if (index < 0 || index >= rows.length || to < 0 || to >= rows.length) return [...rows];
  const next = [...rows];
  const [moved] = next.splice(index, 1);
  next.splice(to, 0, moved!);
  return next;
}

export const updateRow = (
  rows: readonly EditorRow[],
  key: string,
  patch: Partial<Omit<EditorRow, 'key'>>,
): EditorRow[] => rows.map((r) => (r.key === key ? { ...r, ...patch } : r));

/** Saved navigation entries in display order; a section equal to the default is saved as null so defaults can evolve. */
export function toNavEntries(
  rows: readonly EditorRow[],
  defaultSection: (key: string) => NavSection | undefined,
): NavEntryDto[] {
  return rows.map((r) => ({
    key: r.key,
    label: r.label.trim() || null,
    hidden: r.hidden,
    section: r.section && r.section !== defaultSection(r.key) ? r.section : null,
  }));
}

export const toReportEntries = (rows: readonly EditorRow[]): ReportEntryDto[] =>
  rows.map((r) => ({ key: r.key, label: r.label.trim() || null, hidden: r.hidden }));

/** Whether two editor states would save the same layout (labels compared trimmed). */
export function sameRows(a: readonly EditorRow[], b: readonly EditorRow[]): boolean {
  return (
    a.length === b.length &&
    a.every((r, i) => {
      const o = b[i];
      return (
        !!o && r.key === o.key && r.label.trim() === o.label.trim() && r.hidden === o.hidden && r.section === o.section
      );
    })
  );
}

/** SaveLayoutSettingsRequestValidator (backend Features/Outlets/LayoutSettingsDtos.cs:37-80). */
export const LAYOUT_MAX_ENTRIES = 50;
export const NAV_KEY_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;

/**
 * Why the server would reject this layout (an i18n key), or null when it can be saved: at most 50 entries, each key
 * once (case-insensitive), labels at most `labelMax` characters after trimming and, for the menu, keys in the
 * server's key format. Unknown report keys cannot happen here: the rows come from the server's report catalog.
 */
export function layoutProblem(
  rows: readonly EditorRow[],
  opts: { labelMax: number; navKeys?: boolean },
): string | null {
  if (rows.length > LAYOUT_MAX_ENTRIES) return 'The list may have at most 50 entries.';
  const keys = rows.map((r) => r.key.toLowerCase());
  if (new Set(keys).size !== keys.length) return 'Each key may appear only once.';
  if (opts.navKeys && rows.some((r) => !NAV_KEY_PATTERN.test(r.key))) return 'A menu key is not in the allowed format.';
  if (rows.some((r) => r.label.trim().length > opts.labelMax)) return 'A custom name is too long.';
  return null;
}
