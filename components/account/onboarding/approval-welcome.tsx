'use client';

import { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';

import { useBackendClient } from '@/hooks/use-backend-client';
import {
  type OnboardingStatus,
  shouldShowWelcome,
  welcomeSeenKey,
  welcomeSeenPath,
} from '@/lib/account/astrologer-onboarding';

// The app's astrologerWelcome text (ap src/i18n/en.ts).
const TEXT = {
  title: 'Congratulations!',
  withDefaults:
    'Your account has been approved. To get you started we have set your working hours and created consultation packages and subscription plans for you. You can change them anytime from Settings. When you are ready to take bookings, turn on Schedule on your home screen.',
  plain:
    'Your account has been approved. You can manage your packages and working hours anytime from Settings. When you are ready to take bookings, turn on Schedule on your home screen.',
};

function readSeen(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/**
 * Shown once per astrologer, within 30 days of approval. Closing it is saved on the server (approvalWelcomeSeenAt, shared
 * with the app) and in this browser (covers a failed save). defaultSetupApplied says whether approval really created
 * packages and a schedule.
 */
export function ApprovalWelcome({
  astrologerId,
  status,
}: {
  astrologerId: string;
  status: OnboardingStatus | null | undefined;
}) {
  const backend = useBackendClient();
  const key = welcomeSeenKey(astrologerId);
  // The gate renders this only once the status has loaded, in the browser, so deciding once is enough.
  const [open, setOpen] = useState(() => shouldShowWelcome(status, readSeen(key), Date.now()));

  const dismiss = () => {
    try {
      localStorage.setItem(key, '1');
    } catch {
      // No storage: the server copy below still keeps it closed.
    }
    setOpen(false);
    backend.put(welcomeSeenPath(astrologerId)).catch(() => {
      // The browser flag above still hides it here; another device may show it once more.
    });
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={next => (next ? setOpen(true) : dismiss())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/45" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-[81] w-[calc(100vw-32px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-[20px] bg-[#f8f0dc] px-6 pb-6 pt-8 text-center shadow-xl outline-none">
          <DialogPrimitive.Title className="font-app text-[22px] font-semibold leading-snug text-[#720A0B]">
            {TEXT.title}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-3 font-app text-[15px] leading-relaxed text-[#4a1a1a]">
            {status?.defaultSetupApplied ? TEXT.withDefaults : TEXT.plain}
          </DialogPrimitive.Description>
          <DialogPrimitive.Close className="mt-6 h-[44px] min-w-[140px] rounded-full bg-[#720A0B] px-6 font-app text-[17px] text-white">
            OK
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
