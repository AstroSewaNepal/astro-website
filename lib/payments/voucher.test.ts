import { describe, expect, it } from 'vitest';

import { BackendError } from '@/lib/backend/client';
import type { Purchase } from './checkout';
import {
  APPLY_FIRST_TEXT,
  NO_VOUCHER,
  PRICE_CHANGED_TEXT,
  type VoucherContext,
  type VoucherQuote,
  type VoucherState,
  hasUnappliedCode,
  isVoucherCode,
  isVoucherRefusal,
  liveQuote,
  normalizeVoucherCode,
  quoteLabels,
  readVoucherQuote,
  voucherCheckProblem,
  voucherContext,
  voucherProblemText,
  voucherProduct,
  voucherReducer,
} from './voucher';

const pkg: Purchase = {
  kind: 'package',
  packageId: 'p1',
  astrologerId: 'a1',
  scheduledStartAt: '2026-12-28T09:00:00',
  scheduledEndAt: '2026-12-28T09:30:00',
  timezone: 'Asia/Kathmandu',
};
const plan: Purchase = { kind: 'plan', planId: 'pl1', astrologerId: 'a1' };

const answer = {
  code: 'PACKAGE10',
  label: '20% OFF, up to Rs 100',
  currency: 'NPR',
  originalAmount: 549,
  discountAmount: 100,
  finalAmount: 449,
  isFree: false,
};
const quote = readVoucherQuote(answer);
const context: VoucherContext = { item: 'package:p1:NP', priceLabel: 'NPR 549' };

const typed = (text: string) => voucherReducer(NO_VOUCHER, { type: 'typed', text });
const checking = (text = 'package10', id = 1) =>
  voucherReducer(typed(text), { type: 'checking', id, context });
const applied = (q: VoucherQuote = quote) =>
  voucherReducer(checking(), { type: 'accepted', id: 1, quote: q });

describe('voucher codes', () => {
  it('takes any case and stray spaces', () => {
    expect(normalizeVoucherCode('  package 10 ')).toBe('PACKAGE10');
    expect(isVoucherCode('PACKAGE10')).toBe(true);
    expect(isVoucherCode('AB')).toBe(false);
    expect(isVoucherCode('FLAT-100')).toBe(false);
    expect(isVoucherCode('A'.repeat(21))).toBe(false);
  });

  it('works on packages and plans only', () => {
    expect(voucherProduct(pkg)).toEqual({ productType: 'package', productId: 'p1' });
    expect(voucherProduct(plan)).toEqual({ productType: 'plan', productId: 'pl1' });
    expect(voucherProduct({ kind: 'gift', giftId: 'g1', astrologerId: 'a1' })).toBeNull();
    expect(voucherProduct(null)).toBeNull();
    expect(voucherContext(plan, null, 'NPR 5000')).toEqual({
      item: 'plan:pl1:',
      priceLabel: 'NPR 5000',
    });
    expect(
      voucherContext({ kind: 'gift', giftId: 'g1', astrologerId: 'a1' }, 'NP', 'NPR 10'),
    ).toBeNull();
  });
});

describe('readVoucherQuote', () => {
  it('reads the answer with or without the envelope', () => {
    expect(quote).toEqual(answer);
    expect(readVoucherQuote({ success: true, data: answer })).toEqual(answer);
  });

  it('is free only when nothing is left to pay', () => {
    expect(readVoucherQuote({ ...answer, discountAmount: 549, finalAmount: 0 }).isFree).toBe(true);
    expect(readVoucherQuote({ ...answer, isFree: true }).isFree).toBe(false);
  });

  it('refuses an answer without its amounts', () => {
    expect(() => readVoucherQuote(null)).toThrow();
    expect(() => readVoucherQuote({ ...answer, finalAmount: undefined })).toThrow();
    expect(() => readVoucherQuote({ ...answer, finalAmount: -1 })).toThrow();
  });

  it('writes the amounts like the other prices', () => {
    expect(quoteLabels(quote)).toEqual({
      price: 'NPR 549',
      discount: '- NPR 100',
      total: 'NPR 449',
    });
    expect(quoteLabels({ ...quote, currency: 'USD', finalAmount: 4.5 }).total).toBe('$ 4.5');
  });
});

