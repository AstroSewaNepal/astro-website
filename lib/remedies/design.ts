// The Remedies design (boss's Figma, page "Remedies", 2026-12-18): each of the five categories has its own red line
// drawing (the Remedies tab) and header photo (its own page). Categories come from the server with only a title
// and an uploaded picture, so they are matched by title; an unknown category keeps its uploaded picture.

export type CategoryArtKey = 'puja' | 'healing' | 'products' | 'vastu' | 'reports';

const RULES: [RegExp, CategoryArtKey][] = [
  [/puja|ritual/i, 'puja'],
  [/heal|energy|reiki/i, 'healing'],
  [/vastu/i, 'vastu'],
  [/report|chart/i, 'reports'],
  [/remed|product|gem|rudraksha/i, 'products'],
];

export function categoryArtKey(title: string | null | undefined): CategoryArtKey | null {
  const t = title ?? '';
  return RULES.find(([pattern]) => pattern.test(t))?.[1] ?? null;
}

export function categoryIllustration(key: CategoryArtKey): string {
  return `/images/remedies/category-${key}.webp`;
}

export function categoryHeaderPhoto(key: CategoryArtKey): string {
  return `/images/remedies/header-${key}.webp`;
}

/** The server's titles start with an emoji ("🛕 Puja & Rituals"); the design shows the words only. */
export function categoryTitle(title: string | null | undefined): string {
  return (title ?? '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
}

/** "12 Items Available", "1 Item Available". */
export function itemsAvailableLabel(count: number): string {
  return `${count} ${count === 1 ? 'Item' : 'Items'} Available`;
}
