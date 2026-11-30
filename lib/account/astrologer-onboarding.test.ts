import { describe, expect, it } from 'vitest';

import {
  type OnboardingStatus,
  onboardingView,
  savedGender,
  savedTagIds,
  shouldShowWelcome,
  signupFormData,
  signupSchema,
  WELCOME_MAX_AGE_MS,
} from './astrologer-onboarding';

const status = (
  submission: string,
  review: string,
  decision: string,
  finalDecision?: OnboardingStatus['finalDecision'],
): OnboardingStatus => ({
  astrologerId: 'a1',
  status: [
    { stage: 'PROFILE_SUBMISSION', state: submission },
    { stage: 'PROFILE_UNDER_REVIEW', state: review },
    { stage: 'FINAL_DECISION', state: decision },
  ],
  finalDecision,
});

describe('onboardingView', () => {
  it('opens the astrologer area for an active account, whatever the record says', () => {
    expect(onboardingView(true, null)).toBe('active');
    expect(onboardingView(true, status('IN_PROGRESS', 'UPCOMING', 'UPCOMING'))).toBe('active');
  });

  it('shows the form before the first submit', () => {
    expect(onboardingView(false, status('IN_PROGRESS', 'UPCOMING', 'UPCOMING'))).toBe('form');
  });

  it('shows the status page while under review', () => {
    expect(onboardingView(false, status('DONE', 'IN_PROGRESS', 'UPCOMING'))).toBe('review');
  });

  it('shows the form again after a rejection', () => {
    const rejected = status('DONE', 'DONE', 'DONE', { decision: 'REJECTED', reason: 'No docs' });
    expect(onboardingView(false, rejected)).toBe('form');
  });

  it('is inactive when approved but switched off, or with no record', () => {
    const approved = status('DONE', 'DONE', 'DONE', { decision: 'APPROVED' });
    expect(onboardingView(false, approved)).toBe('inactive');
    expect(onboardingView(false, null)).toBe('inactive');
  });
});

describe('signupSchema', () => {
  const valid = {
    name: 'Ram Sharma',
    dialCode: '+977',
    phone: '9812345678',
    skill: ['s1'],
    expertise: ['e1'],
    language: ['l1'],
    gender: 'MALE',
    experienceYears: '8.5',
    bio: 'Vedic astrologer for ten years.',
  };

  it('accepts a complete form', () => {
    expect(signupSchema.safeParse(valid).success).toBe(true);
  });

  it('needs at least one of each tag, a gender and a numeric experience', () => {
    for (const patch of [
      { skill: [] },
      { expertise: [] },
      { language: [] },
      { gender: '' },
      { experienceYears: 'ten' },
      { bio: 'short' },
      { phone: '98123' },
    ]) {
      expect(signupSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
    }
  });
});

describe('refilling a rejected profile', () => {
  const details = {
    gender: 'female',
    tags: [
      { _id: 'l1', name: 'Nepali', type: 'language' },
      { _id: 'e1', name: 'Vedic', type: 'Expertise' },
      { name: 'No id', type: 'skill' },
    ],
  };

  it('picks saved tag ids by type, ignoring case and tags without an id', () => {
    expect(savedTagIds(details, 'language')).toEqual(['l1']);
    expect(savedTagIds(details, 'expertise')).toEqual(['e1']);
    expect(savedTagIds(details, 'skill')).toEqual([]);
    expect(savedTagIds(null, 'skill')).toEqual([]);
  });

  it('matches the saved gender to an option', () => {
    expect(savedGender(details)).toBe('FEMALE');
    expect(savedGender({ tags: [{ _id: 'g', name: 'Male', type: 'gender' }] })).toBe('MALE');
    expect(savedGender({ gender: 'robot' })).toBe('');
  });
});

describe('signupFormData', () => {
  it('sends expertise names as specialist[] and the phone with its code, like the app', () => {
    const body = signupFormData(
      {
        name: ' Ram ',
        dialCode: '+977',
        phone: '9812345678',
        skill: ['s1'],
        expertise: ['e1', 'gone'],
        language: ['l1'],
        gender: 'MALE',
        experienceYears: '8',
        bio: 'Vedic astrologer.',
      },
      [{ _id: 'e1', name: 'Vedic' }],
      null,
      [],
    );
    expect(body.getAll('specialist[]')).toEqual(['Vedic']);
    expect(body.get('fullName')).toBe('Ram');
    expect(body.get('phoneNumber')).toBe('+977-9812345678');
    expect(body.get('yearsOfExperience')).toBe('8');
    expect(body.has('profilePicture')).toBe(false);
  });
});

describe('shouldShowWelcome', () => {
  const now = Date.parse('2026-11-29T00:00:00Z');
  const approved = (decidedAt: string) =>
    status('DONE', 'DONE', 'DONE', { decision: 'APPROVED', decidedAt });

  it('shows once, within 30 days of approval', () => {
    expect(shouldShowWelcome(approved('2026-11-28T00:00:00Z'), false, now)).toBe(true);
    expect(shouldShowWelcome(approved('2026-11-28T00:00:00Z'), true, now)).toBe(false);
    const old = new Date(now - WELCOME_MAX_AGE_MS - 1000).toISOString();
    expect(shouldShowWelcome(approved(old), false, now)).toBe(false);
  });

  it('stays closed once the server says it was seen (another browser, cleared storage)', () => {
    expect(
      shouldShowWelcome(
        { ...approved('2026-11-28T00:00:00Z'), approvalWelcomeSeenAt: '2026-11-28T01:00:00Z' },
        false,
        now,
      ),
    ).toBe(false);
  });

  it('never shows without an approval date or for other decisions', () => {
    expect(shouldShowWelcome(approved('not a date'), false, now)).toBe(false);
    expect(shouldShowWelcome(null, false, now)).toBe(false);
    const rejected = status('DONE', 'DONE', 'DONE', {
      decision: 'REJECTED',
      decidedAt: '2026-11-28',
    });
    expect(shouldShowWelcome(rejected, false, now)).toBe(false);
  });
});
