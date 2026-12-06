'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { Loader2, Pencil } from 'lucide-react';

import type { LiveRoomSummary } from '@/lib/live/api';
import type { CallPriceOptions, CallSlotPrices } from '@/lib/live/host-api';
import type { HostSession, HostState } from '@/lib/live/host-session';
import {
  customPrices,
  EMPTY_PRICE_INPUT,
  LAST_CUSTOM_PRICES_KEY,
  parseSavedPrices,
  PRICE_KEYS,
  PRICE_LABEL,
  PRICE_SYMBOL,
  priceFieldProblem,
  pricesLine,
  type CustomPriceInput,
} from '@/lib/live/host-ui';

// Before the stream (doc 18 step 2): the app's go-live price sheet, or the way back into a stream that is already
// running. The camera preview itself is the page's video area; this is the panel beside it.

const PRIMARY_BUTTON =
  'flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-primary font-app text-[17px] font-semibold text-white disabled:opacity-60';
const QUIET_BUTTON =
  'flex h-[46px] w-full items-center justify-center rounded-full border border-app-primary-400 font-app text-[16px] text-primary disabled:opacity-60';

function readLastCustom(): CustomPriceInput {
  try {
    return parseSavedPrices(window.localStorage.getItem(LAST_CUSTOM_PRICES_KEY)) ?? EMPTY_PRICE_INPUT;
  } catch {
    return EMPTY_PRICE_INPUT;
  }
}

