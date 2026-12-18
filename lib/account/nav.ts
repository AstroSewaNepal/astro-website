import type { ComponentType } from 'react';
import { Globe } from 'lucide-react';
import {
  AnalyticsIcon,
  AstroReportIcon,
  CustomerSupportIcon,
  RecurringIcon,
  ServicesIcon,
  SettingsIcon,
  UsersIcon,
  WalletIcon,
} from '@/components/account/app-icons';
import {
  AstrologersTabIcon,
  ChatTabIcon,
  EarningsTabIcon,
  HomeTabIcon,
  LiveTabIcon,
  RemediesTabIcon,
  SettingsTabIcon,
} from '@/components/account/tab-icons';
import type { AccountKind } from '@/lib/auth/account';

/**
 * Menus of the logged-in area, taken from the app (scope rule: only what the app does) in the Figma layout.
 * `soon` items have no page yet: they show greyed out until their feature doc ships, then drop the flag.
 */
export type AccountNavItem = {
  label: string;
  href: string;
  /** The app's own icon for the item: its tab bar icons for the tab pages, its drawer icons for the rest. */
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  /** Bottom tabs use the app's own tab bar icon instead. */
  tabIcon?: ComponentType<{ className?: string; active?: boolean }>;
  soon?: boolean;
};

export type AccountNav = {
  /** Phone bottom tabs: the app's tab bar, same order and icons. */
  tabs: AccountNavItem[];
  /** Desktop left sidebar, one array per group (dotted line between groups). */
  sidebar: AccountNavItem[][];
  /** The Profile drawer from the header button (the app's drawer). */
  drawer: AccountNavItem[][];
  /** Edit / view profile link under the name in the drawer. */
  profile: { label: string; href: string };
};

export type PrivateKind = Exclude<AccountKind, 'admin'>;

const home = (href: string): AccountNavItem => ({ label: 'Home', href, icon: HomeTabIcon });
/** The public site's landing page: an account's own Home is the app screen, so this is named apart from it. */
export const LANDING_NAV_ITEM: AccountNavItem = { label: 'Landing Page', href: '/', icon: Globe };
const landing = LANDING_NAV_ITEM;

const c = {
  // "Astrologers" everywhere, like the tab (boss, 2026-12-17).
  astroConnect: { label: 'Astrologers', href: '/astrologers', icon: AstrologersTabIcon },
  live: { label: 'Live', href: '/live', icon: LiveTabIcon },
  remedies: { label: 'Remedies', href: '/remedies', icon: RemediesTabIcon },
  consultations: { label: 'My Consultations', href: '/client/consultations', icon: RecurringIcon },
  following: { label: 'My Following', href: '/client/following', icon: UsersIcon },
  payments: { label: 'My Payments', href: '/client/payments', icon: WalletIcon },
  reports: { label: 'Astro Reports', href: '/client/reports', icon: AstroReportIcon },
  freeServices: { label: 'Free Services', href: '/free-services', icon: ServicesIcon },
  support: { label: 'Customer Support', href: '/client/support', icon: CustomerSupportIcon },
  settings: { label: 'Settings', href: '/client/settings', icon: SettingsIcon },
} satisfies Record<string, AccountNavItem>;

const a = {
  analytics: { label: 'Analytics', href: '/astrologer/analytics', icon: AnalyticsIcon },
  consultations: {
    label: 'My Consultations',
    href: '/astrologer/consultations',
    icon: RecurringIcon,
  },
  earnings: { label: 'My Earnings', href: '/astrologer/earnings', icon: EarningsTabIcon },
  // The app's astrologer Remedies tab: the shop (no cart); their own remedies are under Manage.
  remedies: { label: 'Remedies', href: '/astrologer/remedies', icon: RemediesTabIcon },
  support: { label: 'Customer Support', href: '/astrologer/support', icon: CustomerSupportIcon },
  settings: { label: 'Settings', href: '/astrologer/settings', icon: SettingsIcon },
} satisfies Record<string, AccountNavItem>;

