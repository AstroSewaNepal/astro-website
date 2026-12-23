'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Clock,
  Globe,
  HandCoins,
  House,
  Loader2,
  MapPin,
  Minus,
  Phone,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import clsx from 'clsx';

import { CheckoutSheet } from '@/components/payments/checkout-sheet';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { useRemedyCart } from '@/hooks/use-remedy-cart';
import {
  DEFAULT_DIAL_CODE,
  ME_QUERY_KEY,
  joinPhone,
  splitPhone,
  type MeResponse,
} from '@/lib/account/profile';
import type { Purchase } from '@/lib/payments/checkout';
import {
  CART_QUERY_KEY,
  ZONE_OPTIONS,
  cartItems,
  cartTotals,
  checkoutDetails,
  checkoutErrors,
  groupByDelivery,
  hasPlatformItem,
  itemCurrency,
  physicalBlocked,
  physicalZone,
  removedBySeller,
  stockProblem,
  unitPrice,
  type AttributionOption,
  type Cart,
  type CartItem,
  type CheckoutErrors,
  type CheckoutForm,
  type DeliveryZone,
} from '@/lib/remedies/cart';
import { REMEDIES_PATH, moneyLabel, remedyPath } from '@/lib/remedies/catalogue';

import { AttributionPicker } from './attribution-picker';
import { DesignBack } from './remedy-design-header';
import { EmptyState } from '@/components/shared/empty-state';
import { DialCodeSelect } from '@/components/ui/dial-code-select';
import { DesignError, DesignLoading } from '@/components/remedies/remedy-states';

// The Remedies design's cart (boss's Figma "Cart1" and "Cart (Form Error)", 2026-12-18).
const section =
  'rounded-[16px] border border-[#7F7F7F] bg-[#FFFAE6] p-3 shadow-[2px_2px_8px_rgba(0,0,0,0.25)]';
const label =
  'mb-0.5 block font-raleway text-[12px] font-semibold leading-[14px] text-app-primary-800';
// Date and time: the browser's own picker button is stretched over the whole field and made see-through, so the
// design's icon on the left is the only one, and a tap anywhere opens the picker.
const picker =
  'relative [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0';
const input =
  'h-full min-w-0 flex-1 bg-transparent font-raleway text-[14px] leading-4 text-[#333333] outline-none placeholder:text-[#7F7F7F]';

const errorText = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Please try again.';

/** Today as YYYY-MM-DD in the buyer's time zone (the earliest onsite date). */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * The app's Cart screen, which is also its checkout: items with quantities, delivery details per delivery type,
 * contact phone, "recommended by", the order summary and Pay. The server prices the cart and places the order once
 * paid. Phones: the app's stacked sections with Pay at the bottom. Desktop: details on the left, summary on the right.
 */
