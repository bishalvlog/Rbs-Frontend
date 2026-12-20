import { Perm } from '@/shared/constants/permissions';
import { canSeeNav, isNavActive, NAV_ITEMS, navFor } from './navigation';

const item = (id: string) => NAV_ITEMS.find((i) => i.id === id)!;

describe('isNavActive (PM-5)', () => {
  it('keeps a section highlighted on its sub-pages', () => {
    expect(isNavActive(item('purchasing'), '/purchasing/suppliers')).toBe(true);
    expect(isNavActive(item('reports'), '/reports/item-sales')).toBe(true);
    expect(isNavActive(item('settings'), '/settings/taxes')).toBe(true);
  });

  it('matches whole path segments and only "/" itself for the dashboard', () => {
    expect(isNavActive(item('billing'), '/billing/12')).toBe(true);
    expect(isNavActive(item('billing'), '/bills')).toBe(false);
    expect(isNavActive(item('dashboard'), '/tables')).toBe(false);
    expect(isNavActive(item('dashboard'), '/')).toBe(true);
  });
});

describe('NAV_ITEMS', () => {
  it('has a unique, layout-safe id on every entry', () => {
    const ids = NAV_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9][a-z0-9_-]{0,39}$/);
  });

  it('shows Settings with any settings-section permission, and not without one', () => {
    for (const p of [Perm.SettingsManage, Perm.UserManage, Perm.StaffManage, Perm.AuditView])
      expect(canSeeNav(item('settings'), [p])).toBe(true);
    expect(canSeeNav(item('settings'), [Perm.ReportView, Perm.TableView])).toBe(false);
  });
});

describe('navFor', () => {
  it('applies the saved layout, then the permissions: hiding never grants and a saved entry never bypasses the permission', () => {
    const nav = [
      { key: 'menu', hidden: false, label: 'Food & drinks', section: 'Service' as const },
      { key: 'tables', hidden: true },
      { key: 'bills', hidden: false },
    ];
    const items = navFor([Perm.TableView, Perm.MenuManage, Perm.ReportView], nav);
    expect(items.map((i) => i.id)).toEqual(['menu', 'home', 'dashboard', 'reports']);
    expect(items[0]).toMatchObject({ customLabel: 'Food & drinks', section: 'Service' });
  });

  it('keeps the default order without a saved layout', () => {
    const all = Object.values(Perm);
    expect(navFor(all).map((i) => i.id)).toEqual(NAV_ITEMS.map((i) => i.id));
    expect(navFor(all, []).map((i) => i.id)).toEqual(NAV_ITEMS.map((i) => i.id));
  });
});
