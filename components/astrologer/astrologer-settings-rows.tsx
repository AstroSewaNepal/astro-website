'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import clsx from 'clsx';

import { Switch } from '@/components/ui/switch';
import { useBackendClient } from '@/hooks/use-backend-client';
import type { AstrologerMe } from '@/lib/account/astrologer-onboarding';
import { ME_QUERY_KEY } from '@/lib/account/profile';
import { settingsPaths } from '@/lib/account/settings';
import {
  ASTROLOGER_FREE_CHAT_PATH,
  astrologerFreeChatKey,
  type AstrologerFreeChat,
} from '@/lib/astrologer/home';

import { ChatIcon, ManagePackageIcon, ScheduleIcon, SecurityIcon } from './settings-icons';

type Note = { tone: 'ok' | 'error' | 'info'; title: string; text: string };

/** Rows whose screens come with later docs. */
const SOON = {
  remedies: 'Managing remedies from the web is coming soon. For now, please use the AstroSewa app.',
} as const;

/**
 * The astrologer's own Settings rows, as the app's AstrologerSettings: Manage Your Packages, Manage schedule, Manage
 * Remedies (only when an admin turned it on), the Free chat switch and Security. Rendered inside the shared Settings
 * list (settings-menu.tsx), above Notifications / Add to Home Screen / Sign out.
 */
export function AstrologerSettingsRows({ rowClass }: { rowClass: string }) {
  const backend = useBackendClient();
  // Admin-controlled flags (Manage Remedies) are re-read each time Settings opens, like the app does on focus.
  const me = useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => backend.get<AstrologerMe>('/users/me'),
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
  const [note, setNote] = useState<{ row: string; note: Note } | null>(null);
  const soon = (row: keyof typeof SOON) =>
    setNote({ row, note: { tone: 'info', title: 'Coming soon', text: SOON[row] } });

  const soonRow = (row: keyof typeof SOON, label: string, Icon: typeof ManagePackageIcon) => (
    <li key={row}>
      <button
        type="button"
        aria-disabled
        onClick={() => soon(row)}
        className={clsx(rowClass, 'text-left')}
      >
        <Icon className="h-6 w-6 shrink-0 opacity-50" />
        <span className="flex-1 opacity-50">{label}</span>
        <span className="rounded-full bg-app-accent-100 px-2.5 py-0.5 text-[13px] font-semibold text-app-primary-700">
          Soon
        </span>
      </button>
      {note?.row === row ? <NoteBar note={note.note} onClose={() => setNote(null)} /> : null}
    </li>
  );

  return (
    <>
      <li>
        <Link href="/astrologer/packages" className={rowClass}>
          <ManagePackageIcon className="h-6 w-6 shrink-0" />
          <span className="flex-1">Manage Your Packages</span>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </Link>
      </li>
      <li>
        <Link href="/astrologer/schedule" className={rowClass}>
          <ScheduleIcon className="h-6 w-6 shrink-0" />
          <span className="flex-1">Manage schedule</span>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </Link>
      </li>
      {me.data?.astrologerDetails?.isRemedyManagementEnabled
        ? soonRow('remedies', 'Manage Remedies', ManagePackageIcon)
        : null}
      <FreeChatRow
        rowClass={rowClass}
        note={note?.row === 'free-chat' ? note.note : null}
        onNote={next => setNote(next ? { row: 'free-chat', note: next } : null)}
      />
      <li>
        <Link href={settingsPaths('astrologer').security} className={rowClass}>
          <SecurityIcon className="h-6 w-6 shrink-0" />
          <span className="flex-1">Security</span>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </Link>
      </li>
    </>
  );
}

