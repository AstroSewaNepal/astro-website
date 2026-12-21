'use client';

import clsx from 'clsx';
import { Check, ChevronUp } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useMicPicker } from '@/hooks/use-mic-picker';
import type { MicControl } from '@/lib/call/mic-devices';

/**
 * The small arrow on a call's mic button (boss, 2026-12-21): opens the list of this device's microphones, a tick on
 * the one in use. The mic button itself stays mute / unmute. Shows nothing when there is no choice to make (one
 * microphone) and on phones, which get the Speaker button instead (isPhone in mic-devices.ts). Put it in a `relative` wrapper around the mic button; `className` places it.
 */
export function MicPicker({
  control,
  ready,
  className,
}: {
  control: MicControl | null;
  ready: boolean;
  className?: string;
}) {
  const { mics, active, pick } = useMicPicker(control, ready);
  if (mics.length < 2) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Choose microphone"
        title="Choose microphone"
        className={clsx(
          'flex h-[22px] w-[22px] items-center justify-center rounded-full border border-[#8B5E3C] bg-[#F5F0E8] text-[#611508] shadow outline-none focus-visible:ring-2 focus-visible:ring-white',
          className,
        )}
      >
        <ChevronUp className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
      </DropdownMenuTrigger>
      {/* Drawn outside the page, above the call screens (z-60): it carries the app font and colours itself. */}
      <DropdownMenuContent
        side="top"
        align="center"
        collisionPadding={12}
        className="z-[80] w-[min(320px,calc(100vw-24px))] border-[#e8ddd0] bg-[#F8F3DF] p-2 font-app"
      >
        <DropdownMenuLabel className="px-2 pb-1 pt-0.5 text-[13px] font-medium text-[#611508]/70">
          Microphone
        </DropdownMenuLabel>
        {mics.map(mic => (
          <DropdownMenuItem
            key={mic.id}
            onSelect={() => void pick(mic.id)}
            className="gap-2 text-[15px] font-semibold text-[#611508] focus:bg-[#efe4d2] focus:text-[#611508]"
          >
            <Check
              className={clsx('h-4 w-4 shrink-0', mic.id !== active && 'invisible')}
              aria-hidden
            />
            <span className="line-clamp-2 min-w-0 flex-1 leading-5">{mic.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
