/**
 * The native app's kundali result data (ap/src/screens/Kundali/generate/utils.ts + shared/kundaliChartUtils.ts),
 * ported for the web app's kundali pages (boss, 2026-12-16: match the app exactly). Pure functions, English text.
 */

import type { AllDoshaResult } from '@/lib/vedastro/dosha-types';

export type DetailRow = { label: string; value: string };
export type DetailColumnRow = { label: string; values: string[] };
export type PlanetDetailRow = {
  planet: string;
  emoji: string;
  degree: string;
  sign: string;
  nakshatra: string;
  house: string;
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object';

export function toTitleCase(value: string | undefined | null): string {
  if (!value) return '-';
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function getNestedValue(source: unknown, keys: string[]): unknown {
  let current: unknown = source;
  for (const key of keys) {
    if (!isObj(current) || !(key in current)) return undefined;
    current = current[key];
  }
  return current;
}

/** Finds the PanchangaTable however deep the payload wraps it (data / payload / payload.payload). */
export function getPanchangaFromPayload(payload: unknown): Obj {
  if (!isObj(payload)) return {};
  const pData = isObj(payload.data)
    ? payload.data
    : isObj(payload.payload)
      ? payload.payload
      : payload;
  const pInner = isObj(pData.payload) ? pData.payload : pData;
  return isObj(pInner.PanchangaTable) ? pInner.PanchangaTable : pInner;
}

export function formatPanchangaValue(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    const str = String(value);
    if (
      /TargetInvocationException|System\.Reflection|KeyNotFoundException|ArgumentOutOfRange|System\.Arg/.test(
        str,
      )
    ) {
      return '-';
    }
    return str;
  }
  if (Array.isArray(value)) {
    return value
      .map(formatPanchangaValue)
      .filter(v => v !== '-')
      .join(', ');
  }
  if (isObj(value)) {
    for (const key of [
      'Name',
      'name',
      'Value',
      'value',
      'StdTime',
      'DegreeMinuteSecond',
      'Description',
      'description',
      'Text',
      'text',
    ]) {
      if (key in value) {
        const formatted = formatPanchangaValue(value[key]);
        if (formatted !== '-') return formatted;
      }
    }
    const nested = Object.values(value)
      .map(formatPanchangaValue)
      .filter(v => v !== '-')
      .join(' ');
    return nested || '-';
  }
  return '-';
}

function getPanchangaValue(source: unknown, ...paths: string[][]): string {
  for (const path of paths) {
    const value = getNestedValue(source, path);
    if (value !== undefined && value !== null) {
      const formatted = formatPanchangaValue(value);
      if (formatted !== '-') return formatted;
    }
  }
  return '-';
}

export function getNakshatraFromPanchanga(panchanga: Obj): string {
  return getPanchangaValue(panchanga, ['Nakshatra'], ['NakshatraName']);
}

// Nakshatra + pada -> rashi (Hindi / English), the app's NAKSHATRA_PADA_TO_RASHI written compactly: each nakshatra's
// four padas as indexes into RASHI.
const RASHI = [
  ['Mesh', 'Aries'],
  ['Vrishabh', 'Taurus'],
  ['Mithun', 'Gemini'],
  ['Kark', 'Cancer'],
  ['Singh', 'Leo'],
  ['Kanya', 'Virgo'],
  ['Tula', 'Libra'],
  ['Vrischik', 'Scorpio'],
  ['Dhanu', 'Sagittarius'],
  ['Makar', 'Capricorn'],
  ['Kumbh', 'Aquarius'],
  ['Meen', 'Pisces'],
] as const;
const PADAS: Record<string, [number, number, number, number]> = {
  ashwini: [0, 0, 0, 0],
  bharani: [0, 0, 0, 0],
  krittika: [0, 1, 1, 1],
  rohini: [1, 1, 1, 1],
  mrigashira: [1, 1, 2, 2],
  mrigasira: [1, 1, 2, 2],
  ardra: [2, 2, 2, 2],
  aridra: [2, 2, 2, 2],
  punarvasu: [2, 2, 2, 3],
  pushya: [3, 3, 3, 3],
  ashlesha: [3, 3, 3, 3],
  magha: [4, 4, 4, 4],
  purvaphalguni: [4, 4, 4, 4],
  uttaraphalguni: [4, 5, 5, 5],
  hasta: [5, 5, 5, 5],
  chitra: [5, 5, 6, 6],
  swati: [6, 6, 6, 6],
  vishakha: [6, 6, 6, 7],
  anuradha: [7, 7, 7, 7],
  jyeshtha: [7, 7, 7, 7],
  mula: [8, 8, 8, 8],
  purvashada: [8, 8, 8, 8],
  uttarashada: [8, 9, 9, 9],
  shravana: [9, 9, 9, 9],
  dhanishta: [9, 9, 10, 10],
  shatabhisha: [10, 10, 10, 10],
  purvabhadrapada: [10, 10, 11, 11],
  uttarabhadrapada: [11, 11, 11, 11],
  revati: [11, 11, 11, 11],
};

export function formatRashiFromNakshatra(nakshatraWithPada: string | undefined): string {
  if (!nakshatraWithPada) return '-';
  const match = nakshatraWithPada.match(/^\s*([^()-]+?)\s*-\s*(\d)\s*$/);
  if (!match) return nakshatraWithPada;
  const name = match[1].trim();
  const pada = Number(match[2]);
  const idx = PADAS[name.toLowerCase().replace(/[^a-z]/g, '')]?.[pada - 1];
  if (idx === undefined) return `${name} - ${pada}`;
  const [hindi, english] = RASHI[idx];
  return `${name} - ${pada} (${hindi} / ${english})`;
}

export type KundaliInfo = {
  fullName?: string | null;
  dob?: string | null;
  birthTime?: string | null;
  birthPlace?: string | null;
  gender?: string | null;
};

const notEmpty = (row: DetailRow) => row.value !== '-';

export function getBasicDetails(info: KundaliInfo, nakshatra: string): DetailRow[] {
  return [
    { label: 'Name', value: info.fullName || '-' },
    { label: 'Birth Date', value: info.dob || '-' },
    { label: 'Birth Time', value: info.birthTime || '-' },
    { label: 'Birth Place', value: info.birthPlace || '-' },
    { label: 'Gender', value: toTitleCase(info.gender) },
    { label: 'Rashi', value: formatRashiFromNakshatra(nakshatra) },
  ].filter(notEmpty);
}

export function getKundaliDetails(panchanga: Obj, nakshatra: string): DetailRow[] {
  return [
    { label: 'Ayanamsa', value: getPanchangaValue(panchanga, ['Ayanamsa']) },
    {
      label: 'Tithi',
      value: getPanchangaValue(panchanga, ['Tithi', 'Name'], ['TithiName'], ['Tithi']),
    },
    { label: 'Paksha', value: getPanchangaValue(panchanga, ['Tithi', 'Paksha']) },
    { label: 'Lunar Month', value: getPanchangaValue(panchanga, ['LunarMonth']) },
    { label: 'Vara', value: getPanchangaValue(panchanga, ['Vara']) },
    { label: 'Nakshatra', value: nakshatra || '-' },
    { label: 'Sunrise', value: getPanchangaValue(panchanga, ['Sunrise', 'StdTime'], ['Sunrise']) },
    { label: 'Sunset', value: getPanchangaValue(panchanga, ['Sunset', 'StdTime'], ['Sunset']) },
  ].filter(notEmpty);
}

export function getFavourableDetails(panchanga: Obj): DetailRow[] {
  return [
    {
      label: 'Yoga',
      value: getPanchangaValue(panchanga, ['Yoga', 'Name'], ['YogaName'], ['Yoga']),
    },
    { label: 'Yoga Description', value: getPanchangaValue(panchanga, ['Yoga', 'Description']) },
    { label: 'Karana', value: getPanchangaValue(panchanga, ['Karana'], ['KaranaName']) },
    { label: 'Hora Lord', value: getPanchangaValue(panchanga, ['HoraLord', 'Name'], ['HoraLord']) },
    { label: 'Disha Shool', value: getPanchangaValue(panchanga, ['DishaShool']) },
    { label: 'Tithi Day', value: getPanchangaValue(panchanga, ['Tithi', 'Day']) },
    { label: 'Tithi Date', value: getPanchangaValue(panchanga, ['Tithi', 'Date']) },
  ].filter(notEmpty);
}

const DOSHAS: { key: keyof AllDoshaResult; label: string }[] = [
  { key: 'manglik', label: 'Manglik (Mangal Dosha)' },
  { key: 'kaalSarp', label: 'Kaal Sarp' },
  { key: 'shani', label: 'Shani' },
  { key: 'pitra', label: 'Pitra' },
  { key: 'guruChandal', label: 'Guru Chandal' },
  { key: 'chandra', label: 'Chandra' },
  { key: 'surya', label: 'Surya' },
];

export function getDoshaRows(doshas: AllDoshaResult | undefined | null): DetailColumnRow[] {
  if (!isObj(doshas)) return [];
  return DOSHAS.map(({ key, label }) => {
    const reasons = (doshas[key]?.reasons ?? []).map(r => String(r).trim()).filter(Boolean);
    return {
      label,
      values: reasons.length ? reasons : ['No specific conditions triggered for this dosha.'],
    };
  });
}

// ---- Planets and the chart (shared/kundaliChartUtils.ts) ----

const COL = { planet: 0, sign: 1, degInSign: 2, nakshatra: 4, houseBySign: 5 } as const;

const ZODIAC = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
] as const;

