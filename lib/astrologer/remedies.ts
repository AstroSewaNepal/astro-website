// Astrologer remedies (doc 19): the app's Remedies tab for astrologers (the shop without a cart) and Manage
// Remedies (ap src/screens/AstrologerRole/ManageRemedies, CreateRemedy, UpdateRemedy). Managing is only open when an
// admin turned on `isRemedyManagementEnabled` for the astrologer; the backend refuses it otherwise.

import { descriptionHtml } from '@/lib/remedies/description';
import type { Remedy } from '@/lib/remedies/catalogue';

export const ASTROLOGER_REMEDIES_PATH = '/astrologer/remedies';
export const MANAGE_REMEDIES_PATH = '/astrologer/remedies/manage';
export const NEW_REMEDY_PATH = '/astrologer/remedies/manage/new';

export function astrologerCategoryPath(categoryId: string): string {
  return `${ASTROLOGER_REMEDIES_PATH}/${encodeURIComponent(categoryId)}`;
}

/** Another astrologer's (or their own) product, without the cart. */
export function astrologerRemedyPath(id: string): string {
  return `/astrologer/remedy/${encodeURIComponent(id)}`;
}

export function editRemedyPath(id: string): string {
  return `${MANAGE_REMEDIES_PATH}/${encodeURIComponent(id)}`;
}

export const MY_REMEDIES_API = '/astrologers/me/remedies';
export const REMEDY_MEDIA_API = '/astrologers/me/remedies/media';
export const myRemedyApi = (id: string) => `${MY_REMEDIES_API}/${encodeURIComponent(id)}`;
export const remedyMediaApi = (mediaId: string) =>
  `${REMEDY_MEDIA_API}/${encodeURIComponent(mediaId)}`;

export const MY_REMEDIES_KEY = ['astrologer', 'remedies', 'mine'] as const;

/** The app's photo limit. */
export const MAX_REMEDY_PHOTOS = 4;

export const DELIVERY_TYPES = [
  { value: 'physical', label: 'Physical' },
  { value: 'online', label: 'Online' },
  { value: 'onsite', label: 'Onsite' },
] as const;
export type FormDeliveryType = (typeof DELIVERY_TYPES)[number]['value'];

export type MyRemediesResponse = { astrologerId: string; remedies: Remedy[] };

export type RemedyMediaUpload = { mediaId: string; url: string; compressedUrl?: string };

/** A photo in the form: uploaded (has a mediaId) or still uploading (a local preview). */
export type FormPhoto = { key: string; mediaId: string | null; url: string; uploading?: boolean };

/** Form values as typed (numbers stay text until saved), like the app's RemedyFormData. */
export type RemedyForm = {
  name: string;
  subtitle: string;
  category: string;
  subcategory: string[];
  descriptionHtml: string;
  npr: string;
  inr: string;
  usd: string;
  discount: string;
  stock: string;
  deliveryType: FormDeliveryType;
  isActive: boolean;
  photos: FormPhoto[];
};

export type RemedyFormField = Exclude<keyof RemedyForm, 'isActive'>;
export type RemedyFormErrors = Partial<Record<RemedyFormField, string>>;

export function newestFirst(remedies: Remedy[]): Remedy[] {
  return [...remedies].sort(
    (a, b) =>
      new Date((b as { createdAt?: string }).createdAt ?? 0).getTime() -
      new Date((a as { createdAt?: string }).createdAt ?? 0).getTime(),
  );
}

const asDeliveryType = (value: string | undefined): FormDeliveryType =>
  DELIVERY_TYPES.some(d => d.value === value)
    ? (value as FormDeliveryType)
    : value === 'online_digital'
      ? 'online'
      : 'physical';

/** The form for a new remedy, or filled from a saved one (photos in their saved order, cover first). */
export function remedyForm(remedy?: Remedy | null): RemedyForm {
  const amount = (n: number | undefined) => (n ? String(n) : '');
  return {
    name: remedy?.name ?? '',
    subtitle: remedy?.subtitle ?? '',
    category: remedy?.category?.categoryId ?? '',
    subcategory: remedy?.subcategory ?? [],
    descriptionHtml: remedy ? descriptionHtml(remedy.description) : '',
    npr: amount(remedy?.prices?.npr),
    inr: amount(remedy?.prices?.inr),
    usd: amount(remedy?.prices?.usd),
    discount: remedy?.discount ? String(remedy.discount) : '',
    stock: remedy ? String(remedy.stock ?? 0) : '',
    deliveryType: asDeliveryType(remedy?.deliveryType),
    isActive: remedy?.isActive ?? true,
    photos: [...(remedy?.media ?? [])]
      .sort((a, b) => a.order - b.order)
      .filter(m => !!m.mediaId)
      .map(m => ({ key: m.mediaId, mediaId: m.mediaId, url: m.url })),
  };
}

