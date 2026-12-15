import { homePath } from './home';

describe('homePath', () => {
  it('sends each built-in role to its home screen', () => {
    expect(homePath({ role: 'Admin', permissions: [] })).toBe('/');
    expect(homePath({ role: 'Cashier', permissions: [] })).toBe('/billing');
    expect(homePath({ role: 'Waiter', permissions: [] })).toBe('/tables');
    expect(homePath({ role: 'Kitchen', permissions: [] })).toBe('/kitchen');
    expect(homePath({ role: 'Storekeeper', permissions: [] })).toBe('/inventory');
  });

  it('picks a home from permissions for custom roles', () => {
    expect(homePath({ role: 'Host', permissions: ['table.view'] })).toBe('/tables');
    expect(homePath({ role: 'Lead', permissions: ['kot.update', 'bill.create'] })).toBe('/billing');
    expect(homePath({ role: 'Chef', permissions: ['kot.update'] })).toBe('/kitchen');
    expect(homePath({ role: 'Buyer', permissions: ['stock.view'] })).toBe('/inventory');
    expect(homePath({ role: 'Analyst', permissions: ['report.view'] })).toBe('/');
    expect(homePath({ role: 'Guest', permissions: [] })).toBe('/profile');
  });
});