const PLANET_ABBR: Record<string, string> = {
  Sun: 'Su',
  Moon: 'Mo',
  Mars: 'Ma',
  Mercury: 'Me',
  Jupiter: 'Ju',
  Venus: 'Ve',
  Saturn: 'Sa',
  Rahu: 'Ra',
  Ketu: 'Ke',
  Ascendant: 'As',
};

const PLANET_EMOJI: Record<string, string> = {
  Sun: '☀️',
  Moon: '🌙',
  Mars: '🔴',
  Mercury: '🟤',
  Jupiter: '🟠',
  Venus: '💖',
  Saturn: '🪐',
  Rahu: '🐉',
  Ketu: '🐲',
  Ascendant: '🏹',
};

const PLANET_ORDER = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
  'Ascendant',
];

/** "15° 26' 30\"" -> "15.44°" */
export function compactDegreeInSign(dms: string): string {
  if (!dms || dms === '-') return '';
  const m = dms.match(/(\d+)\s*°\s*(\d+)\s*['′]\s*(\d+)?/);
  if (!m) {
    const short = dms.replace(/\s+/g, ' ').trim();
    return short.length > 12 ? `${short.slice(0, 10)}…` : short;
  }
  const total = Number(m[1]) + Number(m[2]) / 60 + (m[3] ? Number(m[3]) : 0) / 3600;
  return `${total.toFixed(2)}°`;
}

function parseHouseNumber(cell: string): number | null {
  const m = cell.trim().match(/(\d{1,2})/);
  if (!m) return null;
  const n = Number.parseInt(m[1], 10);
  return n >= 1 && n <= 12 ? n : null;
}

const cell = (row: string[], i: number) => String(row[i] ?? '');

export function getPlanetDetailRows(planetRows: string[][] | undefined): PlanetDetailRow[] {
  return (planetRows ?? []).map(row => {
    const planet = cell(row, COL.planet);
    return {
      planet,
      emoji: PLANET_EMOJI[planet] || '⭐',
      degree: compactDegreeInSign(cell(row, COL.degInSign)) || cell(row, COL.degInSign),
      sign: cell(row, COL.sign),
      nakshatra: cell(row, COL.nakshatra),
      house: cell(row, COL.houseBySign),
    };
  });
}

/** "house12" / "House 12" -> "House 12" (the app's chip text). */
export function houseLabel(raw: string): string {
  return raw
    .trim()
    .replace(/^(house)\s*(\d+)$/i, 'House $2')
    .replace(/^([A-Za-z]+)(\d+)$/, '$1 $2')
    .replace(/\s+/g, ' ');
}

export type HouseSlot = {
  house: number;
  signNumber: number | null;
  planets: { label: string; degree: string }[];
};

/**
 * The 12 houses for the chart: the sign number in each house (whole signs from the ascendant, Aries = 1) and the
 * planets in it with their degree, sorted like the app.
 */
export function buildChartHouses(planetRows: string[][] | undefined): {
  houses: HouseSlot[];
  ascendantHouse: number;
} {
  const rows = planetRows ?? [];
  const byHouse = new Map<number, { label: string; degree: string; order: number }[]>();
  for (const row of rows) {
    const planet = cell(row, COL.planet).trim();
    if (!planet) continue;
    const house = parseHouseNumber(cell(row, COL.houseBySign));
    if (house === null) continue;
    const list = byHouse.get(house) ?? [];
    const order = PLANET_ORDER.indexOf(planet);
    list.push({
      label: PLANET_ABBR[planet] ?? planet.slice(0, 2),
      degree: compactDegreeInSign(cell(row, COL.degInSign)),
      order: order === -1 ? 99 : order,
    });
    byHouse.set(house, list);
  }

  const asc = rows.find(r => cell(r, COL.planet) === 'Ascendant');
  const ascSign = asc ? cell(asc, COL.sign).trim().toLowerCase() : '';
  const lagna = ZODIAC.findIndex(s => s.toLowerCase() === ascSign);
  const ascendantHouse = asc ? (parseHouseNumber(cell(asc, COL.houseBySign)) ?? 1) : 1;

  return {
    ascendantHouse,
    houses: Array.from({ length: 12 }, (_, i) => ({
      house: i + 1,
      signNumber: lagna === -1 ? null : ((lagna + i) % 12) + 1,
      planets: (byHouse.get(i + 1) ?? [])
        .sort((a, b) => a.order - b.order)
        .map(({ label, degree }) => ({ label, degree })),
    })),
  };
}

/** Where each house's text sits on the sketch (viewBox 0-100): the app's getHouseGeometry + KUNDALI_HOUSE_MARGINS. */
export function houseTextPosition(num: number): { x: number; y: number } {
  const C = 50;
  const Q = 25;
  const T = 75;
  const O = 8;
  const I = 32;
  const base: Record<number, [number, number]> = {
    1: [C, I],
    2: [Q + 5, O + 16],
    3: [O + 8, Q + 5],
    4: [I, C],
    5: [O + 10, T - 5],
    6: [Q + 5, 100 - O - 11],
    7: [C, 100 - I],
    8: [T - 5, 100 - O - 8],
    9: [100 - O - 8, T - 5],
    10: [100 - I, C - 6],
    11: [100 - O - 8, Q + 2],
    12: [T - 5, O + 16],
  };
  // [top, right, bottom, left]
  const margins: Record<number, [number, number, number, number]> = {
    1: [10, 0, 0, 0],
    2: [5.5, 0, 0, 2.5],
    3: [5, 0, 0, 5],
    4: [5, 0, 0, 5],
    5: [8, -5, 0, 2.5],
    6: [6, 0, -2, 5],
    7: [5, 0, 0, 0],
    8: [8, 3, 0, 0],
    9: [10, 6, 0, 0],
    10: [2.5, 2.5, 0, 0],
    11: [2.5, 6.5, 0, 0],
    12: [5.5, 4.5, 0, 0],
  };
  const [x, y] = base[num] ?? [C, C];
  const [top, right, bottom, left] = margins[num] ?? [0, 0, 0, 0];
  return { x: x + right - left, y: y + bottom - top };
}

/**
 * Every row of the PanchangaTable (the app's transformPanchanga, used for each person on the match result), skipping
 * IshtaKaala; objects show their Name or StdTime.
 */
export function getPanchangaRows(payload: unknown): DetailRow[] {
  const table = getPanchangaFromPayload(payload);
  return (
    Object.entries(table)
      .filter(([key]) => key !== 'IshtaKaala')
      // "LunarMonth" -> "Lunar Month" (the app shows the raw keys).
      .map(([key, val]) => ({
        label: key.replace(/([a-z])([A-Z])/g, '$1 $2'),
        value: formatPanchangaValue(val),
      }))
      .filter(notEmpty)
  );
}

export type MatchPrediction = {
  name: string;
  nature: string;
  info: string;
  description: string;
  maleInfo: string;
  femaleInfo: string;
  score?: number;
};

/** The match report's predictions without the empty ones (the app's getMatchPredictions). */
export function getMatchPredictions(
  list: Array<Record<string, unknown>> | undefined | null,
): MatchPrediction[] {
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  return (list ?? [])
    .filter(p => p.Nature !== 'Empty' && p.Name !== 'Empty' && s(p.Name).trim())
    .map(p => ({
      name: s(p.Name),
      nature: s(p.Nature) || 'Neutral',
      info: s(p.Info),
      description: s(p.Description),
      maleInfo: s(p.MaleInfo),
      femaleInfo: s(p.FemaleInfo),
      score: typeof p.Score === 'number' ? p.Score : undefined,
    }));
}