/** The app's FreeChatSettingItem: shown once an admin has allowed free chats; greyed while an admin has them off. */
function FreeChatRow({
  rowClass,
  note,
  onNote,
}: {
  rowClass: string;
  note: Note | null;
  onNote: (note: Note | null) => void;
}) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const key = astrologerFreeChatKey(session?.user?.id ?? '');
  const freeChat = useQuery({
    queryKey: key,
    queryFn: () => backend.get<AstrologerFreeChat>(ASTROLOGER_FREE_CHAT_PATH),
    enabled: !!session?.user?.id,
    refetchOnMount: 'always',
  });
  const change = useMutation({
    mutationFn: (enabled: boolean) =>
      backend.patch<AstrologerFreeChat>(ASTROLOGER_FREE_CHAT_PATH, { enabled }),
    onMutate: async enabled => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<AstrologerFreeChat>(key);
      queryClient.setQueryData<AstrologerFreeChat>(key, old =>
        old ? { ...old, enabled, noticePending: false } : old,
      );
      return { before };
    },
    onSuccess: next => {
      queryClient.setQueryData(key, next);
      onNote(
        next.enabled
          ? {
              tone: 'ok',
              title: 'Free chat turned on',
              text: `Clients can book a free ${next.minutes}-min chat with you.`,
            }
          : {
              tone: 'ok',
              title: 'Free chat turned off',
              text: 'Free chats already booked stay booked.',
            },
      );
    },
    onError: (_error, _enabled, context) => {
      queryClient.setQueryData(key, context?.before);
      // 403 = an admin turned it off meanwhile: the refetch greys the row out.
      void queryClient.invalidateQueries({ queryKey: key });
      onNote({ tone: 'error', title: 'Could not change free chat', text: 'Please try again.' });
    },
  });

  const data = freeChat.data;
  // Never allowed by an admin: no row at all.
  if (!data?.featureEnabled || (!data.allowed && !data.everAllowed)) return null;
  const lockedByAdmin = !data.allowed;
  const on = data.enabled && !lockedByAdmin;

  const toggle = () => {
    if (lockedByAdmin) {
      onNote({
        tone: 'info',
        title: 'Free chat is turned off for your account',
        text: 'Contact AstroSewa support to turn it back on.',
      });
      return;
    }
    if (!change.isPending) change.mutate(!data.enabled);
  };

  return (
    <li>
      <div className={clsx(rowClass, lockedByAdmin && 'opacity-50')}>
        <ChatIcon className="h-6 w-6 shrink-0" />
        <button type="button" onClick={toggle} className="min-w-0 flex-1 text-left">
          <span className="block">Free chat</span>
          <span className="block text-[14px] text-app-neutral-600 lg:text-[15px]">
            {lockedByAdmin
              ? 'Turned off by AstroSewa'
              : `Clients can book a free ${data.minutes}-min chat with you`}
          </span>
        </button>
        {/* Same switch as the Notifications row below it. */}
        <Switch
          aria-label="Free chat"
          checked={on}
          disabled={change.isPending || lockedByAdmin}
          onCheckedChange={toggle}
          className="data-[state=checked]:bg-app-primary-800 data-[state=unchecked]:bg-app-primary-800/20"
        />
      </div>
      {note ? <NoteBar note={note} onClose={() => onNote(null)} /> : null}
    </li>
  );
}

function NoteBar({ note, onClose }: { note: Note; onClose: () => void }) {
  return (
    <p
      role={note.tone === 'error' ? 'alert' : 'status'}
      className={clsx(
        'mb-3 flex items-start gap-2 rounded-xl px-3 py-2 font-app text-[14px]',
        note.tone === 'ok' && 'bg-app-green/10 text-app-neutral-800',
        note.tone === 'error' && 'bg-app-primary-50 text-app-primary-900',
        note.tone === 'info' && 'bg-app-accent-100 text-app-primary-900',
      )}
    >
      <span className="flex-1">
        <b>{note.title}.</b> {note.text}
      </span>
      <button type="button" aria-label="Dismiss" onClick={onClose} className="px-1">
        ×
      </button>
    </p>
  );
}
