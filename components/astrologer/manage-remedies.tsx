'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Loader2, Package, Pencil, Plus, Star, Trash2, Truck, X } from 'lucide-react';

import { useHeaderSearch } from '@/lib/header-search';
import clsx from 'clsx';

import { DesignBack } from '@/components/remedies/remedy-design-header';
import { DesignError, DesignLoading } from '@/components/remedies/remedy-states';
import { ChipRow } from '@/components/shared/chip-row';
import { EmptyState } from '@/components/shared/empty-state';
import { useBackendClient } from '@/hooks/use-backend-client';
import type { AstrologerMe } from '@/lib/account/astrologer-onboarding';
import { ME_QUERY_KEY } from '@/lib/account/profile';
import {
  MANAGE_REMEDIES_PATH,
  MY_REMEDIES_API,
  MY_REMEDIES_KEY,
  NEW_REMEDY_PATH,
  editRemedyPath,
  myRemedyApi,
  newestFirst,
  type MyRemediesResponse,
} from '@/lib/astrologer/remedies';
import { BackendError } from '@/lib/backend/client';
import { coverImage, type Remedy } from '@/lib/remedies/catalogue';
import { categoryTitle } from '@/lib/remedies/design';

type Notice = { tone: 'ok' | 'error'; text: string };

export const errorText = (error: unknown, fallback: string) =>
  error instanceof BackendError ? error.message : fallback;

/**
 * Whether an admin turned on remedy management for this astrologer (`isRemedyManagementEnabled`). Re-read on each
 * visit and on focus, like the app's Settings, so a change shows without signing in again.
 */
export function useRemedyManagement() {
  const backend = useBackendClient();
  const me = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => backend.get<AstrologerMe>('/users/me'),
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
  return {
    enabled: !!me.data?.astrologerDetails?.isRemedyManagementEnabled,
    isPending: me.isPending,
  };
}

/** The Remedies tab's "Manage" button, only for astrologers allowed to sell remedies. */
export function ManageRemediesLink() {
  const { enabled } = useRemedyManagement();
  if (!enabled) return null;
  return (
    <Link
      href={MANAGE_REMEDIES_PATH}
      aria-label="Manage Remedies"
      className="flex h-[38px] shrink-0 items-center rounded-full bg-primary px-4 font-app text-[15px] text-white"
    >
      Manage
    </Link>
  );
}

/** Shown on the manage pages when remedy management is off for the account (the app hides the menu item). */
export function RemediesNotEnabled() {
  return (
    <EmptyState
      title="Remedy selling is not turned on"
      description="AstroSewa turns on remedy selling for each astrologer. Please contact support if you would like to sell remedies."
    >
      <Link
        href="/astrologer/support"
        className="rounded-full bg-primary px-6 py-2.5 font-app text-[16px] text-white"
      >
        Customer Support
      </Link>
    </EmptyState>
  );
}

/** The design's Display Yes / No switch: a small two-part pill, the chosen side filled. `bare` = without its label. */
export function DisplaySwitch({
  value,
  onChange,
  disabled,
  label = 'Display',
  bare = false,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
  bare?: boolean;
}) {
  const group = (
    <div
      role="radiogroup"
      aria-label={label}
      className={clsx(
        'flex h-6 shrink-0 overflow-hidden rounded-[20px] border border-app-primary-800',
        disabled && 'opacity-60',
      )}
    >
      {[true, false].map(option => (
        <button
          key={String(option)}
          type="button"
          role="radio"
          aria-checked={value === option}
          disabled={disabled}
          onClick={() => value !== option && onChange(option)}
          className={clsx(
            'min-w-10 px-3 text-[12px] font-semibold leading-4 transition-colors',
            value === option ? 'bg-app-primary-800 text-[#FFFAE6]' : 'text-app-primary-800',
          )}
        >
          {option ? 'Yes' : 'No'}
        </button>
      ))}
    </div>
  );
  if (bare) return group;
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-app text-[16px] font-medium text-primary">{label}</span>
      {group}
    </div>
  );
}

/**
 * The app's Manage Remedies: the astrologer's own remedies (shown or hidden), newest first, each with edit, delete
 * and the Display switch. Phones copy the app's list; desktop shows the cards in a grid with Add at the top.
 */