/** Text of a rich-text description, for the length check (the app's rule: at least 10 characters). */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NUMBER = /^\d+(\.\d+)?$/;

/** The app's zod rules (CreateRemedy/validation), with its messages. */
export function validateRemedy(form: RemedyForm): RemedyFormErrors {
  const errors: RemedyFormErrors = {};
  const name = form.name.trim();
  if (name.length < 3) errors.name = 'Name must be at least 3 characters';
  else if (name.length > 100) errors.name = 'Name must be at most 100 characters';
  if (form.subtitle.trim().length > 200)
    errors.subtitle = 'Subtitle must be at most 200 characters';
  if (!form.category) errors.category = 'Category is required';
  if (form.subcategory.length === 0) errors.subcategory = 'At least one subcategory is required';
  if (plainText(form.descriptionHtml).length < 10)
    errors.descriptionHtml = 'Description must be at least 10 characters';
  for (const [field, label] of [
    ['npr', 'NPR'],
    ['inr', 'INR'],
    ['usd', 'USD'],
  ] as const) {
    const value = form[field].trim();
    if (!value) errors[field] = `${label} price is required`;
    else if (!NUMBER.test(value)) errors[field] = `${label} price must be a positive number`;
    else if (Number(value) <= 0) errors[field] = `${label} price must be greater than 0`;
  }
  const discount = form.discount.trim();
  if (discount && !NUMBER.test(discount)) errors.discount = 'Discount must be a valid number';
  else if (discount && Number(discount) > 100)
    errors.discount = 'Discount must not be greater than 100';
  const stock = form.stock.trim();
  if (!stock) errors.stock = 'Stock is required';
  else if (!/^\d+$/.test(stock)) errors.stock = 'Stock must be a whole number';
  if (form.photos.some(p => p.uploading)) errors.photos = 'Please wait for the photos to upload';
  else if (form.photos.length === 0) errors.photos = 'At least one photo is required';
  else if (form.photos.length > MAX_REMEDY_PHOTOS)
    errors.photos = `Maximum ${MAX_REMEDY_PHOTOS} photos allowed`;
  return errors;
}

/** The body for POST / PUT /astrologers/me/remedies (the app's payload); the first photo is the cover. */
export function remedyPayload(form: RemedyForm) {
  return {
    name: form.name.trim(),
    subtitle: form.subtitle.trim() || undefined,
    category: form.category,
    subcategory: form.subcategory,
    description: { html: form.descriptionHtml },
    prices: { npr: Number(form.npr), inr: Number(form.inr), usd: Number(form.usd) },
    // Sent as 0 when cleared, so an edit can remove a discount (the app leaves the old one).
    discount: form.discount.trim() ? Number(form.discount) : 0,
    stock: Number(form.stock),
    isActive: form.isActive,
    deliveryType: form.deliveryType,
    media: form.photos
      .filter((p): p is FormPhoto & { mediaId: string } => !!p.mediaId && !p.uploading)
      .map((p, i) => ({ mediaId: p.mediaId, isDefault: i === 0 })),
  };
}

/**
 * Photos to delete from storage once an edit is saved: the saved ones the astrologer took out. They are kept until
 * then, so leaving the form without saving doesn't leave the remedy with broken images (the app deletes at once).
 */
export function removedPhotoIds(saved: Remedy | null | undefined, form: RemedyForm): string[] {
  const kept = new Set(form.photos.map(p => p.mediaId));
  return (saved?.media ?? []).map(m => m.mediaId).filter(id => !!id && !kept.has(id));
}

/** Moves a photo one place left or right (a phone-friendly stand-in for the app's drag to reorder). */
export function movePhoto(photos: FormPhoto[], index: number, by: -1 | 1): FormPhoto[] {
  const to = index + by;
  if (index < 0 || index >= photos.length || to < 0 || to >= photos.length) return photos;
  const next = [...photos];
  const [moved] = next.splice(index, 1);
  next.splice(to, 0, moved!);
  return next;
}
