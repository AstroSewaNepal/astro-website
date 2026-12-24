'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2, X } from 'lucide-react';
import clsx from 'clsx';

import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { useVoucher } from '@/hooks/use-voucher';
import { BackendError } from '@/lib/backend/client';
import {
  type Gateway,
  type Purchase,
  type PurchaseStatus,
  localGatewaysTake,
  purchaseAstrologerId,
  purchaseRoomId,
  readStarted,
  startRequest,
} from '@/lib/payments/checkout';
import { noteOutsideTrip } from '@/lib/navigation/outside-trip';
import { rememberPayment } from '@/lib/payments/pending';
import { type VoucherQuote, isVoucherRefusal, quoteLabels } from '@/lib/payments/voucher';
import { FonepayPanel } from './fonepay-panel';
import { VoucherBox, VoucherBreakdown } from './voucher-box';

/**
 * The app's PaymentOptionsModal: Local Payment (eSewa, Fonepay), Global Payment (card, when the server has cards
 * on), then "Proceed to pay". eSewa and cards leave for the gateway's page in this tab and come back to
 * /payment/return; Fonepay shows its QR here. Pop-ups and iframes are out: browsers block a tab opened after the
 * request, and gateways refuse to be framed.
 * Packages and plans also take a voucher code; one that brings the price to 0 replaces the gateways with "Get it
 * free".
 */
