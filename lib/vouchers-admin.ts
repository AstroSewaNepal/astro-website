// The admin's voucher codes: the shapes of /vouchers/admin, the form's rules and the discount in words.

import { z } from 'zod';

import type { BackendResult } from '@/lib/backend/client';
import { isVoucherCode, normalizeVoucherCode } from '@/lib/payments/voucher';

export type DiscountType = 'PERCENT' | 'FLAT';
export type VoucherProductType = 'package' | 'plan';
export type VoucherStatus = 'ACTIVE' | 'ENDED';

export const PRODUCT_LABELS: Record<VoucherProductType, string> = {
  package: 'Packages',
  plan: 'Subscriptions',
};
export const VOUCHER_PRODUCTS = Object.keys(PRODUCT_LABELS) as VoucherProductType[];

export type VoucherClient = {
  id: string;
  fullName: string | null;
  email: string | null;
  phoneNumber: string | null;
};

export type AdminVoucher = {
  id: string;
  code: string;
  /** "20% OFF, up to Rs 100" */
  label: string;
  discountType: DiscountType;
  value: number;
  maxDiscount: number | null;
  productTypes: VoucherProductType[];
  maxUses: number;
  used: number;
  /** Payments under way that hold a use. */
  held: number;
  left: number;
  lockedTo: VoucherClient | null;
  status: VoucherStatus;
  createdAt: string | null;
  endedAt: string | null;
};

/** One use of a code. Amounts are in rupees / dollars. */
export type VoucherRedemption = {
  id: string;
  /** HELD = being paid, USED = paid, RELEASED = never paid, the use was given back. */
  status: 'HELD' | 'USED' | 'RELEASED';
  client: VoucherClient | null;
  productType: VoucherProductType;
  astrologer: { id: string; fullName: string | null } | null;
  currency: string;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  date: string | null;
};

export type AdminPage<T> = { items: T[]; total: number };

export function adminPage<T>({ data, pagination }: BackendResult<T[]>): AdminPage<T> {
  const items = Array.isArray(data) ? data : [];
  return { items, total: pagination?.total ?? items.length };
}

export const clientLabel = (c: VoucherClient) =>
  c.fullName?.trim() || c.email || c.phoneNumber || 'Deleted account';

/** "Active" is not enough for a code whose uses have run out. */
export function voucherState(v: Pick<AdminVoucher, 'status' | 'used' | 'maxUses'>) {
  if (v.status === 'ENDED') return 'ended';
  return v.used >= v.maxUses ? 'usedUp' : 'active';
}

export function vouchersPath(q: {
  page: number;
  limit: number;
  search: string;
  status?: VoucherStatus;
}): string {
  const params = new URLSearchParams({ page: String(q.page), limit: String(q.limit) });
  if (q.search) params.set('search', q.search);
  if (q.status) params.set('status', q.status);
  return `/vouchers/admin?${params}`;
}

/** The backend's VOUCHER_MAX_USES. */
const MAX_USES = 10_000;
const whole = /^\d{1,7}$/;
const wholeText = (missing: string) =>
  z.string().trim().min(1, missing).regex(whole, 'Use a whole number');

/** The form holds what was typed; `toCreateInput` turns it into the request. */
export const voucherFormSchema = z
  .object({
    code: z
      .string()
      .refine(
        text => isVoucherCode(normalizeVoucherCode(text)),
        'Use 3 to 20 letters and numbers, no symbols',
      ),
    discountType: z.enum(['PERCENT', 'FLAT']),
    value: wholeText('Enter the discount'),
    maxDiscount: z.string().trim(),
    productTypes: z.array(z.enum(['package', 'plan'])).min(1, 'Pick at least one'),
    maxUses: wholeText('Enter the number of uses').refine(
      text => !whole.test(text) || (Number(text) >= 1 && Number(text) <= MAX_USES),
      `Must be from 1 to ${MAX_USES}`,
    ),
  })
  .superRefine((values, ctx) => {
    const problem = (path: 'value' | 'maxDiscount', message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    const percent = values.discountType === 'PERCENT';
    const value = Number(values.value);
    if (value < 1) problem('value', 'Must be 1 or more');
    else if (percent && value > 100) problem('value', "A percent can't be more than 100");
    if (percent && values.maxDiscount) {
      if (!whole.test(values.maxDiscount)) problem('maxDiscount', 'Use a whole number');
      else if (Number(values.maxDiscount) < 1) problem('maxDiscount', 'Must be 1 or more');
    }
  });

export type VoucherFormValues = z.infer<typeof voucherFormSchema>;

export const EMPTY_VOUCHER_FORM: VoucherFormValues = {
  code: '',
  discountType: 'PERCENT',
  value: '',
  maxDiscount: '',
  productTypes: ['package'],
  maxUses: '',
};

export type CreateVoucherInput = {
  code: string;
  discountType: DiscountType;
  value: number;
  maxDiscount?: number;
  productTypes: VoucherProductType[];
  maxUses: number;
  lockedToUserId?: string;
};

export function toCreateInput(
  values: VoucherFormValues,
  client: VoucherClient | null,
): CreateVoucherInput {
  return {
    code: normalizeVoucherCode(values.code),
    discountType: values.discountType,
    value: Number(values.value),
    // A cap typed before switching to a flat amount is not part of it.
    ...(values.discountType === 'PERCENT' && values.maxDiscount
      ? { maxDiscount: Number(values.maxDiscount) }
      : {}),
    productTypes: values.productTypes,
    maxUses: Number(values.maxUses),
    ...(client ? { lockedToUserId: client.id } : {}),
  };
}

const rupees = (value: number) => `Rs ${value.toLocaleString('en-IN')}`;

/**
 * The discount in the words clients will read (the backend's voucherLabel), while the form is being filled in; null
 * until it makes sense. Caps and flat amounts are in rupees, so those codes only work on payments in rupees.
 */
export function discountPreview(
  values: Pick<VoucherFormValues, 'discountType' | 'value' | 'maxDiscount'>,
): { text: string; rupeesOnly: boolean } | null {
  const typed = (text: string) => (whole.test(text.trim()) ? Number(text) : 0);
  const value = typed(values.value);
  if (value < 1) return null;
  if (values.discountType === 'FLAT') return { text: `${rupees(value)} OFF`, rupeesOnly: true };
  if (value > 100) return null;
  const cap = typed(values.maxDiscount);
  return {
    text: `${value}% OFF${cap ? `, up to ${rupees(cap)}` : ''}`,
    rupeesOnly: cap > 0,
  };
}
