'use client';

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import clsx from 'clsx';
import { ChevronLeft, Search } from 'lucide-react';
import { useSession, signOut } from 'next-auth/react';
import AstroSewaLogo from '@/components/logo';
import UserLineIcon from '@/components/icons/user/user-line';
import ChevronDownIcon from '@/components/icons/chevron-down';
import LanguageEarthIcon from '@/components/icons/language/earth';
import { ArrowDownFillIcon, GlobeIcon } from '@/components/account/app-icons';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { ELanguage } from '@/components/enums/language.enum';
import { HOROSCOPE_DATA } from '@/components/pages/landing/today-horoscope/horoscope-data.const';
import {
  HOROSCOPE_RANGE_NAV_OPTIONS,
  horoscopeListPageHref,
} from '@/lib/constants/horoscope-range-nav';
import { zodiacEnglishDetailHref } from '@/lib/constants/zodiac-sign-nav';
import { horoscopeEn, type HoroscopeMessages, useHoroscopeLocaleOptional } from '@/lib/i18n';
import { HOROSCOPE_SIGNS } from '@/lib/types/horoscope';
import { AccountMenu } from '@/components/account/account-menu';
import { LanguageSheet } from '@/components/account/language-sheet';
import { ShellSearch } from '@/components/account/shell-search';
import { AstrologerQuickLinks } from '@/components/astrologer/quick-links';
import { NotificationBell } from '@/components/notifications/notification-bell';
import {
  hasOwnTop,
  isAccountPage,
  isClientShellPage,
  parentPage,
  type PrivateKind,
} from '@/lib/account/nav';
import { type HeaderSearchTarget, useHeaderSearchTarget } from '@/lib/header-search';
import { accountKind } from '@/lib/auth/account';

type NavChild = {
  title: string;
  link?: string;
  children?: { title: string; link: string }[];
};

type NavItem = {
  title: string;
  link?: string;
  children?: NavChild[];
};

function buildLandingNav(uiLanguage: ELanguage, d: HoroscopeMessages): NavItem[] {
  const horoscopeChildren = HOROSCOPE_RANGE_NAV_OPTIONS.map(opt => ({
    title: uiLanguage === ELanguage.NEPALI ? opt.labelNp : opt.labelEn,
    link: horoscopeListPageHref(opt.type, uiLanguage),
  }));

  const englishZodiacGroup = uiLanguage === ELanguage.NEPALI ? 'अङ्ग्रेजी राशि' : 'English Zodiac';

  const englishZodiacChildren = HOROSCOPE_SIGNS.map((slug, i) => ({
    title: HOROSCOPE_DATA[ELanguage.ENGLISH][i]!.name,
    link: zodiacEnglishDetailHref(slug),
  }));

  return [
    {
      title: d.header.nav.horoscope,
      link: horoscopeListPageHref('today', uiLanguage),
      children: horoscopeChildren,
    },
    {
      title: d.header.nav.zodiacSigns,
      link: '/zodiac-sign',
      children: [{ title: englishZodiacGroup, children: englishZodiacChildren }],
    },
    {
      title: d.header.nav.kundali,
      link: '/kundali-details',
      children: [
        { title: 'Free Kundali', link: '/free-kundali' },
        { title: 'Free Kundali Matching', link: '/kundali-matching' },
      ],
    },
    { title: d.header.nav.compatibility, link: '/compatibility' },
    { title: d.header.nav.pujaBidhi, link: '/puja-bidhi', children: [] },
    { title: d.header.nav.remedies, link: '/remedies' },
    {
      title: d.header.nav.calculator,
      link: '/calculators',
      children: [
        { title: 'Love Calculator', link: '/calculators/love-calculator' },
        { title: 'Numerology Calculator', link: '/calculators/numerology-calculator' },
        { title: 'Sun Sign Calculator', link: '/calculators/sun-sign-calculator' },
        { title: 'Mangal Dosha Calculator', link: '/calculators/mangal-dosha-calculator' },
        { title: 'Dasha Calculator', link: '/calculators/dasha-calculator' },
        { title: 'Moon Phase Calculator', link: '/calculators/moon-phase-calculator' },
        { title: 'Rashi Calculator', link: '/calculators/rashi-calculator' },
      ],
    },
    {
      title: d.header.nav.aboutUs,
      link: '/about-us',
      children: [{ title: 'Download App', link: '/download-app' }],
    },
    { title: d.header.nav.blog, link: '/blogs' },
    {
      title: uiLanguage === ELanguage.NEPALI ? 'क्यालेन्डर' : 'Calendar',
      children: [
        {
          title: uiLanguage === ELanguage.NEPALI ? 'नेपाली पात्रो' : 'Nepali Calendar',
          link: '/calendar/nepali',
        },
        {
          title: uiLanguage === ELanguage.NEPALI ? 'पञ्चाङ्ग पात्रो' : 'Panchang Calendar',
          link: '/calendar/panchang',
        },
      ],
    },
  ];
}