export function RemedyCart() {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const { countryCode } = useBuyerCountry();
  const { cart, items, setQuantity, remove } = useRemedyCart();
  const groups = useMemo(() => groupByDelivery(items), [items]);
  const totals = useMemo(() => cartTotals(items), [items]);
  const blocked = totals.mixedCurrency || physicalBlocked(groups, totals);

  const me = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => backend.get<MeResponse>('/users/me'),
  });
  const [form, setForm] = useState<CheckoutForm>({
    shippingAddress: '',
    onsiteAddress: '',
    onsiteDate: '',
    onsiteTime: '',
    countryCode: DEFAULT_DIAL_CODE,
    phone: '',
  });
  // Pre-fill the phone once the profile arrives (the app's contact info).
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current || !me.data) return;
    filled.current = true;
    const saved = splitPhone(me.data.user.phoneNumber);
    setForm(f => ({ ...f, countryCode: saved.dialCode, phone: saved.phone }));
  }, [me.data]);
  const set = (key: keyof CheckoutForm) => (value: string) =>
    setForm(f => ({ ...f, [key]: value }));

  const [tried, setTried] = useState(false);
  const errors: CheckoutErrors = tried ? checkoutErrors(form, groups) : {};
  const [attribution, setAttribution] = useState<AttributionOption | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [purchase, setPurchase] = useState<Purchase | null>(null);

  // A changed zone re-prices the physical lines: the server sets the charge when an item is added, so each line
  // goes out and back in with the new zone (the app does the same).
  const [changingZone, setChangingZone] = useState(false);
  const changeZone = async (zone: DeliveryZone) => {
    if (zone === physicalZone(groups) || changingZone) return;
    setChangingZone(true);
    setNotice(null);
    try {
      // Re-adding a line that's over its stock would be refused, and the line lost: check the latest first.
      const fresh = await backend.get<Cart>('/cart');
      queryClient.setQueryData(CART_QUERY_KEY, fresh);
      const problem = stockProblem(cartItems(fresh));
      if (problem) {
        setNotice(problem);
        return;
      }
      let latest: Cart | null = null;
      for (const item of groupByDelivery(cartItems(fresh)).physical) {
        await backend.delete<Cart>(`/cart/items/${encodeURIComponent(item.id)}`);
        latest = await backend.post<Cart>('/cart/items', {
          remedyId: item.remedyId,
          quantity: item.quantity,
          deliveryZone: zone,
          ...(countryCode ? { countryCode } : {}),
        });
      }
      if (latest) queryClient.setQueryData(CART_QUERY_KEY, latest);
    } catch (error) {
      setNotice(errorText(error));
      void cart.refetch();
    } finally {
      setChangingZone(false);
    }
  };

  // A Pay that stops on a problem shows where (boss, 2026-12-18: with a long cart the errors were off screen and Pay
  // looked dead): the page scrolls to the first field with an error, and puts the cursor in it when it's typed in.
  const [jumpToError, setJumpToError] = useState(0);
  useEffect(() => {
    if (!jumpToError) return;
    const frame = requestAnimationFrame(() => {
      const error = document.querySelector<HTMLElement>('[data-field-error]');
      const block = error?.parentElement;
      const field =
        block?.querySelector<HTMLElement>('input:not([type=hidden]), textarea') ??
        block?.querySelector<HTMLElement>('button[aria-haspopup]');
      (field ?? error)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const typed =
        field instanceof HTMLTextAreaElement ||
        (field instanceof HTMLInputElement && ['text', 'tel', 'email', ''].includes(field.type));
      if (typed) field.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [jumpToError]);
  // A problem from the server (a removed product...) shows by the order summary: bring it into view too.
  const noticeRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [notice]);

  const pay = async () => {
    setTried(true);
    setNotice(null);
    if (Object.keys(checkoutErrors(form, groups)).length) {
      setJumpToError(n => n + 1);
      return;
    }
    setPreparing(true);
    try {
      // The phone is saved to the profile when it changed, as the app does before paying.
      const saved = me.data ? splitPhone(me.data.user.phoneNumber) : null;
      if (me.data && (saved?.phone !== form.phone || saved?.dialCode !== form.countryCode)) {
        const body = new FormData();
        body.append('fullName', me.data.user.fullName ?? '');
        body.append('phoneNumber', joinPhone(form.countryCode, form.phone));
        await backend.put('/users/me', body);
        void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
      }
      // The seller may have changed or removed a product since the cart loaded: check before paying.
      const before = items;
      const fresh = await backend.get<Cart>('/cart');
      queryClient.setQueryData(CART_QUERY_KEY, fresh);
      const now = Array.isArray(fresh?.items) ? fresh.items : [];
      if (now.length === 0) {
        setNotice(
          'Your cart is now empty. The seller removed these products. Please choose other remedies.',
        );
        return;
      }
      if (removedBySeller(before, now).length) {
        setNotice(
          'The seller has just removed a product from your cart. Please review your cart before paying.',
        );
        return;
      }
      const problem = stockProblem(now);
      if (problem) {
        setNotice(problem);
        return;
      }
      setPurchase({
        kind: 'remedy',
        details: checkoutDetails(form, groupByDelivery(now), attribution?.consultationId ?? null),
      });
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setPreparing(false);
    }
  };

  if (cart.isPending) {
    return (
      <CartFrame>
        <DesignLoading />
      </CartFrame>
    );
  }
  if (cart.isError) {
    return (
      <CartFrame>
        <DesignError onRetry={() => void cart.refetch()} />
      </CartFrame>
    );
  }
  if (items.length === 0) {
    return (
      <CartFrame>
        <EmptyState title="Your Cart is Empty" description="Add some remedies to get started.">
          <Link
            href={REMEDIES_PATH}
            className="rounded-full bg-primary px-6 py-2.5 text-[16px] text-white"
          >
            Browse Remedies
          </Link>
        </EmptyState>
      </CartFrame>
    );
  }

  const zone = physicalZone(groups);
  const totalLabel = moneyLabel(totals.currency, totals.total);
  const payButton = (
    <button
      type="button"
      onClick={() => void pay()}
      disabled={preparing || changingZone || blocked}
      className="flex h-[51px] w-full items-center justify-center gap-2 rounded-[8px] bg-app-primary-800 text-[20px] font-semibold leading-[27px] text-[#FFFAE6] disabled:opacity-60"
    >
      {preparing ? (
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      ) : (
        <HandCoins className="h-6 w-6" strokeWidth={2} aria-hidden />
      )}
      Pay {totalLabel}
    </button>
  );
  const noCharge = <Chip>No delivery charges</Chip>;

  return (
    <CartFrame>
      <div className="grid grid-cols-1 items-start gap-4 max-lg:mx-1 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <section className={section}>
            <h2 className="sr-only">Items</h2>
            <ul className="flex flex-col">
              {items.map(item => (
                <CartRow
                  key={item.id}
                  item={item}
                  busy={
                    changingZone ||
                    (setQuantity.isPending && setQuantity.variables?.itemId === item.id) ||
                    (remove.isPending && remove.variables === item.id)
                  }
                  onQuantity={quantity =>
                    quantity < 1
                      ? remove.mutate(item.id, { onError: e => setNotice(errorText(e)) })
                      : setQuantity.mutate(
                          { itemId: item.id, quantity },
                          { onError: e => setNotice(errorText(e)) },
                        )
                  }
                  onRemove={() => remove.mutate(item.id, { onError: e => setNotice(errorText(e)) })}
                />
              ))}
            </ul>
          </section>

          <section className={clsx(section, 'flex flex-col gap-2.5')}>
            <SectionTitle icon={Truck}>Delivery Details</SectionTitle>

            {groups.online.length ? (
              <DeliveryCard
                icon={Globe}
                title="Online Delivery"
                text="We will send you the link to perform the puja online."
                chip={noCharge}
              />
            ) : null}

            {groups.onsite.length ? (
              <DeliveryCard
                icon={House}
                title="Onsite Delivery"
                text="Our Astrologer will come to your place to perform the ritual."
                chip={noCharge}
                raised
                collapsible
                hasError={!!(errors.onsiteAddress || errors.onsiteDate || errors.onsiteTime)}
              >
                <div>
                  <label htmlFor="cart-onsite-address" className={label}>
                    Onsite Address
                  </label>
                  <FieldBox icon={MapPin} invalid={!!errors.onsiteAddress}>
                    <input
                      id="cart-onsite-address"
                      value={form.onsiteAddress}
                      onChange={e => set('onsiteAddress')(e.target.value)}
                      placeholder="Enter onsite address"
                      maxLength={300}
                      className={input}
                    />
                  </FieldBox>
                  <FieldError text={errors.onsiteAddress} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <label htmlFor="cart-onsite-date" className={label}>
                      Date
                    </label>
                    <FieldBox icon={CalendarDays} invalid={!!errors.onsiteDate}>
                      <input
                        id="cart-onsite-date"
                        type="date"
                        min={today()}
                        value={form.onsiteDate}
                        onChange={e => set('onsiteDate')(e.target.value)}
                        className={clsx(input, picker, !form.onsiteDate && 'text-[#7F7F7F]')}
                      />
                    </FieldBox>
                    <FieldError text={errors.onsiteDate} />
                  </div>
                  <div className="min-w-0">
                    <label htmlFor="cart-onsite-time" className={label}>
                      Time
                    </label>
                    <FieldBox icon={Clock} invalid={!!errors.onsiteTime}>
                      <input
                        id="cart-onsite-time"
                        type="time"
                        value={form.onsiteTime}
                        onChange={e => set('onsiteTime')(e.target.value)}
                        className={clsx(input, picker, !form.onsiteTime && 'text-[#7F7F7F]')}
                      />
                    </FieldBox>
                    <FieldError text={errors.onsiteTime} />
                  </div>
                </div>
              </DeliveryCard>
            ) : null}

            {groups.physical.length ? (
              <DeliveryCard
                icon={Truck}
                title="Physical Delivery"
                text="We will deliver the item to your doorstep."
                chip={
                  totals.delivery > 0 ? (
                    <Chip>Delivery {moneyLabel(totals.currency, totals.delivery)}</Chip>
                  ) : (
                    noCharge
                  )
                }
                raised
                collapsible
                hasError={!!errors.shippingAddress}
              >
                <fieldset disabled={changingZone} className="min-w-0">
                  <legend className={label}>Delivery Zone</legend>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {ZONE_OPTIONS.map(option => (
                      <label
                        key={option.value}
                        className="flex h-8 cursor-pointer items-center gap-2 font-raleway text-[12px] leading-[14px] text-[#7F7F7F]"
                      >
                        <input
                          type="radio"
                          name="zone"
                          checked={zone === option.value}
                          onChange={() => void changeZone(option.value)}
                          className="peer sr-only"
                        />
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-app-primary-800 bg-[#FFFCFC] after:h-2 after:w-2 after:rounded-full after:bg-app-primary-800 after:opacity-0 peer-checked:after:opacity-100 peer-focus-visible:ring-2 peer-focus-visible:ring-app-primary-800/40" />
                        {option.label}
                      </label>
                    ))}
                    {changingZone ? (
                      <Loader2
                        className="h-4 w-4 animate-spin text-primary"
                        aria-label="Updating"
                      />
                    ) : null}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="cart-address" className={label}>
                    Shipping Address
                  </label>
                  <FieldBox icon={MapPin} invalid={!!errors.shippingAddress}>
                    <input
                      id="cart-address"
                      value={form.shippingAddress}
                      onChange={e => set('shippingAddress')(e.target.value)}
                      placeholder="Enter shipping address"
                      autoComplete="street-address"
                      maxLength={500}
                      className={input}
                    />
                  </FieldBox>
                  <FieldError text={errors.shippingAddress} />
                </div>
              </DeliveryCard>
            ) : null}
          </section>

          <section className={clsx(section, 'flex flex-col gap-2.5')}>
            <div>
              <SectionTitle icon={Phone}>Contact Info</SectionTitle>
              <p className="mt-2 pl-7 font-raleway text-[12px] font-medium leading-[14px] text-[#7F7F7F]">
                Admin will call you once payment is received.
              </p>
            </div>
            <div className="mt-2.5 flex gap-2">
              <DialCodeSelect
                value={form.countryCode}
                onChange={set('countryCode')}
                className="h-[38px] w-[114px] rounded-[8px] border border-[#BE7B71] bg-[#F8F3DF] px-3 font-raleway text-[16px] font-medium leading-[19px] text-app-primary-800"
              />
              <div className="min-w-0 flex-1">
                <FieldBox invalid={!!(errors.countryCode ?? errors.phone)}>
                  <input
                    aria-label="Phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    value={form.phone}
                    onChange={e => set('phone')(e.target.value.replace(/\D/g, ''))}
                    placeholder="0000000000"
                    className={clsx(input, 'text-[16px] leading-[19px]')}
                  />
                </FieldBox>
                <FieldError text={errors.countryCode ?? errors.phone} />
              </div>
            </div>
          </section>

          {hasPlatformItem(items) ? (
            <AttributionPicker value={attribution} onChange={setAttribution} />
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
          <section className={clsx(section, 'flex flex-col gap-5')}>
            <SectionTitle icon={ClipboardList}>Order Summary</SectionTitle>
            <div className="flex flex-col gap-3 font-raleway text-[14px] font-medium leading-4">
              {items.map(item => (
                <div key={item.id} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate text-[#333333]">{item.name}</span>
                  <span className="shrink-0 text-[#7F7F7F]">x{item.quantity}</span>
                  <span className="min-w-[56px] shrink-0 text-right text-app-primary-800">
                    {moneyLabel(itemCurrency(item), unitPrice(item) * item.quantity)}
                  </span>
                </div>
              ))}
              {groups.physical.length ? (
                <div className="flex items-center gap-3">
                  <span className="flex-1 text-[#333333]">Delivery Charge</span>
                  {totals.delivery > 0 ? (
                    <span className="text-app-primary-800">
                      {moneyLabel(totals.currency, totals.delivery)}
                    </span>
                  ) : (
                    <span className="text-[#15B763]">FREE</span>
                  )}
                </div>
              ) : null}
            </div>
            <div className="-mt-2 flex items-center justify-between border-t border-dashed border-[#BE7B71] pt-3 text-[16px] font-bold leading-[22px]">
              <span className="text-[#333333]">Total</span>
              <span className="text-app-primary-800">{totalLabel}</span>
            </div>
          </section>

          {blocked ? (
            <p
              role="alert"
              className="rounded-[8px] border border-[#BE7B71] bg-[#FFFAE6] px-3 py-2 font-raleway text-[14px] leading-5 text-app-primary-900"
            >
              {totals.mixedCurrency
                ? 'Your cart has prices in different currencies. Remove the items and add them again to pay.'
                : `Physical delivery can only be paid in NPR, and your prices are in ${totals.currency}. Remove the physical items to pay for the rest.`}
            </p>
          ) : null}
          {notice ? (
            <p
              ref={noticeRef}
              role="alert"
              className="rounded-[8px] border border-[#BE7B71] bg-[#FFFAE6] px-3 py-2 font-raleway text-[14px] leading-5 text-app-primary-900"
            >
              {notice}
            </p>
          ) : null}

          <div className="hidden lg:block">{payButton}</div>
        </aside>
      </div>

      {/* Phones and tablets, the design's foot: a cream bar with Pay, in place of the tabs (`data-no-tabs`, read by
          the account shell's tab bar). The spacer ends the page above it (26px between the last card and the bar). */}
      <div aria-hidden className="-mb-7 lg:hidden" />
      <div
        data-no-tabs
        className="fixed inset-x-0 bottom-0 z-40 bg-[#FFFAE6] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 shadow-[0_-2px_8px_rgba(0,0,0,0.06)] lg:hidden"
      >
        {payButton}
      </div>

      <CheckoutSheet
        purchase={purchase}
        title="Remedy order"
        priceLabel={totalLabel}
        currency={totals.currency}
        backHref="/client/cart"
        onClose={() => setPurchase(null)}
      />
    </CartFrame>
  );
}

/**
 * The page's frame. Phones and tablets: the design's cream top row (back, "Cart"), pinned; the site header is hidden
 * there (lib/account/nav hasOwnTop). Desktop: the title with the back chevron.
 */
function CartFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full flex-col">
      <div className="sticky top-0 z-30 -mx-4 -mt-2 mb-[21px] flex items-center gap-3 bg-[#FFFAE6] px-5 pb-5 pt-3 lg:hidden">
        <DesignBack href={REMEDIES_PATH} />
        <p
          aria-hidden
          className="min-w-0 flex-1 truncate text-center text-[24px] font-bold leading-[33px] text-app-primary-800"
        >
          Cart
        </p>
        {/* Balances the back button, so the title is centred on the screen. */}
        <span aria-hidden className="w-6 shrink-0" />
      </div>
      <h1 className="mb-4 text-[28px] font-normal text-primary max-lg:sr-only lg:text-[34px]">
        <BackChevron className="mr-1 align-middle" />
        <span className="lg:hidden">Cart</span>
        <span className="max-lg:hidden">My Cart</span>
      </h1>
      {children}
    </div>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Truck; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-[20px] font-semibold leading-[27px] text-app-primary-800">
      <Icon className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden />
      {children}
    </h2>
  );
}

/** The design's small outlined chip ("Online Delivery", "No delivery charges"). */
function Chip({ icon: Icon, children }: { icon?: typeof Truck; children: React.ReactNode }) {
  return (
    <span className="inline-flex h-6 w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-[4px] border border-app-primary-800 bg-[#F8F3DF] px-2 font-raleway text-[10px] font-medium leading-3 text-app-primary-800">
      {Icon ? <Icon className="h-3 w-3" strokeWidth={2} aria-hidden /> : null}
      {children}
    </span>
  );
}

/**
 * One way of delivery inside "Delivery Details": a round icon, title, a line about it and the charge chip; onsite
 * and physical also hold their fields, which the arrow folds away (they open again when a field has an error).
 */
function DeliveryCard({
  icon: Icon,
  title,
  text,
  chip,
  raised = false,
  collapsible = false,
  hasError = false,
  children,
}: {
  icon: typeof Truck;
  title: string;
  text: string;
  chip: React.ReactNode;
  raised?: boolean;
  collapsible?: boolean;
  hasError?: boolean;
  children?: React.ReactNode;
}) {
  const [folded, setFolded] = useState(false);
  const open = !folded || hasError;
  return (
    <div
      className={clsx(
        'flex flex-col gap-2.5 rounded-[16px] border border-[#7F7F7F] bg-[#FFFAE6] p-3',
        raised && 'shadow-[2px_2px_8px_rgba(0,0,0,0.25)]',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#BE7B71] bg-[#F8F3DF] text-app-primary-800">
          <Icon className="h-8 w-8" strokeWidth={1.5} aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 truncate text-[16px] font-semibold leading-[22px] text-app-primary-800">
              {title}
            </h3>
            {collapsible ? (
              <button
                type="button"
                onClick={() => setFolded(f => !f)}
                aria-expanded={open}
                aria-label={open ? `Hide ${title} details` : `Show ${title} details`}
                className="-m-2 flex h-10 w-10 shrink-0 items-center justify-center text-app-primary-800"
              >
                <ChevronDown
                  className={clsx('h-6 w-6 transition-transform', !open && '-rotate-90')}
                  strokeWidth={2}
                  aria-hidden
                />
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1.5">
            <p className="min-w-[150px] max-w-[175px] flex-1 font-raleway text-[12px] font-medium leading-[14px] text-[#7F7F7F]">
              {text}
            </p>
            {chip}
          </div>
        </div>
      </div>
      {children && open ? children : null}
    </div>
  );
}

/** The design's field: 38px, 8px corners, grey outline (red when invalid), an icon on the left. */
function FieldBox({
  icon: Icon,
  invalid,
  children,
}: {
  icon?: typeof Truck;
  invalid?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={clsx(
        'flex h-[38px] items-center gap-2 rounded-[8px] border bg-[#FFFCFC] px-3 focus-within:border-app-primary-800',
        invalid ? 'border-[#FF2100]' : 'border-[#B2B2B2]',
      )}
    >
      {Icon ? (
        <Icon className="h-5 w-5 shrink-0 text-app-primary-800" strokeWidth={2} aria-hidden />
      ) : null}
      {children}
    </div>
  );
}

function CartRow({
  item,
  busy,
  onQuantity,
  onRemove,
}: {
  item: CartItem;
  busy: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const delivery = deliveryChip(item.deliveryType);
  const left = item.stock ?? Infinity;
  const disc =
    'flex h-[23px] w-6 items-center justify-center disabled:opacity-50 [&>span]:flex [&>span]:h-4 [&>span]:w-4 [&>span]:items-center [&>span]:justify-center [&>span]:rounded-full [&>span]:bg-app-primary-800 [&>span]:text-[#FFFAE6]';
  return (
    <li className="flex gap-2 border-b-[0.4px] border-[#BE7B71] py-3 first:pt-0 last:border-b-0 last:pb-0">
      <Link
        href={remedyPath(item.remedyId)}
        className="h-20 w-20 shrink-0 overflow-hidden rounded-[8px] bg-app-primary-100"
      >
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
          <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-[24px] font-bold text-primary">
            {item.name.charAt(0).toUpperCase()}
          </span>
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <Link
          href={remedyPath(item.remedyId)}
          className="truncate text-[16px] font-semibold leading-[22px] text-[#333333] hover:underline"
        >
          {item.name}
        </Link>
        <Chip icon={delivery.icon}>{delivery.label}</Chip>
        <span className="text-[16px] font-semibold leading-[22px] text-app-primary-800">
          {moneyLabel(itemCurrency(item), unitPrice(item))}
        </span>
        {item.quantity >= left ? (
          <span className="text-[12px] leading-4 text-[#b3261e]">
            {left > 0 ? `Only ${left} left` : 'Out of stock'}
          </span>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between">
        <div className="flex h-[23px] w-[75px] items-center justify-between rounded-[4px] border border-app-primary-800">
          <button
            type="button"
            onClick={() => onQuantity(item.quantity - 1)}
            disabled={busy}
            aria-label={item.quantity > 1 ? `One less ${item.name}` : `Remove ${item.name}`}
            className={disc}
          >
            <span>
              <Minus className="h-3 w-3" strokeWidth={3} aria-hidden />
            </span>
          </button>
          <span className="text-[14px] leading-[19px] text-app-primary-800" aria-live="polite">
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-label="Updating" />
            ) : (
              item.quantity
            )}
          </span>
          <button
            type="button"
            onClick={() => onQuantity(item.quantity + 1)}
            disabled={busy || item.quantity >= left}
            aria-label={`One more ${item.name}`}
            className={disc}
          >
            <span>
              <Plus className="h-3 w-3" strokeWidth={3} aria-hidden />
            </span>
          </button>
        </div>
        <button
          type="button"
          onClick={onRemove}
          disabled={busy}
          className="flex items-center gap-1 font-raleway text-[14px] font-semibold leading-4 text-app-primary-800 disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden />
          Remove
        </button>
      </div>
    </li>
  );
}

function deliveryChip(type: string | null | undefined): { icon: typeof Truck; label: string } {
  switch (type) {
    case 'physical':
      return { icon: Truck, label: 'Physical Delivery' };
    case 'onsite':
      return { icon: House, label: 'Onsite Delivery' };
    default:
      return { icon: Globe, label: 'Online Delivery' };
  }
}

function FieldError({ text }: { text?: string }) {
  return text ? (
    <p
      role="alert"
      data-field-error
      className="mt-0.5 font-raleway text-[10px] font-medium leading-3 text-[#FF2100]"
    >
      {text}
    </p>
  ) : null;
}
