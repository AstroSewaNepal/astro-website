'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2, X } from 'lucide-react';
import clsx from 'clsx';

import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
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
import { FonepayPanel } from './fonepay-panel';

/**
 * The app's PaymentOptionsModal: Local Payment (eSewa, Fonepay), Global Payment (card, when the server has cards
 * on), then "Proceed to pay". eSewa and cards leave for the gateway's page in this tab and come back to
 * /payment/return; Fonepay shows its QR here. Pop-ups and iframes are out: browsers block a tab opened after the
 * request, and gateways refuse to be framed.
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
   * The Fonepay QR settled: the caller shows the verdict itself and the buyer stays on this page (a live stream
   * keeps playing). Without it the buyer goes to the return page.
   */
  onFonepaySettled?: (pidx: string, status: PurchaseStatus) => void;
}) {
  const backend = useBackendClient();
  const router = useRouter();
  const { countryCode } = useBuyerCountry();
  // 'test': the test server's stand-in payment (no gateway, no money), offered only where the server has it on.
  const [choice, setChoice] = useState<Gateway | 'test' | null>(null);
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
  // Test pay exists for live calls only, and only on a server that has it switched on (never production).
  const testPayFor = purchase?.kind === 'live-call' ? purchase : null;
  const testPayOffer = useQuery({
    queryKey: ['payments', 'test-pay-availability'],
    queryFn: () => backend.bare.get<{ enabled?: boolean }>('/live/payments/test-pay/availability'),
    staleTime: 5 * 60 * 1000,
    retry: false,
    enabled: testPayFor !== null,
  });
  const testPayOn = testPayFor !== null && testPayOffer.data?.enabled === true;
  const localOk = localGatewaysTake(currency);

  const start = useMutation({
    mutationFn: async (gateway: Gateway) => {
      const { path, body } = startRequest(purchase!, gateway, countryCode);
      return { gateway, started: readStarted(gateway, await backend.bare.post(path, body)) };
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

  // Test pay: the server records the slot as paid and seats the caller in one step, so it ends like a settled
  // Fonepay payment (the stream keeps playing).
  const testPay = useMutation({
    mutationFn: () =>
      // The same body as the gateways' (the room, call type and the price shown).
      backend.bare.post<{ pidx: string; position: number; queueId: string }>(
        '/live/payments/test-pay/initiate',
        startRequest(purchase!, 'esewa', countryCode).body,
      ),
    onSuccess: seat => {
      onFonepaySettled?.(seat.pidx, {
        status: 'Completed',
        purpose: 'live-call',
        fulfilment: {
          status: 'done',
          resultId: seat.queueId,
          reference: String(seat.position),
          message: null,
        },
        failureReason: null,
      });
    },
  });

  const busy = start.isPending || leaving || testPay.isPending;
  const close = () => {
    if (busy) return;
    // A fresh sheet next time it opens.
    setChoice(null);
    setQr(null);
    start.reset();
    testPay.reset();
    onClose();
  };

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
            <DialogPrimitive.Title className="font-raleway text-[22px] font-semibold text-primary">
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
          <p id="checkout-price" className="mt-1 text-center text-[15px] text-[#4a4a4a]">
            {title} · <b className="text-primary">{priceLabel}</b>
          </p>

          {note && !qr ? (
            <p className="mt-2 text-center text-[14px] text-[#6d6d6d]">{note}</p>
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
              <section className="flex flex-col gap-2.5">
                <h2 className="font-raleway text-[18px] font-semibold text-primary">
                  Local Payment
                </h2>
                {!localOk ? (
                  <p className="text-[14px] text-[#6d6d6d]">
                    {cardOn
                      ? `eSewa and Fonepay only accept NPR. This price is in ${currency}, so please pay by card.`
                      : `eSewa and Fonepay only accept NPR, and this price is in ${currency}. Payment in ${currency} isn't available yet.`}
                  </p>
                ) : null}
                <div className="grid grid-cols-2 gap-3">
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
                    <span aria-hidden className="text-[18px] font-semibold">
                      <span className="text-[#0a0d12]">fone</span>
                      <span className="text-[#ce2027]">pay</span>
                    </span>
                  </Tile>
                </div>
              </section>

              {cardOn ? (
                <section className="flex flex-col gap-2.5">
                  <h2 className="font-raleway text-[18px] font-semibold text-primary">
                    Global Payment
                  </h2>
                  <button
                    type="button"
                    aria-pressed={choice === 'card'}
                    disabled={busy}
                    onClick={() => setChoice('card')}
                    className={clsx(
                      'flex w-full flex-col gap-2 rounded-lg border px-4 py-3 text-left',
                      choice === 'card' ? 'border-2 border-[#BE7B71]' : 'border-primary',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-raleway text-[16px] font-semibold text-[#1C1C1C]">
                        Credit / Debit Card
                      </span>
                      <span
                        className="flex items-center gap-1.5"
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

              {testPayOn ? (
                <section className="flex flex-col gap-2.5">
                  <h2 className="font-raleway text-[18px] font-semibold text-primary">
                    Test Payment
                  </h2>
                  <button
                    type="button"
                    aria-pressed={choice === 'test'}
                    disabled={busy}
                    onClick={() => setChoice('test')}
                    className={clsx(
                      'flex w-full flex-col gap-1 rounded-lg border px-4 py-3 text-left',
                      choice === 'test' ? 'border-2 border-[#BE7B71]' : 'border-primary',
                    )}
                  >
                    <span className="font-raleway text-[16px] font-semibold text-[#1C1C1C]">
                      Test pay
                    </span>
                    <span className="text-[12px] text-[#6d6d6d]">
                      For testing only: no money is taken.
                    </span>
                  </button>
                </section>
              ) : null}

              {start.isError || testPay.isError ? (
                <p
                  role="alert"
                  className="rounded-xl bg-[#fdecea] px-3 py-2 text-[14px] text-[#4a1a1a]"
                >
                  {(start.error ?? testPay.error)?.message ||
                    'Could not start the payment. Please try again.'}
                </p>
              ) : null}

              <button
                type="button"
                disabled={!choice || busy || (choice !== 'card' && choice !== 'test' && !localOk)}
                onClick={() => {
                  if (choice === 'test') testPay.mutate();
                  else if (choice) start.mutate(choice);
                }}
                className="flex h-[52px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-primary text-[17px] text-white disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
                {leaving ? 'Opening the payment page...' : 'Proceed to pay'}
              </button>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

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
        'flex h-[72px] items-center justify-center gap-2 rounded-lg border',
        selected && !disabled ? 'border-2 border-[#BE7B71]' : 'border-primary',
        disabled && 'opacity-40',
      )}
    >
      {children}
      {label === 'eSewa' ? (
        <span className="font-raleway text-[16px] font-semibold text-[#1C1C1C]">eSewa</span>
      ) : null}
    </button>
  );
}
