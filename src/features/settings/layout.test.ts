import type { NavEntryDto, NavSection } from './api';
import { applyNavLayout, applyReportLayout, mergeLayout } from './layout';

interface Item {
  id: string;
  label: string;
  section: NavSection;
}
const defaults: Item[] = [
  { id: 'dashboard', label: 'Dashboard', section: 'Service' },
  { id: 'billing', label: 'Billing', section: 'Money' },
  { id: 'reports', label: 'Reports', section: 'Back office' },
  { id: 'settings', label: 'Settings', section: 'Back office' },
];
const ids = (items: { id: string }[]) => items.map((i) => i.id);

describe('applyNavLayout', () => {
  it('returns the defaults in order without a saved layout', () => {
    expect(ids(applyNavLayout(defaults, undefined))).toEqual(['dashboard', 'billing', 'reports', 'settings']);
    expect(ids(applyNavLayout(defaults, []))).toEqual(['dashboard', 'billing', 'reports', 'settings']);
  });

  it('puts saved entries first in saved order and keeps the missing ones after them in default order', () => {
    const nav: NavEntryDto[] = [
      { key: 'reports', hidden: false },
      { key: 'billing', hidden: false },
    ];
    expect(ids(applyNavLayout(defaults, nav))).toEqual(['reports', 'billing', 'dashboard', 'settings']);
  });

  it('ignores unknown and repeated keys', () => {
    const nav: NavEntryDto[] = [
      { key: 'gone', hidden: false },
      { key: 'billing', hidden: false },
      { key: 'billing', hidden: true },
    ];
    expect(ids(applyNavLayout(defaults, nav))).toEqual(['billing', 'dashboard', 'reports', 'settings']);
  });

  it('leaves out hidden entries but never the settings entry', () => {
    const nav: NavEntryDto[] = [
      { key: 'dashboard', hidden: true },
      { key: 'settings', hidden: true },
    ];
    expect(ids(applyNavLayout(defaults, nav))).toEqual(['settings', 'billing', 'reports']);
  });

  it('applies custom names and sections; blank names and missing sections keep the defaults', () => {
    const nav: NavEntryDto[] = [
      { key: 'billing', hidden: false, label: '  Cash desk ', section: 'Service' },
      { key: 'reports', hidden: false, label: '   ', section: null },
    ];
    const [billing, reports, dashboard] = applyNavLayout(defaults, nav);
    expect(billing).toMatchObject({ id: 'billing', label: 'Billing', customLabel: 'Cash desk', section: 'Service' });
    expect(reports).toMatchObject({ id: 'reports', section: 'Back office' });
    expect(reports).not.toHaveProperty('customLabel');
    expect(dashboard).not.toHaveProperty('customLabel');
  });

  it('does not change the defaults it is given', () => {
    applyNavLayout(defaults, [{ key: 'billing', hidden: false, section: 'Service' }]);
    expect(defaults[1]!.section).toBe('Money');
  });
});

describe('applyReportLayout', () => {
  const catalog = { 'daily-sales': 'Daily sales', 'item-sales': 'Item sales', 'stock-current': 'Current stock' };

  it('lists the catalog in its own order without a saved layout', () => {
    expect(applyReportLayout(catalog, []).map((r) => r.key)).toEqual(['daily-sales', 'item-sales', 'stock-current']);
    expect(applyReportLayout(undefined, [{ key: 'daily-sales', hidden: false }])).toEqual([]);
  });

  it('orders, renames and hides; unknown keys are ignored and missing reports follow', () => {
    const list = applyReportLayout(catalog, [
      { key: 'stock-current', hidden: false, label: 'Stock on hand' },
      { key: 'old-report', hidden: false },
      { key: 'daily-sales', hidden: true },
    ]);
    expect(list).toEqual([
      { key: 'stock-current', title: 'Current stock', customLabel: 'Stock on hand' },
      { key: 'item-sales', title: 'Item sales' },
    ]);
  });

  it('can hide every report (nothing is locked)', () => {
    expect(
      applyReportLayout(
        catalog,
        Object.keys(catalog).map((key) => ({ key, hidden: true })),
      ),
    ).toEqual([]);
  });
});

describe('mergeLayout', () => {
  it('keeps hidden rows for the editor, with their custom name and section', () => {
    const rows = mergeLayout(
      defaults,
      (d) => d.id,
      [{ key: 'billing', hidden: true, label: 'Till', section: 'Service' }],
      ['settings'],
    );
    expect(rows[0]).toMatchObject({ key: 'billing', hidden: true, customLabel: 'Till', section: 'Service' });
    expect(rows).toHaveLength(4);
  });
});
