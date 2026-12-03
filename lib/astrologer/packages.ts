// The astrologer's own packages and subscription plans, as the app's ManagePackagesScreen
// (ap src/screens/AstrologerRole/ManagePackages: index.tsx + validation/).

import type { ConsultationPackage, SubscriptionPlan } from '@/lib/booking/packages';

/** All three prices; GET returns them only to the astrologer themself (and admins). */
export type PackagePrices = { npr: number; inr: number; usd: number };

export type OwnPackage = ConsultationPackage & { prices?: Partial<PackagePrices> | null };
export type OwnPlan = SubscriptionPlan & { prices?: Partial<PackagePrices> | null };

export const PACKAGE_TYPES = ['Basic', 'Standard', 'Premium', 'Unlimited'] as const;
export const PLAN_MONTHS = [1, 3, 6, 12] as const;
export const PLAN_MINUTES = [15, 30, 60] as const;

/**
 * Minutes each tier may run, so a Premium can't be sold as 15 minutes. The backend's PACKAGE_DURATION_RANGES is the
 * real guard; this copy (same as the app's) tells the astrologer before saving. Change all three together.
 */
export const PACKAGE_DURATION_RANGES: Record<string, { min: number; max: number }> = {
  Basic: { min: 10, max: 20 },
  Standard: { min: 21, max: 45 },
  Premium: { min: 45, max: 150 },
  Unlimited: { min: 60, max: 180 },
};

/** The app's TIME_OPTIONS: 15 to 180 minutes in 15-minute steps. */
const ALL_MINUTES = Array.from({ length: 12 }, (_, i) => (i + 1) * 15);

export const ownPackagesKey = (userId: string) => ['astrologer', 'own-packages', userId] as const;
export const ownPlansKey = (userId: string) => ['astrologer', 'own-plans', userId] as const;

export const MY_PACKAGES_PATH = '/astrologers/me/packages';
export const MY_PLANS_PATH = '/astrologers/me/subscription-plans';
export const myPackagePath = (id: string) => `${MY_PACKAGES_PATH}/${encodeURIComponent(id)}`;
export const myPlanPath = (id: string) => `${MY_PLANS_PATH}/${encodeURIComponent(id)}`;

/** Package types not taken by another package (the one being edited keeps its own). */
export function packageTypeOptions(packages: OwnPackage[], editingId?: string): string[] {
  const taken = new Set(packages.filter(p => p.id !== editingId).map(p => p.packageType));
  return PACKAGE_TYPES.filter(t => !taken.has(t));
}

/** Minutes not used by another package, inside the chosen tier's range (all free ones before a tier is chosen). */
export function packageMinuteOptions(
  packages: OwnPackage[],
  packageType: string,
  editingId?: string,
): number[] {
  const taken = new Set(packages.filter(p => p.id !== editingId).map(p => p.consultationMinutes));
  const range = PACKAGE_DURATION_RANGES[packageType];
  return ALL_MINUTES.filter(m => !taken.has(m) && (!range || (m >= range.min && m <= range.max)));
}

/** Plan lengths not taken by another plan. */
export function planMonthOptions(plans: OwnPlan[], editingId?: string): number[] {
  const taken = new Set(plans.filter(p => p.id !== editingId).map(p => p.durationMonths));
  return PLAN_MONTHS.filter(m => !taken.has(m));
}

export function sortPlans(plans: OwnPlan[]): OwnPlan[] {
  return [...plans].sort((a, b) => a.durationMonths - b.durationMonths);
}

/** The form as typed: numbers stay text until saving, like the app's form. */
export type OfferForm = {
  packageType: string;
  minutes: string;
  durationMonths: string;
  totalConsultations: string;
  npr: string;
  inr: string;
  usd: string;
  discount: string;
  included: string[];
  excluded: string[];
};

export type OfferField = keyof OfferForm;
export type OfferErrors = Partial<Record<OfferField, string>>;

const priceText = (n: number | undefined | null) => (n || n === 0 ? String(n) : '');

export function packageForm(p?: OwnPackage | null): OfferForm {
  return {
    packageType: p?.packageType ?? '',
    minutes: p ? String(p.consultationMinutes) : '',
    durationMonths: '',
    totalConsultations: '',
    // Older packages may lack prices.npr: the app falls back to the shown cost.
    npr: priceText(p?.prices?.npr ?? p?.cost?.value),
    inr: priceText(p?.prices?.inr),
    usd: priceText(p?.prices?.usd),
    discount: p?.discountPercent ? String(p.discountPercent) : '',
    included: [...(p?.included ?? [])],
    excluded: [...(p?.excluded ?? [])],
  };
}

export function planForm(p?: OwnPlan | null): OfferForm {
  return {
    packageType: '',
    minutes: p ? String(p.consultationMinutes) : '',
    durationMonths: p ? String(p.durationMonths) : '',
    totalConsultations: p ? String(p.totalConsultations) : '',
    npr: priceText(p?.prices?.npr ?? p?.cost?.value),
    inr: priceText(p?.prices?.inr),
    usd: priceText(p?.prices?.usd),
    discount: p?.discountPercent ? String(p.discountPercent) : '',
    included: [...(p?.included ?? [])],
    excluded: [...(p?.excluded ?? [])],
  };
}

const POSITIVE = /^\d+(\.\d+)?$/;

