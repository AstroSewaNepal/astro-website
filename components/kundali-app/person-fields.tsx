'use client';

import { useState } from 'react';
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
import { CityAutocompleteInput } from '@/components/shared/city-autocomplete-input';
import type { PersonPrefill } from '@/lib/astro-reports/reports';
import { geocodePlace } from '@/lib/calculators/geocode-place';
import { cityToGeocodeResult, type CitySearchResult } from '@/lib/city-search-api';

/** One person's birth details in the app's kundali forms. */
export type PersonState = {
  fullName: string;
  dob: string;
  place: string;
  city: CitySearchResult | null;
  /** A saved report's coordinates, used until the place is typed again. */
  savedGeo: PersonPrefill['geo'];
  time: ClockTime | null;
  unknownTime: boolean;
};

export type PersonErrors = Partial<Record<'fullName' | 'dob' | 'birthPlace' | 'birthTime', string>>;

export function personFromPrefill(prefill?: PersonPrefill): PersonState {
  const t = prefill?.time;
  return {
    fullName: prefill?.fullName ?? '',
    dob: prefill?.dateOfBirth ?? '',
    place: prefill?.birthPlace ?? '',
    city: null,
    savedGeo: prefill?.geo ?? null,
    time: t ? { hour: t.hh, minute: t.mm, period: t.ampm === 'pm' ? 'PM' : 'AM' } : null,
    unknownTime: false,
  };
}

export function validatePerson(p: PersonState): PersonErrors {
  const e: PersonErrors = {};
  if (!p.fullName.trim()) e.fullName = 'Please enter the full name';
  if (!p.dob) e.dob = 'Please enter the date of birth';
  if (!p.place.trim()) e.birthPlace = 'Please enter the birth place';
  if (!p.unknownTime && !p.time) e.birthTime = 'Please enter the birth time';
  return e;
}

/** 24-hour "HH:mm" for the backend; 12:00 when the time is unknown (the app's default). */
export function personTime24(p: PersonState): string {
  if (p.unknownTime || !p.time) return '12:00';
  let h = Number(p.time.hour) % 12;
  if (p.time.period === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${p.time.minute}`;
}

/** dd-mm-yyyy -> "+05:45" for that day in this browser (only when the place wasn't picked from the list). */
function localOffset(ddmmyyyy: string): string {
  const [d, m, y] = ddmmyyyy.split('-').map(Number);
  const minutes = -new Date(y, m - 1, d, 12).getTimezoneOffset();
  const abs = Math.abs(minutes);
  return `${minutes >= 0 ? '+' : '-'}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

/** Coordinates, offset and place name: the picked city, the saved report's, or a geocode of the typed text. */
export async function resolvePersonGeo(p: PersonState) {
  if (p.city) {
    const geo = cityToGeocodeResult(p.city);
    return { lat: geo.lat, lon: geo.lon, offset: geo.timezoneOffset, location: geo.displayName };
  }
  if (p.savedGeo) return p.savedGeo;
  const geo = await geocodePlace(p.place.trim());
  return { lat: geo.lat, lon: geo.lon, offset: localOffset(p.dob), location: p.place.trim() };
}

/** Name, date of birth, birth place, birth time, the unknown-time check and the note (the app's match form). */
export function PersonFields({
  idPrefix,
  value,
  onPatch,
  errors,
}: {
  idPrefix: string;
  value: PersonState;
  /**
   * A change to merge into the latest state (setState(prev => ({ ...prev, ...patch }))): the city box reports the
   * new text and the picked city one after the other, so a whole new object built here would lose the first.
   */
  onPatch: (patch: Partial<PersonState>, cleared: keyof PersonErrors) => void;
  errors: PersonErrors;
}) {
  const [dateOpen, setDateOpen] = useState(false);
  const set = onPatch;

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor={`${idPrefix}-name`} className={appLabelClass}>
            Enter your full name
          </label>
          <div className={appPillClass({ error: !!errors.fullName })}>
            <input
              id={`${idPrefix}-name`}
              value={value.fullName}
              onChange={e =>
                set({ fullName: e.currentTarget.value.replace(/[^A-Za-z\s]/g, '') }, 'fullName')
              }
              placeholder="John Doe"
              className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:font-medium placeholder:text-[#6b6b6b]"
            />
            <PersonIcon className="h-6 w-6 shrink-0 text-app-primary-800" />
          </div>
          <FieldError message={errors.fullName} />
        </div>

        <div>
          <label htmlFor={`${idPrefix}-dob`} className={appLabelClass}>
            Enter your date of birth
          </label>
          <button
            id={`${idPrefix}-dob`}
            type="button"
            onClick={() => setDateOpen(true)}
            className={clsx(appPillClass({ error: !!errors.dob }), 'cursor-pointer')}
          >
            <span
              className={clsx(
                'min-w-0 flex-1 truncate',
                !value.dob && 'font-medium text-[#6b6b6b]',
              )}
            >
              {value.dob || 'D / M / Y'}
            </span>
            <CalendarDuoIcon className="h-6 w-6 shrink-0 text-app-primary-800" />
          </button>
          <NepaliDatePickerDialog
            open={dateOpen}
            onOpenChange={setDateOpen}
            value={value.dob}
            onSelect={d => set({ dob: d }, 'dob')}
          />
          <FieldError message={errors.dob} />
        </div>

        <CityAutocompleteInput
          id={`${idPrefix}-place`}
          appearance="app"
          label="Enter your birth place"
          placeholder="Where were you born?"
          value={value.place}
          onChange={v => set({ place: v, city: null, savedGeo: null }, 'birthPlace')}
          onCitySelect={c => set({ city: c }, 'birthPlace')}
          error={errors.birthPlace}
        />

        <BirthTimeField
          id={`${idPrefix}-time`}
          value={value.time}
          onChange={t => set({ time: t }, 'birthTime')}
          disabled={value.unknownTime}
          error={errors.birthTime}
        />
      </div>

      <UnknownTimeCheck
        checked={value.unknownTime}
        onChange={v => set({ unknownTime: v }, 'birthTime')}
      />
      <BirthTimeNote />
    </div>
  );
}
