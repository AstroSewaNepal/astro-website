'use client';

import { useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, ChevronDown, Copy, Ellipsis, Menu, Share, SquarePlus, X } from 'lucide-react';

import type { HomeScreenState } from '@/hooks/use-home-screen';
import type { PrivateKind } from '@/lib/account/nav';

type Step = { text: React.ReactNode };

const iconClass = 'inline h-[18px] w-[18px] -translate-y-px text-[#0a64d8]';
const ShareIcon = () => <Share className={iconClass} strokeWidth={2} aria-label="Share" />;
const AddIcon = () => <SquarePlus className={iconClass} strokeWidth={2} aria-hidden />;
const MoreIcon = () => <Ellipsis className={iconClass} strokeWidth={2.5} aria-label="More" />;
const PageMenuIcon = () => <Menu className={iconClass} strokeWidth={2.5} aria-label="Menu" />;
const ViewMoreIcon = () => (
  <ChevronDown className={iconClass} strokeWidth={2.5} aria-label="View More" />
);

function stepsFor(state: HomeScreenState): Step[] {
  const openStep: Step = {
    text: (
      <>
        Open <b>AstroSewa</b> from its new icon (sign in again if asked).
      </>
    ),
  };
  const addStep: Step = {
    text: (
      <>
        Tap <b>Add to Home Screen</b> <AddIcon />, then <b>Add</b>.
      </>
    ),
  };
  // iPhone Safari 26+ (as tested on an iPhone 16 Pro Max, 2026-12-16): ≡ in the address bar -> Share -> View More.
  if (state.browser === 'safari' && state.device === 'iphone' && state.pageMenu) {
    return [
      {
        text: (
          <>
            Tap <PageMenuIcon /> in the address bar at the bottom.
          </>
        ),
      },
      {
        text: (
          <>
            Tap <b>Share</b> <ShareIcon />.
          </>
        ),
      },
      {
        text: (
          <>
            Tap <b>View More</b> <ViewMoreIcon />.
          </>
        ),
      },
      addStep,
      openStep,
    ];
  }
  if (state.browser === 'safari') {
    const where = state.device === 'ipad' ? 'at the top right' : 'at the bottom of Safari';
    return [
      {
        text: (
          <>
            Tap <b>Share</b> <ShareIcon /> {where} (behind <MoreIcon /> if you can&apos;t see it).
          </>
        ),
      },
      addStep,
      openStep,
    ];
  }
  // Another browser: the steps are for Safari (step 1 sends them there), whose version can't be read from here, so
  // they cover both Safari layouts.
  return [
    {
      text: (
        <>
          In Safari, tap <b>Share</b> <ShareIcon /> (behind <PageMenuIcon /> or <MoreIcon /> if you
          can&apos;t see it).
        </>
      ),
    },
    {
      text: (
        <>
          Tap <b>Add to Home Screen</b> <AddIcon /> (under <b>View More</b> on newer iPhones), then{' '}
          <b>Add</b>.
        </>
      ),
    },
    openStep,
  ];
}

/**
 * Step 1 for every iPhone/iPad browser (CEO, 2026-12-20): the guide is for Safari, so it starts there, with the link
 * to copy for anyone in Chrome, an app's browser and so on.
 */
function safariStep(state: HomeScreenState): Step {
  return {
    text: (
      <>
        Open this page in <b>Safari</b>.{' '}
        {state.browser === 'in-app' ? (
          <>
            Tap <MoreIcon /> and choose <b>Open in Safari</b>, or copy the link below.
          </>
        ) : (
          <>Copy the link below and paste it into Safari.</>
        )}
        <CopyLink className="mt-2" />
      </>
    ),
  };
}

/**
 * Not on an iPhone/iPad (the App Store badge on a computer or Android phone): steps to follow on the iPhone later.
 * The iOS version is unknown here, so the steps cover both Safari layouts.
 */
function genericSteps(): Step[] {
  return [
    {
      text: (
        <>
          Open <b>astrosewa.com</b> in <b>Safari</b>.
        </>
      ),
    },
    {
      text: (
        <>
          Tap <b>Share</b> <ShareIcon /> (behind <PageMenuIcon /> or <MoreIcon /> if you can&apos;t
          see it).
        </>
      ),
    },
    {
      text: (
        <>
          Tap <b>Add to Home Screen</b> <AddIcon /> (under <b>View More</b> on newer iPhones), then{' '}
          <b>Add</b>.
        </>
      ),
    },
    {
      text: (
        <>
          Open <b>AstroSewa</b> from its new icon.
        </>
      ),
    },
  ];
}