export function ManageRemedies({ saved }: { saved?: 'created' | 'updated' | null }) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const management = useRemedyManagement();
  const [deleting, setDeleting] = useState<Remedy | null>(null);
  const [notice, setNotice] = useState<Notice | null>(
    saved
      ? { tone: 'ok', text: `Remedy ${saved === 'created' ? 'added' : 'updated'} successfully.` }
      : null,
  );

  // The form sends back here with ?saved=...; drop it so a reload doesn't repeat the note.
  useEffect(() => {
    if (saved) window.history.replaceState(null, '', MANAGE_REMEDIES_PATH);
  }, [saved]);

  const remedies = useQuery({
    queryKey: MY_REMEDIES_KEY,
    queryFn: () => backend.get<MyRemediesResponse>(MY_REMEDIES_API),
    select: data => newestFirst(data?.remedies ?? []),
  });

  // The shop's lists and pages read the same products.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: MY_REMEDIES_KEY }),
      queryClient.invalidateQueries({ queryKey: ['remedies'] }),
    ]);

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      backend.put(myRemedyApi(id), { isActive }),
    onSuccess: refresh,
    onError: error =>
      setNotice({
        tone: 'error',
        text: errorText(error, 'Could not update remedy. Please try again.'),
      }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => backend.delete(myRemedyApi(id)),
    onSuccess: async () => {
      await refresh();
      setDeleting(null);
      setNotice({ tone: 'ok', text: 'Remedy deleted successfully.' });
    },
  });

  // The header search narrows the list by remedy name (boss, 2026-12-18).
  const [searchText, setSearchText] = useState('');
  useHeaderSearch(searchText, setSearchText, 'Search my remedies');

  if (management.isPending) return <Spinner />;
  if (!management.enabled) return <RemediesNotEnabled />;

  const query = searchText.trim().toLowerCase();
  const all = remedies.data ?? [];
  const list = query ? all.filter(r => r.name.toLowerCase().includes(query)) : all;
  const addButton = (className: string) => (
    <Link
      href={NEW_REMEDY_PATH}
      className={clsx(
        'flex items-center justify-center gap-2 rounded-[32px] bg-app-primary-800 font-app font-medium text-[#FFFAE6]',
        className,
      )}
    >
      <Plus className="h-5 w-5" aria-hidden />
      Add New Remedy
    </Link>
  );

  return (
    <div className="flex w-full flex-col">
      {/* Phones and tablets: the design's cream top row, pinned; the site header is hidden there (hasOwnTop). */}
      <div className="sticky top-0 z-30 -mx-4 -mt-2 mb-[21px] flex items-center gap-3 bg-[#FFFAE6] px-5 pb-5 pt-3 lg:hidden">
        <DesignBack href="/astrologer/remedies" />
        <p
          aria-hidden
          className="min-w-0 flex-1 truncate text-center text-[24px] font-bold leading-[33px] text-app-primary-800 max-[359px]:text-[20px]"
        >
          Manage Remedies
        </p>
        <span aria-hidden className="w-6 shrink-0" />
      </div>
      <div className="mb-5 flex items-center justify-between gap-3 max-lg:hidden">
        <h1 className="font-app text-[30px] font-bold text-app-primary-900">
          <BackChevron className="mr-1 align-middle" />
          Manage Remedies
        </h1>
        {addButton('h-11 px-6 text-[16px]')}
      </div>
      <h1 className="sr-only lg:hidden">Manage Remedies</h1>

      {notice?.tone === 'error' ? (
        <p
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-[8px] border border-[#BE7B71] bg-[#FFFAE6] px-3 py-2 font-raleway text-[14px] leading-5 text-app-primary-900 max-lg:mx-1"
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

      {remedies.isPending ? (
        <DesignLoading text="Please wait while we retrieve your remedies." />
      ) : remedies.isError ? (
        <DesignError onRetry={() => void remedies.refetch()} />
      ) : list.length === 0 && query && all.length ? (
        <EmptyState title="No remedies match your search" description="Try a different name." />
      ) : list.length === 0 ? (
        <EmptyState
          title="No remedies yet"
          description="Use the + Add New Remedy button to list your first remedy for clients."
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 max-lg:mx-1 lg:grid-cols-2 lg:gap-5 xl:grid-cols-3">
          {list.map(remedy => (
            <li key={remedy.id} className="min-w-0">
              <RemedyRow
                remedy={remedy}
                toggling={toggle.isPending && toggle.variables?.id === remedy.id}
                onToggle={isActive => toggle.mutate({ id: remedy.id, isActive })}
                onDelete={() => {
                  remove.reset();
                  setDeleting(remedy);
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {/* Phones and tablets, the design's foot: a cream bar with the button, in place of the tabs (`data-no-tabs`). */}
      <div aria-hidden className="-mb-7 lg:hidden" />
      <div
        data-no-tabs
        className="fixed inset-x-0 bottom-0 z-40 bg-[#FFFAE6] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 shadow-[0_-2px_8px_rgba(0,0,0,0.06)] lg:hidden"
      >
        {addButton('h-[51px] w-full text-[20px] leading-[27px]')}
      </div>

      <ResultPopup
        text={notice?.tone === 'ok' ? notice.text : null}
        onClose={() => setNotice(null)}
      />

      <ConfirmDelete
        remedy={deleting}
        busy={remove.isPending}
        error={
          remove.isError
            ? errorText(remove.error, 'Could not delete remedy. Please try again.')
            : null
        }
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex justify-center py-20" role="status" aria-label="Loading">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

/**
 * The design's remedy card in Manage Remedies (Figma "Manage Remedies"): cover with the "% OFF" ribbon, name, edit
 * and delete, category and tags, the three prices, Display Yes / No, stock, and how it is delivered.
 */
function RemedyRow({
  remedy,
  toggling,
  onToggle,
  onDelete,
}: {
  remedy: Remedy;
  toggling: boolean;
  onToggle: (isActive: boolean) => void;
  onDelete: () => void;
}) {
  const cover = coverImage(remedy.media);
  // While the switch saves, show where it is going.
  const shown = toggling ? !remedy.isActive : remedy.isActive;
  const box = 'rounded-[4px] border border-[#BE7B71]';
  const square =
    'flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-[#BE7B71] text-app-primary-800';
  const delivery =
    remedy.deliveryType === 'physical'
      ? 'Physical'
      : remedy.deliveryType === 'onsite'
        ? 'Onsite'
        : 'Online';
  const category = categoryTitle(remedy.category?.title);
  return (
    <article className="relative flex h-full flex-col gap-3 overflow-hidden rounded-[12px] border border-[#BE7B71] bg-[#FFFAE6] p-3 shadow-[2px_2px_8px_rgba(0,0,0,0.25)]">
      <div className="flex gap-3">
        <span className="h-[100px] w-[100px] shrink-0 overflow-hidden rounded-[8px] bg-app-primary-100">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
            <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-[28px] font-bold text-primary">
              {remedy.name.charAt(0).toUpperCase()}
            </span>
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-start gap-2">
            <h2 className="min-w-0 flex-1 truncate text-[20px] font-semibold leading-[27px] text-app-primary-800">
              {remedy.name}
            </h2>
            <Link
              href={editRemedyPath(remedy.id)}
              aria-label={`Edit ${remedy.name}`}
              className={square}
            >
              <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            </Link>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete ${remedy.name}`}
              className={square}
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          {category ? (
            <span className="inline-flex h-[22px] w-fit max-w-full items-center gap-1 rounded-[4px] border border-app-primary-800 bg-[#F8F3DF] px-3 font-raleway text-[12px] font-medium leading-[14px] text-app-primary-800">
              <Star className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden />
              <span className="truncate">{category}</span>
            </span>
          ) : null}
          {remedy.subcategory?.length ? (
            // One sliding row, kept inside the card.
            <ChipRow contained small className="" rowClassName="gap-2">
              {remedy.subcategory.map(tag => (
                <span
                  key={tag}
                  className="inline-flex h-[22px] shrink-0 items-center rounded-[20px] border border-app-primary-800 bg-[#FFFAE6] px-2 font-raleway text-[12px] font-medium leading-[14px] text-app-primary-800"
                >
                  {tag}
                </span>
              ))}
            </ChipRow>
          ) : null}
        </div>
      </div>
      {remedy.discount > 0 ? (
        <span className="pointer-events-none absolute left-[-44px] top-[18px] w-[150px] -rotate-45 border border-[#FFFAE6] bg-app-primary-800 py-0.5 text-center font-raleway text-[16px] font-medium leading-[19px] text-[#FFFAE6] shadow-[4px_4px_4px_rgba(114,10,11,0.3)]">
          {remedy.discount}% OFF
        </span>
      ) : null}

      <dl
        className={clsx(
          box,
          'grid h-12 grid-cols-3 divide-x divide-[#BE7B71] font-raleway font-medium text-app-primary-800',
        )}
      >
        {[
          ['NPR', `Rs. ${remedy.prices.npr.toLocaleString('en-US')}`],
          ['INR', `₹ ${remedy.prices.inr.toLocaleString('en-US')}`],
          ['USD', `$ ${remedy.prices.usd.toLocaleString('en-US')}`],
        ].map(([code, value]) => (
          <div
            key={code}
            className="flex min-w-0 flex-col items-center justify-center gap-0.5 px-1"
          >
            <dt className="text-[12px] leading-[14px]">{code}</dt>
            <dd className="max-w-full truncate text-[14px] leading-4">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex gap-3">
        <div
          className={clsx(
            box,
            'flex h-10 min-w-0 flex-[1.3] items-center justify-between gap-2 px-3',
          )}
        >
          <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold leading-4 text-app-primary-800">
            <Eye className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
            <span className="max-[359px]:hidden">Display</span>
          </span>
          <DisplaySwitch value={shown} disabled={toggling} onChange={onToggle} bare />
        </div>
        <div
          className={clsx(
            box,
            'flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 px-2 text-[12px] font-semibold leading-4 text-app-primary-800',
          )}
        >
          <Package className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
          Stock : {remedy.stock}
        </div>
      </div>

      <div
        className={clsx(
          box,
          'flex min-h-[38px] flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 py-2',
        )}
      >
        <span className="flex items-center gap-1.5 text-[12px] font-semibold leading-4 text-app-primary-800">
          <Truck className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
          Delivery &amp; Service
        </span>
        {/* Shows how this remedy is delivered; it is changed in the form. */}
        <span className="flex items-center gap-1">
          {['Physical', 'Online', 'Onsite'].map(option => (
            <span
              key={option}
              className={clsx(
                'inline-flex h-[22px] items-center rounded-[4px] border px-2 font-raleway text-[12px] font-medium leading-[14px]',
                option === delivery
                  ? 'border-app-primary-800 bg-app-primary-800 text-[#FFFAE6]'
                  : 'border-[#7F7F7F] text-[#7F7F7F]',
              )}
            >
              {option}
            </span>
          ))}
        </span>
      </div>
    </article>
  );
}

/** The design's result popup: the scroll drawing, one line, "Ok". */
function ResultPopup({ text, onClose }: { text: string | null; onClose: () => void }) {
  return (
    <DialogPrimitive.Root open={!!text} onOpenChange={next => (next ? undefined : onClose())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/40 data-[state=open]:animate-[drawer-fade-in_200ms_ease-out] motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-[71] flex w-[calc(100%-48px)] max-w-[382px] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 rounded-[16px] border border-[#BE7B71] bg-[#FFFAE6] px-5 pb-5 pt-8 font-app shadow-[2px_2px_8px_rgba(0,0,0,0.25)] outline-none data-[state=open]:animate-[drawer-fade-in_250ms_ease-out] motion-reduce:animate-none"
        >
          <DialogPrimitive.Close
            aria-label="Close"
            className="absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-full bg-app-primary-800 text-[#FFFAE6]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
          </DialogPrimitive.Close>
          {/* eslint-disable-next-line @next/next/no-img-element -- design artwork */}
          <img
            src="/images/remedies/category-reports.webp"
            alt=""
            className="h-[100px] w-[120px] object-contain"
          />
          <DialogPrimitive.Title className="text-center text-[20px] font-semibold leading-8 text-app-primary-800">
            {text}
          </DialogPrimitive.Title>
          <DialogPrimitive.Close className="flex h-[30px] items-center rounded-[24px] bg-app-primary-800 px-5 font-raleway text-[16px] leading-[22px] text-[#F8F3DF]">
            Ok
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** The app's ConfirmationModal for deleting a remedy. */
function ConfirmDelete({
  remedy,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  remedy: Remedy | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <DialogPrimitive.Root
      open={!!remedy}
      onOpenChange={next => (next || busy ? undefined : onClose())}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/40 data-[state=open]:animate-[drawer-fade-in_200ms_ease-out] motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby="delete-remedy-text"
          className="fixed left-1/2 top-1/2 z-[71] w-[calc(100%-32px)] max-w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-[20px] bg-app-secondary px-5 pb-6 pt-8 shadow-xl outline-none data-[state=open]:animate-[drawer-fade-in_250ms_ease-out] motion-reduce:animate-none"
        >
          <DialogPrimitive.Title className="text-center font-raleway text-[20px] font-semibold text-primary">
            Are you sure you want to delete this remedy?
          </DialogPrimitive.Title>
          <p
            id="delete-remedy-text"
            className="mt-2 text-center font-app text-[15px] font-medium text-app-neutral-600"
          >
            {remedy?.name ? `"${remedy.name}" and its photos will be removed. ` : ''}This action is
            permanent and cannot be undone.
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