describe('voucher problems', () => {
  it("shows the server's own text for a refused code", () => {
    expect(voucherCheckProblem(new BackendError('This voucher has ended.', 400))).toEqual({
      text: 'This voucher has ended.',
      refused: true,
    });
  });

  it('keeps technical failures apart from a refusal', () => {
    for (const error of [
      new BackendError('Unauthorized', 401),
      new BackendError('ThrottlerException: Too Many Requests', 429),
      new BackendError('Cannot POST /vouchers/check', 404),
      new BackendError('Internal server error', 500),
      new TypeError('Failed to fetch'),
    ]) {
      const problem = voucherCheckProblem(error);
      expect(problem.refused).toBe(false);
      expect(problem.text).not.toContain(error.message);
    }
  });

  it('tells a voucher refusal from any other refused payment', () => {
    for (const text of [
      "This voucher code isn't valid.",
      'This voucher has ended.',
      'This voucher has been fully used.',
      'You have already used this voucher.',
      "This voucher doesn't work on this purchase.",
      'This voucher only works for payments in Nepali rupees.',
    ]) {
      expect(isVoucherRefusal(new BackendError(text, 400))).toBe(true);
    }
    expect(isVoucherRefusal(new BackendError('This slot is no longer available', 400))).toBe(false);
    expect(isVoucherRefusal(new BackendError('voucher lookup failed', 500))).toBe(false);
    expect(isVoucherRefusal(new TypeError('Failed to fetch'))).toBe(false);
  });
});

describe('voucherReducer', () => {
  it('applies the answer of the check it is waiting for', () => {
    const state = applied();
    expect(liveQuote(state, context)).toEqual(quote);
    expect(state.text).toBe('PACKAGE10');
    expect(state.checking).toBeNull();
    expect(hasUnappliedCode(state, context)).toBe(false);
  });

  it('ignores a slow answer once the code was changed, removed or checked again', () => {
    const late = { type: 'accepted', id: 1, quote } as const;
    const changed = voucherReducer(checking(), { type: 'typed', text: 'FLAT100' });
    expect(voucherReducer(changed, late)).toBe(changed);

    const closed = voucherReducer(checking(), { type: 'reset' });
    expect(voucherReducer(closed, late)).toEqual(NO_VOUCHER);

    const again = voucherReducer(changed, { type: 'checking', id: 2, context });
    expect(voucherReducer(again, late)).toBe(again);
    const lateFailure = { type: 'failed', id: 1, text: 'x', refused: true } as const;
    expect(voucherReducer(again, lateFailure)).toBe(again);
  });

  it('drops the applied voucher when the code is edited or removed', () => {
    expect(voucherReducer(applied(), { type: 'typed', text: 'P' }).applied).toBeNull();
    expect(voucherReducer(applied(), { type: 'reset' })).toEqual(NO_VOUCHER);
  });
});

describe('liveQuote', () => {
  it('stops counting when the item, the country or the price changes', () => {
    const state = applied();
    for (const other of [
      { ...context, item: 'package:p2:NP' },
      { ...context, item: 'package:p1:US' },
      { ...context, priceLabel: 'NPR 700' },
    ]) {
      expect(liveQuote(state, other)).toBeNull();
      expect(voucherProblemText(state, other)).toBe(PRICE_CHANGED_TEXT);
      // The code is still in the box, so paying waits for Apply instead of charging the full price.
      expect(hasUnappliedCode(state, other)).toBe(true);
    }
    expect(liveQuote(state, null)).toBeNull();
    expect(voucherProblemText(state, context)).toBeNull();
  });

  it('keeps counting when the screen catches up with the price the server used', () => {
    const state = applied({ ...quote, originalAmount: 600, finalAmount: 500 });
    expect(liveQuote(state, context)).not.toBeNull();
    expect(liveQuote(state, { ...context, priceLabel: 'NPR 600' })).not.toBeNull();
    expect(liveQuote(state, { ...context, priceLabel: 'NPR 700' })).toBeNull();
  });
});

describe('hasUnappliedCode', () => {
  const refuse = (state: VoucherState, refused: boolean) =>
    voucherReducer(state, { type: 'failed', id: 1, text: 'No.', refused });

  it('holds the payment for a code that was typed but not applied', () => {
    expect(hasUnappliedCode(NO_VOUCHER, context)).toBe(false);
    expect(hasUnappliedCode(typed('   '), context)).toBe(false);
    expect(hasUnappliedCode(typed('package10'), context)).toBe(true);
    expect(hasUnappliedCode(typed('package10'), null)).toBe(false);
    const asked = voucherReducer(typed('package10'), { type: 'applyFirst' });
    expect(voucherProblemText(asked, context)).toBe(APPLY_FIRST_TEXT);
    expect(hasUnappliedCode(asked, context)).toBe(true);
  });

  it('lets the buyer pay the full price after the server refused the code', () => {
    expect(hasUnappliedCode(refuse(checking(), true), context)).toBe(false);
    expect(hasUnappliedCode(voucherReducer(typed('ab'), { type: 'invalid' }), context)).toBe(false);
    // A check that never got through says nothing about the code.
    expect(hasUnappliedCode(refuse(checking(), false), context)).toBe(true);
  });
});
