'use client';

import { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import clsx from 'clsx';

import { useBackCloses } from '@/hooks/use-back-closes';

const LANGUAGES = [
  { id: 'en', label: 'English (EN)', available: true },
  // The web app has no Nepali yet: shown like the app's list, but it can't be picked.
  { id: 'ne', label: 'Nepali (NE)', available: false },
] as const;

/**
 * The app's language sheet (HomeScreenHeader): "Select Language", its two radios and Apply. `children` is the
 * header's language pill, which opens it. Values from the app: 16px corners, 24px side padding, 20/26 semibold
 * title, 20px radios with a 12px dot, 16/22 labels (bold when picked), a 42px Apply button. The phone's back button
 * closes it.
 */
export function LanguageSheet({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const [isOpen, setOpen] = useState(false);
  const { open, close } = useBackCloses(isOpen, setOpen);
  // Only English can be picked for now, so the choice never changes.
  const picked = 'en';

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={next => (next ? open() : close())}>
      <DialogPrimitive.Trigger className={className} aria-label="Language: English">
        {children}
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/50 data-[state=closed]:animate-[drawer-fade-out_300ms_ease-out] data-[state=open]:animate-[drawer-fade-in_300ms_ease-out] motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={clsx(
            'fixed z-[71] flex flex-col gap-3 bg-app-secondary px-6 pt-4 font-app outline-none',
            // Phones: the app's bottom sheet. Wider screens: a centred dialog.
            'inset-x-0 bottom-0 rounded-t-2xl pb-[calc(2rem+env(safe-area-inset-bottom))] data-[state=closed]:animate-[sheet-out_300ms_ease-out] data-[state=open]:animate-[sheet-in_300ms_ease-out]',
            'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[400px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-8 sm:shadow-xl sm:data-[state=closed]:animate-[drawer-fade-out_200ms_ease-out] sm:data-[state=open]:animate-[drawer-fade-in_200ms_ease-out]',
            'motion-reduce:animate-none',
          )}
        >
          <DialogPrimitive.Title className="mb-3 text-[20px] font-semibold leading-[26px] text-app-primary-800">
            Select Language
          </DialogPrimitive.Title>
          <div role="radiogroup" aria-label="Language">
            {LANGUAGES.map(language => {
              const on = language.id === picked;
              return (
                <button
                  key={language.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={!language.available}
                  className="flex w-full items-center py-3 text-left outline-none focus-visible:underline disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span
                    aria-hidden
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-app-primary-800"
                  >
                    {on ? <span className="h-3 w-3 rounded-full bg-app-primary-800" /> : null}
                  </span>
                  <span
                    className={clsx(
                      'ml-4 text-[16px] leading-[22px] text-app-primary-800',
                      on ? 'font-bold' : 'font-medium',
                    )}
                  >
                    {language.label}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={close}
            className="flex h-[42px] w-full items-center justify-center rounded-[25px] bg-app-primary-800 px-6 font-raleway text-[16px] font-medium leading-[22px] text-app-secondary"
          >
            Apply
          </button>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
