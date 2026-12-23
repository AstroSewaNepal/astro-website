import type { StaticImageData } from 'next/image';

import {
  EnglishAquariusColor,
  EnglishAriesColor,
  EnglishCancerColor,
  EnglishCapricornColor,
  EnglishGeminiColor,
  EnglishLeoColor,
  EnglishLibraColor,
  EnglishPiscesColor,
  EnglishSagittariusColor,
  EnglishScorpioColor,
  EnglishTaurusColor,
  EnglishVirgoColor,
} from '@/components/images/zodiac/english';
import type { HoroscopeSign } from '@/lib/types/horoscope';

export type RashiMeta = {
  vedicName: string;
  englishName: string;
  slug: HoroscopeSign;
  dateRange: string;
  image: StaticImageData;
  description: string;
};

export const RASHI_METADATA: RashiMeta[] = [
  {
    vedicName: 'Mesha',
    englishName: 'Aries',
    slug: 'aries',
    dateRange: 'Mar 21 - Apr 19',
    image: EnglishAriesColor,
    description:
      'Bold, direct, and driven by instinct. Aries leads from the front and thrives when pursuing something new.',
  },
  {
    vedicName: 'Vrishabha',
    englishName: 'Taurus',
    slug: 'taurus',
    dateRange: 'Apr 20 - May 20',
    image: EnglishTaurusColor,
    description:
      'Patient, grounded, and deeply loyal. Taurus builds slowly but creates things that last.',
  },
  {
    vedicName: 'Mithuna',
    englishName: 'Gemini',
    slug: 'gemini',
    dateRange: 'May 21 - Jun 20',
    image: EnglishGeminiColor,
    description:
      'Curious, quick, and endlessly adaptable. Gemini thrives on ideas, conversation, and connection.',
  },
  {
    vedicName: 'Karka',
    englishName: 'Cancer',
    slug: 'cancer',
    dateRange: 'Jun 21 - Jul 22',
    image: EnglishCancerColor,
    description:
      'Intuitive, protective, and emotionally deep. Cancer feels everything intensely and cares fiercely for those close.',
  },
  {
    vedicName: 'Simha',
    englishName: 'Leo',
    slug: 'leo',
    dateRange: 'Jul 23 - Aug 22',
    image: EnglishLeoColor,
    description:
      'Generous, expressive, and naturally magnetic. Leo brings warmth into every room and shines brightest when lifting others.',
  },
  {
    vedicName: 'Kanya',
    englishName: 'Virgo',
    slug: 'virgo',
    dateRange: 'Aug 23 - Sep 22',
    image: EnglishVirgoColor,
    description:
      'Precise, thoughtful, and quietly powerful. Virgo finds meaning in the details others overlook.',
  },
  {
    vedicName: 'Tula',
    englishName: 'Libra',
    slug: 'libra',
    dateRange: 'Sep 23 - Oct 22',
    image: EnglishLibraColor,
    description:
      'Balanced, diplomatic, and drawn to beauty. Libra seeks harmony and weighs every side before committing.',
  },
  {
    vedicName: 'Vrishchika',
    englishName: 'Scorpio',
    slug: 'scorpio',
    dateRange: 'Oct 23 - Nov 21',
    image: EnglishScorpioColor,
    description:
      'Intense, perceptive, and deeply loyal. Scorpio sees beneath the surface and is not afraid of difficult truths.',
  },
  {
    vedicName: 'Dhanu',
    englishName: 'Sagittarius',
    slug: 'sagittarius',
    dateRange: 'Nov 22 - Dec 21',
    image: EnglishSagittariusColor,
    description:
      'Adventurous, honest, and always looking forward. Sagittarius lives for growth, freedom, and the next horizon.',
  },
  {
    vedicName: 'Makara',
    englishName: 'Capricorn',
    slug: 'capricorn',
    dateRange: 'Dec 22 - Jan 19',
    image: EnglishCapricornColor,
    description:
      'Disciplined, ambitious, and built for the long run. Capricorn earns everything through sustained, deliberate effort.',
  },
  {
    vedicName: 'Kumbha',
    englishName: 'Aquarius',
    slug: 'aquarius',
    dateRange: 'Jan 20 - Feb 18',
    image: EnglishAquariusColor,
    description:
      'Independent, original, and driven by ideas. Aquarius thinks about the collective even when standing alone.',
  },
  {
    vedicName: 'Meena',
    englishName: 'Pisces',
    slug: 'pisces',
    dateRange: 'Feb 19 - Mar 20',
    image: EnglishPiscesColor,
    description:
      'Sensitive, imaginative, and spiritually attuned. Pisces navigates the world through emotion and deep intuition.',
  },
];

const RASHI_META_MAP = new Map<string, RashiMeta>();
RASHI_METADATA.forEach(meta => {
  RASHI_META_MAP.set(meta.vedicName.toLowerCase(), meta);
  RASHI_META_MAP.set(meta.englishName.toLowerCase(), meta);
  RASHI_META_MAP.set(meta.slug.toLowerCase(), meta);
});

export function getRashiMeta(vedicName: string): RashiMeta | undefined {
  if (!vedicName) return undefined;
  return RASHI_META_MAP.get(vedicName.trim().toLowerCase());
}

export function getReportDisplayName(fullName: string) {
  const trimmed = fullName.trim();
  if (!trimmed) return 'Your';
  const first = trimmed.split(/\s+/)[0];
  return first.charAt(0).toUpperCase() + first.slice(1);
}
