'use client';

import { useReducer, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { useBackendClient } from '@/hooks/use-backend-client';
import type { Purchase } from '@/lib/payments/checkout';
import {
  NO_VOUCHER,
  VOUCHER_CHECK_PATH,
  hasUnappliedCode,
  isVoucherCode,
  liveQuote,
  normalizeVoucherCode,
  quoteLabels,
  readVoucherQuote,
  voucherCheckProblem,
  voucherContext,
  voucherProblemText,
  voucherProduct,
  voucherReducer,
} from '@/lib/payments/voucher';

/** The voucher box of one checkout. `available` is false for purchases that take no voucher. */
export function useVoucher(
  purchase: Purchase | null,
  countryCode: string | null,
  shownPrice: string,
) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(voucherReducer, NO_VOUCHER);
  const lastCheck = useRef(0);
  const context = voucherContext(purchase, countryCode, shownPrice);

  const apply = async () => {
    const product = voucherProduct(purchase);
    const code = normalizeVoucherCode(state.text);
    if (!context || !product || !code || state.checking) return;
    if (!isVoucherCode(code)) {
      dispatch({ type: 'invalid' });
      return;
    }
    const id = ++lastCheck.current;
    dispatch({ type: 'checking', id, context });
    try {
      const quote = readVoucherQuote(
        await backend.bare.post(VOUCHER_CHECK_PATH, {
          code,
          ...product,
          ...(countryCode ? { countryCode } : {}),
        }),
      );
      dispatch({ type: 'accepted', id, quote });
      // The server's price moved since this page loaded: refresh what the screen shows without the voucher.
      if (quoteLabels(quote).price !== context.priceLabel) {
        void queryClient.invalidateQueries({ queryKey: ['booking', 'packages'] });
        void queryClient.invalidateQueries({ queryKey: ['booking', 'plans'] });
      }
    } catch (error) {
      dispatch({ type: 'failed', id, ...voucherCheckProblem(error) });
    }
  };

  return {
    available: context !== null,
    text: state.text,
    checking: state.checking !== null,
    /** The applied voucher, priced for what is on the screen. */
    quote: liveQuote(state, context),
    problem: voucherProblemText(state, context),
    /** A typed code that isn't applied: the buyer decides about it before paying. */
    unapplied: hasUnappliedCode(state, context),
    type: (text: string) => dispatch({ type: 'typed', text }),
    apply,
    askToApply: () => dispatch({ type: 'applyFirst' }),
    reset: () => dispatch({ type: 'reset' }),
  };
}
