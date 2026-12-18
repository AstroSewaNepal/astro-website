'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Camera, Check, ChevronDown, Loader2, Mail, Plus, Trash2 } from 'lucide-react';

import type { ProfileUpdate } from '@/auth';
import { useBackendClient } from '@/hooks/use-backend-client';
import {
  type AstrologerDetails,
  astrologerDetailsKey,
  type AstrologerMe,
  type AstrologerTag,
  GENDER_OPTIONS,
  onboardingStatusKey,
  type OnboardingStatus,
  savedGender,
  savedTagIds,
  type SignupForm,
  signupFormData,
  signupSchema,
  STAGE_STATE,
} from '@/lib/account/astrologer-onboarding';
import { imageProblem, MAX_GALLERY_PHOTOS, ME_QUERY_KEY, splitPhone } from '@/lib/account/profile';
import { BackendError } from '@/lib/backend/client';
import { cn } from '@/lib/utils';
import { DialCodeSelect } from '@/components/ui/dial-code-select';
import { OptionSelect } from '@/components/shared/option-select';

import { SignOutButton } from './sign-out-button';

type NewImage = { id: string; file: File; preview: string };
type TagType = 'skill' | 'expertise' | 'language';

const fieldClass =
  'h-[52px] w-full rounded-full border border-app-primary-400 bg-transparent px-5 font-app text-[17px] text-app-primary-900 outline-none focus:border-primary';
const labelClass = 'mb-2 block text-lg font-semibold text-primary';

const errorText = (error: unknown, editing = false) =>
  error instanceof BackendError
    ? error.message
    : editing
      ? 'Could not update profile. Please try again.'
      : 'Could not submit profile. Please try again.';

/** `signup`: the onboarding form (sends the profile for review). `edit`: an approved astrologer's Edit Profile. */
export type ProfileFormMode = 'signup' | 'edit';

/**
 * Astrologer sign-up (the app's AccountCreate screen, Figma Astrologers-Registration). The same form is the
 * approved astrologer's Edit Profile (the app's EditProfile/Astrologer: same fields and rules).
 */
