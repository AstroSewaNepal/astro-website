import React from 'react';
import Image from 'next/image';
import Link from 'next/link';

import clsx from 'clsx';

import WhoWeAreCSS from './who-we-are.module.css';
import { WhoWeAreImage } from '@/components/images';
import ChevronRight from '@/components/icons/chevron-right';

const LearnMore = ({ className }: { className: string }) => (
  <Link
    href="/about-us"
    className={clsx(
      'rounded-3xl bg-white max-w-full lg:max-w-[279px] w-full lg:w-auto py-2.5 md:py-3 lg:py-3.5 px-6 md:px-8 items-center justify-center gap-1 transition-all duration-300 hover:bg-gray-50',
      className,
    )}
  >
    <p className="font-mukta text-base md:text-lg lg:text-xl xl:text-2xl leading-6 md:leading-7 text-primary font-normal">
      Learn More
    </p>
    <ChevronRight className="w-4 h-4 md:w-5 md:h-5 lg:w-6 lg:h-6 text-primary" />
  </Link>
);

const WhoWeAre: React.FC = () => {
  return (
    <section className="container mx-auto px-6 lg:px-0 pb-6">
      <div
        className={clsx(
          WhoWeAreCSS.container,
          'py-6 md:py-8 lg:py-9 px-6 md:px-12 lg:px-20 xl:px-[108px] rounded-3xl md:rounded-[50px] lg:rounded-[74px] flex flex-col lg:flex-row items-center gap-6 md:gap-8 lg:gap-10',
        )}
      >
        <div className="flex flex-col flex-1 w-full lg:w-auto text-center lg:text-left items-center lg:items-start">
          <h2 className="text-[34px] md:text-[48px] lg:text-[64px] xl:text-[80px] 2xl:text-[110px] leading-[42px] md:leading-[56px] lg:leading-[80px] xl:leading-[96px] 2xl:leading-[120%] text-[#F8F3DF] font-normal">
            Who Is AstroSewa?
          </h2>
          <p className="font-mukta text-lg md:text-xl lg:text-2xl xl:text-2xl 2xl:text-[28px] leading-8 md:leading-9 lg:leading-10 xl:leading-[42px] 2xl:leading-[54px] text-[#FFFFFFCF] max-w-[700px] mt-2 md:mt-3 lg:mt-4">
            AstroSewa is an online Vedic astrology platform that connects you with verified
            astrologers for consultations, Kundali readings, horoscopes, compatibility reports, and
            more. We combine the depth of classical Jyotish with tools that are simple enough for
            anyone to use.
          </p>
          <LearnMore className="mt-4 hidden md:mt-5 lg:mt-6 lg:flex" />
        </div>
        <div className="flex-shrink-0 w-full lg:w-auto flex justify-center lg:justify-end">
          <Image
            src={WhoWeAreImage}
            alt="Who We Are"
            className="max-w-[250px] md:max-w-[300px] lg:max-w-[350px] xl:max-w-[400px] w-full h-auto"
          />
        </div>
        {/* Phones and tablets: below the picture (boss, 2026-12-16) */}
        <LearnMore className="flex lg:hidden" />
      </div>
    </section>
  );
};

export default WhoWeAre;
