import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SessionProvider } from 'next-auth/react';
import { auth } from '@/auth';
import { isAdminSession } from '@/lib/admin-access';
import { accountHome } from '@/lib/auth/account';
import AdminLogin from '@/components/admin/admin-login';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};
import { QueryProvider } from '@/providers/query-provider';
import AdminSidebar from '@/components/admin/admin-sidebar';
import AdminHeader from '@/components/admin/admin-header';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  // The admin login lives here (not linked anywhere public); /login is the client/astrologer sign-in.
  if (!session?.user) return <AdminLogin />;
  if (!isAdminSession(session)) redirect(accountHome(session.user.roles));

  return (
    // SessionProvider passes the server session to useSession() in client hooks
    // Providing session prop avoids an extra network round-trip on mount
    <SessionProvider session={session}>
      <QueryProvider>
        <div className="flex h-screen bg-neutral-50 overflow-hidden">
          <AdminSidebar />
          <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
            <AdminHeader user={session.user} />
            <main className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 lg:p-8">{children}</main>
          </div>
        </div>
      </QueryProvider>
    </SessionProvider>
  );
}
