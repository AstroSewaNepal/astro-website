'use client';

import { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import clsx from 'clsx';

import { formatDuration, planLabel } from '@/lib/booking/packages';
import { OptionSelect } from '@/components/shared/option-select';
import {
  PLAN_MINUTES,
  type OfferErrors,
  type OfferField,
  type OfferForm,
} from '@/lib/astrologer/packages';

export type OfferKind = 'package' | 'plan';

const fieldClass =
  'h-12 w-full min-w-0 rounded-full border border-app-primary-400 bg-transparent px-4 font-app text-[16px] text-app-primary-900 outline-none focus:border-primary aria-[invalid=true]:border-app-angry-500';
const labelClass = 'mb-1.5 block font-app text-[16px] font-semibold text-primary';

/**
 * The app's AddEditPackages / AddEditSubscriptionPlan full-screen form: full screen on phones, a popup on desktop.
 * Checks run on Save (the caller's `validate`, the app's zod rules); the server's answer shows at the bottom.
 * Mount it only while open (as the app does): the form starts from `initial` once.
 */
export function OfferFormDialog({
  kind,
  open,
  initial,
  editing,
  saving,
  serverError,
  typeOptions = [],
  minuteOptions,
  monthOptions = [],
  validate,
  onSave,
  onClose,
}: {
  kind: OfferKind;
  open: boolean;
  initial: OfferForm;
  editing: boolean;
  saving: boolean;
  serverError: string | null;
  /** Package types still free (packages only). */
  typeOptions?: string[];
  /** Package minutes for the chosen type (plans use the app's fixed 15 / 30 / 60). */
  minuteOptions?: (packageType: string) => number[];
  /** Plan lengths still free (plans only). */
  monthOptions?: number[];
  validate: (form: OfferForm) => OfferErrors;
  onSave: (form: OfferForm) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<OfferErrors>({});
  const [included, setIncluded] = useState('');
  const [excluded, setExcluded] = useState('');

  const set = (field: OfferField, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setErrors(prev => ({ ...prev, [field]: undefined }));
  };

  const packageMinutes = kind === 'package' ? (minuteOptions?.(form.packageType) ?? []) : [];
  const chooseType = (packageType: string) => {
    // Minutes picked for the old tier may not be allowed for this one: clear them, as the app does.
    const allowed = minuteOptions?.(packageType) ?? [];
    setForm(prev => ({
      ...prev,
      packageType,
      minutes: allowed.includes(Number(prev.minutes)) ? prev.minutes : '',
    }));
    setErrors(prev => ({ ...prev, packageType: undefined, minutes: undefined }));
  };

  const addPerk = (field: 'included' | 'excluded', text: string) => {
    const value = text.trim();
    if (!value) return;
    setForm(prev => ({ ...prev, [field]: [...prev[field], value] }));
    setErrors(prev => ({ ...prev, [field]: undefined }));
    (field === 'included' ? setIncluded : setExcluded)('');
  };
  const removePerk = (field: 'included' | 'excluded', index: number) =>
    setForm(prev => ({ ...prev, [field]: prev[field].filter((_, i) => i !== index) }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // Text still in the boxes counts as added (the app needs the + tap; easy to miss).
    const next = {
      ...form,
      included: included.trim() ? [...form.included, included.trim()] : form.included,
      excluded: excluded.trim() ? [...form.excluded, excluded.trim()] : form.excluded,
    };
    setForm(next);
    setIncluded('');
    setExcluded('');
    const found = validate(next);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    onSave(next);
  };

  // Plain labels on purpose: the app's "Discount" etc.
  const noun = kind === 'package' ? 'package' : 'subscription plan';

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={next => (next || saving ? undefined : onClose())}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/40 data-[state=open]:animate-[drawer-fade-in_200ms_ease-out] motion-reduce:animate-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={clsx(
            'fixed inset-0 z-[71] flex flex-col bg-app-secondary outline-none',
            'lg:inset-auto lg:left-1/2 lg:top-1/2 lg:max-h-[90vh] lg:w-[640px] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[20px] lg:shadow-xl',
            'data-[state=open]:animate-[drawer-fade-in_250ms_ease-out] motion-reduce:animate-none',
          )}
        >
          <div className="flex items-center justify-between gap-3 border-b border-app-primary-100 px-4 py-3 lg:px-6 lg:py-4">
            <DialogPrimitive.Title className="font-raleway text-[22px] font-semibold text-primary">
              {editing ? `Edit ${noun}` : `Add ${noun}`}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close"
              disabled={saving}
              className="flex h-9 w-9 items-center justify-center rounded-full text-primary hover:bg-app-primary-100"
            >
              <X className="h-[22px] w-[22px]" />
            </DialogPrimitive.Close>
          </div>

          <form
            noValidate
            onSubmit={submit}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 pt-4 lg:px-6"
          >
            <div className="flex flex-col gap-4 rounded-2xl border border-app-primary-100 bg-white/40 p-4">
              {kind === 'package' ? (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Package Name" error={errors.packageType} id="offer-type">
                    <Select
                      id="offer-type"
                      value={form.packageType}
                      aria-invalid={!!errors.packageType}
                      onChange={e => chooseType(e.target.value)}
                    >
                      <option value="">Select</option>
                      {typeOptions.map(t => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Time" error={errors.minutes} id="offer-minutes">
                    <Select
                      id="offer-minutes"
                      value={form.minutes}
                      aria-invalid={!!errors.minutes}
                      onChange={e => set('minutes', e.target.value)}
                    >
                      <option value="">Select Time</option>
                      {packageMinutes.map(m => (
                        <option key={m} value={String(m)}>
                          {m} minutes
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Plan Duration" error={errors.durationMonths} id="offer-months">
                      <Select
                        id="offer-months"
                        value={form.durationMonths}
                        aria-invalid={!!errors.durationMonths}
                        onChange={e => set('durationMonths', e.target.value)}
                      >
                        <option value="">Select</option>
                        {monthOptions.map(m => (
                          <option key={m} value={String(m)}>
                            {planLabel(m)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Consultation Duration" error={errors.minutes} id="offer-minutes">
                      <Select
                        id="offer-minutes"
                        value={form.minutes}
                        aria-invalid={!!errors.minutes}
                        onChange={e => set('minutes', e.target.value)}
                      >
                        <option value="">Select</option>
                        {PLAN_MINUTES.map(m => (
                          <option key={m} value={String(m)}>
                            {formatDuration(m)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                  <Field
                    label="Total Consultations"
                    error={errors.totalConsultations}
                    id="offer-total"
                  >
                    <input
                      id="offer-total"
                      inputMode="numeric"
                      placeholder="e.g. 6"
                      className={fieldClass}
                      value={form.totalConsultations}
                      aria-invalid={!!errors.totalConsultations}
                      onChange={e => set('totalConsultations', e.target.value)}
                    />
                  </Field>
                </>
              )}

              <div className="grid grid-cols-3 gap-2">
                <PriceField
                  label="NPR"
                  prefix="Rs."
                  placeholder="2500"
                  value={form.npr}
                  error={errors.npr}
                  onChange={v => set('npr', v)}
                />
                <PriceField
                  label="INR"
                  prefix="₹"
                  placeholder="1800"
                  value={form.inr}
                  error={errors.inr}
                  onChange={v => set('inr', v)}
                />
                <PriceField
                  label="USD"
                  prefix="$"
                  placeholder="25"
                  value={form.usd}
                  error={errors.usd}
                  onChange={v => set('usd', v)}
                />
              </div>

              <Field label="Discount" error={errors.discount} id="offer-discount">
                <div className="relative">
                  <input
                    id="offer-discount"
                    inputMode="decimal"
                    placeholder="e.g. 10"
                    className={clsx(fieldClass, 'pr-10')}
                    value={form.discount}
                    aria-invalid={!!errors.discount}
                    onChange={e => set('discount', e.target.value.replaceAll('%', ''))}
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-app text-[16px] text-primary">
                    %
                  </span>
                </div>
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <PerkList
                  id="offer-included"
                  label="What is included"
                  placeholder="e.g. Kundali Analysis"
                  text={included}
                  items={form.included}
                  error={errors.included}
                  onText={setIncluded}
                  onAdd={() => addPerk('included', included)}
                  onRemove={i => removePerk('included', i)}
                />
                <PerkList
                  id="offer-excluded"
                  label="What is not included"
                  placeholder="e.g. Reports"
                  text={excluded}
                  items={form.excluded}
                  error={errors.excluded}
                  onText={setExcluded}
                  onAdd={() => addPerk('excluded', excluded)}
                  onRemove={i => removePerk('excluded', i)}
                />
              </div>
            </div>

            {serverError ? (
              <p role="alert" className="mt-4 text-center font-app text-[14px] text-app-angry-500">
                {serverError}
              </p>
            ) : null}

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex h-12 items-center justify-center gap-2 rounded-full bg-primary font-app text-[16px] text-white disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
                {editing ? 'Update' : 'Save'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="h-12 rounded-full border border-primary font-app text-[16px] text-primary disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Field({
  label,
  error,
  id,
  children,
}: {
  label: string;
  error?: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {error ? <FieldError text={error} /> : null}
    </div>
  );
}

function FieldError({ text }: { text: string }) {
  return <p className="mt-1 font-app text-[13px] leading-4 text-app-angry-500">{text}</p>;
}

function PriceField({
  label,
  prefix,
  placeholder,
  value,
  error,
  onChange,
}: {
  label: string;
  prefix: string;
  placeholder: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = `offer-${label.toLowerCase()}`;
  return (
    <Field label={label} error={error} id={id}>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-app text-[15px] font-medium text-primary">
          {prefix}
        </span>
        <input
          id={id}
          inputMode="decimal"
          placeholder={placeholder}
          className={clsx(fieldClass, prefix.length > 1 ? 'pl-10 pr-2' : 'pl-7 pr-2')}
          value={value}
          aria-invalid={!!error}
          onChange={e => onChange(e.target.value)}
        />
      </div>
    </Field>
  );
}

function PerkList({
  id,
  label,
  placeholder,
  text,
  items,
  error,
  onText,
  onAdd,
  onRemove,
}: {
  id: string;
  label: string;
  placeholder: string;
  text: string;
  items: string[];
  error?: string;
  onText: (value: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          placeholder={placeholder}
          className={clsx(fieldClass, 'pr-12')}
          value={text}
          aria-invalid={!!error}
          onChange={e => onText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onAdd();
            }
          }}
        />
        {text.trim() ? (
          <button
            type="button"
            aria-label={`Add to ${label.toLowerCase()}`}
            onClick={onAdd}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-white"
          >
            <Plus className="h-5 w-5" aria-hidden />
          </button>
        ) : null}
      </div>
      {items.length ? (
        <ol className="mt-2 flex flex-col gap-2">
          {items.map((item, i) => (
            <li key={`${i}-${item}`} className="flex items-start justify-between gap-2">
              <span className="min-w-0 break-words font-app text-[15px] font-semibold text-app-primary-900">
                {i + 1}. {item}
              </span>
              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() => onRemove(i)}
                className="mt-0.5 shrink-0 text-primary"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      ) : error ? (
        <FieldError text={error} />
      ) : null}
    </div>
  );
}

/** The app-themed dropdown in place of the browser's (boss, 2026-12-18), keeping this form's <select>-style use. */
function Select({
  id,
  value,
  onChange,
  children,
  'aria-invalid': invalid,
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <OptionSelect
      id={id}
      value={String(value ?? '')}
      invalid={invalid === true || invalid === 'true'}
      onChange={next =>
        onChange?.({ target: { value: next } } as React.ChangeEvent<HTMLSelectElement>)
      }
      className={clsx(fieldClass, 'w-full pr-3 text-left')}
    >
      {children}
    </OptionSelect>
  );
}
