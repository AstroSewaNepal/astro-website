import type { HoroscopeSign } from '@/lib/types/horoscope';
import type { VedastroHoroscopeRangeType } from '@/lib/types/vedastro';

export type HoroscopeRangeCopy = { title: string; intro: string };

export type HoroscopeMessages = {
  range: Record<VedastroHoroscopeRangeType, HoroscopeRangeCopy>;
  list: {
    langEnglish: string;
    langNepali: string;
    errorFallbackSuffix: string;
    empty: string;
    readMore: string;
    loading: string;
  };
  section: {
    whatIsTitle: string;
    whatIsP1: string;
    whatIsP2: string;
    whyTitle: string;
    whyP1: string;
    whyP2: string;
  };
  details: {
    unknownSign: string;
    chooseSign: string;
    invalidSignHelp: string;
    pickFromListHelp: string;
    backToList: string;
    rangeHeading: Record<VedastroHoroscopeRangeType, string>;
    rangeSub: Record<VedastroHoroscopeRangeType, string>;
    tabs: Record<VedastroHoroscopeRangeType, string>;
    sections: {
      general: string;
      love: string;
      career: string;
      health: string;
    };
    moreFor: string;
    compatibility: string;
    readOtherSigns: string;
    traitsTitle: string;
    combinedHeading: string;
    astro: {
      moonIn: string;
      ruledBy: string;
      mercuryRetrograde: string;
      energy: string;
      intensity: string;
    };
  };
  compatibility: {
    title: string;
    subtitle: string;
    intro: string;
    outro: string;
    cardTitle: string;
    cardSubtitle: string;
    yourSignLabel: string;
    partnerSignLabel: string;
    maleLabel: string;
    femaleLabel: string;
    findNow: string;
    signLabels: Record<HoroscopeSign, string>;
  };
  header: {
    nav: {
      horoscope: string;
      zodiacSigns: string;
      kundali: string;
      compatibility: string;
      pujaBidhi: string;
      remedies: string;
      calculator: string;
      aboutUs: string;
      blog: string;
    };
    mobile: {
      home: string;
      /** The same link for a signed-in account, whose app has its own Home (the Profile drawer). */
      mainSite: string;
      webAppHome: string;
      aboutUs: string;
      zodiacSign: string;
    };
    signIn: string;
    langEn: string;
    langNe: string;
  };
  footer: {
    appsTitle: string;
    quickLinks: string;
    usefulLinks: string;
    contactUs: string;
    copyright: string;
    rights: string;
    links: {
      freeKundali: string;
      kundaliMatching: string;
      horoscope: string;
      talkToAstrologer: string;
      pujaBidhi: string;
      blog: string;
      aboutUs: string;
      contact: string;
      astrologerRegistration: string;
      zodiacSign: string;
      calculator: string;
    };
    legal: {
      terms: string;
      privacy: string;
      pricing: string;
      disclaimer: string;
    };
  };
};