export const ACCOUNT_NAV: Record<PrivateKind, AccountNav> = {
  client: {
    tabs: [
      { ...home('/client'), tabIcon: HomeTabIcon },
      { ...c.astroConnect, label: 'Astrologers', tabIcon: AstrologersTabIcon },
      // The app's tab says "Watch Live" (tabBar:watchLive); the sidebar and drawer keep the short "Live".
      { ...c.live, label: 'Watch Live', tabIcon: LiveTabIcon },
      { ...c.consultations, label: 'Consultations', tabIcon: ChatTabIcon },
      { ...c.remedies, tabIcon: RemediesTabIcon },
    ],
    sidebar: [
      [home('/client'), c.astroConnect, c.live, c.remedies, c.consultations],
      [c.following, c.payments, c.reports, c.freeServices],
      [c.support, c.settings, landing],
    ],
    // Home first: the site header's own Home goes to the public landing page, so the drawer needs the account's.
    drawer: [
      [home('/client'), c.following, c.freeServices, c.payments, c.reports, c.consultations],
      [c.support, c.settings, landing],
    ],
    profile: { label: 'Edit Profile', href: '/client/profile' },
  },
  astrologer: {
    tabs: [
      { ...home('/astrologer'), tabIcon: HomeTabIcon },
      { ...a.consultations, label: 'Consultations', tabIcon: ChatTabIcon },
      { ...a.earnings, label: 'Earnings', tabIcon: EarningsTabIcon },
      { ...a.remedies, label: 'Remedies', tabIcon: RemediesTabIcon },
      { ...a.settings, tabIcon: SettingsTabIcon },
    ],
    sidebar: [
      [home('/astrologer'), a.analytics, a.consultations, a.earnings, a.remedies],
      [a.support, a.settings, landing],
    ],
    drawer: [[home('/astrologer'), a.analytics, a.consultations, a.support], [landing]],
    profile: { label: 'View Profile', href: '/astrologer/profile' },
  },
};

/** /client and /astrologer pages (not the public /astrologer-profile/... pages). */
export function isAccountPage(pathname: string | null): boolean {
  if (!pathname) return false;
  return ['/client', '/astrologer'].some(
    root => pathname === root || pathname.startsWith(`${root}/`),
  );
}

/**
 * Public pages that a logged-in client sees inside their account shell (sidebar + bottom tabs), like the app's tabs.
 * Guests see them in the plain site layout.
 */
// /payment: the return page after a gateway (logged-in clients only).
const CLIENT_SHELL_PAGES = [
  '/free-services',
  '/astrologers',
  '/astrologer-profile',
  '/payment',
  '/live',
  '/remedies',
  '/remedy',
];

export function isClientShellPage(pathname: string | null): boolean {
  if (!pathname) return false;
  return CLIENT_SHELL_PAGES.some(root => pathname === root || pathname.startsWith(`${root}/`));
}

/**
 * Pages that belong under another page of the area: a profile is opened from the Astro Connect list, its packages
 * from the profile, and schedule appointment from the packages.
 */
