// Voucher codes at checkout (packages and plans). The server prices every voucher, here and again when the payment
// starts: nothing in this file works out a discount.

import { BackendError } from '@/lib/backend/client';
import { priceLabel } from '@/lib/booking/packages';
import type { Purchase } from './checkout';

export type VoucherQuote = {
  code: string;
  /** The discount in words: "20% OFF, up to Rs 100". */
  label: string;
  currency: string;
  /** In rupees / dollars. */
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  isFree: boolean;
};

const CODE = /^[A-Z0-9]{3,20}$/;

/** A code as it is saved: capitals, no spaces (a pasted code often carries some). */
export function normalizeVoucherCode(text: string): string {
  return text.replace(/\s+/g, '').toUpperCase();
}

export const isVoucherCode = (code: string) => CODE.test(code);

/** What a voucher can be used on, or null for the purchases that take none. */
export function voucherProduct(
  purchase: Purchase | null,
): { productType: 'package' | 'plan'; productId: string } | null {
  if (purchase?.kind === 'package')
    return { productType: 'package', productId: purchase.packageId };
  if (purchase?.kind === 'plan') return { productType: 'plan', productId: purchase.planId };
  return null;
}

export const VOUCHER_CHECK_PATH = '/vouchers/check';

export function readVoucherQuote(body: unknown): VoucherQuote {
  const outer = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const raw = (outer.data && typeof outer.data === 'object' ? outer.data : outer) as Record<
    string,
    unknown
  >;
  const { code, label, currency, originalAmount, discountAmount, finalAmount } = raw;
  if (
    typeof code !== 'string' ||
    typeof currency !== 'string' ||
    !isAmount(originalAmount) ||
    !isAmount(discountAmount) ||
    !isAmount(finalAmount)
  ) {
    throw new Error('Unreadable voucher answer');
  }
  return {
    code,
    label: typeof label === 'string' ? label : '',
    currency,
    originalAmount,
    discountAmount,
    finalAmount,
    isFree: finalAmount === 0,
  };
}

const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** The three amounts of the price breakdown, written like every other price on the screen. */
export function quoteLabels(quote: VoucherQuote) {
  const money = (value: number) => priceLabel({ currency: quote.currency, value });
  return {
    price: money(quote.originalAmount),
    discount: `- ${money(quote.discountAmount)}`,
    total: money(quote.finalAmount),
  };
}

export const INVALID_CODE_TEXT = "This voucher code isn't valid.";
export const APPLY_FIRST_TEXT =
  'Tap Apply to use this voucher, or clear the box to pay the full price.';
export const PRICE_CHANGED_TEXT = 'The price has changed. Please apply your voucher again.';

/** Why a check failed. `refused`: the server said no to this code, so asking again is pointless. */
export function voucherCheckProblem(error: unknown): { text: string; refused: boolean } {
  if (error instanceof BackendError) {
    if (error.status === 400 && error.message) return { text: error.message, refused: true };
    if (error.status === 401)
      return { text: 'Please log in again to use a voucher.', refused: false };
    if (error.status === 429)
      return { text: 'Too many tries. Please wait a minute and try again.', refused: false };
  }
  return { text: "We couldn't check this voucher. Please try again.", refused: false };
}

/** A payment the server would not start because of the voucher (used up, ended, already used...). */
export function isVoucherRefusal(error: unknown): boolean {
  return error instanceof BackendError && error.status === 400 && /voucher/i.test(error.message);
}

/** What a quote was given for: another item, slot price or country needs a new one. */
export type VoucherContext = { item: string; priceLabel: string };

export function voucherContext(
  purchase: Purchase | null,
  countryCode: string | null,
  shownPrice: string,
): VoucherContext | null {
  const product = voucherProduct(purchase);
  if (!product) return null;
  return {
    item: `${product.productType}:${product.productId}:${countryCode ?? ''}`,
    priceLabel: shownPrice,
  };
}

export type VoucherState = {
  text: string;
  /** The check being waited for. Any change to the box drops it, so its answer is ignored. */
  checking: { id: number; context: VoucherContext } | null;
  applied: { quote: VoucherQuote; context: VoucherContext } | null;
  problem: { text: string; code: string; refused: boolean } | null;
};

export const NO_VOUCHER: VoucherState = { text: '', checking: null, applied: null, problem: null };

export type VoucherAction =
  | { type: 'typed'; text: string }
  | { type: 'checking'; id: number; context: VoucherContext }
  | { type: 'accepted'; id: number; quote: VoucherQuote }
  | { type: 'failed'; id: number; text: string; refused: boolean }
  | { type: 'invalid' }
  | { type: 'applyFirst' }
  | { type: 'reset' };

export function voucherReducer(state: VoucherState, action: VoucherAction): VoucherState {
  switch (action.type) {
    case 'typed':
      return { ...NO_VOUCHER, text: action.text };
    case 'checking':
      return {
        ...state,
        applied: null,
        problem: null,
        checking: { id: action.id, context: action.context },
      };
    case 'accepted':
      if (state.checking?.id !== action.id) return state;
      return {
        // Kept in the box: if the price changes under it, one tap applies it again.
        text: action.quote.code,
        checking: null,
        applied: { quote: action.quote, context: state.checking.context },
        problem: null,
      };
    case 'failed':
      if (state.checking?.id !== action.id) return state;
      return {
        ...state,
        checking: null,
        problem: {
          text: action.text,
          code: normalizeVoucherCode(state.text),
          refused: action.refused,
        },
      };
    case 'invalid':
      return withProblem(state, INVALID_CODE_TEXT, true);
    case 'applyFirst':
      return withProblem(state, APPLY_FIRST_TEXT, false);
    case 'reset':
      return NO_VOUCHER;
  }
}

function withProblem(state: VoucherState, text: string, refused: boolean): VoucherState {
  return {
    ...state,
    checking: null,
    applied: null,
    problem: { text, code: normalizeVoucherCode(state.text), refused },
  };
}

/** The voucher that counts right now: only while it was priced for what is on the screen. */
export function liveQuote(
  state: VoucherState,
  context: VoucherContext | null,
): VoucherQuote | null {
  const { applied } = state;
  if (!applied || !context || applied.context.item !== context.item) return null;
  const samePrice =
    applied.context.priceLabel === context.priceLabel ||
    // The screen caught up with the price the server already used.
    quoteLabels(applied.quote).price === context.priceLabel;
  return samePrice ? applied.quote : null;
}

/** A code sits in the box without counting: paying now would charge the full price unnoticed. */
export function hasUnappliedCode(state: VoucherState, context: VoucherContext | null): boolean {
  const code = normalizeVoucherCode(state.text);
  if (!context || !code || liveQuote(state, context)) return false;
  return !(state.problem?.refused && state.problem.code === code);
}

export function voucherProblemText(
  state: VoucherState,
  context: VoucherContext | null,
): string | null {
  if (state.problem) return state.problem.text;
  return state.applied && !liveQuote(state, context) ? PRICE_CHANGED_TEXT : null;
}