/**
 * The website menu (public pages). Signed in, its first item is the web app's Home instead of the landing page
 * (boss, 2026-12-18).
 */
function buildMobileNav(
  uiLanguage: ELanguage,
  d: HoroscopeMessages,
  home: '/client' | '/astrologer' | null,
): NavItem[] {
  const first = home
    ? { title: d.header.mobile.webAppHome, link: home }
    : { title: d.header.mobile.home, link: '/' };
  return [first, ...buildLandingNav(uiLanguage, d)];
}

function desktopNavItemActive(pathname: string, item: NavItem): boolean {
  const path = item.link?.split('?')[0];

  const matchesPath = (candidate: string) =>
    pathname === candidate || pathname.startsWith(`${candidate}/`);

  if (path) {
    if (path === '/horoscope') {
      return pathname.startsWith('/horoscope');
    }
    if (path === '/zodiac-sign') {
      return pathname.startsWith('/zodiac-sign');
    }
    if (path === '/compatibility') {
      return pathname.startsWith('/compatibility');
    }

    if (matchesPath(path)) {
      return true;
    }
  }

  if (item.children?.some(child => child.link && matchesPath(child.link))) {
    return true;
  }

  return false;
}

const NavIcon = ({ onClick }: { onClick: () => void }) => {
  return (
    <button onClick={onClick} className="cursor-pointer">
      <svg
        className="acct:w-10"
        width="48"
        height="36"
        viewBox="0 0 48 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="7.7207" y="7.26404" width="33.6" height="4.54054" rx="2.27027" fill="#691709" />
        <rect x="7.7207" y="14.5297" width="27.2432" height="4.54054" rx="2.27027" fill="#691709" />
        <rect x="7.7207" y="21.7953" width="18.6162" height="4.54054" rx="2.27027" fill="#691709" />
      </svg>
    </button>
  );
};

