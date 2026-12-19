import { describe, expect, it } from 'vitest';

import { categoryArtKey, categoryTitle, itemsAvailableLabel } from './design';

describe('remedies design helpers', () => {
  it('matches the five categories by title', () => {
    expect(categoryArtKey('🛕 Puja & Rituals')).toBe('puja');
    expect(categoryArtKey('✨ Healing & Energy Work')).toBe('healing');
    expect(categoryArtKey('💎 Remedies & Products')).toBe('products');
    expect(categoryArtKey('Vastu Shastra')).toBe('vastu');
    expect(categoryArtKey('📄 Reports & Charts')).toBe('reports');
    expect(categoryArtKey('Something new')).toBeNull();
  });

  it('drops the leading emoji from a title', () => {
    expect(categoryTitle('🛕 Puja & Rituals')).toBe('Puja & Rituals');
    expect(categoryTitle('\uFFFD\u00A0 Vastu Shastra')).toBe('Vastu Shastra');
    expect(categoryTitle('Reports & Charts')).toBe('Reports & Charts');
  });

  it('counts items', () => {
    expect(itemsAvailableLabel(1)).toBe('1 Item Available');
    expect(itemsAvailableLabel(12)).toBe('12 Items Available');
  });
});