function priceErrors(form: OfferForm, errors: OfferErrors) {
  for (const [field, label] of [
    ['npr', 'NPR'],
    ['inr', 'INR'],
    ['usd', 'USD'],
  ] as const) {
    const value = form[field].trim();
    if (!value) errors[field] = `${label} price is required`;
    else if (!POSITIVE.test(value)) errors[field] = `${label} price must be a positive number`;
    else if (Number(value) <= 0) errors[field] = `${label} price must be greater than 0`;
  }
}

function commonErrors(form: OfferForm, errors: OfferErrors) {
  priceErrors(form, errors);
  const discount = form.discount.trim();
  if (!/^(\d+(\.\d+)?)?$/.test(discount)) errors.discount = 'Discount must be a valid number';
  else if (discount && Number(discount) > 100)
    errors.discount = 'Discount must be between 0 and 100';
  if (form.included.length === 0) errors.included = 'At least one included item is required';
}

const TIER_ORDER: readonly string[] = PACKAGE_TYPES;

/**
 * The app's package checks: required fields, prices, discount, the tier's minutes, a higher tier runs longer than
 * every lower one (validatePackageDurations) and costs more in NPR (validatePackagePrices).
 */
export function validatePackage(
  form: OfferForm,
  packages: OwnPackage[],
  editingId?: string,
): OfferErrors {
  const errors: OfferErrors = {};
  if (!form.packageType) errors.packageType = 'Package name is required';
  if (!form.minutes) errors.minutes = 'Duration is required';
  commonErrors(form, errors);
  if (errors.packageType || errors.minutes) return errors;

  const minutes = Number(form.minutes);
  const range = PACKAGE_DURATION_RANGES[form.packageType];
  if (range && (minutes < range.min || minutes > range.max)) {
    errors.minutes = `A ${form.packageType} package must be between ${range.min} and ${range.max} minutes`;
    return errors;
  }

  const others = packages.filter(p => p.id !== editingId);
  const tier = TIER_ORDER.indexOf(form.packageType);
  if (tier === -1) return errors;
  for (const p of others) {
    const otherTier = TIER_ORDER.indexOf(p.packageType);
    if (otherTier === -1) continue;
    if (otherTier < tier && minutes <= p.consultationMinutes) {
      errors.minutes = `${form.packageType} duration must be greater than ${p.packageType}`;
      break;
    }
    if (otherTier > tier && minutes >= p.consultationMinutes) {
      errors.minutes = `${p.packageType} duration must be greater than ${form.packageType}`;
      break;
    }
  }

  const npr = Number(form.npr);
  if (!errors.npr && npr > 0) {
    // Lower tiers first, then higher ones, like the app's message order.
    const byTier = [...others].sort(
      (a, b) => TIER_ORDER.indexOf(a.packageType) - TIER_ORDER.indexOf(b.packageType),
    );
    for (const p of byTier) {
      const otherTier = TIER_ORDER.indexOf(p.packageType);
      const otherNpr = p.prices?.npr;
      if (otherTier === -1 || typeof otherNpr !== 'number' || otherNpr <= 0) continue;
      if (otherTier < tier && npr <= otherNpr) {
        errors.npr = `${form.packageType} NPR price must be greater than ${p.packageType}`;
        break;
      }
      if (otherTier > tier && npr >= otherNpr) {
        errors.npr = `${form.packageType} NPR price must be less than ${p.packageType}`;
        break;
      }
    }
  }
  return errors;
}

/** The app's plan checks: required fields, a whole number of sessions, prices, discount, one plan per length. */
export function validatePlan(form: OfferForm, plans: OwnPlan[], editingId?: string): OfferErrors {
  const errors: OfferErrors = {};
  if (!form.durationMonths) errors.durationMonths = 'Plan duration is required';
  else if (plans.some(p => p.id !== editingId && String(p.durationMonths) === form.durationMonths))
    errors.durationMonths = 'A plan for this duration already exists';
  if (!form.minutes) errors.minutes = 'Consultation duration is required';
  const total = form.totalConsultations.trim();
  if (!total) errors.totalConsultations = 'Total consultations is required';
  else if (!/^\d+$/.test(total))
    errors.totalConsultations = 'Total consultations must be a whole number';
  else if (Number(total) <= 0)
    errors.totalConsultations = 'Total consultations must be greater than 0';
  commonErrors(form, errors);
  return errors;
}

const prices = (form: OfferForm): PackagePrices => ({
  npr: parseFloat(form.npr),
  inr: parseFloat(form.inr),
  usd: parseFloat(form.usd),
});

const discountPercent = (form: OfferForm) => (form.discount.trim() ? parseFloat(form.discount) : 0);

/** POST / PUT body for /astrologers/me/packages (the app's handlePackageSubmit). */
export function packagePayload(form: OfferForm) {
  return {
    packageType: form.packageType,
    consultationMinutes: parseInt(form.minutes, 10),
    prices: prices(form),
    discountPercent: discountPercent(form),
    included: form.included,
    excluded: form.excluded,
  };
}

/** POST / PUT body for /astrologers/me/subscription-plans (the app's handleSubscriptionPlanSubmit). */
export function planPayload(form: OfferForm) {
  return {
    durationMonths: Number(form.durationMonths),
    totalConsultations: parseInt(form.totalConsultations, 10),
    consultationMinutes: parseInt(form.minutes, 10),
    prices: prices(form),
    discountPercent: discountPercent(form),
    included: form.included,
    excluded: form.excluded,
  };
}
