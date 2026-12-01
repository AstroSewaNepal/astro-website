'use client';

import { useState } from 'react';
import Link from 'next/link';
import { signOut } from 'next-auth/react';
import { Bell, Check, ChevronRight, LogOut, Mail, ShieldCheck, Smartphone } from 'lucide-react';

import { ConfirmDialog } from '@/components/account/confirm-dialog';
import { AstrologerSettingsRows } from '@/components/astrologer/astrologer-settings-rows';
import { HomeScreenGuide } from '@/components/pwa/home-screen-guide';
import { Switch } from '@/components/ui/switch';
import { useHomeScreen } from '@/hooks/use-home-screen';
import { usePush } from '@/hooks/use-push';
import type { PrivateKind } from '@/lib/account/nav';
import { settingsPaths } from '@/lib/account/settings';

const rowClass =
  'flex w-full items-center gap-4 py-4 font-app text-[19px] text-app-primary-800 lg:text-[20px]';

/**
 * Settings list (Figma Setting/Setting) with the app's items: Security, Change email, Sign out, plus Notifications
 * (web push on/off for this browser) and the Add to Home Screen guide on iPhones/iPads (both always here, also after
 * the home banners are closed). Astrologers get the app's own rows first (packages, schedule, remedies, free chat,
 * Security; astrologer-settings-rows.tsx).
 */
export function SettingsMenu({ kind }: { kind: PrivateKind }) {
  const paths = settingsPaths(kind);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const homeScreen = useHomeScreen();
  const [guideOpen, setGuideOpen] = useState(false);
  const push = usePush();

  const items =
    kind === 'client'
      ? [
          { label: 'Security', href: paths.security, icon: ShieldCheck },
          { label: 'Change Email', href: paths.changeEmail, icon: Mail },
        ]
      : [];

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <h1 className="mb-4 text-center text-[28px] font-normal text-primary lg:text-[34px]">
        Settings
      </h1>
      <ul className="divide-y divide-dashed divide-app-primary-800/25">
        {kind === 'astrologer' ? <AstrologerSettingsRows rowClass={rowClass} /> : null}
        {items.map(item => (
          <li key={item.href}>
            <Link href={item.href} className={rowClass}>
              <item.icon className="h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="flex-1">{item.label}</span>
              <ChevronRight className="h-5 w-5" aria-hidden />
            </Link>
          </li>
        ))}
        {push.status === 'on' || push.status === 'off' || push.status === 'blocked' ? (
          <li className="py-4">
            <label className="flex w-full cursor-pointer items-center gap-4 font-app text-[19px] text-app-primary-800 lg:text-[20px]">
              <Bell className="h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="flex-1">Notifications</span>
              <Switch
                checked={push.status === 'on'}
                disabled={push.busy || push.status === 'blocked'}
                onCheckedChange={on => void (on ? push.turnOn() : push.turnOff())}
                className="data-[state=checked]:bg-app-primary-800 data-[state=unchecked]:bg-app-primary-800/20"
              />
            </label>
            {push.status === 'blocked' ? (
              <p className="mt-1 pl-10 font-app text-[14px] text-app-neutral-600">
                Blocked in this browser. Allow notifications for this site in the browser&apos;s
                site settings, then come back.
              </p>
            ) : push.failed ? (
              <p role="alert" className="mt-1 pl-10 font-app text-[14px] text-app-angry-500">
                Couldn&apos;t change notifications. Please try again.
              </p>
            ) : null}
          </li>
        ) : push.status === 'needs-home-screen' && homeScreen ? (
          <li>
            <button type="button" onClick={() => setGuideOpen(true)} className={rowClass}>
              <Bell className="h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="flex-1 text-left">Notifications</span>
              <span className="text-[15px] text-app-neutral-600">Add to Home Screen first</span>
            </button>
          </li>
        ) : null}
        {homeScreen ? (
          <li>
            <button type="button" onClick={() => setGuideOpen(true)} className={rowClass}>
              <Smartphone className="h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="flex-1 text-left">Add to Home Screen</span>
              {homeScreen.standalone ? (
                <span className="flex items-center gap-1 text-[15px] text-app-neutral-600">
                  <Check className="h-4 w-4" aria-hidden />
                  Added
                </span>
              ) : (
                <ChevronRight className="h-5 w-5" aria-hidden />
              )}
            </button>
          </li>
        ) : null}
        <li>
          <button type="button" onClick={() => setConfirmLogout(true)} className={rowClass}>
            <LogOut className="h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden />
            <span className="flex-1 text-left">Sign out</span>
          </button>
        </li>
      </ul>

      {homeScreen ? (
        <HomeScreenGuide
          state={homeScreen}
          kind={kind}
          open={guideOpen}
          onOpenChange={setGuideOpen}
        />
      ) : null}
      <ConfirmDialog
        open={confirmLogout}
        onOpenChange={setConfirmLogout}
        title="Sign out?"
        message="Are you sure you want to log out of your account? You can log back in anytime."
        cancelText="No"
        busy={leaving}
        onConfirm={() => {
          setLeaving(true);
          // Also ends the backend session (auth.ts events.signOut).
          void signOut({ redirectTo: '/' });
        }}
      />
    </div>
  );
}
