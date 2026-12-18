'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';

import { useHeaderSearch } from '@/lib/header-search';
import clsx from 'clsx';

import { PencilIcon, TrashIcon } from '@/components/account/app-icons';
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

/** The app's Display Yes / No switch. */
export function DisplaySwitch({
  value,
  onChange,
  disabled,
  label = 'Display',
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-app text-[16px] font-medium text-primary">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        className={clsx(
          'flex h-9 shrink-0 overflow-hidden rounded-full border border-primary',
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
              'min-w-14 px-4 font-app text-[15px] font-medium transition-colors',
              value === option
                ? option
                  ? 'bg-primary text-white'
                  : 'bg-app-neutral-600 text-white'
                : 'text-app-neutral-600',
            )}
          >
            {option ? 'Yes' : 'No'}
          </button>
        ))}
      </div>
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

  // Success notes fade like the app's toasts; errors stay until closed.
  useEffect(() => {
    if (notice?.tone !== 'ok') return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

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
        'flex items-center justify-center gap-2 rounded-full bg-primary font-app text-white',
        className,
      )}
    >
      <Plus className="h-5 w-5" aria-hidden />
      Add Remedy
    </Link>
  );

  return (
    <div className="flex w-full flex-col">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="font-raleway text-[24px] font-semibold text-primary lg:font-app lg:text-[30px] lg:font-bold lg:text-app-primary-900">
          <BackChevron className="mr-1 align-middle" />
          Manage Remedies
        </h1>
        {addButton('hidden h-11 px-6 text-[16px] lg:flex')}
      </div>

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

      {remedies.isPending ? (
        <Spinner />
      ) : remedies.isError ? (
        <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
          <p>We could not load your remedies.</p>
          <button
            type="button"
            onClick={() => remedies.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : list.length === 0 && query && all.length ? (
        <EmptyState title="No remedies match your search" description="Try a different name." />
      ) : list.length === 0 ? (
        <EmptyState
          title="No remedies yet"
          description="Use the + Add Remedy button to list your first remedy for clients."
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2 lg:gap-5 xl:grid-cols-3">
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

      {addButton('mt-5 h-[52px] w-full text-[17px] lg:hidden')}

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

/** The app's RemedyCard in Manage Remedies: cover, name, edit + delete, tags, prices, stock, Display. */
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
  return (
    <article className="flex h-full gap-3 rounded-2xl border border-app-primary-400 bg-app-secondary p-3 shadow-[0_2px_4px_rgba(114,10,11,0.08)] transition-[box-shadow,transform] lg:hover:-translate-y-0.5 lg:hover:shadow-[0_6px_18px_rgba(114,10,11,0.14)]">
      <span className="h-20 w-20 shrink-0 overflow-hidden rounded-[10px] bg-app-primary-100">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
          <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center font-raleway text-[28px] font-bold text-primary">
            {remedy.name.charAt(0).toUpperCase()}
          </span>
        )}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start gap-2">
          <h2 className="line-clamp-2 min-w-0 flex-1 break-words font-app text-[17px] font-semibold leading-6 text-primary">
            {remedy.name}
          </h2>
          <Link
            href={editRemedyPath(remedy.id)}
            aria-label={`Edit ${remedy.name}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-app-primary-100 text-primary hover:bg-app-primary-200"
          >
            <PencilIcon className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${remedy.name}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-app-primary-100 text-primary hover:bg-app-primary-200"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>

        {/* One sliding row (boss rule), kept inside the card: the plain row spilled past the card edge on phones. */}
        <ChipRow contained className="" rowClassName="gap-1.5">
          {remedy.category?.title ? (
            <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 font-app text-[12px] font-semibold text-white">
              {remedy.category.title}
            </span>
          ) : null}
          {(remedy.subcategory ?? []).map(tag => (
            <span
              key={tag}
              className="shrink-0 rounded-full border border-app-primary-400 px-2.5 py-0.5 font-app text-[12px] text-app-neutral-800"
            >
              {tag}
            </span>
          ))}
        </ChipRow>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-app text-[14px] font-semibold text-primary">
            Rs.{remedy.prices.npr} · ₹{remedy.prices.inr} · ${remedy.prices.usd}
          </span>
          {remedy.discount > 0 ? (
            <span className="rounded-full bg-primary px-2 py-0.5 font-app text-[12px] font-semibold text-white">
              {remedy.discount}% OFF
            </span>
          ) : null}
        </div>
        <p className="font-app text-[14px] text-app-neutral-600">Stock: {remedy.stock}</p>

        <div className="mt-auto border-t border-app-primary-100 pt-2">
          <DisplaySwitch value={shown} disabled={toggling} onChange={onToggle} />
        </div>
      </div>
    </article>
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
