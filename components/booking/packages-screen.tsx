'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import clsx from 'clsx';

import { OfferCard } from '@/components/booking/offer-card';
import { PillTabs } from '@/components/booking/pill-tabs';
import { CheckoutSheet } from '@/components/payments/checkout-sheet';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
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
 * plans (Subscribe -> the payment options; the server activates the plan once it is paid). Phones: the app's list, the chosen card opens. Desktop: Figma's columns.
 */
export function PackagesScreen({
  astrologerId,
  initialTab,
}: {
  astrologerId: string;
  initialTab: PackageTab;
}) {
  const backend = useBackendClient();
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
  const subscribe = (id: string | null) => {
    if (!id) return;
    // Logged out: sign in, then back to the plans.
    if (session === 'unauthenticated') router.push(signInAgainPath(plansHref));
    else setBuyingId(id);
  };

  return (
    <div className="flex w-full flex-col">
      <h1 className="mb-5 text-[28px] font-normal text-primary lg:text-[34px]">
        <BackChevron className="mr-1 align-middle" />
        Consultation Packages
      </h1>

      <PillTabs
        tabs={TABS}
        active={tab}
        onChange={switchTab}
        label="Package type"
        className="mb-5 lg:mx-auto lg:w-[410px]"
      />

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
        <>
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
          <Footer actionLabel="Continue">
            {chosenPackage ? (
              <Link href={schedulePath(astrologerId, chosenPackage.id)} className={bottomButton}>
                Continue
              </Link>
            ) : null}
          </Footer>
        </>
      ) : (
        <>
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
          <Footer actionLabel="Subscribe Now">
            <SubscribeButton
              className={bottomButton}
              disabled={!chosenPlanId}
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
      )}
    </div>
  );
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
  onClick,
}: {
  className: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={className}>
      Subscribe Now
    </button>
  );
}

/** Terms line + the phone's single button (desktop has a button on each card). */
function Footer({ actionLabel, children }: { actionLabel: string; children: React.ReactNode }) {
  return (
    <div className="mt-5 flex flex-col gap-4">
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
