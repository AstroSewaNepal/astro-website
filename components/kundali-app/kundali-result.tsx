'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';

import { PencilIcon } from '@/components/account/app-icons';
import { formatTime12h } from '@/lib/astro-reports/reports';
import {
  buildChartHouses,
  type DetailColumnRow,
  type DetailRow,
  getBasicDetails,
  getDoshaRows,
  getFavourableDetails,
  getKundaliDetails,
  getNakshatraFromPanchanga,
  getPanchangaFromPayload,
  getPlanetDetailRows,
  houseLabel,
  houseTextPosition,
  type PlanetDetailRow,
} from '@/lib/kundali-app/details';
import type { StoredKundaliResult } from '@/lib/vedastro/stored-kundali-result';

const TABS = ['Basic Details', 'Dosha', 'Planets Detail'] as const;
type Tab = (typeof TABS)[number];

/**
 * The app's KundaliGenerateResultScreen: "<name>'s Kundali", the sketch chart, then Basic Details / Dosha / Planets
 * Detail. The pencil opens the edit form. Desktop puts the chart beside the details from 1280 px.
 */
export function KundaliResult({
  result,
  editHref,
}: {
  result: StoredKundaliResult;
  editHref?: string;
}) {
  const [tab, setTab] = useState<Tab>('Basic Details');

  const data = useMemo(() => {
    const panchanga = getPanchangaFromPayload(result.payload);
    const nakshatra = getNakshatraFromPanchanga(panchanga);
    return {
      basic: getBasicDetails(
        {
          fullName: result.fullName,
          dob: result.dateOfBirth,
          birthTime: result.birthTime ? formatTime12h(result.birthTime) : '',
          birthPlace: result.birthPlace,
          gender: result.gender,
        },
        nakshatra,
      ),
      kundali: getKundaliDetails(panchanga, nakshatra),
      favourable: getFavourableDetails(panchanga),
      doshas: getDoshaRows(result.doshas),
      planets: getPlanetDetailRows(result.planetRows),
    };
  }, [result]);

  return (
    <div className="flex w-full flex-col">
      <div className="relative flex items-center justify-center">
        <h1 className="text-center font-raleway text-[24px] font-semibold text-app-primary-800 lg:text-[30px]">
          <BackChevron className="mr-1 align-middle" />
          Kundali Details
        </h1>
        {editHref ? (
          <Link
            href={editHref}
            aria-label="Edit kundali"
            className="absolute right-0 flex h-10 items-center gap-2 rounded-full px-2 text-app-primary-800 transition-colors hover:bg-app-primary-800/5 lg:border lg:border-app-primary-800 lg:px-4"
          >
            <PencilIcon className="h-6 w-6 lg:h-4 lg:w-4" />
            <span className="hidden font-app text-[15px] font-semibold lg:inline">Edit</span>
          </Link>
        ) : null}
      </div>

      <div className="mt-3 text-center">
        <p className="font-sahitya text-[22px] font-bold text-app-primary-800 lg:text-[26px]">
          {result.fullName ? `${result.fullName}'s Kundali` : 'Kundali Details'}
        </p>
        <p className="font-mukta text-[16px] font-medium text-app-primary-500">
          Discover your detailed Janam Kundli instantly
        </p>
      </div>

      <div className="mt-2 min-[1280px]:mt-6 min-[1280px]:grid min-[1280px]:grid-cols-[minmax(0,440px)_minmax(0,1fr)] min-[1280px]:items-start min-[1280px]:gap-10">
        <div className="min-[1280px]:sticky min-[1280px]:top-24">
          <KundaliChart planetRows={result.planetRows} />
        </div>

        <div className="min-w-0">
          <div className="-mx-4 mb-6 mt-1 flex gap-3 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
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
            {tab === 'Basic Details' ? (
              <>
                <DetailsTable title="Basic Details" rows={data.basic} />
                <DetailsTable title="Kundali Details" rows={data.kundali} />
                <DetailsTable title="Favourable" rows={data.favourable} />
              </>
            ) : tab === 'Dosha' ? (
              <DetailsColumnTable title="Dosha Analysis" rows={data.doshas} />
            ) : (
              <PlanetsTable title="Planet Details" rows={data.planets} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The app's KundaliSketchChartView: the hand-drawn chart picture with sign numbers and planet degrees on top. */
export function KundaliChart({ planetRows }: { planetRows?: string[][] }) {
  const { houses, ascendantHouse } = useMemo(() => buildChartHouses(planetRows), [planetRows]);
  return (
    <div className="relative mx-auto aspect-square w-[85%] max-w-[440px] min-[1280px]:w-full">
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP, no optimizer (next.config) */}
      <img
        src="/images/kundali-app/kundali-sketch.webp"
        alt=""
        className="absolute inset-0 h-full w-full object-contain"
        draggable={false}
      />
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Kundali chart"
      >
        {houses.map(slot => {
          const { x, y } = houseTextPosition(slot.house);
          const shown = slot.signNumber ?? slot.house;
          return (
            <g key={slot.house}>
              <text
                x={x}
                y={y}
                fontSize={shown >= 10 ? 3.8 : 4.5}
                fontWeight={600}
                textAnchor="middle"
                fill={slot.house === ascendantHouse ? '#41476E' : '#720A0B'}
                fontFamily="var(--font-nunito), sans-serif"
              >
                {shown}
              </text>
              {slot.planets.map((p, i) => (
                <text
                  key={`${p.label}-${i}`}
                  x={x}
                  y={y + 4 + i * 3}
                  fontSize={2.6}
                  fontWeight={500}
                  textAnchor="middle"
                  fill="#9A473C"
                  fontFamily="var(--font-nunito), sans-serif"
                >
                  {p.degree ? `${p.label} ${p.degree}` : p.label}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const tableTitle = 'font-sahitya text-[24px] font-bold leading-8 text-app-primary-800';
const cellText = 'font-mukta text-[18px] leading-[22px]';

/** Label | value rows on cream cells, outer corners rounded (the app's DetailsTable). */
export function DetailsTable({ title, rows }: { title: string; rows: DetailRow[] }) {
  if (!rows.length) return null;
  return (
    <section className="flex flex-col gap-4">
      <h2 className={tableTitle}>{title}</h2>
      <dl className="grid grid-cols-2 gap-[1.2px] overflow-hidden rounded-xl">
        {rows.map(row => (
          <div key={row.label} className="contents">
            <dt
              className={clsx(
                cellText,
                'min-w-0 break-words bg-app-secondary p-4 font-semibold text-app-primary-800',
              )}
            >
              {row.label}
            </dt>
            <dd
              className={clsx(
                cellText,
                'min-w-0 break-words bg-app-secondary p-4 font-medium text-[#C77F7F]',
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** A label over its values, bullets when there are several (the app's DetailsColumnTable). */
export function DetailsColumnTable({ title, rows }: { title: string; rows: DetailColumnRow[] }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className={tableTitle}>{title}</h2>
      <ul className="flex flex-col gap-[1.2px] overflow-hidden rounded-xl">
        {rows.map(row => (
          <li key={row.label} className="flex flex-col gap-2 bg-app-secondary p-4">
            <p className={clsx(cellText, 'font-semibold text-app-primary-800')}>{row.label}</p>
            <ul className="flex flex-col gap-3">
              {row.values.map((v, i) => (
                <li key={i} className={clsx(cellText, 'flex gap-2 font-medium text-[#C77F7F]')}>
                  {row.values.length > 1 ? <span aria-hidden>•</span> : null}
                  <span className="min-w-0 flex-1">{v}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Planet, its sign and degree, the house chip and its nakshatra (the app's PlanetsDetailTable). */
export function PlanetsTable({ title, rows }: { title: string; rows: PlanetDetailRow[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="mb-1 font-app text-[24px] font-bold text-app-primary-800">{title}</h2>
      <ul className="overflow-hidden rounded-xl">
        {rows.map((row, i) => (
          <li
            key={`${row.planet}-${i}`}
            className="flex flex-col gap-3 border-b border-app-primary-100 px-1 py-4 last:border-b-0"
          >
            <p className="flex items-center gap-1">
              <span className="text-[22px] leading-none" aria-hidden>
                {row.emoji}
              </span>
              <span className="font-app text-[16px] font-medium text-app-primary-800">
                {row.planet}
              </span>
            </p>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 flex-1 font-app text-[14px] font-semibold text-app-primary-600">
                  {row.sign} · {row.degree}
                </span>
                {row.house ? (
                  <span className="shrink-0 rounded-3xl bg-app-primary-600 px-3 py-2 font-app text-[11px] font-semibold text-app-secondary">
                    {houseLabel(row.house)}
                  </span>
                ) : null}
              </div>
              <span className="font-app text-[14px] text-app-primary-600">
                Nakshatra ( {row.nakshatra} )
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