const CloseIcon = ({ onClick }: { onClick: () => void }) => {
  return (
    <button onClick={onClick} className="cursor-pointer">
      <svg
        width="29"
        height="29"
        viewBox="0 0 29 29"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="29" height="29" rx="14.5" fill="rgba(105, 23, 9, 0.13)" />
        <path
          d="M10 10L19 19M19 10L10 19"
          stroke="#691709"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
};

function LandingHeaderClient() {
  const pathname = usePathname();
  const { data: session, status, update: updateSession } = useSession();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // Past the top the header stays pinned as a compact frosted bar (the full one is tall).
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  const [openMobileDropdown, setOpenMobileDropdown] = useState<string | null>(null);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const horoscopeLocale = useHoroscopeLocaleOptional();
  const d = horoscopeLocale?.dict ?? horoscopeEn;
  const uiLanguage = horoscopeLocale?.uiLanguage ?? ELanguage.ENGLISH;
  const landingNav = buildLandingNav(uiLanguage, d);
  const signedInKind = accountKind(session?.user?.roles);
  const mobileNav = buildMobileNav(
    uiLanguage,
    d,
    signedInKind === 'client' || signedInKind === 'astrologer' ? `/${signedInKind}` : null,
  );
  const onAccountPage = isAccountPage(pathname);
  const onLoginPage = pathname === '/login' || !!pathname?.startsWith('/login/');
  // Signed-in client/astrologer: the hamburger opens the account drawer (every page); Profile always goes to the
  // account's home (boss, 2026-12-16 public pages, 2026-12-17 everywhere: desktop has the sidebar instead).
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  // The header's live height as --site-header-h, so page bars can stick right under it (Astro Connect's chips).
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = headerRef.current;
    if (!node) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() =>
      root.style.setProperty('--site-header-h', `${node.offsetHeight}px`),
    );
    // Border box: the header's padding changes (not its content) when the account bar replaces the guest one.
    observer.observe(node, { box: 'border-box' });
    return () => {
      observer.disconnect();
      root.style.removeProperty('--site-header-h');
    };
  }, []);
  // The web app's pages (those with the app's tabs, as SiteChrome decides). Signed in there: the app bar, its drawer
  // and its search. On the public website (landing, blogs...), signed in or not: the website's header and menu, with
  // Profile and the bell for a signed-in account (boss, 2026-12-18).
  const onWebApp =
    isAccountPage(pathname) || (isClientShellPage(pathname) && signedInKind === 'client');
  const hasAccountDrawer =
    status === 'authenticated' &&
    (signedInKind === 'client' || signedInKind === 'astrologer') &&
    onWebApp;
  const publicSignedIn =
    status === 'authenticated' &&
    (signedInKind === 'client' || signedInKind === 'astrologer') &&
    !onWebApp;

  // updateSession's identity changes with session/loading state, so it's read via a ref to keep this a mount-only effect.
  const updateSessionRef = useRef(updateSession);
  useEffect(() => {
    updateSessionRef.current = updateSession;
  });

  useEffect(() => {
    updateSessionRef.current();
  }, []);

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflowY = 'hidden';
    } else {
      document.body.style.overflowY = '';
    }
    return () => {
      document.body.style.overflowY = '';
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (!langMenuOpen) {
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      const el = langMenuRef.current;
      if (el && !el.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [langMenuOpen]);

  useEffect(() => {
    if (!userMenuOpen) {
      return;
    }
    const onPointerDown = (e: PointerEvent) => {
      const el = userMenuRef.current;
      if (el && !el.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [userMenuOpen]);

  const openMobileMenu = () => {
    setIsMobileMenuOpen(true);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
    setOpenMobileDropdown(null);
  };

  const langCodeLabel =
    horoscopeLocale?.uiLanguage === ELanguage.NEPALI ? d.header.langNe : d.header.langEn;

  const languageControl = horoscopeLocale ? (
    <div className="relative" ref={langMenuRef}>
      <button
        type="button"
        aria-expanded={langMenuOpen}
        aria-haspopup="listbox"
        aria-label="Page language"
        onClick={() => setLangMenuOpen(o => !o)}
        className={clsx(
          'flex cursor-pointer items-center gap-1 rounded-3xl border border-solid border-primary px-[15px] py-2 text-primary max-h-fit',
          // Phone app bar (account pages): a round "EN" badge, the only size that fits beside Profile and the bell.
          'max-lg:acct:h-10 max-lg:acct:w-10 max-lg:acct:justify-center max-lg:acct:rounded-full max-lg:acct:p-0',
        )}
      >
        <LanguageEarthIcon className="max-lg:acct:hidden" />
        <span className="font-mukta text-sm md:text-lg lg:text-xl leading-7 max-lg:acct:font-semibold">
          {langCodeLabel}
        </span>
        <ChevronDownIcon
          className={clsx(
            'transition-transform duration-200 max-lg:acct:hidden',
            langMenuOpen && 'rotate-180',
          )}
        />
      </button>
      {langMenuOpen ? (
        <ul
          className="absolute right-0 z-[60] mt-2 min-w-[160px] overflow-hidden rounded-[18px] border border-[#e8ddd0] bg-white py-1 shadow-[0_12px_40px_rgba(92,56,23,0.18)]"
          role="listbox"
        >
          <li>
            <button
              type="button"
              role="option"
              aria-selected={horoscopeLocale.uiLanguage === ELanguage.ENGLISH}
              onClick={() => {
                horoscopeLocale.setUiLanguage(ELanguage.ENGLISH);
                setLangMenuOpen(false);
              }}
              className={clsx(
                'flex w-full px-4 py-3 text-left font-mukta text-[15px] text-[#4a1a1a] hover:bg-[#faf6f0]',
                horoscopeLocale.uiLanguage === ELanguage.ENGLISH && 'bg-[#f9f2e9] font-semibold',
              )}
            >
              {d.list.langEnglish} ({d.header.langEn})
            </button>
          </li>
          {/* <li>
            <button
              type="button"
              role="option"
              aria-selected={horoscopeLocale.uiLanguage === ELanguage.NEPALI}
              onClick={() => {
                horoscopeLocale.setUiLanguage(ELanguage.NEPALI);
                setLangMenuOpen(false);
              }}
              className={clsx(
                'flex w-full px-4 py-3 text-left font-mukta text-[15px] text-[#4a1a1a] hover:bg-[#faf6f0]',
                horoscopeLocale.uiLanguage === ELanguage.NEPALI && 'bg-[#f9f2e9] font-semibold',
              )}
            >
              {d.list.langNepali} ({d.header.langNe})
            </button>
          </li> */}
        </ul>
      ) : null}
    </div>
  ) : (
    <div className="hidden max-h-fit items-center gap-1 rounded-3xl border border-solid border-primary px-[15px] py-2 text-primary lg:flex">
      <LanguageEarthIcon />
      <p className="font-mukta text-primary text-sm md:text-lg lg:text-xl leading-7">EN</p>
      <ChevronDownIcon />
    </div>
  );

  return (
    <>
      <header
        ref={headerRef}
        data-site-header
        className={clsx(
          'sticky top-0 z-50 bg-transparent container mx-auto px-6 lg:px-0 transition-[padding] duration-200',
          scrolled ? 'py-3' : 'pt-10 pb-0',
          // The shop's inside pages draw their own top on phones and tablets (the Remedies design).
          hasOwnTop(pathname) && 'max-lg:hidden',
          // Sign-in on phones: always the compact bar. The page fits one screen there and does not scroll, so the
          // header must not change size with the scroll position (it flickered between its two heights).
          onLoginPage && 'max-lg:!py-3 max-lg:before:!opacity-100',
          // Signed in, phones and tablets: the app's header bar (solid, 24 px sides), not the site's tall top.
          hasAccountDrawer &&
            'max-xl:py-4 max-xl:before:opacity-100 max-lg:acct:!px-6 max-lg:acct:!py-4',
          // The frosted bar behind a pinned header spans the whole window, not just the container.
          'before:pointer-events-none before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:border-b before:border-[#e3c9b5]/70 before:bg-[#fbf7ee]/85 before:backdrop-blur-md before:transition-opacity before:duration-200',
          scrolled ? 'before:opacity-100' : 'before:opacity-0',
          'acct:before:hidden',
          // Account pages: a slim app bar that stays pinned, solid cream like the app's header (no see-through; the
          // line under it only on desktop, where the logo and menu live in the sidebar).
          // Below desktop the bar spans the whole window (the site's `container` stopped it at 640 / 768 px on tablets,
          // leaving paper showing at both ends).
          'acct:bg-app-secondary acct:px-4 acct:py-2.5 max-lg:acct:max-w-none shell:border-b shell:border-app-primary-100/70',
          'shell:max-w-none shell:px-6 xl:shell:px-8 shell:py-3',
        )}
      >
        {hasAccountDrawer ? (
          <AppHeaderBar
            onMenu={() => setAccountDrawerOpen(true)}
            langLabel={langCodeLabel}
            kind={signedInKind as PrivateKind}
          />
        ) : null}
        <div
          className={clsx(
            'flex items-center justify-between',
            // Signed in: the app bar above replaces this row wherever the hamburger shows.
            hasAccountDrawer && 'max-xl:hidden shell:flex',
          )}
        >
          {/* Not on Astro Connect itself: its own search box sits right under the bar. */}
          {signedInKind === 'client' && !pathname.startsWith('/astrologers') ? (
            <ShellSearch className="hidden shell:flex" />
          ) : null}
          <div
            className={clsx(
              'flex gap-2 acct:gap-1 shell:hidden',
              // Signed in on the public site, phones: the logo sits centred between the menu and Profile, where the
              // web app bar has it (boss, 2026-12-18).
              publicSignedIn && 'max-xl:min-w-0 max-xl:flex-1 max-xl:items-center',
            )}
          >
            <div className="block xl:hidden">
              <NavIcon
                onClick={hasAccountDrawer ? () => setAccountDrawerOpen(true) : openMobileMenu}
              />
            </div>
            {/* Sign-in on phones: the logo centred in the bar, like the app's sign-in screen (boss, 2026-12-18). */}
            {/* Signed in, the logo goes to the web app's Home, not the landing page (boss, 2026-12-18). */}
            <Link
              href={
                signedInKind === 'client' || signedInKind === 'astrologer'
                  ? `/${signedInKind}`
                  : '/'
              }
              className={clsx(
                publicSignedIn && 'max-xl:mx-4 max-xl:flex max-xl:flex-1 max-xl:justify-center',
                onLoginPage &&
                  'max-lg:absolute max-lg:left-1/2 max-lg:top-1/2 max-lg:w-[110px] max-lg:-translate-x-1/2 max-lg:-translate-y-1/2',
              )}
            >
              <AstroSewaLogo
                className={clsx(
                  'text-[#611508] md:max-w-[100px] w-full mt-1 transition-[max-width] duration-200',
                  onLoginPage ? 'max-w-[110px]' : publicSignedIn ? 'max-w-[100px]' : 'max-w-[84px]',
                  scrolled ? 'lg:max-w-[140px]' : 'lg:max-w-[188px]',
                )}
              />
            </Link>
          </div>
          <div className="flex gap-2 sm:gap-4 shell:ml-auto">
            {/* Desktop only: on phones the web app bar is crowded enough with Profile + bell. */}
            <div className="hidden lg:block">{languageControl}</div>
            {status === 'authenticated' &&
            session?.user &&
            (signedInKind === 'client' || signedInKind === 'astrologer') ? (
              <>
                <AccountMenu
                  kind={signedInKind}
                  user={session.user}
                  drawer={{ open: accountDrawerOpen, onOpenChange: setAccountDrawerOpen }}
                />
                <NotificationBell kind={signedInKind} />
              </>
            ) : status === 'authenticated' && session?.user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setUserMenuOpen(o => !o)}
                  className="flex h-[40px] max-h-fit cursor-pointer items-center gap-2 rounded-3xl border border-solid border-primary bg-primary px-[10px] py-2 text-white lg:h-[44px] lg:px-[14px]"
                  style={{ borderWidth: '0.36px' }}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white font-mukta text-xs font-semibold text-primary lg:h-7 lg:w-7">
                    {session.user.name?.charAt(0).toUpperCase() ?? 'A'}
                  </span>
                  <span className="hidden font-mukta text-sm leading-7 sm:inline md:text-lg lg:text-xl">
                    {session.user.name ?? 'Admin'}
                  </span>
                  <ChevronDownIcon
                    className={clsx(
                      'text-white transition-transform duration-200',
                      userMenuOpen && 'rotate-180',
                    )}
                  />
                </button>
                {userMenuOpen ? (
                  <ul className="absolute right-0 z-[60] mt-2 min-w-[220px] overflow-hidden rounded-[18px] border border-[#e8ddd0] bg-white py-1 shadow-[0_12px_40px_rgba(92,56,23,0.18)]">
                    <li className="border-b border-[#f1e7d8] px-4 py-3">
                      <p className="font-mukta text-sm font-semibold text-[#4a1a1a]">
                        {session.user.name ?? 'Admin'}
                      </p>
                      <p className="font-mukta text-xs text-[#8a7a6a]">{session.user.email}</p>
                    </li>
                    <li>
                      <Link
                        href="/admin/dashboard"
                        onClick={() => setUserMenuOpen(false)}
                        className="block px-4 py-3 font-mukta text-[15px] text-[#4a1a1a] hover:bg-[#faf6f0]"
                      >
                        Admin Dashboard
                      </Link>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => signOut({ callbackUrl: '/admin' })}
                        className="w-full px-4 py-3 text-left font-mukta text-[15px] text-red-600 hover:bg-[#faf6f0]"
                      >
                        Sign Out
                      </button>
                    </li>
                  </ul>
                ) : null}
              </div>
            ) : (
              <Link
                href="/login"
                // Hidden on the sign-in page itself on phones: it leads here, and its room goes to the centred logo.
                className={clsx(
                  'inline-flex items-center gap-1 rounded-3xl border border-solid border-primary bg-primary text-white px-[15px] py-2 min-w-[93.2794189453125px] h-[40px] lg:min-w-[124px] lg:h-[44px] lg:px-[20px] lg:py-[8px]',
                  onLoginPage && 'max-lg:invisible',
                )}
                style={{ borderWidth: '0.36px' }}
              >
                <UserLineIcon className="w-[17.279px] h-[17.279px]" />
                <span className="font-mukta text-sm leading-7 md:text-lg lg:text-xl">
                  {d.header.signIn}
                </span>
              </Link>
            )}
          </div>
        </div>

        {/* ✅ FIX: responsive padding — grows at xl → 2xl → 3xl screen widths */}
        {/* Logged-in pages use their own sidebar instead of the site menu bar (Figma) */}
        <nav
          className={clsx(
            'bg-primary py-3 px-6 xl:px-8 2xl:px-14 gap-1 2xl:gap-3 rounded-3xl hidden xl:flex-wrap xl:justify-between items-center relative z-40 w-full overflow-visible transition-[margin] duration-200',
            scrolled ? 'mt-3' : 'mt-10',
            !onAccountPage && 'xl:flex',
            'shell:hidden',
          )}
        >
          {landingNav.map(value => {
            const hasChildren = !!value.children?.length;
            const navActive = desktopNavItemActive(pathname, value);

            return (
              <div key={value.title} className="relative group min-w-0">
                <Link href={value.link ?? '#'} className="block min-w-0">
                  <div
                    className={clsx(
                      'text-white flex items-center justify-between gap-2 py-2 px-3 lg:py-[7px] xl:px-2 2xl:px-[14px] rounded-xl hover:bg-hoverColor active:bg-hoverColor',
                      navActive && 'bg-hoverColor',
                    )}
                  >
                    <p className="font-mukta font-light text-sm md:text-base lg:text-lg leading-6 whitespace-nowrap flex-1">
                      {value.title}
                    </p>
                    {hasChildren && <ChevronDownIcon className="text-white shrink-0" />}
                  </div>
                </Link>

                {hasChildren ? (
                  <div className="absolute left-0 top-[calc(100%+12px)] min-w-max rounded-none bg-white shadow-[0_8px_24px_rgba(0,0,0,0.16)] py-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-20">
                    {value.children?.map(child => (
                      <div key={child.title} className="relative group/nested">
                        <Link
                          href={child.link ?? '#'}
                          className="flex items-center justify-between px-4 py-2 font-mukta text-[16px] leading-6 text-primary hover:bg-[#f8f3df]"
                        >
                          <span>{child.title}</span>
                          {child.children && child.children.length > 0 && (
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                              <path
                                d="M6 3l4 5-4 5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                        </Link>
                        {child.children && child.children.length > 0 && (
                          <div className="absolute left-full top-0 ml-1 min-w-[200px] rounded-none bg-white shadow-[0_8px_24px_rgba(0,0,0,0.16)] py-2 opacity-0 invisible group-hover/nested:opacity-100 group-hover/nested:visible transition-all duration-200 z-20">
                            {child.children.map(grandchild => (
                              <Link
                                key={grandchild.title}
                                href={grandchild.link}
                                className="block px-4 py-2 font-mukta text-[16px] leading-6 text-primary hover:bg-[#f8f3df]"
                              >
                                {grandchild.title}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>
      </header>

      <div
        className={`fixed inset-0 z-50 xl:hidden transition-opacity duration-300 ${
          isMobileMenuOpen ? 'opacity-100 visible' : 'opacity-0 invisible'
        }`}
        style={{ pointerEvents: isMobileMenuOpen ? 'auto' : 'none' }}
      >
        <div
          className="absolute inset-0 bg-app-primary-950/30 transition-opacity duration-300"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />

        <div
          className={`absolute left-0 top-0 h-full w-[86vw] max-w-[340px] overflow-y-auto rounded-r-[28px] bg-app-secondary shadow-[0_20px_60px_-20px_rgba(42,10,5,0.55)] transition-transform duration-300 ease-out ${
            isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex flex-col gap-[29px] px-[33px] py-[19px]">
            <div className="flex items-center justify-between w-full">
              <AstroSewaLogo className="max-w-[64px] text-app-primary-800 w-full" />
              <CloseIcon onClick={closeMobileMenu} />
            </div>

            <div className="flex flex-col gap-3">
              {mobileNav.map((item, index) => {
                const hasChildren = item.children && item.children.length > 0;
                const isZodiacSigns = item.link === '/zodiac-sign';
                const isExpanded = openMobileDropdown === item.title;
                const content = (
                  <div className="flex items-center justify-between w-full">
                    <p className="font-tiro-devanagari text-[22px] leading-[32px] text-app-primary-800">
                      {item.title}
                    </p>
                    {hasChildren && !isZodiacSigns && (
                      <ChevronDownIcon
                        className={`text-app-primary-800 w-[18px] h-[18px] transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    )}
                  </div>
                );

                if (isZodiacSigns && item.link) {
                  return (
                    <Link key={`m-${index}`} href={item.link} onClick={closeMobileMenu}>
                      {content}
                    </Link>
                  );
                }

                if (hasChildren) {
                  return (
                    <div key={`${item.title}-${index}`} className="w-full">
                      <div className="flex items-center justify-between w-full gap-2">
                        {item.link ? (
                          <Link
                            href={item.link}
                            onClick={closeMobileMenu}
                            className="flex-1 min-w-0"
                          >
                            <p className="font-tiro-devanagari text-[22px] leading-[32px] text-app-primary-800">
                              {item.title}
                            </p>
                          </Link>
                        ) : (
                          <p className="font-tiro-devanagari text-[22px] leading-[32px] text-app-primary-800 flex-1">
                            {item.title}
                          </p>
                        )}
                        {!isZodiacSigns ? (
                          <button
                            type="button"
                            aria-label={`Toggle ${item.title} submenu`}
                            className="shrink-0 p-1"
                            onClick={() => setOpenMobileDropdown(isExpanded ? null : item.title)}
                          >
                            <ChevronDownIcon
                              className={`text-app-primary-800 w-[18px] h-[18px] transition-transform duration-200 ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        ) : null}
                      </div>
                      {isExpanded ? (
                        <div className="mt-2 ml-4 flex flex-col gap-2">
                          {item.children?.map((child, childIndex) => {
                            const hasNestedChildren = child.children && child.children.length > 0;
                            const isNestedExpanded =
                              openMobileDropdown === `${item.title}-${child.title}`;

                            if (hasNestedChildren) {
                              return (
                                <div key={`${child.title}-${childIndex}`} className="w-full">
                                  <button
                                    type="button"
                                    className="w-full text-left flex items-center justify-between"
                                    onClick={() =>
                                      setOpenMobileDropdown(
                                        isNestedExpanded ? null : `${item.title}-${child.title}`,
                                      )
                                    }
                                  >
                                    <span className="font-mukta text-[18px] leading-[28px] text-app-primary-800">
                                      {child.title}
                                    </span>
                                    <ChevronDownIcon
                                      className={`text-app-primary-800 w-[16px] h-[16px] transition-transform duration-200 ${
                                        isNestedExpanded ? 'rotate-180' : ''
                                      }`}
                                    />
                                  </button>
                                  {isNestedExpanded ? (
                                    <div className="mt-2 ml-4 flex flex-col gap-2">
                                      {child.children?.map(grandchild => (
                                        <Link
                                          key={grandchild.title}
                                          href={grandchild.link}
                                          onClick={closeMobileMenu}
                                          className="font-mukta text-[16px] leading-[24px] text-app-primary-800"
                                        >
                                          {grandchild.title}
                                        </Link>
                                      ))}
                                    </div>
                                  ) : null}
                                </div>
                              );
                            }

                            return (
                              <Link
                                key={`${child.title}-${childIndex}`}
                                href={child.link ?? '#'}
                                onClick={closeMobileMenu}
                                className="font-mukta text-[18px] leading-[28px] text-app-primary-800"
                              >
                                {child.title}
                              </Link>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                }

                if (item.link) {
                  return (
                    <Link key={`m-${index}`} href={item.link} onClick={closeMobileMenu}>
                      {content}
                    </Link>
                  );
                }

                return (
                  <div key={`m-${index}`} className="w-full">
                    {content}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

const noSubscribe = () => () => {};

/**
 * Signed-in clients and astrologers on phones and tablets: the app's HomeScreenHeader (boss, 2026-12-16). Menu icon
 * (opens the account drawer), the logo centred in the free space, then the language pill, search and the bell; no
 * Profile button (the drawer has it). Sizes and colours from the app: 24 px icons in primary400, 100 px logo.
 * Sub-pages swap the menu icon for a back arrow to their parent page (boss, 2026-12-17).
 */
function AppHeaderBar({
  onMenu,
  langLabel,
  kind,
}: {
  onMenu: () => void;
  langLabel: string;
  kind: PrivateKind;
}) {
  const pathname = usePathname();
  // The query can change where back goes (schedule from a booking or a plan); the server render goes by the path.
  const query = useSyncExternalStore(
    noSubscribe,
    () => window.location.search,
    () => null,
  );
  // Web app pages only: elsewhere (blogs...) "one level up" isn't a real page.
  const path = pathname ?? '';
  const backHref =
    isAccountPage(path) || isClientShellPage(path)
      ? parentPage(path, query === null ? null : new URLSearchParams(query))
      : null;
  // Every page, like the app's Astro Connect: the magnifier turns this bar into a back arrow + search box. It drives
  // the page's own list search when the page has one (useHeaderSearch), else it searches astrologers. It stays open
  // while the page has a search typed (e.g. arriving at Astro Connect with ?q=).
  const target = useHeaderSearchTarget();
  const [searchOpenOn, setSearchOpenOn] = useState<string | null>(null);
  if (searchOpenOn === pathname || (target?.value ?? '') !== '') {
    return (
      <HeaderSearchBar
        // A fresh box per page, starting from that page's text.
        key={pathname}
        target={target}
        kind={kind}
        onClose={() => {
          target?.onChange('');
          setSearchOpenOn(null);
        }}
      />
    );
  }
  const searchIcon = (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M16.893 16.92L19.973 20M19 11.5C19 13.4891 18.2098 15.3968 16.8033 16.8033C15.3968 18.2098 13.4891 19 11.5 19C9.51088 19 7.60322 18.2098 6.1967 16.8033C4.79018 15.3968 4 13.4891 4 11.5C4 9.51088 4.79018 7.60322 6.1967 6.1967C7.60322 4.79018 9.51088 4 11.5 4C13.4891 4 15.3968 4.79018 16.8033 6.1967C18.2098 7.60322 19 9.51088 19 11.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
  // 4 px of padding around the 24 px icon, counted in the row like the app's (no negative margin).
  const iconClass =
    'rounded-full p-1 text-app-primary-400 outline-none focus-visible:ring-2 focus-visible:ring-app-primary-400';

  return (
    <div className="flex items-center xl:hidden shell:hidden">
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Back"
          className="-m-1 shrink-0 rounded-full p-1 text-app-primary-800 outline-none focus-visible:ring-2 focus-visible:ring-app-primary-400"
        >
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </Link>
      ) : (
        <button
          type="button"
          onClick={onMenu}
          aria-label="Open menu"
          className="-m-1 shrink-0 rounded-full p-1 text-app-primary-400 outline-none focus-visible:ring-2 focus-visible:ring-app-primary-400"
        >
          {/* The app's menu.svg */}
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M10 6H20M4 12H20H7M4 18H14"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
      {/* The app's logo box is 100 x 40 (the bar is 16 + 40 + 16 = 72 px tall), in its maroon. */}
      {/* The web app's Home, not the landing page (boss, 2026-12-18). */}
      <Link
        href={`/${kind}`}
        aria-label="AstroSewa"
        className="mx-4 flex h-10 min-w-0 flex-1 items-center justify-center"
      >
        <AstroSewaLogo className="w-[100px] max-w-full text-app-primary-800" />
      </Link>
      <div className="flex shrink-0 items-center gap-3">
        {/* The app's pill (its own globe and arrow at 16 px, the code in 12 px medium), opening the app's language
            sheet. The web app is English only for now, so Nepali can't be picked there (boss, 2026-12-18). */}
        <LanguageSheet className="flex h-6 items-center gap-px rounded-2xl bg-app-primary-800 px-2 text-app-secondary outline-none focus-visible:ring-2 focus-visible:ring-app-primary-400">
          <GlobeIcon className="h-4 w-4" />
          <span className="font-app text-[12px] font-medium leading-[18px] text-white">
            {langLabel}
          </span>
          <ArrowDownFillIcon className="h-4 w-4" />
        </LanguageSheet>
        <button
          type="button"
          aria-label="Search"
          onClick={() => setSearchOpenOn(pathname)}
          className={iconClass}
        >
          {searchIcon}
        </button>
        <NotificationBell kind={kind} variant="app" effects={false} />
      </div>
    </div>
  );
}

/**
 * The search bar in the header: back (clears the search and closes) and a box. With a page target it filters that
 * page's list as you type (the page waits for a pause itself). Without one: a client's Enter searches astrologers;
 * an astrologer gets the app's Quick Link screen under the bar, narrowed by what is typed (boss, 2026-12-18: an
 * astrologer has no use for an astrologer search).
 */
function HeaderSearchBar({
  target,
  kind,
  onClose,
}: {
  target: HeaderSearchTarget | null;
  kind: PrivateKind;
  onClose: () => void;
}) {
  const router = useRouter();
  // The box keeps its own text so typing never waits for the page's re-render.
  const [text, setText] = useState(target?.value ?? '');

  return (
    <div className="flex items-center gap-3 xl:hidden shell:hidden">
      <button
        type="button"
        aria-label="Close search"
        onClick={onClose}
        className="-m-1 shrink-0 rounded-full p-1 text-app-primary-800 outline-none focus-visible:ring-2 focus-visible:ring-app-primary-400"
      >
        <ChevronLeft className="h-6 w-6" aria-hidden />
      </button>
      <form
        role="search"
        onSubmit={e => {
          e.preventDefault();
          const q = text.trim();
          if (target) target.onChange(text);
          else if (q && kind !== 'astrologer')
            router.push(`/astrologers?q=${encodeURIComponent(q)}`);
        }}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[#D4B196] bg-[#FCF6E8] px-3 py-2"
      >
        <Search className="h-5 w-5 shrink-0 text-app-primary-400" aria-hidden />
        <input
          type="search"
          value={text}
          onChange={e => {
            setText(e.target.value);
            target?.onChange(e.target.value);
          }}
          // The app's box says just "Search" on every page.
          placeholder="Search"
          aria-label={
            target?.placeholder ?? (kind === 'astrologer' ? 'Search' : 'Search astrologers')
          }
          enterKeyHint="search"
          // The app focuses the box when it opens.
          autoFocus
          className="min-w-0 flex-1 bg-transparent font-app text-[16px] text-app-neutral-900 outline-none placeholder:text-[#333333] [&::-webkit-search-cancel-button]:hidden"
        />
      </form>
      {!target && kind === 'astrologer' ? (
        <AstrologerQuickLinks text={text} onPick={onClose} />
      ) : null}
    </div>
  );
}

function LandingHeaderFallback() {
  const d = horoscopeEn;
  const landingNav = buildLandingNav(ELanguage.ENGLISH, d);
  return (
    <header className="container mx-auto px-6 lg:px-0 py-10">
      <div className="flex justify-between">
        <div className="flex gap-2">
          <div className="block xl:hidden w-12" />
          <Link href="/">
            <AstroSewaLogo className="max-w-[84px] text-[#611508] md:max-w-[100px] lg:max-w-[188px] w-full" />
          </Link>
        </div>
        <div className="flex gap-4">
          <div className="hidden max-h-fit items-center gap-1 rounded-3xl border border-solid border-primary px-[15px] py-2 text-primary lg:flex">
            <LanguageEarthIcon />
            <p className="font-mukta text-primary text-sm md:text-lg lg:text-xl leading-7">
              {d.header.langEn}
            </p>
            <ChevronDownIcon />
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1 rounded-3xl border border-solid border-primary bg-primary text-white px-[15px] py-2 min-w-[93.2794189453125px] h-[40px] lg:min-w-[124px] lg:h-[44px] lg:px-[20px] lg:py-[8px]"
            style={{ borderWidth: '0.36px' }}
          >
            <UserLineIcon className="w-[17.279px] h-[17.279px]" />
            <p className="font-mukta text-sm leading-7 md:text-lg lg:text-xl max-h-fit">
              {d.header.signIn}
            </p>
          </Link>
        </div>
      </div>
      {/* ✅ FIX applied to fallback as well */}
      <nav className="mt-10 items-center justify-between bg-primary py-3 px-6 xl:px-8 2xl:px-14 gap-1 2xl:gap-3 rounded-3xl hidden xl:flex w-full">
        {landingNav.map(value => (
          <Link href={value.link ?? '#'} key={value.title} className="flex-shrink-0">
            <div className="text-white flex items-center justify-center py-[7px] px-[17px]">
              <p className="font-mukta font-light text-xl leading-7">{value.title}</p>
              {value.children && <ChevronDownIcon className="text-white" />}
            </div>
          </Link>
        ))}
      </nav>
    </header>
  );
}

export const LandingHeader = () => (
  <Suspense fallback={<LandingHeaderFallback />}>
    <LandingHeaderClient />
  </Suspense>
);
