'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';

import { PencilIcon } from '@/components/account/app-icons';
import {
  DetailsColumnTable,
  DetailsTable,
  KundaliChart,
  PlanetsTable,
} from '@/components/kundali-app/kundali-result';
import { formatTime12h, matchScoreLabel } from '@/lib/astro-reports/reports';
import {
  getBasicDetails,
  getDoshaRows,
  getMatchPredictions,
  getNakshatraFromPanchanga,
  getPanchangaFromPayload,
  getPanchangaRows,
  getPlanetDetailRows,
  type MatchPrediction,
} from '@/lib/kundali-app/details';
import type { StoredKundaliMatchingResult } from '@/lib/vedastro/fetch-kundali-matching-bundle';

const TABS = ['Match Result', 'Basic Details', 'Dosha', 'Planets Detail'] as const;
type Tab = (typeof TABS)[number];
type Side = 'man' | 'woman';

const SIDE = {
  man: { chart: "Man's Kundali", emoji: '🧔‍♂️', who: "Man's" },
  woman: { chart: "Woman's Kundali", emoji: '👩', who: "Woman's" },
} as const;

/**
 * The app's KundaliMatchResultScreen: both charts (a swipe pager on phones, side by side on wider screens), then
 * Match Result / Basic Details / Dosha / Planets Detail. Match Result also shows the total score, which the app
 * leaves out.
 */
