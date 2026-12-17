import { BackChevron } from '@/components/account/subpage-back';
import Image from 'next/image';
import Link from 'next/link';

import { APP_SIGNS, signLabel, signLineIcon } from '@/lib/horoscope-app/signs';

/** The app's HoroscopeListScreen: "Choose Your Zodiac Sign" over a grid of the line drawings. */
export function HoroscopeList() {
  return (
    <div className="flex w-full flex-col">
      <h1 className="text-center text-[28px] font-normal text-primary lg:text-left lg:text-[34px]">
        <BackChevron className="mr-1 align-middle" />
        Horoscopes
      </h1>
      <p className="mb-8 mt-4 text-center font-raleway text-[22px] font-semibold leading-7 text-app-primary-800 lg:mb-10">
        Choose Your Zodiac Sign
      </p>
      <ul className="mx-auto grid w-full max-w-[1000px] grid-cols-3 gap-y-8 sm:grid-cols-4 lg:grid-cols-6 lg:gap-y-10">
        {APP_SIGNS.map(sign => (
          <li key={sign} className="flex min-w-0 justify-center">
            <Link
              href={`/client/horoscope/${sign}`}
              className="group flex flex-col items-center gap-2 rounded-2xl px-1 py-1 transition-transform active:scale-95 lg:hover:-translate-y-0.5"
            >
              <Image
                src={signLineIcon(sign)}
                alt=""
                width={260}
                height={228}
                className="h-[78px] w-auto object-contain lg:h-[96px]"
              />
              <span className="font-app text-[16px] font-semibold leading-[22px] text-app-neutral-800 lg:text-[17px]">
                {signLabel(sign)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
