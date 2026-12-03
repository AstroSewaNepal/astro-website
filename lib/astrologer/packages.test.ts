import { describe, expect, it } from 'vitest';

import {
  packageForm,
  packageMinuteOptions,
  packagePayload,
  packageTypeOptions,
  planForm,
  planMonthOptions,
  planPayload,
  validatePackage,
  validatePlan,
  type OfferForm,
  type OwnPackage,
  type OwnPlan,
} from './packages';

const pkg = (id: string, packageType: string, minutes: number, npr: number): OwnPackage => ({
  id,
  packageType,
  consultationMinutes: minutes,
  prices: { npr, inr: npr / 2, usd: npr / 100 },
  included: ['Chat'],
});

const defaults = [
  pkg('b', 'Basic', 15, 500),
  pkg('s', 'Standard', 30, 1000),
  pkg('p', 'Premium', 45, 1500),
];

const form = (over: Partial<OfferForm> = {}): OfferForm => ({
  ...packageForm(null),
  packageType: 'Unlimited',
  minutes: '60',
  npr: '2000',
  inr: '1000',
  usd: '20',
  included: ['Kundali'],
  ...over,
});

describe('package options', () => {
  it('offers only free types, keeping the edited one', () => {
    expect(packageTypeOptions(defaults)).toEqual(['Unlimited']);
    expect(packageTypeOptions(defaults, 's')).toEqual(['Standard', 'Unlimited']);
  });

  it("offers only free minutes inside the tier's range", () => {
    expect(packageMinuteOptions(defaults, 'Basic')).toEqual([]);
    expect(packageMinuteOptions(defaults, 'Basic', 'b')).toEqual([15]);
    expect(packageMinuteOptions(defaults, 'Unlimited')).toEqual([
      60, 75, 90, 105, 120, 135, 150, 165, 180,
    ]);
    expect(packageMinuteOptions([], '')).toHaveLength(12);
  });
});

describe('validatePackage', () => {
  it('accepts a good new package', () => {
    expect(validatePackage(form(), defaults)).toEqual({});
  });

  it('asks for every required field', () => {
    const errors = validatePackage(packageForm(null), []);
    expect(errors).toMatchObject({
      packageType: 'Package name is required',
      minutes: 'Duration is required',
      npr: 'NPR price is required',
      inr: 'INR price is required',
      usd: 'USD price is required',
      included: 'At least one included item is required',
    });
  });

  it('checks prices and discount like the app', () => {
    const errors = validatePackage(form({ npr: '-5', inr: '0', usd: 'abc', discount: '120' }), []);
    expect(errors.npr).toBe('NPR price must be a positive number');
    expect(errors.inr).toBe('INR price must be greater than 0');
    expect(errors.usd).toBe('USD price must be a positive number');
    expect(errors.discount).toBe('Discount must be between 0 and 100');
    expect(validatePackage(form({ discount: '1.2.3' }), []).discount).toBe(
      'Discount must be a valid number',
    );
  });

  it("keeps minutes inside the tier's range", () => {
    expect(validatePackage(form({ minutes: '30' }), []).minutes).toBe(
      'A Unlimited package must be between 60 and 180 minutes',
    );
  });

  it('makes higher tiers run longer than lower ones', () => {
    expect(
      validatePackage(form({ packageType: 'Standard', minutes: '45' }), defaults, 's').minutes,
    ).toBe('Premium duration must be greater than Standard');
  });

  it('makes higher tiers cost more in NPR', () => {
    expect(validatePackage(form({ npr: '1500' }), defaults).npr).toBe(
      'Unlimited NPR price must be greater than Premium',
    );
    expect(
      validatePackage(form({ packageType: 'Standard', minutes: '30', npr: '1600' }), defaults, 's')
        .npr,
    ).toBe('Standard NPR price must be less than Premium');
  });
});

describe('plans', () => {
  const plans: OwnPlan[] = [
    { id: 'm1', durationMonths: 1, consultationMinutes: 30, totalConsultations: 4 },
    { id: 'm3', durationMonths: 3, consultationMinutes: 30, totalConsultations: 10 },
  ];
  const planInput = (over: Partial<OfferForm> = {}): OfferForm => ({
    ...planForm(null),
    durationMonths: '6',
    minutes: '30',
    totalConsultations: '12',
    npr: '5000',
    inr: '3000',
    usd: '50',
    included: ['Priority'],
    ...over,
  });

  it('offers only free lengths', () => {
    expect(planMonthOptions(plans)).toEqual([6, 12]);
    expect(planMonthOptions(plans, 'm3')).toEqual([3, 6, 12]);
  });

  it('validates like the app', () => {
    expect(validatePlan(planInput(), plans)).toEqual({});
    expect(validatePlan(planInput({ durationMonths: '3' }), plans).durationMonths).toBe(
      'A plan for this duration already exists',
    );
    expect(validatePlan(planInput({ durationMonths: '3' }), plans, 'm3')).toEqual({});
    expect(validatePlan(planInput({ totalConsultations: '2.5' }), plans).totalConsultations).toBe(
      'Total consultations must be a whole number',
    );
    expect(validatePlan(planInput({ totalConsultations: '0' }), plans).totalConsultations).toBe(
      'Total consultations must be greater than 0',
    );
  });
});

describe('payloads and prefill', () => {
  it('builds the package body', () => {
    expect(packagePayload(form({ discount: '' }))).toEqual({
      packageType: 'Unlimited',
      consultationMinutes: 60,
      prices: { npr: 2000, inr: 1000, usd: 20 },
      discountPercent: 0,
      included: ['Kundali'],
      excluded: [],
    });
  });

  it('builds the plan body', () => {
    expect(
      planPayload({
        ...planForm(null),
        durationMonths: '6',
        minutes: '30',
        totalConsultations: '12',
        npr: '1',
        inr: '2',
        usd: '3',
        discount: '10',
      }),
    ).toMatchObject({
      durationMonths: 6,
      totalConsultations: 12,
      consultationMinutes: 30,
      discountPercent: 10,
    });
  });

  it('prefills from a saved package, falling back to the shown cost for NPR', () => {
    const f = packageForm({
      id: 'x',
      packageType: 'Basic',
      consultationMinutes: 15,
      cost: { currency: 'NPR', value: 400 },
      discountPercent: 10,
      included: ['A'],
    });
    expect(f).toMatchObject({
      packageType: 'Basic',
      minutes: '15',
      npr: '400',
      inr: '',
      discount: '10',
    });
  });
});
