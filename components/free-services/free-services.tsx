import Image from 'next/image';
import Link from 'next/link';

/**
 * Free Services (Figma _loose/Free-Services, the app's FreeServicesScreen): links to the website's own free tools.
 * Astro Reports asks guests to log in first (/client pages do). Calendar is hidden in the app but the website has
 * had a full one for a long time, so it is listed here, as in the Figma. Ideas to Ask is out of scope (doc 00).
 */
const SERVICES = [
  {
    title: 'Kundali Chart',
    description: 'Enter your birth details to generate your Janam Kundali chart.',
    href: '/free-kundali',
    clientHref: '/client/kundali',
    icon: '/images/free-services/kundali.webp',
  },
  {
    title: 'Match Making',
    description: 'Find your ideal life partner by checking compatibility scores.',
    href: '/kundali-matching',
    clientHref: '/client/kundali-matching',
    icon: '/images/free-services/matchmaking.webp',
  },
  {
    title: 'Horoscope',
    description: 'Read your daily horoscope and plan your day around important dates.',
    href: '/horoscope',
    // Signed-in clients get the web app's own page (the native app's screen); guests the public one.
    clientHref: '/client/horoscope',
    icon: '/images/free-services/horoscope.webp',
  },
  {
    title: 'Astro Reports',
    description: 'Open the kundalis and match makings you saved.',
    href: '/client/reports',
    icon: '/images/free-services/astro-reports.webp',
  },
  {
    title: 'Calendar & Events',
    description: 'Tithis, festivals and auspicious timings from the Nepali calendar.',
    href: '/calendar',
    icon: '/images/free-services/calendar.webp',
  },
];

type Service = (typeof SERVICES)[number] & { clientHref?: string };

export function FreeServices({ isClient = false }: { isClient?: boolean }) {
  return (
    <div className="flex w-full flex-col">
      <h1 className="mb-6 text-center text-[28px] font-normal text-primary lg:text-left lg:text-[34px]">
        Free Services
      </h1>
      {/* Phones: the app's FreeServicesScreen value by value (two columns 16 px apart, rows 32 px apart; a 24 px
          rounded box with 12 px around a square picture; 16 px title, 14/20 text up to three lines, a 40 px button).
          Wider screens get more, narrower columns so the picture keeps filling its box instead of sitting small in
          a wide strip (boss, 2026-12-22): three on tablets, four on laptops, all five in a row from 1280 px. */}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 xl:grid-cols-5">
        {(SERVICES as Service[]).map(s => (
          <li key={s.href} className="flex min-w-0">
            <Link
              href={(isClient && s.clientHref) || s.href}
              className="group flex w-full min-w-0 flex-col font-app"
            >
              <span className="mb-2 block rounded-[24px] bg-[#FAF6E3] p-3 transition-colors group-hover:bg-[#f6ecdc]">
                <span className="relative block aspect-square w-full">
                  <Image
                    src={s.icon}
                    alt=""
                    fill
                    sizes="(min-width: 1280px) 240px, (min-width: 640px) 220px, 45vw"
                    className="object-contain"
                  />
                </span>
              </span>
              <span className="mb-2 text-[16px] font-semibold leading-6 text-app-primary-800">{s.title}</span>
              <span className="mb-3 line-clamp-3 min-h-[60px] flex-1 text-[14px] font-medium leading-5 text-app-dark">
                {s.description}
              </span>
              <span className="flex h-10 items-center justify-center rounded-[20px] bg-app-primary-800 text-[14px] font-semibold text-white">
                View
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