export function MatchResult({
  result,
  editHref,
}: {
  result: StoredKundaliMatchingResult;
  editHref?: string;
}) {
  const [tab, setTab] = useState<Tab>('Match Result');

  const data = useMemo(() => {
    const person = (side: Side) => {
      const info = result[side];
      const payload = side === 'man' ? result.manPayload : result.womanPayload;
      const nakshatra = getNakshatraFromPanchanga(getPanchangaFromPayload(payload));
      return {
        name: info.fullName,
        rows: side === 'man' ? result.manPlanetRows : result.womanPlanetRows,
        basic: getBasicDetails(
          {
            fullName: info.fullName,
            dob: info.dateOfBirth,
            birthTime: info.birthTime ? formatTime12h(info.birthTime) : '',
            birthPlace: info.birthPlace,
            gender: info.gender,
          },
          nakshatra,
        ),
        panchanga: getPanchangaRows(payload),
        doshas: getDoshaRows(side === 'man' ? result.manDoshas : result.womanDoshas),
        planets: getPlanetDetailRows(
          side === 'man' ? result.manPlanetRows : result.womanPlanetRows,
        ),
      };
    };
    const report = result.matchReport ?? {};
    return {
      man: person('man'),
      woman: person('woman'),
      predictions: getMatchPredictions(
        report.PredictionList as Array<Record<string, unknown>> | undefined,
      ),
      score: matchScoreLabel({
        score: typeof report.KutaScore === 'number' ? report.KutaScore : null,
        scoreSummary: report.Summary?.ScoreSummary ?? '',
      }),
    };
  }, [result]);

  // Man and woman one under the other; side by side on wide screens.
  const pair = (render: (side: Side) => React.ReactNode) => (
    <div className="flex flex-col gap-8 min-[1280px]:grid min-[1280px]:grid-cols-2 min-[1280px]:gap-6">
      {render('man')}
      {render('woman')}
    </div>
  );

  return (
    <div className="flex w-full flex-col">
      <div className="relative flex items-center justify-center">
        <h1 className="text-center font-raleway text-[24px] font-semibold text-app-primary-800 lg:text-[30px]">
          <BackChevron className="mr-1 align-middle" />
          Matchmaking Result
        </h1>
        {editHref ? (
          <Link
            href={editHref}
            aria-label="Edit match"
            className="absolute right-0 flex h-10 items-center gap-2 rounded-full px-2 text-app-primary-800 transition-colors hover:bg-app-primary-800/5 lg:border lg:border-app-primary-800 lg:px-4"
          >
            <PencilIcon className="h-6 w-6 lg:h-4 lg:w-4" />
            <span className="hidden font-app text-[15px] font-semibold lg:inline">Edit</span>
          </Link>
        ) : null}
      </div>

      <ChartPager man={data.man} woman={data.woman} />

      <div className="-mx-4 mb-6 mt-5 flex gap-3 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
        {TABS.map(t => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            aria-pressed={t === tab}
            className={clsx(
              'shrink-0 rounded-3xl border px-4 py-2 font-app text-[16px] transition-colors',
              t === tab
                ? 'border-app-primary-800 bg-app-primary-800 font-medium text-app-secondary'
                : 'border-app-primary-400 bg-white/40 text-app-primary-800 hover:bg-white/70',
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-8 rounded-[20px] bg-app-secondary/60 px-3 py-4 lg:px-5 lg:py-6">
        {tab === 'Match Result' ? (
          <div className="flex flex-col">
            {data.score ? (
              <p className="mb-2 rounded-xl bg-app-secondary px-4 py-3 font-app text-[15px] font-semibold text-app-primary-800">
                Match score: {data.score}
              </p>
            ) : null}
            {data.predictions.length ? (
              data.predictions.map((p, i) => (
                <PredictionRow key={`${p.name}-${i}`} prediction={p} />
              ))
            ) : (
              <p className="py-8 text-center font-app text-app-primary-400">
                No match report available.
              </p>
            )}
          </div>
        ) : tab === 'Basic Details' ? (
          pair(side => (
            <div key={side} className="flex min-w-0 flex-col gap-8">
              <DetailsTable title={`${SIDE[side].who} Basic Details`} rows={data[side].basic} />
              <DetailsTable
                title={`${SIDE[side].who} Kundali Details`}
                rows={data[side].panchanga}
              />
            </div>
          ))
        ) : tab === 'Dosha' ? (
          pair(side => (
            <div key={side} className="min-w-0">
              <DetailsColumnTable title={`${SIDE[side].who} Dosha`} rows={data[side].doshas} />
            </div>
          ))
        ) : (
          pair(side => (
            <div key={side} className="min-w-0">
              <PlanetsTable title={`${SIDE[side].who} Planets`} rows={data[side].planets} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}

type Person = { name: string; rows?: string[][] };

/** Phones: swipe between the two charts (the next one peeks in), dots and the person's name below. */
function ChartPager({ man, woman }: { man: Person; woman: Person }) {
  const ref = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const people: [Side, Person][] = [
    ['man', man],
    ['woman', woman],
  ];
  const active = people[page][0];

  const goTo = (i: number) => {
    const el = ref.current;
    const item = el?.children[i] as HTMLElement | undefined;
    if (el && item)
      el.scrollTo({
        left: item.offsetLeft - (el.clientWidth - item.clientWidth) / 2,
        behavior: 'smooth',
      });
  };

  return (
    <>
      {/* Phones and tablets */}
      <div className="mt-3 lg:hidden">
        <div
          ref={ref}
          onScroll={e => {
            const el = e.currentTarget;
            const i = el.scrollLeft > (el.scrollWidth - el.clientWidth) / 2 ? 1 : 0;
            if (i !== page) setPage(i);
          }}
          className="-mx-4 flex snap-x snap-mandatory overflow-x-auto px-[10%] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {people.map(([side, p]) => (
            <div key={side} className="w-[80%] shrink-0 snap-center">
              <KundaliChart planetRows={p.rows} />
            </div>
          ))}
        </div>
        <p className="mt-3 text-center font-app text-[16px] font-semibold text-app-primary-800">
          {SIDE[active].chart}
        </p>
        <div className="mt-2 flex justify-center gap-2">
          {people.map(([side], i) => (
            <button
              key={side}
              type="button"
              aria-label={SIDE[side].chart}
              onClick={() => goTo(i)}
              className={clsx(
                'h-2 rounded-full transition-all',
                i === page ? 'w-6 bg-app-primary-800' : 'w-2 bg-app-primary-300',
              )}
            />
          ))}
        </div>
        <p className="mt-3 flex items-center justify-center gap-1.5 font-app text-[16px] font-medium text-app-primary-800">
          <span aria-hidden>{SIDE[active].emoji}</span>
          {people[page][1].name}
        </p>
      </div>

      {/* Desktop: both charts at once */}
      <div className="mt-6 hidden grid-cols-2 gap-8 lg:grid">
        {people.map(([side, p]) => (
          <div key={side} className="flex min-w-0 flex-col items-center">
            <p className="mb-2 font-app text-[17px] font-semibold text-app-primary-800">
              {SIDE[side].chart}
            </p>
            <div className="w-full max-w-[400px]">
              <KundaliChart planetRows={p.rows} />
            </div>
            <p className="mt-2 flex items-center gap-1.5 font-app text-[16px] font-medium text-app-primary-800">
              <span aria-hidden>{SIDE[side].emoji}</span>
              {p.name}
            </p>
          </div>
        ))}
      </div>
    </>
  );
}

const NATURE: Record<string, string> = {
  Good: 'bg-[#15B763]/10 text-[#15B763]',
  Bad: 'text-app-angry-500',
  Neutral: 'bg-app-primary-800/10 text-app-primary-800',
};

/** One prediction: name, points, Good / Bad / Neutral, the description, and the details that fold away. */
function PredictionRow({ prediction: p }: { prediction: MatchPrediction }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-b border-app-primary-400/30 py-4 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="flex w-full flex-col gap-1 text-left"
      >
        <span className="flex w-full items-start justify-between gap-2">
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className="font-app text-[17px] font-semibold text-app-primary-800">
              {p.name}
            </span>
            {p.score != null ? (
              <span className="rounded-lg bg-app-primary-800/10 px-2 py-0.5 font-app text-[13px] font-semibold text-app-primary-800">
                {p.score} pts
              </span>
            ) : null}
          </span>
          <span
            className={clsx(
              'shrink-0 rounded-xl px-3 py-1 font-raleway text-[13px] font-semibold',
              NATURE[p.nature] ?? 'bg-app-neutral-200 text-app-neutral-800',
            )}
          >
            {p.nature}
          </span>
        </span>
        {p.description ? (
          <span className="font-app text-[14px] italic text-app-primary-400">{p.description}</span>
        ) : null}
      </button>

      {open && (p.info || p.maleInfo || p.femaleInfo) ? (
        <div className="mt-2 flex flex-col gap-2 rounded-lg bg-app-primary-800/[0.03] p-3">
          {p.info ? (
            <p className="font-app text-[15px] leading-[22px] text-app-primary-800">{p.info}</p>
          ) : null}
          {p.maleInfo ? (
            <p className="flex gap-2 font-app text-[14px] leading-5 text-app-primary-800">
              <span aria-hidden>👦</span>
              <span className="min-w-0 flex-1">{p.maleInfo}</span>
            </p>
          ) : null}
          {p.femaleInfo ? (
            <p className="flex gap-2 font-app text-[14px] leading-5 text-app-primary-800">
              <span aria-hidden>👧</span>
              <span className="min-w-0 flex-1">{p.femaleInfo}</span>
            </p>
          ) : null}
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="ml-auto mt-1 block font-app text-[12px] text-app-primary-400"
      >
        {open ? '▲ less' : '▼ more'}
      </button>
    </div>
  );
}
