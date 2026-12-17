'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';
import clsx from 'clsx';

import { OfferCard } from '@/components/booking/offer-card';
import { PillTabs } from '@/components/booking/pill-tabs';
import { EmptyState } from '@/components/shared/empty-state';
import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { BackendError } from '@/lib/backend/client';
import { formatDuration, planLabel, sortPackages, type PackageTab } from '@/lib/booking/packages';
import {
  MY_PACKAGES_PATH,
  MY_PLANS_PATH,
  myPackagePath,
  myPlanPath,
  ownPackagesKey,
  ownPlansKey,
  packageForm,
  packageMinuteOptions,
  packagePayload,
  packageTypeOptions,
  PACKAGE_TYPES,
  planForm,
  planMonthOptions,
  planPayload,
  PLAN_MONTHS,
  sortPlans,
  validatePackage,
  validatePlan,
  type OfferForm,
  type OwnPackage,
  type OwnPlan,
} from '@/lib/astrologer/packages';

import { OfferFormDialog, type OfferKind } from './offer-form-dialog';

const TABS: { id: PackageTab; label: string }[] = [
  { id: 'perSession', label: 'Per Session' },
  { id: 'subscription', label: 'Subscription' },
];

export const MANAGE_PACKAGES_PATH = '/astrologer/packages';

type Notice = { tone: 'ok' | 'error'; text: string };
type Editing = { kind: OfferKind; item: OwnPackage | OwnPlan | null };
type Deleting = { kind: OfferKind; id: string };

const errorText = (error: unknown, fallback: string) =>
  error instanceof BackendError ? error.message : fallback;

/**
 * The app's Manage Packages: Per Session packages (Basic, Standard, Premium, Unlimited) and Subscription plans
 * (1, 3, 6, 12 months), each added, edited or deleted. Prices show for the viewer's country, like the client's page;
 * the form holds all three. Phones copy the app; desktop shows the cards in a grid with Add at the top.
 */
