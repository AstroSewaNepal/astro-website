'use client';

import { bookedDestination } from '@/lib/live/book-later';
import { BackChevron } from '@/components/account/subpage-back';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, X } from 'lucide-react';
import clsx from 'clsx';

import { OfferCard } from '@/components/booking/offer-card';
import { PillTabs } from '@/components/booking/pill-tabs';
import { CheckoutSheet } from '@/components/payments/checkout-sheet';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { BackendError } from '@/lib/backend/client';
import { consultationsPath } from '@/lib/booking/consultations';
import {
  formatDuration,
  packagesPath,
  planLabel,
  priceLabel,
  priceParts,
  schedulePath,
  sortPackages,
  type PackagesResponse,
  type PackageTab,
  type PlansResponse,
} from '@/lib/booking/packages';
import { signInAgainPath } from '@/lib/auth/account';
import { EmptyState } from '@/components/shared/empty-state';

const TABS: { id: PackageTab; label: string }[] = [
  { id: 'perSession', label: 'Per Session' },
  { id: 'subscription', label: 'Subscription' },
];

/**
 * The app's Consultation Packages screen: Per Session packages (Continue -> schedule appointment) and Subscription
 * plans (Subscribe -> the payment options; the server activates the plan once it is paid). A plan that costs nothing
 * (100% off) is subscribed to right away, with no payment options. Phones: the app's list, the chosen card opens,
 * and as in the app only the list scrolls: the title, the tabs, the terms and the button stay where they are.
 * Desktop: Figma's columns.
 */
