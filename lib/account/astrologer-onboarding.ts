// Astrologer sign-up and onboarding, as the app (ap src/app/astrologer-role/_layout.tsx, AccountCreate,
// OnboardingStatus, the approval welcome in AstrologerHomeScreen): the rules and the backend's shapes.
import { z } from 'zod';

import { joinPhone } from '@/lib/account/profile';

export const STAGE = {
  profileSubmission: 'PROFILE_SUBMISSION',
  profileUnderReview: 'PROFILE_UNDER_REVIEW',
  finalDecision: 'FINAL_DECISION',
} as const;

export const STAGE_STATE = {
  inProgress: 'IN_PROGRESS',
  upcoming: 'UPCOMING',
  done: 'DONE',
  rejected: 'REJECTED',
  approved: 'APPROVED',
} as const;

/** GET /onboarding-status/:astrologerId (the parts we use). */
export type OnboardingStatus = {
  astrologerId: string;
  status: { stage: string; state: string; title?: string; description?: string }[];
  finalDecision?: { decision: string; reason?: string; notes?: string; decidedAt?: string } | null;
  rejectionCount?: number;
  /** True when approval seeded default packages, plans and a schedule. */
  defaultSetupApplied?: boolean;
  /** When the astrologer closed the approval welcome (server copy: survives another browser or cleared storage). */
  approvalWelcomeSeenAt?: string | null;
};

/** GET /users/me, the parts the gate and the form use. */
export type AstrologerMe = {
  user: { _id: string; email: string; fullName?: string; phoneNumber?: string | null };
  profilePicture?: { _id: string; url: string } | null;
  astrologerDetails?: {
    isAstrologerActive?: boolean;
    /** An admin lets this astrologer sell remedies (Settings shows Manage Remedies). */
    isRemedyManagementEnabled?: boolean;
  } | null;
};

export type AstrologerTag = { _id: string; name: string; type?: string | null };

/** GET /astrologer-details/user/:userId (the parts the form refills from after a rejection). */
export type AstrologerDetails = {
  bio?: string | null;
  yearsOfExperience?: number | null;
  gender?: string | null;
  tags?: { _id?: string; name?: string; type?: string | null }[] | null;
  media?: { _id: string; url: string; mimetype?: string }[] | null;
};

export const onboardingStatusKey = (id: string) => ['onboarding-status', id] as const;
export const astrologerDetailsKey = (id: string) => ['astrologer-details', id] as const;

/**
 * Which page a logged-in astrologer sees, by the app's rules (astrologer-role/_layout.tsx):
 * an active account gets the astrologer area; a rejected one, or one that never submitted, gets the sign-up form;
 * a submitted one waits on the status page. `inactive` covers what the app leaves blank: approved but switched off
 * by an admin, or no onboarding record at all.
 */
export type OnboardingView = 'active' | 'form' | 'review' | 'inactive';

export function onboardingView(
  isActive: boolean,
  status: OnboardingStatus | null | undefined,
): OnboardingView {
  if (isActive) return 'active';
  if (!status) return 'inactive';
  if (status.finalDecision?.decision === STAGE_STATE.rejected) return 'form';
  const state = (stage: string) => status.status.find(s => s.stage === stage)?.state;
  const submission = state(STAGE.profileSubmission) ?? STAGE_STATE.upcoming;
  const review = state(STAGE.profileUnderReview) ?? STAGE_STATE.upcoming;
  if (submission === STAGE_STATE.inProgress && review === STAGE_STATE.upcoming) return 'form';
  if (submission !== STAGE_STATE.inProgress && review === STAGE_STATE.inProgress) return 'review';
  return 'inactive';
}

export const GENDER_OPTIONS = [
  { label: 'Male', value: 'MALE' },
  { label: 'Female', value: 'FEMALE' },
  { label: 'Other', value: 'OTHER' },
] as const;

/** Same rules and messages as the app's astrologerAccountCreateSchema (the picture is checked by the form). */
export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .min(2, 'Name must be at least 2 characters')
    .max(50, 'Name must not exceed 50 characters'),
  dialCode: z
    .string()
    .trim()
    .regex(/^\+\d{1,4}$/, 'Invalid country code'),
  phone: z
    .string()
    .trim()
    .min(10, 'Phone number must be at least 10 digits')
    .max(10, 'Phone number must be exactly 10 digits')
    .regex(/^\d+$/, 'Phone number must only contain numbers'),
  skill: z.array(z.string()).min(1, 'At least one skill is required'),
  expertise: z.array(z.string()).min(1, 'At least one expertise is required'),
  language: z.array(z.string()).min(1, 'At least one language is required'),
  gender: z.string().min(1, 'Please select a gender'),
  experienceYears: z
    .string()
    .trim()
    .min(1, 'Experience year is required')
    .regex(/^\d+(\.\d+)?$/, 'Enter a number of years'),
  bio: z.string().trim().min(10, 'Bio must be at least 10 characters'),
});

export type SignupForm = z.infer<typeof signupSchema>;

/** Saved tag ids of one type, to refill the form. */
export function savedTagIds(details: AstrologerDetails | null | undefined, type: string): string[] {
  return (details?.tags ?? [])
    .filter(t => t._id && t.type?.toLowerCase() === type)
    .map(t => t._id as string);
}

/** The saved gender as one of the options (the app also checks a gender tag). */
export function savedGender(details: AstrologerDetails | null | undefined): string {
  const saved =
    details?.gender ?? details?.tags?.find(t => t.type?.toLowerCase() === 'gender')?.name ?? '';
  if (!saved) return '';
  const match = GENDER_OPTIONS.find(
    o => o.value === saved.toUpperCase() || o.label.toLowerCase() === saved.toLowerCase(),
  );
  return match?.value ?? '';
}

/**
 * Body of PUT /astrologer-details/user/:id?submitProfile=true, as the app sends it: expertise names as
 * `specialist[]`, plus the new profile picture and new gallery photos.
 */
export function signupFormData(
  form: SignupForm,
  expertise: AstrologerTag[],
  newPicture: File | null,
  newPhotos: File[],
): FormData {
  const body = new FormData();
  for (const id of form.expertise) {
    const name = expertise.find(t => t._id === id)?.name;
    if (name) body.append('specialist[]', name);
  }
  body.append('fullName', form.name.trim());
  body.append('phoneNumber', joinPhone(form.dialCode, form.phone.trim()));
  body.append('bio', form.bio.trim());
  body.append('yearsOfExperience', form.experienceYears.trim());
  body.append('gender', form.gender);
  if (newPicture) body.append('profilePicture', newPicture);
  for (const photo of newPhotos) body.append('media', photo);
  return body;
}

/** The app shows the approval welcome for 30 days after approval, once per astrologer. */
export const WELCOME_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const welcomeSeenKey = (id: string) => `astrologer-approval-welcome-seen:${id}`;
export const welcomeSeenPath = (id: string) =>
  `/onboarding-status/${encodeURIComponent(id)}/approval-welcome-seen`;

export function shouldShowWelcome(
  status: OnboardingStatus | null | undefined,
  seen: boolean,
  now: number,
): boolean {
  if (seen || status?.approvalWelcomeSeenAt) return false;
  if (status?.finalDecision?.decision !== STAGE_STATE.approved) return false;
  const decidedAt = Date.parse(status.finalDecision.decidedAt ?? '');
  return Number.isFinite(decidedAt) && now - decidedAt <= WELCOME_MAX_AGE_MS;
}