export function AstrologerSignupForm({
  me,
  status,
  mode = 'signup',
}: {
  me: AstrologerMe;
  status: OnboardingStatus | null;
  mode?: ProfileFormMode;
}) {
  const backend = useBackendClient();
  const id = me.user._id;
  const details = useQuery({
    queryKey: astrologerDetailsKey(id),
    // A brand-new account may have no details yet.
    queryFn: async () => {
      try {
        return await backend.get<AstrologerDetails>(`/astrologer-details/user/${id}`);
      } catch (error) {
        if (error instanceof BackendError && error.status === 404) return null;
        throw error;
      }
    },
  });
  const tags = useQuery({
    queryKey: ['astrologer-tags', 'signup'],
    queryFn: async () => {
      const [skill, expertise, language] = await Promise.all(
        (['skill', 'expertise', 'language'] as const).map(type =>
          backend.get<AstrologerTag[]>(`/astrologer-tags?type=${type}`),
        ),
      );
      const usable = (list: AstrologerTag[]) => (list ?? []).filter(t => t._id && t.name);
      return { skill: usable(skill), expertise: usable(expertise), language: usable(language) };
    },
    staleTime: 5 * 60_000,
  });

  if (details.isPending || tags.isPending) {
    return (
      <div className="flex justify-center py-20" role="status" aria-label="Loading">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  if (details.isError || tags.isError) {
    return (
      <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
        <p>We could not load {mode === 'edit' ? 'your profile' : 'the sign-up form'}.</p>
        <button
          type="button"
          onClick={() => (details.isError ? details.refetch() : tags.refetch())}
          className="mt-3 text-primary underline"
        >
          Try again
        </button>
      </div>
    );
  }
  return (
    <SignupEditor me={me} status={status} details={details.data} tags={tags.data} mode={mode} />
  );
}

function SignupEditor({
  me,
  status,
  details,
  tags,
  mode,
}: {
  me: AstrologerMe;
  status: OnboardingStatus | null;
  details: AstrologerDetails | null;
  tags: Record<TagType, AstrologerTag[]>;
  mode: ProfileFormMode;
}) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { update } = useSession();
  const id = me.user._id;
  const editing = mode === 'edit';
  const rejection =
    !editing && status?.finalDecision?.decision === STAGE_STATE.rejected
      ? status.finalDecision
      : null;

  // A rejected astrologer gets their saved answers back to fix and resubmit, like the app.
  const saved = splitPhone(me.user.phoneNumber);
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SignupForm>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: me.user.fullName ?? '',
      dialCode: saved.dialCode,
      phone: saved.phone,
      skill: savedTagIds(details, 'skill'),
      expertise: savedTagIds(details, 'expertise'),
      language: savedTagIds(details, 'language'),
      gender: savedGender(details),
      // A new account starts at 0 years: leave it empty so the astrologer fills it in.
      experienceYears: details?.yearsOfExperience ? String(details.yearsOfExperience) : '',
      bio: details?.bio ?? '',
    },
  });

  const [newPicture, setNewPicture] = useState<NewImage | null>(null);
  const [newPhotos, setNewPhotos] = useState<NewImage[]>([]);
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pictureError, setPictureError] = useState<string | null>(null);
  const pictureInput = useRef<HTMLInputElement>(null);
  const photosInput = useRef<HTMLInputElement>(null);
  const pictureBlock = useRef<HTMLDivElement>(null);

  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, []);
  const toNewImage = (file: File): NewImage => {
    const preview = URL.createObjectURL(file);
    previews.current.add(preview);
    return { id: crypto.randomUUID(), file, preview };
  };
  const drop = (image: NewImage | null) => {
    if (!image) return;
    URL.revokeObjectURL(image.preview);
    previews.current.delete(image.preview);
  };

  const savedPhotos = details?.media ?? [];
  const pictureUrl = newPicture?.preview ?? me.profilePicture?.url ?? null;
  const slotsLeft = MAX_GALLERY_PHOTOS - savedPhotos.length - newPhotos.length;
  const initial = (me.user.fullName || me.user.email).charAt(0).toUpperCase();

  const pickPicture = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const problem = imageProblem(file);
    if (problem) return setPictureError(problem);
    drop(newPicture);
    setNewPicture(toNewImage(file));
    setPictureError(null);
  };

  const pickPhotos = (files: FileList | null) => {
    const picked = Array.from(files ?? []);
    const problem = picked.map(imageProblem).find(Boolean);
    const usable = picked.filter(file => !imageProblem(file)).slice(0, Math.max(slotsLeft, 0));
    setNewPhotos(current => [...current, ...usable.map(toNewImage)]);
    if (problem) setNotice(problem);
    else if (usable.length < picked.length)
      setNotice(`You can add up to ${MAX_GALLERY_PHOTOS} photos.`);
    else setNotice(null);
  };

  // Saved images are removed right away, like the app; new ones only leave the form.
  const removeSaved = async (path: string, body: unknown, refresh: readonly unknown[]) => {
    setBusy('deleting');
    setNotice(null);
    try {
      await backend.delete(path, body);
      await queryClient.invalidateQueries({ queryKey: refresh });
    } catch (error) {
      setNotice(errorText(error, editing));
    } finally {
      setBusy(null);
    }
  };

  const removePicture = () => {
    if (newPicture) {
      drop(newPicture);
      setNewPicture(null);
    } else if (me.profilePicture) {
      void removeSaved('/media/profile-picture', undefined, ME_QUERY_KEY);
    }
  };

  const checkPicture = () => {
    // The app's Edit Profile leaves the picture optional; sign-up requires one.
    if (pictureUrl || editing) return true;
    setPictureError('Profile image is required');
    // The picture sits at the top; the submit button at the bottom.
    pictureBlock.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
  };

  const submit = handleSubmit(
    async form => {
      if (!checkPicture()) return;
      setBusy('saving');
      setNotice(null);
      try {
        await backend.put('/astrologer-tags-assignment/self', {
          tags: [...form.expertise, ...form.skill, ...form.language],
        });
        // submitProfile moves onboarding to review; for a rejected profile the backend resubmits it itself (and
        // only after the details pass, so a failure here leaves the form usable to try again). Edit Profile just saves.
        await backend.put(
          `/astrologer-details/user/${id}${editing ? '' : '?submitProfile=true'}`,
          signupFormData(
            form,
            tags.expertise,
            newPicture?.file ?? null,
            newPhotos.map(p => p.file),
          ),
        );
        const fresh = await queryClient.fetchQuery({
          queryKey: ME_QUERY_KEY,
          queryFn: () => backend.get<AstrologerMe>('/users/me'),
        });
        await update({
          profile: { name: fresh.user.fullName, image: fresh.profilePicture?.url ?? null },
        } satisfies ProfileUpdate);
        await queryClient.invalidateQueries({ queryKey: astrologerDetailsKey(id) });
        if (editing) {
          // The profile page shows the saved details (its query is keyed by the country too).
          await queryClient.invalidateQueries({ queryKey: ['astrologers', 'profile', id] });
          router.push('/astrologer/profile');
          return;
        }
        // The gate now shows the status page.
        await queryClient.invalidateQueries({ queryKey: onboardingStatusKey(id) });
      } catch (error) {
        setNotice(errorText(error, editing));
        setBusy(null);
      }
    },
    () => {
      checkPicture();
    },
  );

  const tagField = (type: TagType, label: string, placeholder: string) => (
    <Controller
      control={control}
      name={type}
      render={({ field }) => (
        <TagPicker
          id={`signup-${type}`}
          label={label}
          placeholder={placeholder}
          options={tags[type]}
          value={field.value}
          onChange={field.onChange}
          error={errors[type]?.message}
        />
      )}
    />
  );

  return (
    <form onSubmit={submit} noValidate className="mx-auto w-full max-w-[620px]">
      {/* Edit Profile draws its own title with the back chevron (AstrologerEditProfile). */}
      {editing ? null : <h1 className="mb-6 text-center text-[28px] font-normal text-primary lg:text-[34px]">Astrologer Sign Up</h1>}

      {rejection ? (
        <div className="mb-6 rounded-2xl border border-app-angry-500/40 bg-app-angry-100 px-5 py-4 font-app text-[15px] text-app-angry-500">
          <p className="font-semibold">Your application was not approved.</p>
          {rejection.reason ? <p className="mt-1">Reason: {rejection.reason}</p> : null}
          <p className="mt-1">Update your details below and submit again.</p>
        </div>
      ) : null}

      <div ref={pictureBlock} className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => pictureInput.current?.click()}
          className="relative h-[120px] w-[120px] overflow-hidden rounded-full border border-app-primary-400 bg-app-secondary text-primary"
          aria-label="Upload profile picture"
        >
          {pictureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- backend URLs and blob previews
            <img src={pictureUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="font-app text-4xl font-semibold">{initial}</span>
          )}
          <span className="absolute inset-x-0 bottom-0 flex flex-col items-center bg-black/35 pb-1.5 pt-1 text-xs text-white">
            <Camera className="h-4 w-4" aria-hidden />
            Upload
          </span>
        </button>
        <input
          ref={pictureInput}
          type="file"
          accept="image/*"
          hidden
          onChange={e => {
            pickPicture(e.target.files);
            e.target.value = '';
          }}
        />
        <p className="mt-2 text-lg font-semibold text-primary">
          Profile image
          {editing ? null : (
            <>
              {' '}
              (<span className="text-app-primary-400">Required</span>)
            </>
          )}
        </p>
        {pictureUrl ? (
          <button
            type="button"
            onClick={removePicture}
            disabled={busy !== null}
            className="mt-1 font-app text-[15px] text-primary underline disabled:opacity-50"
          >
            Remove photo
          </button>
        ) : null}
        <FieldError text={pictureError ?? undefined} />
      </div>

      <div className="mt-6 flex flex-col gap-5">
        <div>
          <label htmlFor="signup-name" className={labelClass}>
            Name
          </label>
          <input
            id="signup-name"
            autoComplete="name"
            className={fieldClass}
            {...register('name')}
          />
          <FieldError text={errors.name?.message} />
        </div>

        <div>
          <label htmlFor="signup-phone" className={labelClass}>
            Phone
          </label>
          <div className="flex gap-2">
            <DialCodeSelect
              value={watch('dialCode')}
              onChange={code => setValue('dialCode', code, { shouldDirty: true, shouldValidate: true })}
              invalid={!!errors.dialCode}
              className={cn(fieldClass, 'w-[104px] px-4')}
            />
            <input
              id="signup-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={10}
              className={cn(fieldClass, 'min-w-0 flex-1')}
              {...register('phone')}
            />
          </div>
          <FieldError text={errors.dialCode?.message ?? errors.phone?.message} />
        </div>

        <div>
          <label htmlFor="signup-email" className={labelClass}>
            Email
          </label>
          <div className="relative">
            <input
              id="signup-email"
              value={me.user.email}
              readOnly
              className={cn(fieldClass, 'border-app-neutral-400 pr-12 text-app-neutral-500')}
            />
            <Mail
              className="pointer-events-none absolute right-5 top-1/2 h-5 w-5 -translate-y-1/2 text-app-neutral-500"
              aria-hidden
            />
          </div>
        </div>

        {tagField('skill', 'Skill', 'Select Skill')}
        {tagField('expertise', 'Expertise', 'Select Expertise')}
        {tagField('language', 'Language', 'Select language')}

        <div>
          <label htmlFor="signup-gender" className={labelClass}>
            Gender
          </label>
          <OptionSelect
            id="signup-gender"
            value={watch('gender') ?? ''}
            invalid={!!errors.gender}
            onChange={g =>
              setValue('gender', g as SignupForm['gender'], { shouldDirty: true, shouldValidate: true })
            }
            className={cn(fieldClass, 'w-full pr-4 text-left')}
          >
            <option value="">Select Gender</option>
            {GENDER_OPTIONS.map(g => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </OptionSelect>
          <FieldError text={errors.gender?.message} />
        </div>

        <div>
          <label htmlFor="signup-years" className={labelClass}>
            Years of experience
          </label>
          <input
            id="signup-years"
            inputMode="decimal"
            placeholder="Enter years of experience"
            className={cn(fieldClass, 'placeholder:text-app-primary-400')}
            {...register('experienceYears')}
          />
          <FieldError text={errors.experienceYears?.message} />
        </div>

        <div>
          <label htmlFor="signup-bio" className={labelClass}>
            Bio
          </label>
          <textarea
            id="signup-bio"
            rows={4}
            placeholder="Bio"
            className="w-full resize-y rounded-3xl border border-app-primary-400 bg-transparent px-5 py-3 font-app text-[17px] text-app-primary-900 outline-none placeholder:text-app-primary-400 focus:border-primary"
            {...register('bio')}
          />
          <FieldError text={errors.bio?.message} />
        </div>

        <div>
          <p className={labelClass}>
            Add photos{' '}
            <span className="ml-1 rounded-full bg-app-accent-200 px-2.5 py-0.5 align-middle text-sm font-semibold text-app-primary-700">
              optional
            </span>
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slotsLeft > 0 ? (
              <button
                type="button"
                onClick={() => photosInput.current?.click()}
                className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-app-primary-400 text-app-primary-400"
                aria-label="Add photos"
              >
                <Plus className="h-6 w-6" />
              </button>
            ) : null}
            {savedPhotos.map(photo => (
              <Photo
                key={photo._id}
                src={photo.url}
                disabled={busy !== null}
                onRemove={() =>
                  void removeSaved('/media', { mediaId: photo._id }, astrologerDetailsKey(id))
                }
              />
            ))}
            {newPhotos.map(photo => (
              <Photo
                key={photo.id}
                src={photo.preview}
                disabled={busy !== null}
                onRemove={() => {
                  drop(photo);
                  setNewPhotos(current => current.filter(p => p.id !== photo.id));
                }}
              />
            ))}
          </div>
          <input
            ref={photosInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={e => {
              pickPhotos(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {notice ? (
        <p
          role="alert"
          className="mt-6 rounded-2xl border border-app-angry-500/40 bg-app-angry-100 px-5 py-3 text-center font-app text-[15px] text-app-angry-500"
        >
          {notice}
        </p>
      ) : null}

      {/* Edit Profile on phones: the button floats a little above the tab bar and the form scrolls under it (boss,
          2026-12-18), as on the client's Edit Profile. Sign-up (no tab bar) and desktop: under the form. */}
      {editing ? <div aria-hidden className="h-2 lg:hidden" /> : null}
      <div
        className={
          editing
            ? 'pointer-events-none fixed inset-x-0 bottom-[calc(3.25rem+env(safe-area-inset-bottom))] z-30 px-4 pb-2 lg:pointer-events-auto lg:static lg:mt-6 lg:p-0'
            : 'mt-6'
        }
      >
        <button
          type="submit"
          disabled={busy !== null}
          className={cn(
            'pointer-events-auto mx-auto flex h-[56px] w-full max-w-[620px] items-center justify-center gap-2 rounded-full bg-primary font-app text-lg text-white disabled:opacity-60',
            editing && 'shadow-[0_6px_18px_rgba(0,0,0,0.18)] disabled:bg-app-primary-400 disabled:opacity-100 lg:shadow-none',
          )}
        >
          {busy === 'saving' ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
          {editing ? 'Update Profile' : 'Submit'}
        </button>
      </div>
      {editing ? null : <SignOutButton className="mt-3" label="Sign out" />}
    </form>
  );
}

/** The app's multi-select dropdown: a field that opens a list of chips to tick. */
function TagPicker({
  id,
  label,
  placeholder,
  options,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  placeholder: string;
  options: AstrologerTag[];
  value: string[];
  onChange: (next: string[]) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const chosen = options.filter(o => value.includes(o._id)).map(o => o.name);
  const toggle = (tagId: string) =>
    onChange(value.includes(tagId) ? value.filter(v => v !== tagId) : [...value, tagId]);

  return (
    <div>
      <p id={`${id}-label`} className={labelClass}>
        {label}
      </p>
      <button
        type="button"
        aria-labelledby={`${id}-label`}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => setOpen(o => !o)}
        className={cn(fieldClass, 'flex items-center gap-3 text-left')}
      >
        <span className={cn('min-w-0 flex-1 truncate', !chosen.length && 'text-app-primary-400')}>
          {chosen.length ? chosen.join(', ') : placeholder}
        </span>
        <ChevronDown
          className={cn('h-5 w-5 shrink-0 text-primary transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open ? (
        <div
          id={`${id}-list`}
          role="group"
          aria-labelledby={`${id}-label`}
          className="mt-2 flex flex-wrap gap-2 rounded-3xl border border-app-primary-100 bg-app-secondary p-3"
        >
          {options.length ? (
            options.map(o => {
              const on = value.includes(o._id);
              return (
                <button
                  key={o._id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(o._id)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-app text-[15px]',
                    on
                      ? 'border-primary bg-primary text-white'
                      : 'border-app-primary-400 text-app-primary-900 hover:bg-app-primary-800/[0.06]',
                  )}
                >
                  {on ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
                  {o.name}
                </button>
              );
            })
          ) : (
            <p className="px-2 py-1 font-app text-[15px] text-app-neutral-500">
              Nothing to choose yet.
            </p>
          )}
        </div>
      ) : null}
      <FieldError text={error} />
    </div>
  );
}

function Photo({
  src,
  disabled,
  onRemove,
}: {
  src: string;
  disabled: boolean;
  onRemove: () => void;
}) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-app-neutral-200">
      {/* eslint-disable-next-line @next/next/no-img-element -- backend URLs and blob previews */}
      <img src={src} alt="" className="h-full w-full object-cover" />
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label="Remove photo"
        className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-primary disabled:opacity-50"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function FieldError({ text }: { text?: string }) {
  return text ? <p className="mt-1.5 px-2 font-app text-sm text-app-angry-500">{text}</p> : null;
}
