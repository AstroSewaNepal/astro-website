'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import clsx from 'clsx';

import { fetchVedastroHoroscopeDetail } from '@/lib/api/vedastro/horoscope';
import {
  APP_SIGNS,
  type AppSign,
  HOROSCOPE_TABS,
  horoscopeSections,
  signColorIcon,
  signColorThumb,
  signLabel,
} from '@/lib/horoscope-app/signs';
import type { VedastroHoroscopeRangeType } from '@/lib/types/vedastro';

type Props = { initialSign: AppSign; initialType: VedastroHoroscopeRangeType };

/**
 * The app's HoroscopeDetailScreen: big sign picture you swipe (or step with the arrows, which wrap round), a strip
 * of small signs where the centred one is the chosen one, the time tabs, then General / Love / Career / Health.
 * Phones copy the app; desktop puts the sign picker in a left column and the reading beside it.
 */
export function HoroscopeDetail({ initialSign, initialType }: Props) {
  const [index, setIndex] = useState(() => APP_SIGNS.indexOf(initialSign));
  const [type, setType] = useState<VedastroHoroscopeRangeType>(initialType);
  const sign = APP_SIGNS[index];

  // The address follows the choice (reload or share keeps it), without a navigation.
  useEffect(() => {
    const url = `/client/horoscope/${sign}${type === 'today' ? '' : `?type=${type}`}`;
    if (window.location.pathname + window.location.search !== url) {
      window.history.replaceState(window.history.state, '', url);
    }
  }, [sign, type]);

  const query = useQuery({
    queryKey: ['horoscope-app', sign, type],
    queryFn: async () => {
      const res = await fetchVedastroHoroscopeDetail(
        sign,
        { type },
        { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      );
      if (!res.data) throw new Error(res.message || 'No horoscope');
      return res.data;
    },
    staleTime: 10 * 60_000,
  });

  const heading = HOROSCOPE_TABS.find(t => t.type === type)?.heading ?? '';
  const sections = horoscopeSections(query.data?.horoscope as Record<string, unknown> | undefined);

  return (
    <div className="flex w-full flex-col">
      <h1 className="text-center text-[28px] font-normal text-primary lg:text-left lg:text-[34px]">
        <BackChevron className="mr-1 align-middle" />
        Horoscope
      </h1>

      <div className="mx-auto mt-2 w-full max-w-[620px] lg:mt-6 min-[1400px]:mx-0 min-[1400px]:grid min-[1400px]:max-w-none min-[1400px]:grid-cols-[minmax(0,420px)_minmax(0,1fr)] min-[1400px]:items-start min-[1400px]:gap-10 min-[1600px]:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        <section
          aria-label="Choose a sign"
          className="min-[1400px]:sticky min-[1400px]:top-24 lg:rounded-[28px] lg:border lg:border-app-primary-100 lg:bg-app-secondary/60 lg:pb-4 lg:pt-6 lg:shadow-[0_12px_30px_-22px_rgba(92,56,23,0.5)]"
        >
          <SignPager
            index={index}
            onIndex={setIndex}
            dateRange={
              query.data?.sign?.toLowerCase() === sign ? query.data.basic?.date_range : undefined
            }
          />
          <SignStrip index={index} onIndex={setIndex} />
        </section>

        <section aria-label="Reading" className="mt-6 min-w-0 min-[1400px]:mt-0">
          <TimeTabs type={type} onType={setType} />

          <div className="px-2 lg:px-0">
            {query.isPending ? (
              <div className="flex h-[200px] items-center justify-center">
                <Loader2
                  className="h-8 w-8 animate-spin text-app-primary-800"
                  aria-label="Loading"
                />
              </div>
            ) : query.isError ? (
              <div className="flex h-[200px] flex-col items-center justify-center gap-3 text-center">
                <p className="font-app text-[15px] text-app-neutral-700">
                  Couldn&apos;t load the horoscope.
                </p>
                <button
                  type="button"
                  onClick={() => void query.refetch()}
                  className="rounded-full bg-primary px-5 py-2 font-app text-[14px] font-semibold text-white"
                >
                  Try again
                </button>
              </div>
            ) : (
              <>
                <h2 className="mb-6 mt-4 font-raleway text-[20px] font-semibold text-app-primary-800">
                  {heading}
                </h2>
                {sections.map(s => (
                  <div key={s.key} className="mb-6">
                    <div className="flex items-center pb-2">
                      {/* eslint-disable-next-line @next/next/no-img-element -- tiny fixed icon */}
                      <img src={s.icon} alt="" width={24} height={24} className="mr-2 h-6 w-6" />
                      <h3
                        className="font-raleway text-[20px] font-semibold"
                        style={{ color: s.color }}
                      >
                        {s.title}
                      </h3>
                    </div>
                    {/* The app's 2-on 2-off dotted line */}
                    <div
                      aria-hidden
                      className="my-2 h-px w-full bg-[linear-gradient(to_right,#720A0B_50%,transparent_50%)] bg-[length:4px_1px] bg-repeat-x"
                    />
                    <p className="mt-2 font-app text-[16px] leading-[22px] text-[#4A494B]">
                      {s.text}
                    </p>
                  </div>
                ))}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

/** Big picture, name and dates; swipe sideways or use the arrows (which wrap round, like the app). */
function SignPager({
  index,
  onIndex,
  dateRange,
}: {
  index: number;
  onIndex: (i: number) => void;
  dateRange?: string;
}) {
  const [drag, setDrag] = useState(0);
  const [animate, setAnimate] = useState(true);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const last = APP_SIGNS.length - 1;

  const step = (dir: -1 | 1) => {
    const next = index + dir;
    // Wrapping from the last sign to the first jumps without sliding past all the others.
    setAnimate(next >= 0 && next <= last);
    onIndex(next < 0 ? last : next > last ? 0 : next);
  };

  useEffect(() => {
    if (animate) return;
    const id = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(id);
  }, [animate]);

  return (
    <div className="relative">
      <div
        className="touch-pan-y select-none overflow-hidden"
        onPointerDown={e => {
          if (e.pointerType === 'mouse') return;
          start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        }}
        onPointerMove={e => {
          const s = start.current;
          if (!s || s.id !== e.pointerId) return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) > Math.abs(e.clientY - s.y)) setDrag(dx);
        }}
        onPointerUp={e => {
          const s = start.current;
          start.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          setDrag(0);
          // Swiping stops at the ends, like the app's pager.
          if (dx < -50 && index < last) onIndex(index + 1);
          else if (dx > 50 && index > 0) onIndex(index - 1);
        }}
        onPointerCancel={() => {
          start.current = null;
          setDrag(0);
        }}
      >
        <div
          className={clsx(
            'flex',
            animate && drag === 0 && 'transition-transform duration-300 ease-out',
          )}
          style={{ transform: `translateX(calc(${-index * 100}% + ${drag}px))` }}
        >
          {APP_SIGNS.map((s, i) => (
            <div
              key={s}
              className="flex w-full shrink-0 flex-col items-center px-[60px] pt-3"
              aria-hidden={i !== index}
            >
              <div className="flex h-[180px] items-center justify-center pb-2">
                {/* Only the shown sign and its neighbours load their picture. */}
                {Math.abs(i - index) <= 1 ? (
                  // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP, no optimizer (next.config)
                  <img
                    src={signColorIcon(s)}
                    alt=""
                    draggable={false}
                    className="h-[172px] w-auto object-contain"
                  />
                ) : null}
              </div>
              <p className="mt-3 pl-2 font-app text-[32px] font-semibold uppercase leading-10 tracking-[8px] text-app-primary-800">
                {signLabel(s)}
              </p>
              <p className="mt-2 min-h-6 font-app text-[16px] font-bold text-[#020D17]">
                {i === index ? (dateRange ?? '') : ''}
              </p>
            </div>
          ))}
        </div>
      </div>

      <PagerArrow side="left" onClick={() => step(-1)} />
      <PagerArrow side="right" onClick={() => step(1)} />
    </div>
  );
}

function PagerArrow({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === 'left' ? 'Previous sign' : 'Next sign'}
      className={clsx(
        'absolute top-[40%] z-10 flex h-[26px] w-[26px] -translate-y-1/2 items-center justify-center rounded-full bg-app-primary-800 text-white transition-opacity hover:opacity-90 lg:h-8 lg:w-8',
        side === 'left' ? 'left-6' : 'right-6',
      )}
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={2.5} aria-hidden />
    </button>
  );
}

/**
 * Five signs across; the centred one is chosen and drawn larger, the others shrink and fade with their distance
 * (the app's SignSelector). Scroll it, or tap a sign.
 */
function SignStrip({ index, onIndex }: { index: number; onIndex: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrollLeft, setScrollLeft] = useState<number | null>(null);
  const [itemWidth, setItemWidth] = useState(0);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstScroll = useRef(true);
  // Set while we scroll it ourselves, so the scroll's end doesn't pick a sign again.
  const ourScroll = useRef(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (el) setItemWidth(el.clientWidth / 5);
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  // Follow the chosen sign (pager swipes, arrows, taps).
  useEffect(() => {
    const el = ref.current;
    if (!el || !itemWidth) return;
    const target = index * itemWidth;
    if (Math.abs(el.scrollLeft - target) < 1) return;
    ourScroll.current = true;
    el.scrollTo({ left: target, behavior: firstScroll.current ? 'instant' : 'smooth' });
    firstScroll.current = false;
  }, [index, itemWidth]);

  const onScroll = () => {
    const el = ref.current;
    if (!el || !itemWidth) return;
    setScrollLeft(el.scrollLeft);
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      if (ourScroll.current) {
        ourScroll.current = false;
        return;
      }
      const i = Math.max(0, Math.min(APP_SIGNS.length - 1, Math.round(el.scrollLeft / itemWidth)));
      if (i !== index) onIndex(i);
    }, 120);
  };

  const position = scrollLeft ?? index * itemWidth;

  return (
    <div className="@container mt-1 w-full">
      <div
        ref={ref}
        onScroll={onScroll}
        className="flex h-[96px] snap-x snap-mandatory items-center overflow-x-auto px-[40cqw] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {APP_SIGNS.map((s, i) => {
          const d = itemWidth
            ? Math.min(1, Math.abs(position - i * itemWidth) / itemWidth)
            : i === index
              ? 0
              : 1;
          return (
            <button
              key={s}
              type="button"
              onClick={() => i !== index && onIndex(i)}
              aria-label={signLabel(s)}
              aria-pressed={i === index}
              className="flex w-[20cqw] shrink-0 snap-center justify-center"
            >
              <span
                className="flex flex-col items-center"
                style={{ transform: `scale(${1.2 - 0.4 * d})`, opacity: 1 - 0.6 * d }}
              >
                <span
                  className={clsx(
                    'mb-1 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-app-secondary',
                    i === index && 'border-2 border-app-primary-800',
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- small pre-sized thumbnail */}
                  <img
                    src={signColorThumb(s)}
                    alt=""
                    draggable={false}
                    className="h-8 w-8 object-contain"
                  />
                </span>
                <span className="font-app text-[12px] font-bold text-app-neutral-800">
                  {signLabel(s)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Yesterday ... Yearly pills in one sliding row; the chosen one slides into view. */
function TimeTabs({
  type,
  onType,
}: {
  type: VedastroHoroscopeRangeType;
  onType: (t: VedastroHoroscopeRangeType) => void;
}) {
  const refs = useRef<Partial<Record<VedastroHoroscopeRangeType, HTMLButtonElement | null>>>({});
  const rowRef = useRef<HTMLDivElement>(null);
  // Scrolls only the row (scrollIntoView would also move the page).
  useEffect(() => {
    const row = rowRef.current;
    const tab = refs.current[type];
    if (!row || !tab) return;
    row.scrollTo({
      left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }, [type]);

  return (
    <div
      ref={rowRef}
      className="relative -mx-4 flex gap-1 overflow-x-auto px-4 pb-2 [scrollbar-width:none] min-[1400px]:mx-0 min-[1400px]:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {HOROSCOPE_TABS.map(t => (
        <button
          key={t.type}
          ref={el => {
            refs.current[t.type] = el;
          }}
          type="button"
          onClick={() => onType(t.type)}
          aria-pressed={t.type === type}
          className={clsx(
            'shrink-0 rounded-[20px] border border-app-primary-800 px-6 py-2 min-[1400px]:px-5 font-app text-[14px] font-semibold transition-colors',
            t.type === type
              ? 'bg-app-primary-800 text-app-secondary'
              : 'bg-white/30 text-app-primary-800 hover:bg-white/60',
          )}
        >
          {t.tab}
        </button>
      ))}
    </div>
  );
}
