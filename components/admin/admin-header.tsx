'use client';

import { AdminMobileNav } from '@/components/admin/admin-sidebar';
import UserMenu from '@/components/common/user-menu';
import type { Session } from 'next-auth';

type AdminHeaderProps = {
  user: NonNullable<Session['user']>;
};

export default function AdminHeader({ user }: AdminHeaderProps) {
  return (
    <header className="h-16 px-4 sm:px-6 border-b border-neutral-200 bg-white flex items-center justify-between gap-3 shrink-0">
      <div className="flex min-w-0 items-center gap-2">
        <AdminMobileNav />
        <h1 className="truncate font-mukta text-lg font-medium text-neutral-800">Admin Dashboard</h1>
      </div>

      <UserMenu user={user} triggerClassName="hover:bg-neutral-100" />
    </header>
  );
}