export function ManagePackages({ initialTab }: { initialTab: PackageTab }) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const userId = session?.user?.id ?? '';
  const { countryCode, isResolved } = useBuyerCountry();
  const [tab, setTab] = useState<PackageTab>(initialTab);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const country = countryCode ? `?countryCode=${countryCode}` : '';
  const id = encodeURIComponent(userId);
  const packages = useQuery({
    queryKey: [...ownPackagesKey(userId), countryCode],
    queryFn: () =>
      backend.get<{ packages?: OwnPackage[] }>(`/astrologers/${id}/packages${country}`),
    enabled: !!userId && isResolved,
    select: data => sortPackages(data.packages ?? []) as OwnPackage[],
  });
  const plans = useQuery({
    queryKey: [...ownPlansKey(userId), countryCode],
    queryFn: () =>
      backend.get<{ subscriptionPlans?: OwnPlan[] }>(
        `/astrologers/${id}/subscription-plans${country}`,
      ),
    enabled: !!userId && isResolved && tab === 'subscription',
    select: data => sortPlans(data.subscriptionPlans ?? []),
  });

  // Success notes fade like the app's toasts; errors stay until closed.
  useEffect(() => {
    if (notice?.tone !== 'ok') return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Waits for the fresh list, so the form closes onto the saved state (the app shows its loader meanwhile).
  // Home's Schedule switch and the client's packages page read the same lists.
  const refresh = (kind: OfferKind) =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: kind === 'package' ? ownPackagesKey(userId) : ownPlansKey(userId),
      }),
      queryClient.invalidateQueries({ queryKey: ['booking'] }),
    ]);

  const save = useMutation({
    mutationFn: async ({
      kind,
      form,
      itemId,
    }: {
      kind: OfferKind;
      form: OfferForm;
      itemId?: string;
    }) => {
      if (kind === 'package') {
        const body = packagePayload(form);
        return itemId
          ? backend.put(myPackagePath(itemId), body)
          : backend.post(MY_PACKAGES_PATH, body);
      }
      const body = planPayload(form);
      return itemId ? backend.put(myPlanPath(itemId), body) : backend.post(MY_PLANS_PATH, body);
    },
    onSuccess: async (_, { kind, itemId }) => {
      await refresh(kind);
      setEditing(null);
      const noun = kind === 'package' ? 'Package' : 'Subscription plan';
      setNotice({ tone: 'ok', text: `${noun} ${itemId ? 'updated' : 'created'} successfully` });
    },
  });

  const remove = useMutation({
    mutationFn: ({ kind, id: itemId }: Deleting) =>
      backend.delete(kind === 'package' ? myPackagePath(itemId) : myPlanPath(itemId)),
    onSuccess: async (_, { kind }) => {
      await refresh(kind);
      setDeleting(null);
      setNotice({
        tone: 'ok',
        text: `${kind === 'package' ? 'Package' : 'Subscription plan'} deleted successfully`,
      });
    },
  });

  const switchTab = (next: PackageTab) => {
    setTab(next);
    setSelected(null);
    window.history.replaceState(
      null,
      '',
      next === 'subscription' ? `${MANAGE_PACKAGES_PATH}?tab=subscription` : MANAGE_PACKAGES_PATH,
    );
  };

  const isPackages = tab === 'perSession';
  const active = isPackages ? packages : plans;
  const packageList = packages.data ?? [];
  const planList = plans.data ?? [];
  const full = isPackages
    ? packageList.length >= PACKAGE_TYPES.length
    : planList.length >= PLAN_MONTHS.length;
  const openAdd = () => {
    save.reset();
    setEditing({ kind: isPackages ? 'package' : 'plan', item: null });
  };
  const addLabel = isPackages ? 'Add Package' : 'Add Plan';

  const addButton = (className: string) => (
    <button
      type="button"
      onClick={openAdd}
      disabled={full || !active.isSuccess}
      className={clsx(
        'flex items-center justify-center gap-2 rounded-full bg-primary font-app text-white disabled:opacity-50',
        className,
      )}
    >
      <Plus className="h-5 w-5" aria-hidden />
      {addLabel}
    </button>
  );

  const actions = (kind: OfferKind, item: OwnPackage | OwnPlan) => (
    <div className="grid grid-cols-2 gap-2.5">
      <button
        type="button"
        onClick={() => {
          save.reset();
          setEditing({ kind, item });
        }}
        className="h-11 rounded-full bg-primary font-app text-[16px] text-white"
      >
        Edit
      </button>
      <button
        type="button"
        onClick={() => {
          remove.reset();
          setDeleting({ kind, id: item.id });
        }}
        className="h-11 rounded-full border border-primary font-app text-[16px] text-primary"
      >
        Delete
      </button>
    </div>
  );

  const editingPackage = editing?.kind === 'package' ? (editing.item as OwnPackage | null) : null;
  const editingPlan = editing?.kind === 'plan' ? (editing.item as OwnPlan | null) : null;

  return (
    <div className="flex w-full flex-col">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="font-raleway text-[24px] font-semibold text-primary lg:font-app lg:text-[30px] lg:font-bold lg:text-app-primary-900">
          <BackChevron className="mr-1 align-middle" />
          Manage Packages
        </h1>
        {addButton('hidden h-11 px-6 text-[16px] lg:flex')}
      </div>

      <PillTabs
        tabs={TABS}
        active={tab}
        onChange={switchTab}
        label="Package type"
        className="mb-5 lg:mx-auto lg:w-[410px]"
      />

      {notice ? (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={clsx(
            'mb-4 flex items-start gap-2 rounded-xl px-3 py-2 font-app text-[15px]',
            notice.tone === 'ok'
              ? 'bg-app-green/10 text-app-neutral-800'
              : 'bg-app-primary-50 text-app-primary-900',
          )}
        >
          <span className="flex-1">{notice.text}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setNotice(null)}
            className="px-1"
          >
            ×
          </button>
        </p>
      ) : null}

      {!userId || !isResolved || active.isPending ? (
        <div className="flex justify-center py-20" role="status" aria-label="Loading">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : active.isError ? (
        <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load your {isPackages ? 'packages' : 'plans'}.</p>
          <button
            type="button"
            onClick={() => active.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : (isPackages ? packageList : planList).length === 0 ? (
        <EmptyState
          title={isPackages ? 'No packages yet' : 'No subscription plans yet'}
          description={
            isPackages
              ? `Use the + ${addLabel} button to create and customize your consultation packages.`
              : `Use the + ${addLabel} button to create subscription packages for your clients.`
          }
        />
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2 lg:gap-5 xl:grid-cols-3">
          {isPackages
            ? packageList.map(p => (
                <li key={p.id}>
                  <OfferCard
                    title={p.packageType}
                    lines={[`${formatDuration(p.consultationMinutes)} consultation`]}
                    item={p}
                    selected={selected === p.id}
                    invertSelected={false}
                    onSelect={() => setSelected(selected === p.id ? null : p.id)}
                    action={actions('package', p)}
                    actionOnPhone
                  />
                </li>
              ))
            : planList.map(plan => (
                <li key={plan.id}>
                  <OfferCard
                    title={planLabel(plan.durationMonths)}
                    lines={[
                      `${plan.consultationMinutes} min session`,
                      `${plan.totalConsultations} consultations total`,
                    ]}
                    item={plan}
                    selected={selected === plan.id}
                    invertSelected={false}
                    onSelect={() => setSelected(selected === plan.id ? null : plan.id)}
                    action={actions('plan', plan)}
                    actionOnPhone
                  />
                </li>
              ))}
        </ul>
      )}

      {addButton('mt-5 h-[52px] w-full text-[17px] lg:hidden')}

      {editing ? (
        <OfferFormDialog
          kind={editing.kind}
          open
          editing={!!editing.item}
          initial={editing.kind === 'package' ? packageForm(editingPackage) : planForm(editingPlan)}
          saving={save.isPending}
          serverError={
            save.isError
              ? errorText(
                  save.error,
                  `Could not ${editing.item ? 'update' : 'create'} ${editing.kind === 'package' ? 'package' : 'subscription plan'}. Please try again.`,
                )
              : null
          }
          typeOptions={packageTypeOptions(packageList, editingPackage?.id)}
          minuteOptions={type => packageMinuteOptions(packageList, type, editingPackage?.id)}
          monthOptions={planMonthOptions(planList, editingPlan?.id)}
          validate={form =>
            editing.kind === 'package'
              ? validatePackage(form, packageList, editingPackage?.id)
              : validatePlan(form, planList, editingPlan?.id)
          }
          onSave={form => save.mutate({ kind: editing.kind, form, itemId: editing.item?.id })}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <ConfirmDelete
        deleting={deleting}
        busy={remove.isPending}
        error={
          remove.isError
            ? errorText(
                remove.error,
                `Could not delete ${deleting?.kind === 'plan' ? 'subscription plan' : 'package'}. Please try again.`,
              )
            : null
        }
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </div>
  );
}

/** The app's ConfirmationModal for deleting a package or plan. */
function ConfirmDelete({
  deleting,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  deleting: Deleting | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const noun = deleting?.kind === 'plan' ? 'subscription plan' : 'package';
  return (
    <DialogPrimitive.Root
      open={!!deleting}
      onOpenChange={next => (next || busy ? undefined : onClose())}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/40 data-[state=open]:animate-[drawer-fade-in_200ms_ease-out] motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby="delete-offer-text"
          className="fixed left-1/2 top-1/2 z-[71] w-[calc(100%-32px)] max-w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-[20px] bg-app-secondary px-5 pb-6 pt-8 shadow-xl outline-none data-[state=open]:animate-[drawer-fade-in_250ms_ease-out] motion-reduce:animate-none"
        >
          <DialogPrimitive.Title className="text-center font-raleway text-[20px] font-semibold text-primary">
            Are you sure you want to delete this {noun}?
          </DialogPrimitive.Title>
          <p
            id="delete-offer-text"
            className="mt-2 text-center font-app text-[15px] font-medium text-app-neutral-600"
          >
            This action is permanent and cannot be undone.
          </p>
          {error ? (
            <p role="alert" className="mt-3 text-center font-app text-[14px] text-app-angry-500">
              {error}
            </p>
          ) : null}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="h-11 rounded-full border border-primary font-app text-[16px] text-primary disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="flex h-11 items-center justify-center gap-2 rounded-full bg-primary font-app text-[16px] text-white disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
              Delete
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
