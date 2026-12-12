'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';

import { ConfirmDialog } from '@/components/account/confirm-dialog';

/** The app's "Back to Login Page": signs out, after a confirm. */
export function SignOutButton({
  className,
  label = 'Back to Login Page',
  renderTrigger,
}: {
  className?: string;
  label?: string;
  /** Draw your own button (the Profile drawer's row); it gets the function that opens the confirm. */
  renderTrigger?: (open: () => void) => React.ReactNode;
}) {
  const [confirm, setConfirm] = useState(false);
  const [leaving, setLeaving] = useState(false);
  return (
    <>
      {renderTrigger ? (
        renderTrigger(() => setConfirm(true))
      ) : (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className={`flex h-[56px] w-full items-center justify-center rounded-full border border-primary font-app text-lg text-primary ${className ?? ''}`}
        >
          {label}
        </button>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Sign out?"
        message="Are you sure you want to log out of your account? You can log back in anytime."
        cancelText="No"
        busy={leaving}
        onConfirm={() => {
          setLeaving(true);
          // Also ends the backend session (auth.ts events.signOut).
          void signOut({ redirectTo: '/login?role=astrologer' });
        }}
      />
    </>
  );
}