export function LiveHostSetup({
  session,
  state,
  options,
  optionsFailed,
  onRetryOptions,
  running,
  onContinue,
  onEndRunning,
  endingRunning,
}: {
  session: HostSession;
  state: HostState;
  options: CallPriceOptions | undefined;
  optionsFailed: boolean;
  onRetryOptions: () => void;
  /** My stream that is already running (page reloaded, connection lost, or live on the phone). */
  running: LiveRoomSummary | null;
  onContinue: () => void;
  onEndRunning: () => void;
  endingRunning: boolean;
}) {
  const starting = state.phase === 'starting';
  const cameraReady = state.phase === 'preview' || starting;

  // The camera could not be opened: say how to fix it, and try again from a tap.
  if (state.phase === 'idle') {
    return (
      <Panel title="Go live">
        {state.error ? (
          <>
            <p className="font-app text-[15px] leading-[22px] text-app-angry-500" role="alert">
              {state.error}
            </p>
            <button type="button" className={PRIMARY_BUTTON} onClick={() => void session.openPreview()}>
              Try again
            </button>
          </>
        ) : (
          <p className="flex items-center gap-2 font-app text-[15px] text-app-neutral-600">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Opening your camera...
          </p>
        )}
      </Panel>
    );
  }

  if (running || state.alreadyLive) {
    const price = running?.callSlotPrices ? pricesLine(running.callSlotPrices) : null;
    return (
      <Panel title="You're already live">
        <p className="font-app text-[15px] leading-[22px] text-app-neutral-600">
          Your live stream is still running{price ? ` (${price} for a 10-minute call)` : ''}. Continue it here, or end it
          to start a new one. Continuing here takes over from any other device.
        </p>
        {state.error && !state.alreadyLive ? <ErrorLine text={state.error} /> : null}
        <button type="button" className={PRIMARY_BUTTON} disabled={!cameraReady || starting || endingRunning || !running} onClick={onContinue}>
          {starting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
          {starting ? 'Rejoining...' : 'Continue live'}
        </button>
        <button type="button" className={QUIET_BUTTON} disabled={starting || endingRunning} onClick={onEndRunning}>
          {endingRunning ? 'Ending stream...' : 'End stream'}
        </button>
      </Panel>
    );
  }

  if (state.notEnabled) {
    return (
      <Panel title="Go live">
        <p className="font-app text-[15px] leading-[22px] text-app-neutral-600">{state.error}</p>
      </Panel>
    );
  }

  return (
    <Panel title="Set your live call price">
      <p className="font-app text-[14px] leading-[20px] text-app-neutral-600">
        Viewers pay this for a 10-minute call: Nepal in NPR, India in INR (charged in NPR), everyone else in USD. The
        price stays the same for the whole stream.
      </p>
      {options ? (
        <PriceChooser
          options={options}
          disabled={starting}
          starting={starting}
          error={state.error}
          onGoLive={prices => void session.goLive(prices)}
        />
      ) : optionsFailed ? (
        <>
          <ErrorLine text="Couldn't load the prices." />
          <button type="button" className={QUIET_BUTTON} onClick={onRetryOptions}>
            Try again
          </button>
        </>
      ) : (
        <Loader2 className="mx-auto my-4 h-7 w-7 animate-spin text-primary" aria-label="Loading prices" />
      )}
    </Panel>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-app-primary-100 bg-app-secondary p-4 lg:p-5">
      <h1 className="font-app text-[20px] font-semibold text-app-primary-900">{title}</h1>
      {children}
    </section>
  );
}

function ErrorLine({ text }: { text: string }) {
  return (
    <p className="font-app text-[14px] leading-[20px] text-app-angry-500" role="alert">
      {text}
    </p>
  );
}

/** The app's LiveCallPriceModal: a preset, or a Custom price in all three currencies. The server checks it again. */
function PriceChooser({
  options,
  disabled,
  starting,
  error,
  onGoLive,
}: {
  options: CallPriceOptions;
  disabled: boolean;
  starting: boolean;
  error: string | null;
  onGoLive: (prices: CallSlotPrices) => void;
}) {
  const presets = options.presets;
  const [presetId, setPresetId] = useState<string | null>(presets[0]?.id ?? null);
  const [isCustom, setIsCustom] = useState(presets.length === 0);
  const [custom, setCustom] = useState<CustomPriceInput>(readLastCustom);
  // Empty fields turn red only after a Go Live tap, so a half-typed form isn't all red.
  const [showAllErrors, setShowAllErrors] = useState(false);

  const preset = presets.find(p => p.id === presetId) ?? null;
  const goLive = () => {
    if (!isCustom) {
      if (preset) onGoLive(preset.prices);
      return;
    }
    const prices = customPrices(custom, options.customLimits);
    if (!prices) {
      setShowAllErrors(true);
      return;
    }
    try {
      window.localStorage.setItem(LAST_CUSTOM_PRICES_KEY, JSON.stringify(prices));
    } catch {
      // Private mode: the price is simply not remembered.
    }
    onGoLive(prices);
  };

  const row = (on: boolean) =>
    clsx(
      'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left font-app text-[15px] disabled:opacity-60',
      on ? 'border-primary bg-app-neutral-100 font-semibold text-primary' : 'border-app-primary-100 bg-app-neutral-100/60 text-app-neutral-700',
    );

  return (
    <>
      <div role="radiogroup" aria-label="Live call price" className="flex flex-col gap-2">
        {presets.map(p => {
          const on = !isCustom && p.id === presetId;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              className={row(on)}
              onClick={() => {
                setPresetId(p.id);
                setIsCustom(false);
              }}
            >
              <Radio on={on} />
              <span className="min-w-0 flex-1 truncate">{pricesLine(p.prices)}</span>
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={isCustom}
          disabled={disabled || presets.length === 0}
          className={row(isCustom)}
          onClick={() => setIsCustom(true)}
        >
          <Radio on={isCustom} />
          <span className="min-w-0 flex-1">Set a custom price</span>
          <Pencil className="h-4 w-4 shrink-0" aria-hidden />
        </button>
      </div>

      {isCustom ? (
        <div className="grid grid-cols-3 gap-2">
          {PRICE_KEYS.map(key => {
            const problem = showAllErrors || custom[key].trim() ? priceFieldProblem(key, custom[key], options.customLimits) : null;
            const id = `live-price-${key}`;
            return (
              <div key={key} className="min-w-0">
                <label htmlFor={id} className="mb-1 block font-app text-[13px] text-app-neutral-600">
                  {PRICE_LABEL[key]} ({PRICE_SYMBOL[key]})
                </label>
                <input
                  id={id}
                  value={custom[key]}
                  onChange={e => setCustom(c => ({ ...c, [key]: e.target.value }))}
                  inputMode={key === 'npr' ? 'numeric' : 'decimal'}
                  maxLength={7}
                  disabled={disabled}
                  placeholder={`${options.customLimits[key].min}+`}
                  aria-invalid={!!problem}
                  aria-describedby={problem ? `${id}-problem` : undefined}
                  className={clsx(
                    'h-11 w-full min-w-0 rounded-lg border bg-app-neutral-100 px-2.5 font-app text-[16px] text-app-dark outline-none focus:border-primary',
                    problem ? 'border-app-angry-500' : 'border-app-primary-200',
                  )}
                />
                {problem ? (
                  <p id={`${id}-problem`} className="mt-0.5 font-app text-[12px] text-app-angry-500">
                    {problem}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {error ? <ErrorLine text={error} /> : null}
      <button type="button" className={PRIMARY_BUTTON} disabled={disabled || (!isCustom && !preset)} onClick={goLive}>
        {starting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
        {starting ? 'Going live...' : 'Go Live'}
      </button>
    </>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={clsx('flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-primary' : 'border-app-neutral-400')}
    >
      {on ? <span className="h-2.5 w-2.5 rounded-full bg-primary" /> : null}
    </span>
  );
}
