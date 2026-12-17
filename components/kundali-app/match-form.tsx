'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';

import {
  PersonFields,
  personFromPrefill,
  personTime24,
  resolvePersonGeo,
  validatePerson,
  type PersonErrors,
  type PersonState,
} from '@/components/kundali-app/person-fields';
import { useBackendClient } from '@/hooks/use-backend-client';
import {
  REPORT_API,
  reportPath,
  type PersonPrefill,
  type SaveResponse,
  type SavedMatch,
} from '@/lib/astro-reports/reports';
import type {
  KundaliMatchingBundle,
  KundaliMatchingBundleQuery,
} from '@/lib/vedastro/fetch-kundali-matching-bundle';

const LOADING_MESSAGES = [
  'Matching Kundali...',
  'Almost there...',
  'Please wait...',
  'Almost done',
  'Finishing up',
];

type Side = 'man' | 'woman';

/**
 * The app's KundaliMatchFormScreen: "New Matching" for the man, then for the woman, then Kundali Match. Every match a
 * client makes is saved to Astro Reports (as in the app) and opens at /client/reports/match/<id>; with `edit` it
 * starts from a saved match and saves over it.
 */
export function MatchForm({
  edit,
}: {
  edit?: {
    id: string;
    prefill: { man: PersonPrefill; woman: PersonPrefill };
    onSaved?: () => void;
  };
}) {
  const router = useRouter();
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const [people, setPeople] = useState<Record<Side, PersonState>>(() => ({
    man: personFromPrefill(edit?.prefill.man),
    woman: personFromPrefill(edit?.prefill.woman),
  }));
  const [errors, setErrors] = useState<Record<Side, PersonErrors>>({ man: {}, woman: {} });
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(0);
  const womanRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!busy) return;
    const id = window.setInterval(() => setMessage(i => (i + 1) % LOADING_MESSAGES.length), 2500);
    return () => window.clearInterval(id);
  }, [busy]);

  const patch = (side: Side) => (p: Partial<PersonState>, cleared: keyof PersonErrors) => {
    setPeople(prev => ({ ...prev, [side]: { ...prev[side], ...p } }));
    setErrors(prev => ({ ...prev, [side]: { ...prev[side], [cleared]: undefined } }));
    setGeneral('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = { man: validatePerson(people.man), woman: validatePerson(people.woman) };
    setErrors(next);
    if (Object.keys(next.man).length || Object.keys(next.woman).length) {
      // Show the first section with a problem.
      if (!Object.keys(next.man).length)
        womanRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    setMessage(0);
    setBusy(true);
    try {
      const [manGeo, womanGeo] = await Promise.all([
        resolvePersonGeo(people.man),
        resolvePersonGeo(people.woman),
      ]);
      const query: KundaliMatchingBundleQuery = {
        manLat: manGeo.lat,
        manLon: manGeo.lon,
        manDate: people.man.dob,
        manTime: personTime24(people.man),
        manOffset: manGeo.offset,
        manLocation: manGeo.location,
        manName: people.man.fullName.trim(),
        manGender: 'male',
        womanLat: womanGeo.lat,
        womanLon: womanGeo.lon,
        womanDate: people.woman.dob,
        womanTime: personTime24(people.woman),
        womanOffset: womanGeo.offset,
        womanLocation: womanGeo.location,
        womanName: people.woman.fullName.trim(),
        womanGender: 'female',
      };

      const saved = edit
        ? await backend.patch<SaveResponse<KundaliMatchingBundle>>(
            `${REPORT_API.match}/${edit.id}`,
            query,
          )
        : await backend.post<SaveResponse<KundaliMatchingBundle>>(
            `${REPORT_API.match}/save`,
            query,
          );
      const id = edit?.id ?? saved.savedId;
      edit?.onSaved?.();
      // The result page reads the report from this cache instead of fetching ~760 KB again.
      const report: SavedMatch = { _id: id, query, result: saved.bundle };
      queryClient.setQueryData(['astro-report', 'match', id], report);
      void queryClient.invalidateQueries({ queryKey: ['astro-reports', 'match'] });
      router.replace(reportPath('match', id));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to match the kundalis.';
      setGeneral(
        /Failed to resolve coordinates|Place not found/.test(msg)
          ? 'Could not find coordinates for one of the birth places.'
          : msg,
      );
      setBusy(false);
    }
  };

  const section = (side: Side) => (
    <section
      ref={side === 'woman' ? womanRef : undefined}
      aria-label={side === 'man' ? 'Man detail' : 'Woman detail'}
      className="min-w-0 scroll-mt-24"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-sahitya text-[20px] font-bold text-app-primary-800">New Matching</h2>
        <span className="rounded-2xl bg-app-primary-800 px-4 py-1.5 font-raleway text-[14px] font-medium text-app-secondary">
          {side === 'man' ? 'Man detail' : 'Woman detail'}
        </span>
      </div>
      <PersonFields
        idPrefix={`match-${side}`}
        value={people[side]}
        onPatch={patch(side)}
        errors={errors[side]}
      />
    </section>
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      className="mx-auto flex w-full max-w-[640px] flex-col min-[1280px]:max-w-[1100px]"
    >
      <h1 className="mb-5 text-center font-raleway text-[24px] font-semibold text-app-primary-800 lg:mb-8 lg:text-left lg:text-[30px]">
        <BackChevron className="mr-1 align-middle" />
        {edit ? 'Update Match Making' : 'Kundali Matchmaking'}
      </h1>

      <div className="flex flex-col gap-12 min-[1280px]:grid min-[1280px]:grid-cols-2 min-[1280px]:gap-12">
        {section('man')}
        {section('woman')}
      </div>

      {general ? (
        <p role="alert" className="mt-4 text-center font-app text-[14px] text-red-600">
          {general}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="mx-auto mt-8 flex h-14 w-full max-w-[640px] items-center justify-center rounded-[30px] bg-app-primary-800 font-raleway text-[20px] font-semibold text-app-secondary transition-opacity hover:opacity-95 disabled:opacity-80"
      >
        {busy ? LOADING_MESSAGES[message] : edit ? 'Update' : 'Kundali Match'}
      </button>

      {busy ? <div className="fixed inset-0 z-[60] cursor-wait bg-black/10" aria-hidden /> : null}
    </form>
  );
}