export function PackagesScreen({
  astrologerId,
  initialTab,
}: {
  astrologerId: string;
  initialTab: PackageTab;
}) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const { countryCode, isResolved } = useBuyerCountry();
  const [tab, setTab] = useState<PackageTab>(initialTab);
  const [packageId, setPackageId] = useState<string | null>(null);
  // undefined = not picked yet (the first plan); null = the person closed the open plan, as the app allows.
  const [planId, setPlanId] = useState<string | null | undefined>(undefined);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const router = useRouter();
  const { status: session } = useSession();

  const country = countryCode ? `?countryCode=${countryCode}` : '';
  const id = encodeURIComponent(astrologerId);
  // Prices follow the buyer's country: wait for it so they aren't shown in NPR first.
  const packages = useQuery({
    queryKey: ['booking', 'packages', astrologerId, countryCode],
    queryFn: () => backend.get<PackagesResponse>(`/astrologers/${id}/packages${country}`),
    enabled: isResolved,
    select: data => sortPackages(data.packages ?? []),
  });
  const plans = useQuery({
    queryKey: ['booking', 'plans', astrologerId, countryCode],
    queryFn: () => backend.get<PlansResponse>(`/astrologers/${id}/subscription-plans${country}`),
    enabled: isResolved && tab === 'subscription',
    select: data => data.subscriptionPlans ?? [],
  });

  const switchTab = (next: PackageTab) => {
    setTab(next);
    // Keeps the tab on refresh and on back from the next page; the history API skips a server render.
    window.history.replaceState(null, '', packagesPath(astrologerId, next));
  };

  const active = tab === 'perSession' ? packages : plans;
  const list = active.data ?? [];
  const chosenPackage = packages.data?.find(p => p.id === packageId) ?? packages.data?.[0] ?? null;
  const chosenPlanId = planId === undefined ? (plans.data?.[0]?.id ?? null) : planId;
  const plansHref = packagesPath(astrologerId, 'subscription');
  const buying = plans.data?.find(p => p.id === buyingId) ?? null;
  const buyingPrice = buying ? priceParts(buying).pay : null;
  const [problem, setProblem] = useState<string | null>(null);
  // A free plan: the server checks it really costs nothing for this buyer, then starts it. On to where it shows,
  // like a paid plan once its payment is confirmed.
  const subscribeFree = useMutation({
    mutationFn: (planId: string) =>
      backend.post('/consultation-subscriptions/free', {
        subscriptionPlanId: planId,
        ...(countryCode ? { countryCode } : {}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['consultations'] });
      // From a live stream's Book Later: back to the stream when it is still on (lib/live/book-later).
      void bookedDestination(backend, consultationsPath('subscription')).then(dest =>
        router.push(dest),
      );
    },
    onError: error =>
      setProblem(
        error instanceof BackendError && error.status < 500 && error.message
          ? error.message
          : 'We could not start this plan. Please try again.',
      ),
  });
  const subscribe = (id: string | null) => {
    if (!id || subscribeFree.isPending) return;
    setProblem(null);
    // Logged out: sign in, then back to the plans.
    if (session === 'unauthenticated') {
      router.push(signInAgainPath(plansHref));
      return;
    }
    const plan = plans.data?.find(p => p.id === id);
    if (plan && priceParts(plan).free) subscribeFree.mutate(id);
    else setBuyingId(id);
  };
  // Stays busy after success, until the next page is up.
  const startingId =
    subscribeFree.isPending || subscribeFree.isSuccess ? (subscribeFree.variables ?? null) : null;

  const ready = isResolved && !active.isPending && !active.isError && list.length > 0;
  const screen = useFilledScreen();

  return (
    <div ref={screen} className="flex h-[var(--packages-h)] w-full flex-col">
      {/* In a block of its own: a title with the back chevron stretches when it sits straight in a column
          (globals.css), which here would push the tabs down. */}
      <div className="shrink-0">
        <h1 className="mb-3 text-[28px] font-normal text-primary lg:mb-5 lg:text-[34px]">
          <BackChevron className="mr-1 align-middle" />
          Consultation Packages
        </h1>
      </div>

      <PillTabs
        tabs={TABS}
        active={tab}
        onChange={switchTab}
        label="Package type"
        className="mb-3 shrink-0 lg:mx-auto lg:mb-5 lg:w-[410px]"
      />

      {/* Phones: the one part that scrolls. */}
      <div className="min-h-0 flex-1 max-lg:overflow-y-auto max-lg:overscroll-contain">
        {!isResolved || active.isPending ? (
          <div className="flex justify-center py-20" role="status" aria-label="Loading">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : active.isError ? (
          <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
            <p>We could not load the {tab === 'perSession' ? 'packages' : 'plans'}.</p>
            <button
              type="button"
              onClick={() => active.refetch()}
              className="mt-2 text-primary underline"
            >
              Try again
            </button>
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            title={tab === 'perSession' ? 'No packages yet' : 'No subscription plans yet'}
          />
        ) : tab === 'perSession' ? (
          <ul className="grid gap-2 lg:grid-cols-2 lg:gap-5 xl:grid-cols-3">
            {(packages.data ?? []).map(p => (
              <li key={p.id}>
                <OfferCard
                  title={p.packageType}
                  lines={[`${formatDuration(p.consultationMinutes)} consultation`]}
                  item={p}
                  selected={chosenPackage?.id === p.id}
                  onSelect={() => setPackageId(p.id)}
                  action={
                    <Link
                      href={schedulePath(astrologerId, p.id)}
                      className={actionClass}
                      onClick={() => setPackageId(p.id)}
                    >
                      Continue
                    </Link>
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid gap-2 lg:grid-cols-2 lg:gap-5 xl:grid-cols-3">
            {(plans.data ?? []).map(plan => (
              <li key={plan.id}>
                <OfferCard
                  title={planLabel(plan.durationMonths)}
                  lines={[
                    `${plan.consultationMinutes} min session`,
                    `${plan.totalConsultations} consultations total`,
                  ]}
                  item={plan}
                  selected={chosenPlanId === plan.id}
                  onSelect={() => setPlanId(chosenPlanId === plan.id ? null : plan.id)}
                  action={
                    <SubscribeButton
                      className={actionClass}
                      busy={startingId === plan.id}
                      disabled={!!startingId}
                      onClick={() => {
                        setPlanId(plan.id);
                        subscribe(plan.id);
                      }}
                    />
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {ready && tab === 'perSession' ? (
        <Footer actionLabel="Continue">
          {chosenPackage ? (
            <Link href={schedulePath(astrologerId, chosenPackage.id)} className={bottomButton}>
              Continue
            </Link>
          ) : null}
        </Footer>
      ) : null}
      {ready && tab === 'subscription' ? (
        <>
          {problem ? (
            <div
              role="alert"
              className="mt-3 flex shrink-0 items-start gap-3 rounded-2xl border border-[#f2b8b5] bg-[#fdecea] px-4 py-3 font-app text-[15px] text-[#4a1a1a]"
            >
              <span className="min-w-0 flex-1">{problem}</span>
              <button type="button" aria-label="Dismiss" onClick={() => setProblem(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
          ) : null}
          <Footer actionLabel="Subscribe Now">
            <SubscribeButton
              className={bottomButton}
              busy={!!startingId && startingId === chosenPlanId}
              disabled={!chosenPlanId || !!startingId}
              onClick={() => subscribe(chosenPlanId)}
            />
          </Footer>
          <CheckoutSheet
            purchase={
              buying && buyingPrice?.value
                ? { kind: 'plan', planId: buying.id, astrologerId }
                : null
            }
            title={buying ? `${planLabel(buying.durationMonths)}` : ''}
            priceLabel={buyingPrice ? priceLabel(buyingPrice) : ''}
            currency={buyingPrice?.currency ?? null}
            backHref={plansHref}
            onClose={() => setBuyingId(null)}
          />
        </>
      ) : null}
    </div>
  );
}

// Below this the pinned parts would leave the list no room (a phone on its side): the page scrolls as a whole.
const MIN_FILLED_HEIGHT = 520;
const DESKTOP_WIDTH = 1024;
// Left between the button and the bottom tabs.
const GAP_ABOVE_TABS = 12;

/**
 * Phones: makes the screen exactly as tall as the room between the app bar and the bottom tabs, so the list inside
 * scrolls on its own and everything else stays put (the app's layout). Sets --packages-h on the element; without
 * it (desktop, a very short window, before this runs) the height is the content's and the page scrolls as usual.
 */
function useFilledScreen() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      if (window.innerWidth >= DESKTOP_WIDTH || window.innerHeight < MIN_FILLED_HEIGHT) {
        el.style.removeProperty('--packages-h');
        el.style.marginBottom = '';
        return;
      }
      // Under the screen: the shell's own bottom padding, then the room SiteChrome keeps for the bottom tabs. The
      // screen ends just above the tabs, so the shell's padding is taken back (or the page would still scroll).
      let shellPadding = 0;
      let tabs = 0;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const padding = parseFloat(getComputedStyle(a).paddingBottom) || 0;
        if (a.hasAttribute('data-site-chrome')) {
          tabs = padding;
          break;
        }
        shellPadding += padding;
      }
      // Where the screen starts under the app bar.
      const top = Math.round(el.getBoundingClientRect().top + window.scrollY);
      el.style.setProperty(
        '--packages-h',
        `calc(100dvh - ${top}px - ${tabs}px - ${GAP_ABOVE_TABS}px)`,
      );
      el.style.marginBottom = `${GAP_ABOVE_TABS - shellPadding}px`;
    };
    measure();
    window.addEventListener('resize', measure);
    // What sits above settles after the first paint (the app bar's fonts, the shell's own back row going away):
    // measured again whenever the page around this screen changes size.
    const settle = new ResizeObserver(measure);
    for (const above of [el.parentElement, document.querySelector('header')]) {
      if (above) settle.observe(above);
    }
    return () => {
      window.removeEventListener('resize', measure);
      settle.disconnect();
    };
  }, []);
  return ref;
}

const bottomButton =
  'flex h-[52px] w-full items-center justify-center rounded-full bg-primary font-app text-[17px] text-white disabled:opacity-60';

// Desktop's per-card button; white on the selected (maroon) card, as Figma.
const actionClass = clsx(
  'flex h-[52px] w-full items-center justify-center rounded-full bg-primary font-app text-[17px] text-white disabled:opacity-60',
  'lg:group-data-[selected=true]:bg-app-secondary lg:group-data-[selected=true]:text-primary',
);

function SubscribeButton({
  className,
  disabled,
  busy = false,
  onClick,
}: {
  className: string;
  disabled?: boolean;
  /** A free plan being started. */
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={clsx(className, 'gap-2')}
    >
      {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
      Subscribe Now
    </button>
  );
}

/** Terms line + the phone's single button (desktop has a button on each card). */
function Footer({ actionLabel, children }: { actionLabel: string; children: React.ReactNode }) {
  return (
    <div className="mt-3 flex shrink-0 flex-col gap-3 lg:mt-5 lg:gap-4">
      <p className="font-app text-[14px] leading-[22px] text-app-dark lg:text-center">
        By clicking <b className="text-primary">{actionLabel}</b>, you agree to our{' '}
        <Link href="/terms-and-conditions" target="_blank" className="font-bold text-primary">
          Terms and Conditions
        </Link>{' '}
        and{' '}
        <Link href="/pricing-policy" target="_blank" className="font-bold text-primary">
          Pricing Policy
        </Link>
        .
      </p>
      <div className="lg:hidden">{children}</div>
    </div>
  );
}
