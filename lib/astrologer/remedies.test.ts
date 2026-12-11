import { describe, expect, it } from 'vitest';

import type { Remedy } from '@/lib/remedies/catalogue';

import {
  movePhoto,
  plainText,
  remedyForm,
  remedyPayload,
  removedPhotoIds,
  validateRemedy,
  type FormPhoto,
  type RemedyForm,
} from './remedies';

const photo = (id: string): FormPhoto => ({ key: id, mediaId: id, url: `https://x/${id}.jpg` });

const valid: RemedyForm = {
  name: 'Rudraksha Mala',
  subtitle: '',
  category: 'cat1',
  subcategory: ['Vedic'],
  descriptionHtml: '<p>A five faced rudraksha mala.</p>',
  npr: '2500',
  inr: '1800',
  usd: '25',
  discount: '',
  stock: '10',
  deliveryType: 'physical',
  isActive: true,
  photos: [photo('a')],
};

const saved = {
  id: 'r1',
  name: 'Mala',
  subtitle: 'Gold',
  category: { categoryId: 'cat1', title: 'Beads' },
  subcategory: ['Vedic'],
  description: { html: '<p>Hello there friends</p>' },
  prices: { npr: 100, inr: 60, usd: 1 },
  discount: 5,
  discountedPrice: 95,
  stock: 0,
  isActive: false,
  deliveryType: 'online_digital',
  media: [
    { mediaId: 'b', url: 'u/b', order: 1, isDefault: false },
    { mediaId: 'a', url: 'u/a', order: 0, isDefault: true },
  ],
} as Remedy;

describe('remedy form', () => {
  it('fills from a saved remedy, photos in order', () => {
    const form = remedyForm(saved);
    expect(form.photos.map(p => p.mediaId)).toEqual(['a', 'b']);
    expect(form.descriptionHtml).toBe('<p>Hello there friends</p>');
    expect(form.stock).toBe('0');
    expect(form.discount).toBe('5');
    expect(form.isActive).toBe(false);
    // The old delivery type maps to the app's options.
    expect(form.deliveryType).toBe('online');
  });

  it('starts empty and shown for a new remedy', () => {
    const form = remedyForm(null);
    expect(form.isActive).toBe(true);
    expect(form.deliveryType).toBe('physical');
    expect(form.photos).toEqual([]);
  });

  it("applies the app's rules", () => {
    expect(validateRemedy(valid)).toEqual({});
    const errors = validateRemedy({
      ...valid,
      name: 'ab',
      subcategory: [],
      descriptionHtml: '<p>short</p>',
      npr: '0',
      inr: 'x',
      usd: '',
      discount: '120',
      stock: '1.5',
      photos: [],
    });
    expect(Object.keys(errors).sort()).toEqual(
      [
        'descriptionHtml',
        'discount',
        'inr',
        'name',
        'npr',
        'photos',
        'stock',
        'subcategory',
        'usd',
      ].sort(),
    );
    expect(
      validateRemedy({ ...valid, photos: [{ ...photo('t'), uploading: true }] }).photos,
    ).toMatch(/wait/);
    expect(
      validateRemedy({ ...valid, photos: ['a', 'b', 'c', 'd', 'e'].map(photo) }).photos,
    ).toMatch(/Maximum 4/);
  });

  it('counts description text without tags', () => {
    expect(plainText('<h1>Hi</h1><p>there&nbsp;you</p>')).toBe('Hi there you');
  });

  it('builds the payload with the first photo as cover', () => {
    const body = remedyPayload({ ...valid, photos: [photo('b'), photo('a')], discount: '' });
    expect(body.media).toEqual([
      { mediaId: 'b', isDefault: true },
      { mediaId: 'a', isDefault: false },
    ]);
    expect(body.discount).toBe(0);
    expect(body.prices).toEqual({ npr: 2500, inr: 1800, usd: 25 });
    expect(body.description).toEqual({ html: valid.descriptionHtml });
    expect(body.subtitle).toBeUndefined();
  });

  it('deletes saved photos only when they were taken out', () => {
    expect(removedPhotoIds(saved, { ...valid, photos: [photo('a'), photo('c')] })).toEqual(['b']);
    expect(removedPhotoIds(null, valid)).toEqual([]);
  });

  it('moves photos within bounds', () => {
    const list = ['a', 'b', 'c'].map(photo);
    expect(movePhoto(list, 1, -1).map(p => p.mediaId)).toEqual(['b', 'a', 'c']);
    expect(movePhoto(list, 2, 1)).toBe(list);
  });
});
