'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';

import {
  appLabelClass,
  appPillClass,
  BirthTimeField,
  BirthTimeNote,
  CalendarDuoIcon,
  type ClockTime,
  FieldError,
  PersonIcon,
  UnknownTimeCheck,
} from '@/components/kundali-app/form-parts';
import { NepaliDatePickerDialog } from '@/components/kundali-app/nepali-date-picker';
import { AppSelect } from '@/components/shared/app-select';
import { CityAutocompleteInput } from '@/components/shared/city-autocomplete-input';
import { useBackendClient } from '@/hooks/use-backend-client';
import {
  REPORT_API,
  reportPath,
  type KundaliSaveBody,
  type PersonPrefill,
  type SaveResponse,
  type SavedKundali,
} from '@/lib/astro-reports/reports';
import { geocodePlace } from '@/lib/calculators/geocode-place';
import { cityToGeocodeResult, type CitySearchResult } from '@/lib/city-search-api';
import type { FreeKundaliBundle } from '@/lib/vedastro/fetch-free-kundali-bundle';

type Errors = Partial<
  Record<'fullName' | 'gender' | 'dob' | 'birthPlace' | 'birthTime' | 'general', string>
>;

const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

const LOADING_MESSAGES = [
  'Generating Kundali...',
  'Almost there...',
  'Please wait...',
  'Almost done',
  'Finishing up',
];

/** dd-mm-yyyy -> "+05:45" for that day in this browser (only when the place wasn't picked from the list). */
function localOffset(ddmmyyyy: string): string {
  const [d, m, y] = ddmmyyyy.split('-').map(Number);
  const minutes = -new Date(y, m - 1, d, 12).getTimezoneOffset();
  const abs = Math.abs(minutes);
  return `${minutes >= 0 ? '+' : '-'}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

const to24h = (t: ClockTime) => {
  let h = Number(t.hour) % 12;
  if (t.period === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${t.minute}`;
};

const fromPrefill = (time: PersonPrefill['time']): ClockTime | null =>
  time ? { hour: time.hh, minute: time.mm, period: time.ampm === 'pm' ? 'PM' : 'AM' } : null;

/**
 * The app's KundaliGenerateFormScreen. Every kundali a client makes is saved to their Astro Reports (as in the app),
 * then its result opens at /client/reports/kundali/<id>. With `edit`, the form starts from a saved report and
 * saves over it ("Update Kundali").
 */