const PARENT_PAGES: {
  pattern: RegExp;
  parent: (match: RegExpMatchArray, search: URLSearchParams) => string;
}[] = [
  { pattern: /^\/astrologer-profile\/[^/]+$/, parent: () => '/astrologers' },
  // A stream is opened from the live list.
  { pattern: /^\/live\/[^/]+$/, parent: () => '/live' },
  // The shop: a category, a product and the cart all belong under Remedies.
  { pattern: /^\/remedies\/[^/]+$/, parent: () => '/remedies' },
  { pattern: /^\/remedy\/[^/]+$/, parent: () => '/remedies' },
  { pattern: /^\/client\/cart$/, parent: () => '/remedies' },
  // The web app's horoscope (the native app's screens) opens from Free Services.
  { pattern: /^\/client\/(horoscope|kundali|kundali-matching)$/, parent: () => '/free-services' },
  // Notifications open from the bell: back goes Home (boss, 2026-12-18: a back arrow instead of the menu).
  { pattern: /^\/(client|astrologer)\/notifications$/, parent: m => `/${m[1]}` },
  // The astrologer's packages and schedule are opened from Settings.
  { pattern: /^\/astrologer\/(packages|schedule)$/, parent: () => '/astrologer/settings' },
  // The astrologer's Edit Profile goes back to their profile.
  { pattern: /^\/astrologer\/profile\/edit$/, parent: () => '/astrologer/profile' },
  // The astrologer's Remedies tab: Manage Remedies and its form, then a category and a product of the shop.
  { pattern: /^\/astrologer\/remedies\/manage$/, parent: () => '/astrologer/remedies' },
  {
    pattern: /^\/astrologer\/remedies\/manage\/[^/]+$/,
    parent: () => '/astrologer/remedies/manage',
  },
  { pattern: /^\/astrologer\/remedies\/[^/]+$/, parent: () => '/astrologer/remedies' },
  { pattern: /^\/astrologer\/remedy\/[^/]+$/, parent: () => '/astrologer/remedies' },
  // Going live is started from the Live card on Home.
  { pattern: /^\/astrologer\/live$/, parent: () => '/astrologer' },
  // An astrologer moves a booking from its card on Home.
  { pattern: /^\/astrologer\/consultations\/[^/]+\/reschedule$/, parent: () => '/astrologer' },
  // A saved report goes back to its tab of Astro Reports (its edit form goes back to it, one level up).
  {
    pattern: /^\/client\/reports\/(kundali|match)\/[^/]+$/,
    parent: m => (m[1] === 'match' ? '/client/reports?tab=match' : '/client/reports'),
  },
  {
    pattern: /^(\/astrologer-profile\/[^/]+)\/schedule$/,
    // Booking from a plan and moving a booking both start on My Consultations.
    parent: (m, search) =>
      search.has('booking') || search.has('plan') ? '/client/consultations' : `${m[1]}/packages`,
  },
];

/** Pages that draw their own back control (the chat), so the shell's back link would only take room from them. */
export function hasOwnBack(pathname: string): boolean {
  // The product page links back to its category itself.
  return (
    /^\/(client|astrologer)\/consultations\/[^/]+$/.test(pathname) ||
    /^\/(astrologer\/)?remedy\/[^/]+$/.test(pathname) ||
    // A category draws back on its photo top (the astrologer's Manage pages keep the shell's).
    /^\/(astrologer\/)?remedies\/(?!manage$)[^/]+$/.test(pathname)
  );
}

/**
 * The shop's inside pages (a category, a product, the cart, the orders): on phones and tablets they show no site header, each draws its
 * own top as in the Remedies design (boss's Figma, 2026-12-18).
 */
export function hasOwnTop(pathname: string | null | undefined): boolean {
  const path = pathname ?? '';
  return (
    /^\/(astrologer\/)?(remedy|remedies)\/[^/]+$/.test(path) ||
    path === '/client/cart' ||
    path === '/client/payments' ||
    /^\/astrologer\/remedies\/manage\/[^/]+$/.test(path)
  );
}

/**
 * Where "back" goes, or null on first-level pages (no back there: the sidebar or the tabs/drawer cover them):
 * the known parent, else one level up (/client/settings/security -> /client/settings).
 */
export function parentPage(pathname: string, search?: URLSearchParams | null): string | null {
  for (const { pattern, parent } of PARENT_PAGES) {
    const match = pathname.match(pattern);
    if (match) return parent(match, search ?? new URLSearchParams());
  }
  const parts = pathname.split('/').filter(Boolean);
  return parts.length > 2 ? `/${parts.slice(0, -1).join('/')}` : null;
}

/** Page title for a path in the logged-in area (sidebar labels first: tab labels are shortened). */
export function accountPageTitle(kind: PrivateKind, pathname: string): string | null {
  const nav = ACCOUNT_NAV[kind];
  if (pathname === nav.profile.href) return nav.profile.label;
  const items = [...nav.sidebar.flat(), ...nav.drawer.flat(), ...nav.tabs];
  return items.find(item => item.href === pathname)?.label ?? null;
}
