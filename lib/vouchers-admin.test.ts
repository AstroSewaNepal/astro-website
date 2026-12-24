import { describe, expect, it } from 'vitest';

import {
  EMPTY_VOUCHER_FORM,
  type VoucherFormValues,
  adminPage,
  clientLabel,
  discountPreview,
  toCreateInput,
  voucherFormSchema,
  voucherState,
  vouchersPath,
} from './vouchers-admin';

const valid: VoucherFormValues = {
  ...EMPTY_VOUCHER_FORM,
  code: 'PACKAGE10',
  value: '20',
  maxDiscount: '100',
  maxUses: '10',
};
const client = { id: 'u1', fullName: 'Sita', email: 'sita@example.com', phoneNumber: null };

/** The fields the form complains about. */
const problems = (change: Partial<VoucherFormValues>) => {
  const result = voucherFormSchema.safeParse({ ...valid, ...change });
  return result.success ? [] : [...new Set(result.error.issues.map(i => i.path[0]))];
};

describe('voucherFormSchema', () => {
  it('takes a filled-in form', () => {
    expect(problems({})).toEqual([]);
    expect(problems({ maxDiscount: '' })).toEqual([]);
    expect(problems({ value: '100', productTypes: ['package', 'plan'] })).toEqual([]);
    expect(problems({ discountType: 'FLAT', value: '500' })).toEqual([]);
  });

  it('asks for everything that is required', () => {
    expect(problems(EMPTY_VOUCHER_FORM).sort()).toEqual(['code', 'maxUses', 'value']);
    expect(problems({ productTypes: [] })).toEqual(['productTypes']);
  });

  it('keeps codes to 3-20 letters and numbers', () => {
    expect(problems({ code: 'AB' })).toEqual(['code']);
    expect(problems({ code: 'FLAT-100' })).toEqual(['code']);
    expect(problems({ code: 'A'.repeat(21) })).toEqual(['code']);
    expect(problems({ code: 'flat100' })).toEqual([]);
  });

  it('takes whole amounts in range only', () => {
    for (const value of ['0', '101', '-5', '12.5', 'ten', '1e2']) {
      expect(problems({ value })).toEqual(['value']);
    }
    for (const maxDiscount of ['0', '-1', '9.5', 'x']) {
      expect(problems({ maxDiscount })).toEqual(['maxDiscount']);
    }
    for (const maxUses of ['0', '1.5', '10001', '']) {
      expect(problems({ maxUses })).toEqual(['maxUses']);
    }
  });

  it('ignores a cap left over from a percent code', () => {
    expect(problems({ discountType: 'FLAT', maxDiscount: 'x' })).toEqual([]);
  });
});

describe('toCreateInput', () => {
  it('sends numbers, the code in capitals and only the fields in use', () => {
    expect(toCreateInput({ ...valid, code: ' package10 ' }, null)).toEqual({
      code: 'PACKAGE10',
      discountType: 'PERCENT',
      value: 20,
      maxDiscount: 100,
      productTypes: ['package'],
      maxUses: 10,
    });
  });

  it('drops the cap of a flat code and adds the locked client', () => {
    const input = toCreateInput({ ...valid, discountType: 'FLAT' }, client);
    expect(input).not.toHaveProperty('maxDiscount');
    expect(input.lockedToUserId).toBe('u1');
  });
});

describe('discountPreview', () => {
  const preview = (discountType: 'PERCENT' | 'FLAT', value: string, maxDiscount = '') =>
    discountPreview({ discountType, value, maxDiscount });

  it('says the discount in words', () => {
    expect(preview('PERCENT', '20', '100')).toEqual({
      text: '20% OFF, up to Rs 100',
      rupeesOnly: true,
    });
    expect(preview('PERCENT', '100')).toEqual({ text: '100% OFF', rupeesOnly: false });
    expect(preview('FLAT', '1500', '100')).toEqual({ text: 'Rs 1,500 OFF', rupeesOnly: true });
  });

  it('waits for a discount that makes sense', () => {
    expect(preview('PERCENT', '')).toBeNull();
    expect(preview('PERCENT', '120')).toBeNull();
    expect(preview('FLAT', '0')).toBeNull();
    expect(preview('PERCENT', '20', 'abc')?.text).toBe('20% OFF');
  });
});

describe('the vouchers list', () => {
  it('asks only for the filters in use', () => {
    expect(vouchersPath({ page: 1, limit: 20, search: '' })).toBe(
      '/vouchers/admin?page=1&limit=20',
    );
    expect(vouchersPath({ page: 2, limit: 20, search: 'a&b', status: 'ENDED' })).toBe(
      '/vouchers/admin?page=2&limit=20&search=a%26b&status=ENDED',
    );
  });

  it('reads a page', () => {
    expect(adminPage({ data: [1, 2], pagination: { total: 45 }, body: null })).toEqual({
      items: [1, 2],
      total: 45,
    });
    expect(adminPage({ data: null as never, body: null })).toEqual({ items: [], total: 0 });
  });

  it('tells a used up code from an active one', () => {
    expect(voucherState({ status: 'ACTIVE', used: 9, maxUses: 10 })).toBe('active');
    expect(voucherState({ status: 'ACTIVE', used: 11, maxUses: 10 })).toBe('usedUp');
    expect(voucherState({ status: 'ENDED', used: 0, maxUses: 10 })).toBe('ended');
  });

  it('always has something to call a client', () => {
    expect(clientLabel(client)).toBe('Sita');
    expect(clientLabel({ ...client, fullName: ' ' })).toBe('sita@example.com');
    expect(clientLabel({ id: 'u2', fullName: null, email: null, phoneNumber: null })).toBe(
      'Deleted account',
    );
  });
});
