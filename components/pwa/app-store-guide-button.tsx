'use client';

import { useState } from 'react';

import { HomeScreenGuide } from '@/components/pwa/home-screen-guide';
import { useHomeScreen } from '@/hooks/use-home-screen';

/**
 * The "Download on the App Store" badge (boss, 2026-12-18): there is no App Store app, iPhones use the site from the
 * Home Screen, so the badge opens the Add to Home Screen guide. iPhones/iPads get the steps for their browser;
 * computers and Android phones get the general iPhone steps.
 */
export function AppStoreGuideButton({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const state = useHomeScreen();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label="Get AstroSewa on iPhone"
        onClick={() => setOpen(true)}
        className={className}
      >
        {children}
      </button>
      <HomeScreenGuide state={state} open={open} onOpenChange={setOpen} />
    </>
  );
}