/** Why bother (CEO, 2026-12-16): the web app's pluses over the store app, kept very short. */
function Advantages({ kind = 'client' }: { kind?: PrivateKind }) {
  const items = [
    'No install needed',
    'Updates on its own',
    kind === 'astrologer' ? 'Booking & call alerts' : 'Booking & chat alerts',
    'Almost no storage',
  ];
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-left">
      {items.map(item => (
        <li
          key={item}
          className="flex items-start gap-1.5 font-app text-[13.5px] leading-snug text-[#4a1a1a]"
        >
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15B763]" strokeWidth={2.5} aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
}

/** Copies the site's address. Some in-app browsers block the clipboard API: the old copy command is the fallback. */
function CopyLink({ className }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  const fallback = (url: string) => {
    const field = document.createElement('textarea');
    field.value = url;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    const ok = document.execCommand('copy');
    field.remove();
    if (ok) setCopied(true);
  };
  // The dialog's content only renders in the browser (when opened), so window is there.
  const url = window.location.origin;
  const copy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => setCopied(true), () => fallback(url));
    } else {
      fallback(url);
    }
  };
  // A share field (Rabin, 2026-12-20): the link in a rounded box with COPY at its end.
  return (
    <div
      className={clsx(
        'flex h-[44px] w-full items-center gap-2 rounded-full border border-[#BE7B71] bg-[#FFFAE6] pl-4 pr-1',
        className,
      )}
    >
      <span className="min-w-0 flex-1 truncate text-left font-app text-[14px] text-[#4a1a1a]">
        {window.location.host}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? 'Link copied' : 'Copy link'}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#720A0B] px-4 font-app text-[13px] font-semibold uppercase tracking-wide text-white"
      >
        {copied ? (
          <Check className="h-4 w-4" aria-hidden />
        ) : (
          <Copy className="h-4 w-4" aria-hidden />
        )}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

/**
 * How to add the site to the iPhone/iPad Home Screen, in the app's popup style (LocationAccessPrompt modal): icon,
 * title, why, numbered steps for this browser, one button. Opened by the home banner, the Settings row and the App
 * Store badges (footer, download section). `state` null = not an iPhone/iPad: the general steps for an iPhone.
 */
export function HomeScreenGuide({
  state,
  kind,
  open,
  onOpenChange,
  settingsHint = false,
}: {
  state: HomeScreenState | null;
  /** Which alerts the "why" list names; visitors who may be logged out count as clients. */
  kind?: PrivateKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opened from the home banner: say the guide stays in Settings, so closing it loses nothing. */
  settingsHint?: boolean;
}) {
  let title = 'Want to use AstroSewa like an app?';
  let body: React.ReactNode;
  const steps = (list: Step[]) => (
    <ol className="flex flex-col gap-2.5 text-left">
      {list.map((step, i) => (
        <li key={i} className="flex gap-3 font-app text-[15px] leading-snug text-[#4a1a1a]">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#720A0B] text-[13px] font-semibold text-white">
            {i + 1}
          </span>
          <span className="pt-0.5">{step.text}</span>
        </li>
      ))}
    </ol>
  );
  if (!state) {
    title = 'AstroSewa on your iPhone';
    body = (
      <>
        <Advantages kind={kind} />
        <p className="-mb-1 text-left font-app text-[14px] font-semibold text-[#720A0B]">
          On your iPhone or iPad:
        </p>
        {steps(genericSteps())}
      </>
    );
  } else if (state.standalone) {
    title = "You're all set";
    body = (
      <p className="font-app text-[15px] leading-relaxed text-[#4a1a1a]">
        AstroSewa is on your Home Screen. Keep opening it from there.
      </p>
    );
  } else {
    body = (
      <>
        <Advantages kind={kind} />
        <p className="-mb-1 text-left font-app text-[14px] font-semibold text-[#720A0B]">
          Add it to your Home Screen:
        </p>
        {steps([safariStep(state), ...stepsFor(state)])}
      </>
    );
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-black/60" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-[81] flex max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-[400px] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-[20px] bg-[#f8f0dc] px-5 pb-5 pt-8 text-center shadow-xl outline-none"
        >
          <DialogPrimitive.Close
            aria-label="Close"
            className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#720A0B] text-white"
          >
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
          <Image
            src="/apple-touch-icon.png"
            alt=""
            width={60}
            height={60}
            className="mx-auto rounded-[14px] shadow-[0_2px_8px_rgba(92,56,23,0.18)]"
          />
          <DialogPrimitive.Title className="font-app text-[21px] font-semibold leading-snug text-[#720A0B] text-balance">
            {title}
          </DialogPrimitive.Title>
          {body}
          <DialogPrimitive.Close className="mt-1 h-[44px] w-full rounded-full bg-[#720A0B] font-app text-[17px] text-white">
            {state?.standalone ? 'Done' : 'Got it'}
          </DialogPrimitive.Close>
          {settingsHint && state && !state.standalone ? (
            <p className="-mt-1 font-app text-[13px] leading-relaxed text-[#7a5a4a]">
              You can open this guide again at any time from <b>Settings</b>.
            </p>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
