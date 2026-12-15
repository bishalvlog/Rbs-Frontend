import { blankToNull, pinSchema, strongPassword } from './validation';

describe('validation', () => {
  it('requires a strong password like the API', () => {
    expect(strongPassword.safeParse('Passw0rd').success).toBe(true);
    expect(strongPassword.safeParse('short1A').error?.issues[0]?.message).toBe('At least 8 characters');
    expect(strongPassword.safeParse('password1').error?.issues[0]?.message).toBe('Add an upper-case letter');
    expect(strongPassword.safeParse('PASSWORD1').error?.issues[0]?.message).toBe('Add a lower-case letter');
    expect(strongPassword.safeParse('Passwords').error?.issues[0]?.message).toBe('Add a digit');
  });

  it('accepts PINs of 4 to 6 digits only', () => {
    expect(pinSchema.safeParse('1234').success).toBe(true);
    expect(pinSchema.safeParse('123456').success).toBe(true);
    expect(pinSchema.safeParse('123').success).toBe(false);
    expect(pinSchema.safeParse('1234567').success).toBe(false);
    expect(pinSchema.safeParse('12a4').success).toBe(false);
  });

  it('turns blank text into null and trims the rest', () => {
    expect(blankToNull('  ')).toBeNull();
    expect(blankToNull(undefined)).toBeNull();
    expect(blankToNull(null)).toBeNull();
    expect(blankToNull(' Table 4 ')).toBe('Table 4');
  });
});
