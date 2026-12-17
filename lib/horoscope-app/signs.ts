import type { VedastroHoroscopeRangeType } from '@/lib/types/vedastro';

/**
 * The web app's horoscope pages copy the native app (ap/src/screens/Horoscope), not the public /horoscope pages
 * (boss, 2026-12-16). Same sign order as the app's HOROSCOPE_DATA (Cancer before Gemini, Capricorn last).
 */
export const APP_SIGNS = [
  'aries',
  'taurus',
  'cancer',
  'gemini',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'aquarius',
  'pisces',
  'capricorn',
] as const;

export type AppSign = (typeof APP_SIGNS)[number];

export function isAppSign(value: string): value is AppSign {
  return (APP_SIGNS as readonly string[]).includes(value);
}

export const signLabel = (sign: AppSign) => sign.charAt(0).toUpperCase() + sign.slice(1);

/** The app's pictures (public/images/horoscope-app, converted from ap/assets/svgIcons). */
export const signLineIcon = (sign: AppSign) => `/images/horoscope-app/line/${sign}.webp`;
export const signColorIcon = (sign: AppSign) => `/images/horoscope-app/color/${sign}.webp`;
export const signColorThumb = (sign: AppSign) => `/images/horoscope-app/color-sm/${sign}.webp`;

/** The app's time tabs, in its order. */
export const HOROSCOPE_TABS: { type: VedastroHoroscopeRangeType; tab: string; heading: string }[] =
  [
    { type: 'yesterday', tab: 'Yesterday', heading: "Yesterday's Horoscope" },
    { type: 'today', tab: 'Today', heading: "Today's Horoscope" },
    { type: 'tomorrow', tab: 'Tomorrow', heading: "Tomorrow's Horoscope" },
    { type: 'week', tab: 'Weekly', heading: 'Weekly Horoscope' },
    { type: 'month', tab: 'Monthly', heading: 'Monthly Horoscope' },
    { type: 'year', tab: 'Yearly', heading: 'Yearly Horoscope' },
  ];

export function isHoroscopeTab(value: string | undefined): value is VedastroHoroscopeRangeType {
  return HOROSCOPE_TABS.some(t => t.type === value);
}

/** The app's getSectionInfo: icon and title colour per horoscope part (COLORS.BLUE_500, RED_500, GREEN_400). */
export function sectionInfo(key: string): { title: string; icon: string; color: string } {
  const icon = (name: string) => `/images/horoscope-app/sections/${name}.webp`;
  switch (key) {
    case 'career':
      return { title: 'Career', icon: icon('career'), color: '#1C85E8' };
    case 'general':
      return { title: 'General', icon: icon('money'), color: '#720A0B' };
    case 'love':
      return { title: 'Love', icon: icon('love'), color: '#C70000' };
    case 'health':
      return { title: 'Health', icon: icon('health'), color: '#15B763' };
    default:
      return {
        title: key.charAt(0).toUpperCase() + key.slice(1),
        icon: icon('money'),
        color: '#191015',
      };
  }
}

/** The text parts of a horoscope, in the API's order, skipping the non-text keys like the app does. */
export function horoscopeSections(horoscope: Record<string, unknown> | undefined) {
  if (!horoscope) return [];
  return Object.entries(horoscope).flatMap(([key, value]) =>
    ['type', 'start_date', 'end_date', 'events'].includes(key) ||
    typeof value !== 'string' ||
    !value.trim()
      ? []
      : [{ key, text: value, ...sectionInfo(key) }],
  );
}