export function CheckoutSheet({
  purchase,
  title,
  priceLabel,
  currency,
  backHref,
  onClose,
  onBack,
  note,
  summary,
  onFonepaySettled,
}: {
  /** null = closed */
  purchase: Purchase | null;
  /** What is bought, for the return page: "Rose", "3 Months plan" */
  title: string;
  priceLabel: string;
  currency: string | null;
  /** Where "Try again" goes after a failed payment */
  backHref: string;
  onClose: () => void;
  /** A back arrow in the header (a step before this one, like the live call type). */
  onBack?: () => void;
  /** A line under the price, before the gateways. */
  note?: string;
  /**
   * What is bought as the app's summary card (label on the left, value on the right) in place of the one-line
   * title and price: the live call's Call type / Duration / Amount.
   */
  summary?: { label: string; value: string }[];
  /**
   * The payment settled in this sheet (Fonepay's QR, Test pay): the caller shows the verdict itself and the buyer
   * stays on this page (a live stream keeps playing). Without it the buyer goes to the return page.
   */
  onFonepaySettled?: (pidx: string, status: PurchaseStatus) => void;
}) {
  const backend = useBackendClient();
  const router = useRouter();
  const { countryCode } = useBuyerCountry();
  const [choice, setChoice] = useState<Gateway | null>(null);
  const [qr, setQr] = useState<{
    pidx: string;
    qrMessage: string;
    websocketUrl: string | null;
  } | null>(null);
  const [leaving, setLeaving] = useState(false);

  const cards = useQuery({
    queryKey: ['payments', 'card-availability'],
    queryFn: () =>
      backend.bare.get<{ enabled?: boolean }>('/subscription/payments/hbl/availability'),
    staleTime: 5 * 60 * 1000,
    enabled: purchase !== null,
  });
  const cardOn = cards.data?.enabled === true;
  // Test pay: only on a server that has it switched on (never production).
  const testPayOffer = useQuery({
    queryKey: ['payments', 'test-pay-availability'],
    // Not `bare`: unlike the card route, this one answers in the usual { data } envelope.
    queryFn: () => backend.get<{ enabled?: boolean }>('/live/payments/test-pay/availability'),
    staleTime: 5 * 60 * 1000,
    retry: false,
    enabled: purchase !== null,
  });
  const testPayOn = testPayOffer.data?.enabled === true;
  const localOk = localGatewaysTake(currency);

  const voucher = useVoucher(purchase, countryCode, priceLabel);
  const { quote } = voucher;
  const free = quote?.isFree === true;
  const voucherInput = useRef<HTMLInputElement>(null);
  const voucherRemove = useRef<HTMLButtonElement>(null);
  // Applying takes the box away: keyboard and screen reader users go on from the voucher line.
  useEffect(() => {
    const at = document.activeElement;
    if (quote && (!at || at === document.body || at.getAttribute('role') === 'dialog'))
      voucherRemove.current?.focus();
  }, [quote]);

  // Set at the tap itself: a second tap can come before the button is drawn as busy.
  const starting = useRef(false);
  const start = useMutation({
    mutationFn: async ({
      gateway,
      applied,
    }: {
      gateway: Gateway;
      applied: VoucherQuote | null;
    }) => {
      const { path, body } = startRequest(purchase!, gateway, countryCode, applied?.code);
      return { gateway, started: readStarted(gateway, await backend.bare.post(path, body)) };
    },
    onError: (error, { applied }) => {
      // Back to the full price, which waits for a new tap.
      if (applied && isVoucherRefusal(error)) voucher.reset();
    },
    onSettled: () => {
      starting.current = false;
    },
    onSuccess: ({ gateway, started }) => {
      rememberPayment({
        pidx: started.pidx,
        gateway,
        kind: purchase!.kind,
        astrologerId: purchaseAstrologerId(purchase!),
        title,
        backHref,
        startedAt: Date.now(),
        ...(purchaseRoomId(purchase!) ? { roomId: purchaseRoomId(purchase!) } : {}),
      });
      if ('redirect' in started) {
        // Same tab: the gateway sends the browser back to /payment/return, and Back from there skips its pages.
        setLeaving(true);
        noteOutsideTrip('payment');
        window.location.assign(started.redirect);
      } else if ('paid' in started) {
        // Test pay, or free with a voucher: paid and delivered in one step.
        if (onFonepaySettled) {
          setChoice(null);
          onFonepaySettled(started.pidx, started.paid);
          return;
        }
        // Stays busy until the return page is up, so a second press can't pay twice.
        setLeaving(true);
        router.push(`/payment/return?type=${gateway}&pidx=${encodeURIComponent(started.pidx)}`);
      } else {
        setQr(started);
      }
    },
  });

  // Back from the gateway can restore this page as it was (back/forward cache): not leaving any more.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaving(false);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  const busy = start.isPending || leaving;
  const close = () => {
    if (busy) return;
    // A fresh sheet next time it opens.
    setChoice(null);
    setQr(null);
    start.reset();
    voucher.reset();
    onClose();
  };
  const pay = (gateway: Gateway) => {
    if (busy || starting.current || voucher.checking) return;
    if (voucher.unapplied) {
      voucher.askToApply();
      voucherInput.current?.focus();
      return;
    }
    starting.current = true;
    start.mutate({ gateway, applied: quote });
  };
  const voucherRefused =
    start.isError && !!start.variables.applied && isVoucherRefusal(start.error);

  return (
    <DialogPrimitive.Root open={purchase !== null} onOpenChange={open => !open && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/45" />
        <DialogPrimitive.Content
          aria-describedby="checkout-price"
          className="fixed inset-x-0 bottom-0 z-[91] flex max-h-[92dvh] flex-col rounded-t-[24px] bg-[#F8F3DF] px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] font-app shadow-xl outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[440px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[24px]"
        >
          <div className="flex items-center justify-between">
            {onBack && !qr ? (
              <button
                type="button"
                onClick={onBack}
                disabled={busy}
                aria-label="Back"
                className="flex h-6 w-6 items-center justify-center text-primary disabled:opacity-50"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            ) : (
              <span className="w-6" />
            )}
            {/* The app's sheet title: 16/22 semibold maroon. */}
            <DialogPrimitive.Title className="text-[16px] font-semibold leading-[22px] text-app-primary-800">
              {qr ? 'Pay with Fonepay' : 'Payment Options'}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close"
              disabled={busy}
              className="flex h-6 w-6 items-center justify-center text-primary disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>
          {summary && !qr ? (
            // The app's summary card: white, 14px padding, rows 10px apart.
            <dl
              id="checkout-price"
              className="mt-3 flex flex-col gap-2.5 rounded-[8px] border border-[#E5E5E5] bg-white p-3.5"
            >
              {summary.map(row => (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <dt className="text-[12px] leading-4 text-[#6d6d6d]">{row.label}</dt>
                  <dd className="text-[14px] font-medium leading-5 text-app-primary-800">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : quote && !qr ? (
            <VoucherBreakdown
              id="checkout-price"
              title={title}
              quote={quote}
              disabled={busy}
              removeRef={voucherRemove}
              onRemove={byKeyboard => {
                voucher.reset();
                start.reset();
                // Not for taps: it would open the phone's keyboard.
                if (byKeyboard) requestAnimationFrame(() => voucherInput.current?.focus());
              }}
            />
          ) : (
            <p id="checkout-price" className="mt-1 text-center text-[15px] text-[#4a4a4a]">
              {title} ·{' '}
              <b className="text-primary">{quote ? quoteLabels(quote).total : priceLabel}</b>
            </p>
          )}
          {voucher.available ? (
            <p role="status" className="sr-only">
              {quote
                ? `Voucher ${quote.code} applied. New total ${quoteLabels(quote).total}.`
                : voucher.checking
                  ? 'Checking the voucher'
                  : ''}
            </p>
          ) : null}

          {note && !qr ? (
            <p
              className={clsx(
                'text-[#6d6d6d]',
                summary ? 'mt-4 text-[12px] leading-5' : 'mt-2 text-center text-[14px]',
              )}
            >
              {note}
            </p>
          ) : null}

          {qr ? (
            <FonepayPanel
              payment={qr}
              onSettled={status => {
                if (onFonepaySettled) {
                  setChoice(null);
                  setQr(null);
                  start.reset();
                  onFonepaySettled(qr.pidx, status);
                  return;
                }
                router.push(`/payment/return?type=fonepay&pidx=${encodeURIComponent(qr.pidx)}`);
              }}
            />
          ) : (
            <div className="mt-4 flex min-h-0 flex-col gap-4 overflow-y-auto">
              {voucher.available && !quote ? (
                <VoucherBox
                  text={voucher.text}
                  checking={voucher.checking}
                  problem={voucher.problem}
                  disabled={busy}
                  inputRef={voucherInput}
                  onType={next => {
                    voucher.type(next);
                    if (start.isError) start.reset();
                  }}
                  onApply={() => {
                    if (start.isError) start.reset();
                    void voucher.apply();
                  }}
                />
              ) : null}

              {free ? (
                <p className="text-center text-[14px] leading-5 text-app-neutral-600">
                  Your voucher covers the full price, so there is nothing to pay.
                </p>
              ) : null}

              {/* The app's method tiles: white, 8px corners, 132 x 80 with the logo over the name; section labels in
                  16px medium. */}
              {free ? null : (
                <section className="flex flex-col gap-2.5">
                  <h2 className={SECTION_LABEL}>Local Payment</h2>
                  {!localOk ? (
                    <p className="text-[14px] text-[#6d6d6d]">
                      {cardOn
                        ? `eSewa and Fonepay only accept NPR. This price is in ${currency}, so please pay by card.`
                        : `eSewa and Fonepay only accept NPR, and this price is in ${currency}. Payment in ${currency} isn't available yet.`}
                    </p>
                  ) : null}
                  <div className="flex gap-2">
                    <Tile
                      selected={choice === 'esewa'}
                      disabled={!localOk || busy}
                      onClick={() => setChoice('esewa')}
                      label="eSewa"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- static logo */}
                      <img src="/images/payments/esewa.webp" alt="" width={32} height={32} />
                    </Tile>
                    <Tile
                      selected={choice === 'fonepay'}
                      disabled={!localOk || busy}
                      onClick={() => setChoice('fonepay')}
                      label="Fonepay"
                    >
                      <span aria-hidden className="text-[16px] font-semibold leading-[22px]">
                        <span className="text-[#0a0d12]">fone</span>
                        <span className="text-[#ce2027]">pay</span>
                      </span>
                    </Tile>
                  </div>
                </section>
              )}

              {cardOn && !free ? (
                <section className="flex flex-col gap-2.5">
                  <h2 className={SECTION_LABEL}>Global Payment</h2>
                  <button
                    type="button"
                    aria-pressed={choice === 'card'}
                    disabled={busy}
                    onClick={() => setChoice('card')}
                    className={clsx(
                      'flex h-20 w-full flex-col justify-center gap-2 rounded-[8px] border bg-white px-4 text-left',
                      choice === 'card' ? 'border-2 border-[#BE7B71]' : 'border-app-primary-800',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-raleway text-[16px] font-semibold leading-[22px] text-app-primary-800">
                        Credit / Debit Card
                      </span>
                      <span
                        className="flex items-center gap-2"
                        aria-label="Visa, Mastercard, Amex, UnionPay"
                      >
                        {/* eslint-disable @next/next/no-img-element -- static logos */}
                        <img src="/images/payments/card-visa.svg" alt="" width={40} height={13} />
                        <img
                          src="/images/payments/card-mastercard.svg"
                          alt=""
                          width={26}
                          height={16}
                        />
                        <img src="/images/payments/card-amex.svg" alt="" width={18} height={18} />
                        <img
                          src="/images/payments/card-unionpay.svg"
                          alt=""
                          width={26}
                          height={16}
                        />
                        {/* eslint-enable @next/next/no-img-element */}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 text-[12px] text-[#6d6d6d]">
                      Secured by
                      {/* eslint-disable-next-line @next/next/no-img-element -- static logo */}
                      <img
                        src="/images/payments/hbl-logo.webp"
                        alt="Himalayan Bank"
                        width={80}
                        height={16}
                        className="h-4 w-auto"
                      />
                    </span>
                  </button>
                </section>
              ) : null}

              {testPayOn && !free ? (
                <section className="flex flex-col gap-2.5">
                  <h2 className={SECTION_LABEL}>Test Payment</h2>
                  <button
                    type="button"
                    aria-pressed={choice === 'test'}
                    disabled={busy}
                    onClick={() => setChoice('test')}
                    className={clsx(
                      'flex w-full flex-col gap-1 rounded-[8px] border bg-white px-4 py-3 text-left',
                      choice === 'test' ? 'border-2 border-[#BE7B71]' : 'border-app-primary-800',
                    )}
                  >
                    <span className="text-[16px] font-semibold leading-[22px] text-app-primary-800">
                      Test pay
                    </span>
                    <span className="text-[12px] text-[#6d6d6d]">
                      For testing only: no money is taken.
                    </span>
                  </button>
                </section>
              ) : null}

              {start.isError ? (
                <p
                  role="alert"
                  className="rounded-xl bg-[#fdecea] px-3 py-2 text-[14px] text-[#4a1a1a]"
                >
                  {start.variables.gateway === 'voucher' && !isRefused(start.error)
                    ? "We couldn't confirm this. Please check My Consultations before you try again."
                    : start.error.message || 'Could not start the payment. Please try again.'}
                  {voucherRefused ? (
                    <span className="mt-1 block">
                      The voucher was removed and nothing was charged. The full price is{' '}
                      <b>{priceLabel}</b>.
                    </span>
                  ) : null}
                </p>
              ) : null}

              <button
                type="button"
                disabled={
                  busy ||
                  (!free &&
                    (!choice ||
                      voucher.checking ||
                      (choice !== 'card' && choice !== 'test' && !localOk)))
                }
                onClick={() => {
                  if (free) pay('voucher');
                  else if (choice) pay(choice);
                }}
                // The app's large button: 58px, Raleway 20/26, light maroon while it can't be pressed.
                className="flex h-[58px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-app-primary-800 font-raleway text-[20px] font-medium leading-[26px] text-app-secondary disabled:bg-app-primary-400"
              >
                {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
                {free
                  ? busy
                    ? 'One moment...'
                    : 'Get it free'
                  : leaving
                    ? 'Opening the payment page...'
                    : 'Proceed to pay'}
              </button>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** The server said no, so nothing was recorded; any other failure leaves that open. */
const isRefused = (error: Error) => error instanceof BackendError && error.status < 500;

const SECTION_LABEL = 'text-[16px] font-medium leading-5 text-app-primary-800';

function Tile({
  selected,
  disabled,
  onClick,
  label,
  children,
}: {
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        'flex h-20 w-[132px] max-w-[calc(50%-4px)] flex-col items-center justify-center gap-1 rounded-[8px] border bg-white',
        selected && !disabled ? 'border-2 border-[#BE7B71]' : 'border-app-primary-800',
        disabled && 'opacity-40',
      )}
    >
      {children}
      <span className="text-[16px] font-semibold leading-[22px] text-app-primary-800">{label}</span>
    </button>
  );
}
