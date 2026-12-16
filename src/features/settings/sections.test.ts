import { Perm } from '@/shared/constants/permissions';
import { adminRedirectTarget, SETTINGS_PERMS, settingsHome } from './sections';

describe('adminRedirectTarget', () => {
  it.each([
    ['/admin/outlet', '/settings/general'],
    ['/admin/users', '/settings/users'],
    ['/admin/roles', '/settings/roles'],
    ['/admin/staff', '/settings/staff'],
    ['/admin/taxes', '/settings/taxes'],
    ['/admin/discounts', '/settings/discounts'],
    ['/admin/tables', '/settings/tables'],
    ['/admin/printers', '/settings/printers'],
    ['/admin/audit', '/settings/audit-log'],
    ['/admin', '/settings'],
    ['/admin/', '/settings'],
    ['/admin/unknown', '/settings'],
  ])('sends %s to %s', (from, to) => {
    expect(adminRedirectTarget(from)).toBe(to);
  });

  it('keeps the query string and hash', () => {
    expect(adminRedirectTarget('/admin/audit', '?entity=Bill', '#top')).toBe('/settings/audit-log?entity=Bill#top');
  });
});

describe('settingsHome', () => {
  it('opens the first section the user may open', () => {
    expect(settingsHome([Perm.SettingsManage, Perm.UserManage])).toBe('/settings/general');
    expect(settingsHome([Perm.UserManage])).toBe('/settings/users');
    expect(settingsHome([Perm.AuditView])).toBe('/settings/audit-log');
    expect(settingsHome([Perm.OutletSwitch])).toBeNull();
    expect(settingsHome([])).toBeNull();
  });

  it('lists every permission that opens a section', () => {
    expect([...SETTINGS_PERMS].sort()).toEqual(
      [Perm.AuditView, Perm.OutletSwitch, Perm.SettingsManage, Perm.StaffManage, Perm.UserManage].sort(),
    );
  });
});
