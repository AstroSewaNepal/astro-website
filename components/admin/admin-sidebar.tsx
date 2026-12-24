'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  LayoutDashboard,
  Menu,
  X,
  Sparkles,
  Package,
  Truck,
  ShoppingBag,
  Percent,
  BadgeCheck,
  Gift,
  Users,
  Banknote,
  BarChart3,
  Flag,
  MessageCircle,
  Ticket,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  // { href: "/admin/posts", icon: FileText, label: "Posts" },
  // { href: "/admin/tags", icon: Tag, label: "Tags" },
  // { href: "/admin/authors", icon: Users, label: "Authors" },
  { href: '/admin/remedies', icon: Sparkles, label: 'Remedies Category' },
  { href: '/admin/remedy-products', icon: Package, label: 'Remedy Products' },
  { href: '/admin/remedy-orders', icon: ShoppingBag, label: 'Remedies Orders' },
  { href: '/admin/gifts', icon: Gift, label: 'Gifts' },
  { href: '/admin/vouchers', icon: Ticket, label: 'Vouchers' },
  { href: '/admin/delivery-charges', icon: Truck, label: 'Delivery Charges' },
  { href: '/admin/commission', icon: Percent, label: 'Commission' },
  { href: '/admin/astrologer-verification', icon: BadgeCheck, label: 'Astrologer Verification' },
  { href: '/admin/astrologers', icon: Users, label: 'Astrologers' },
  { href: '/admin/free-chat', icon: MessageCircle, label: 'Free Chat' },
  { href: '/admin/payouts', icon: Banknote, label: 'Payouts' },
  { href: '/admin/reports', icon: Flag, label: 'Content Reports' },
  { href: '/admin/remedy-analytics', icon: BarChart3, label: 'Remedy Analytics' },
];

/** The panel's brand, links and footer; the desktop sidebar and the phone drawer share it. */
function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <>
      {/* Brand */}
      <div className="px-6 py-5 border-b border-[#4a1006]">
        <Link href="/" onClick={onNavigate} className="block">
          <span className="text-[#F8F3DF] font-mukta text-lg font-semibold tracking-wide">
            Astro Sewa
          </span>
          <p className="text-[#F8F3DF]/50 text-xs font-mukta mt-0.5">Admin Panel</p>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          const isActive = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors font-mukta text-sm ${
                isActive
                  ? 'bg-[#4a1006] text-[#F8F3DF]'
                  : 'text-[#F8F3DF]/70 hover:text-[#F8F3DF] hover:bg-[#4a1006]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-[#4a1006]">
        <p className="text-[#F8F3DF]/30 text-xs font-mukta">© Astro Sewa</p>
      </div>
    </>
  );
}

/** Desktop: the fixed sidebar. Phones and tablets use AdminMobileNav in the header instead. */
export default function AdminSidebar() {
  return (
    <aside
      className="hidden w-64 shrink-0 flex-col h-full lg:flex"
      style={{ backgroundColor: '#611508' }}
    >
      <SidebarBody />
    </aside>
  );
}

/** Below desktop: a menu button that slides the same sidebar in from the left; picking a page closes it. */
export function AdminMobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        aria-label="Open menu"
        className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/40 data-[state=closed]:animate-[drawer-fade-out_300ms_ease-out] data-[state=open]:animate-[drawer-fade-in_300ms_ease-out] motion-reduce:animate-none lg:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-[71] flex w-[80vw] max-w-[288px] flex-col shadow-2xl outline-none data-[state=closed]:animate-[drawer-out_300ms_ease-out] data-[state=open]:animate-[drawer-in_300ms_ease-out] motion-reduce:animate-none lg:hidden"
          style={{ backgroundColor: '#611508' }}
        >
          <DialogPrimitive.Title className="sr-only">Admin menu</DialogPrimitive.Title>
          <DialogPrimitive.Close
            aria-label="Close menu"
            className="absolute right-3 top-4 flex h-9 w-9 items-center justify-center rounded-full text-[#F8F3DF]/80 hover:bg-[#4a1006]"
          >
            <X className="h-5 w-5" />
          </DialogPrimitive.Close>
          <SidebarBody onNavigate={() => setOpen(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