export function KundaliForm({
  edit,
}: {
  edit?: { id: string; prefill: PersonPrefill; onSaved?: () => void };
}) {
  const router = useRouter();
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const prefill = edit?.prefill;

  const [fullName, setFullName] = useState(prefill?.fullName ?? '');
  const [gender, setGender] = useState(
    prefill?.gender === 'male' || prefill?.gender === 'female' ? prefill.gender : '',
  );
  const [dob, setDob] = useState(prefill?.dateOfBirth ?? '');
  const [dateOpen, setDateOpen] = useState(false);
  const [place, setPlace] = useState(prefill?.birthPlace ?? '');
  const [city, setCity] = useState<CitySearchResult | null>(null);
  // A saved report's coordinates, used until the place is typed again.
  const [savedGeo, setSavedGeo] = useState(prefill?.geo ?? null);
  const [time, setTime] = useState<ClockTime | null>(fromPrefill(prefill?.time ?? null));
  const [unknownTime, setUnknownTime] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(0);

  useEffect(() => {
    if (!busy) return;
    const id = window.setInterval(() => setMessage(i => (i + 1) % LOADING_MESSAGES.length), 2500);
    return () => window.clearInterval(id);
  }, [busy]);

  const clear = (key: keyof Errors) =>
    setErrors(e => ({ ...e, [key]: undefined, general: undefined }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = fullName.trim();
    const next: Errors = {};
    if (!name) next.fullName = 'Please enter your full name';
    if (!gender) next.gender = 'Please select your gender';
    if (!dob) next.dob = 'Please enter your date of birth';
    if (!place.trim()) next.birthPlace = 'Please enter your birth place';
    if (!unknownTime && !time) next.birthTime = 'Please enter your birth time';
    setErrors(next);
    if (Object.keys(next).length) return;

    setMessage(0);
    setBusy(true);
    try {
      let lat: string;
      let lon: string;
      let offset: string;
      let location = place.trim();
      if (city) {
        const geo = cityToGeocodeResult(city);
        ({ lat, lon } = geo);
        offset = geo.timezoneOffset;
        location = geo.displayName;
      } else if (savedGeo) {
        ({ lat, lon, offset, location } = savedGeo);
      } else {
        const geo = await geocodePlace(location);
        ({ lat, lon } = geo);
        offset = localOffset(dob);
      }

      const body: KundaliSaveBody = {
        lat,
        lon,
        date: dob,
        time: unknownTime ? '12:00' : to24h(time!),
        offset,
        location,
        fullName: name,
        gender,
      };

      let id: string;
      let bundle: FreeKundaliBundle;
      if (edit) {
        const saved = await backend.patch<SaveResponse<FreeKundaliBundle>>(
          `${REPORT_API.kundali}/${edit.id}`,
          body,
        );
        id = edit.id;
        bundle = saved.bundle;
        edit.onSaved?.();
      } else {
        const saved = await backend.post<SaveResponse<FreeKundaliBundle>>(
          `${REPORT_API.kundali}/save`,
          body,
        );
        id = saved.savedId;
        bundle = saved.bundle;
      }
      // The result page reads the report from this cache instead of fetching it again.
      const report: SavedKundali = { _id: id, query: body, result: bundle };
      queryClient.setQueryData(['astro-report', 'kundali', id], report);
      void queryClient.invalidateQueries({ queryKey: ['astro-reports', 'kundali'] });
      router.replace(reportPath('kundali', id));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate kundali.';
      if (/Failed to resolve coordinates|Place not found/.test(msg)) {
        setErrors({ birthPlace: 'Could not find coordinates for the provided birth place.' });
      } else {
        setErrors({ general: msg });
      }
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mx-auto flex w-full max-w-[640px] flex-col">
      <h1 className="mb-5 text-center font-raleway text-[24px] font-semibold text-app-primary-800 lg:mb-8 lg:text-left lg:text-[30px]">
        <BackChevron className="mr-1 align-middle" />
        {edit ? 'Update Kundali' : 'Generate Kundali'}
      </h1>

      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="kundali-name" className={appLabelClass}>
            Enter your full name
          </label>
          <div className={appPillClass({ error: !!errors.fullName })}>
            <input
              id="kundali-name"
              value={fullName}
              onChange={e => {
                setFullName(e.currentTarget.value.replace(/[^A-Za-z\s]/g, ''));
                clear('fullName');
              }}
              placeholder="Full Name"
              autoComplete="name"
              className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:font-medium placeholder:text-[#6b6b6b]"
            />
            <PersonIcon className="h-6 w-6 shrink-0 text-app-primary-800" />
          </div>
          <FieldError message={errors.fullName} />
        </div>

        <div>
          <label htmlFor="kundali-gender" className={appLabelClass}>
            Select your gender
          </label>
          {/* The app's dropdown (AppSelect, as on Manage Schedule), drawn as the form's pill. */}
          <AppSelect
            id="kundali-gender"
            ariaLabel="Gender"
            value={gender}
            options={GENDERS}
            onChange={v => {
              setGender(v as 'male' | 'female');
              clear('gender');
            }}
            invalid={!!errors.gender}
            chevronClassName="h-6 w-6 text-app-primary-800"
            className={clsx(
              appPillClass({ error: !!errors.gender }),
              'cursor-pointer',
              !gender && '[&>span]:font-medium [&>span]:text-[#6b6b6b]',
            )}
          />
          <FieldError message={errors.gender} />
        </div>

        <div>
          <label htmlFor="kundali-dob" className={appLabelClass}>
            Enter your date of birth
          </label>
          <button
            id="kundali-dob"
            type="button"
            onClick={() => setDateOpen(true)}
            className={clsx(appPillClass({ error: !!errors.dob }), 'cursor-pointer')}
          >
            <span className={clsx('min-w-0 flex-1 truncate', !dob && 'font-medium text-[#6b6b6b]')}>
              {dob || 'D / M / Y'}
            </span>
            <CalendarDuoIcon className="h-6 w-6 shrink-0 text-app-primary-800" />
          </button>
          <NepaliDatePickerDialog
            open={dateOpen}
            onOpenChange={setDateOpen}
            value={dob}
            onSelect={d => {
              setDob(d);
              clear('dob');
            }}
          />
          <FieldError message={errors.dob} />
        </div>

        <CityAutocompleteInput
          id="kundali-place"
          appearance="app"
          label="Enter your birth place"
          placeholder="Where were you born?"
          value={place}
          onChange={v => {
            setPlace(v);
            setCity(null);
            setSavedGeo(null);
            clear('birthPlace');
          }}
          onCitySelect={c => {
            setCity(c);
            clear('birthPlace');
          }}
          error={errors.birthPlace}
        />

        <BirthTimeField
          id="kundali-time"
          value={time}
          onChange={t => {
            setTime(t);
            clear('birthTime');
          }}
          disabled={unknownTime}
          error={errors.birthTime}
        />
      </div>

      <UnknownTimeCheck
        checked={unknownTime}
        onChange={v => {
          setUnknownTime(v);
          clear('birthTime');
        }}
      />
      <BirthTimeNote />

      {errors.general ? (
        <p role="alert" className="mt-4 text-center font-app text-[14px] text-red-600">
          {errors.general}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="mt-8 flex h-14 w-full items-center justify-center rounded-[30px] bg-app-primary-800 font-raleway text-[20px] font-semibold text-app-secondary transition-opacity hover:opacity-95 disabled:opacity-80"
      >
        {busy ? LOADING_MESSAGES[message] : edit ? 'Update' : 'Create'}
      </button>

      {/* The app's ModalLoader: the page can't be touched while the kundali is made. */}
      {busy ? <div className="fixed inset-0 z-[60] cursor-wait bg-black/10" aria-hidden /> : null}
    </form>
  );
}
