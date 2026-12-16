import { describe, expect, it } from 'vitest';
import { customerSchema, type CustomerForm } from './schemas';

const ok: CustomerForm = {
  fullName: 'Ram Thapa',
  phone: '9812345678',
  email: '',
  panNo: '',
  address: '',
  dateOfBirth: '',
};
const firstError = (v: Partial<CustomerForm>) => customerSchema.safeParse({ ...ok, ...v }).error?.issues[0]?.message;

describe('customerSchema (SaveCustomerRequestValidator)', () => {
  it('accepts a valid customer', () => {
    expect(customerSchema.safeParse(ok).success).toBe(true);
  });
  it('limits the address to 250 and the email to 150 characters', () => {
    expect(firstError({ address: 'a'.repeat(251) })).toBe('At most 250 characters');
    expect(customerSchema.safeParse({ ...ok, address: 'a'.repeat(250) }).success).toBe(true);
    expect(firstError({ email: `${'a'.repeat(140)}@example.com` })).toBe('At most 150 characters');
  });
  it('needs a date of birth in the past', () => {
    expect(firstError({ dateOfBirth: '2999-01-01' })).toBe('Date of birth must be in the past');
    expect(customerSchema.safeParse({ ...ok, dateOfBirth: '1990-05-01' }).success).toBe(true);
  });
  it('checks phone and PAN formats', () => {
    expect(firstError({ phone: '98-123' })).toBe('Enter a valid phone number (digits only)');
    expect(firstError({ panNo: '12345' })).toBe('PAN is 9 digits');
  });
});
