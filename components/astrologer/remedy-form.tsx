'use client';

import { BackChevron } from '@/components/account/subpage-back';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, X } from 'lucide-react';
import clsx from 'clsx';

import { ChipRow } from '@/components/shared/chip-row';
import { EmptyState } from '@/components/shared/empty-state';
import { useBackendClient } from '@/hooks/use-backend-client';
import type { AstrologerTag } from '@/lib/account/astrologer-onboarding';
import { imageProblem } from '@/lib/account/profile';
import {
  DELIVERY_TYPES,
  MANAGE_REMEDIES_PATH,
  MAX_REMEDY_PHOTOS,
  MY_REMEDIES_API,
  MY_REMEDIES_KEY,
  REMEDY_MEDIA_API,
  movePhoto,
  myRemedyApi,
  remedyForm,
  remedyMediaApi,
  remedyPayload,
  removedPhotoIds,
  validateRemedy,
  type FormDeliveryType,
  type FormPhoto,
  type MyRemediesResponse,
  type RemedyForm as Form,
  type RemedyFormErrors,
  type RemedyFormField,
  type RemedyMediaUpload,
} from '@/lib/astrologer/remedies';
import type { Remedy, RemedyCategory } from '@/lib/remedies/catalogue';
import { OptionSelect } from '@/components/shared/option-select';

import {
  DisplaySwitch,
  RemediesNotEnabled,
  errorText,
  useRemedyManagement,
} from './manage-remedies';
import { RichTextEditor } from './rich-text-editor';

const fieldClass =
  'h-12 w-full min-w-0 rounded-full border border-app-primary-400 bg-transparent px-4 font-app text-[16px] text-app-primary-900 outline-none focus:border-primary aria-[invalid=true]:border-app-angry-500';
const labelClass = 'mb-1.5 block font-app text-[16px] font-semibold text-primary';

/**
 * The app's Add New Remedy / Update Remedy page (CreateRemedy, UpdateRemedy): photos, name, subtitle, category,
 * subcategories, description, prices in NPR / INR / USD, discount, stock, delivery type and Display. Phones copy
 * the app's single column; desktop puts the fields side by side in one card.
 */
export function RemedyEditor({ remedyId }: { remedyId?: string }) {
  const backend = useBackendClient();
  const management = useRemedyManagement();
  // The edit form starts from the astrologer's own list (it holds hidden remedies too, and only their own).
  const mine = useQuery({
    queryKey: MY_REMEDIES_KEY,
    queryFn: () => backend.get<MyRemediesResponse>(MY_REMEDIES_API),
    enabled: !!remedyId,
  });

  if (management.isPending || (remedyId && mine.isPending)) return <Spinner />;
  if (!management.enabled) return <RemediesNotEnabled />;
  if (remedyId && mine.isError) {
    return (
      <div className="py-16 text-center font-app text-[17px] text-app-primary-900">
        <p>We could not load this remedy.</p>
        <button
          type="button"
          onClick={() => mine.refetch()}
          className="mt-2 text-primary underline"
        >
          Try again
        </button>
      </div>
    );
  }
  const saved = remedyId ? (mine.data?.remedies ?? []).find(r => r.id === remedyId) : null;
  if (remedyId && !saved) {
    return (
      <EmptyState title="Remedy not found" description="It may have been deleted.">
        <Link
          href={MANAGE_REMEDIES_PATH}
          className="rounded-full bg-primary px-6 py-2.5 font-app text-[16px] text-white"
        >
          Manage Remedies
        </Link>
      </EmptyState>
    );
  }
  return <RemedyFormBody key={remedyId ?? 'new'} saved={saved ?? null} />;
}

function Spinner() {
  return (
    <div className="flex justify-center py-20" role="status" aria-label="Loading">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function RemedyFormBody({ saved }: { saved: Remedy | null }) {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [form, setForm] = useState<Form>(() => remedyForm(saved));
  // Checks show after the first Save, then follow the typing (the app's form re-checks on change then).
  const [tried, setTried] = useState(false);
  const errors: RemedyFormErrors = tried ? validateRemedy(form) : {};
  // Photos uploaded on this page and not saved yet: deleted again if the astrologer leaves with Cancel.
  const freshUploads = useRef(new Set<string>());

  const categories = useQuery({
    queryKey: ['remedies', 'categories'],
    queryFn: () => backend.get<RemedyCategory[]>('/remedies-categories'),
    staleTime: 10 * 60 * 1000,
  });
  const tags = useQuery({
    queryKey: ['astrologer-tags', 'expertise'],
    queryFn: () => backend.get<AstrologerTag[]>('/astrologer-tags?type=expertise'),
    staleTime: 60 * 60 * 1000,
  });

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));
  const setPhotos = useCallback(
    (update: (photos: FormPhoto[]) => FormPhoto[]) =>
      setForm(prev => ({ ...prev, photos: update(prev.photos) })),
    [],
  );

  const save = useMutation({
    mutationFn: async (values: Form) => {
      const body = remedyPayload(values);
      if (saved) await backend.put(myRemedyApi(saved.id), body);
      else await backend.post(MY_REMEDIES_API, body);
      // Photos taken out of a saved remedy go from storage only now that the remedy no longer uses them.
      await Promise.allSettled(
        removedPhotoIds(saved, values).map(id => backend.delete(remedyMediaApi(id))),
      );
    },
    onSuccess: async () => {
      freshUploads.current.clear();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: MY_REMEDIES_KEY }),
        queryClient.invalidateQueries({ queryKey: ['remedies'] }),
      ]);
      router.push(`${MANAGE_REMEDIES_PATH}?saved=${saved ? 'updated' : 'created'}`);
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    const found = validateRemedy(form);
    const first = Object.keys(found)[0] as RemedyFormField | undefined;
    if (first) {
      document.getElementById(`remedy-${first}`)?.focus();
      document
        .getElementById(`remedy-${first}`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    save.mutate(form);
  };

  const cancel = () => {
    // Best effort: photos uploaded here but never saved would only take space.
    for (const id of freshUploads.current) void backend.delete(remedyMediaApi(id)).catch(() => {});
    freshUploads.current.clear();
    router.push(MANAGE_REMEDIES_PATH);
  };

  const categoryList = Array.isArray(categories.data) ? categories.data : [];
  const tagNames = (Array.isArray(tags.data) ? tags.data : []).map(t => t.name).filter(Boolean);
  // A saved subcategory that is no longer an expertise tag still shows, so it can be taken off.
  const subcategoryOptions = [...new Set([...tagNames, ...form.subcategory])];

  const err = (field: RemedyFormField) => errors[field];
  const errorId = (field: RemedyFormField) => (errors[field] ? `remedy-${field}-error` : undefined);

  return (
    <form noValidate onSubmit={submit} className="mx-auto flex w-full max-w-[920px] flex-col">
      <h1 className="mb-5 font-raleway text-[24px] font-semibold text-primary lg:font-app lg:text-[30px] lg:font-bold lg:text-app-primary-900">
        <BackChevron className="mr-1 align-middle" />
        {saved ? 'Update Remedy' : 'Add New Remedy'}
      </h1>

      <div className="flex flex-col gap-5 lg:rounded-3xl lg:border lg:border-app-primary-100 lg:bg-app-secondary lg:p-8 lg:shadow-[0_2px_12px_rgba(114,10,11,0.06)]">
        <PhotoPicker
          photos={form.photos}
          setPhotos={setPhotos}
          error={err('photos')}
          onUploaded={id => freshUploads.current.add(id)}
          onDeleteFresh={id => {
            freshUploads.current.delete(id);
            void backend.delete(remedyMediaApi(id)).catch(() => {});
          }}
          isFresh={id => freshUploads.current.has(id)}
        />

        <div className="grid gap-5 lg:grid-cols-2">
          <Field label="Name" field="name" error={err('name')}>
            <input
              id="remedy-name"
              className={fieldClass}
              placeholder="e.g. 5 Mukhi Rudraksha Mala"
              value={form.name}
              maxLength={100}
              aria-invalid={!!err('name')}
              aria-describedby={errorId('name')}
              onChange={e => set('name', e.target.value)}
            />
          </Field>
          <Field label="Subtitle (optional)" field="subtitle" error={err('subtitle')}>
            <input
              id="remedy-subtitle"
              className={fieldClass}
              placeholder="e.g. Gold Capped"
              value={form.subtitle}
              maxLength={200}
              aria-invalid={!!err('subtitle')}
              aria-describedby={errorId('subtitle')}
              onChange={e => set('subtitle', e.target.value)}
            />
          </Field>
          <Field label="Category" field="category" error={err('category')}>
            <Select
              id="remedy-category"
              value={form.category}
              aria-invalid={!!err('category')}
              aria-describedby={errorId('category')}
              onChange={e => set('category', e.target.value)}
            >
              <option value="">{categories.isPending ? 'Loading...' : 'Select category'}</option>
              {categoryList.map(c => (
                <option key={c._id} value={c._id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Delivery Type" field="deliveryType" error={err('deliveryType')}>
            <Select
              id="remedy-deliveryType"
              value={form.deliveryType}
              onChange={e => set('deliveryType', e.target.value as FormDeliveryType)}
            >
              {DELIVERY_TYPES.map(d => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <fieldset className="min-w-0" aria-describedby={errorId('subcategory')}>
          <legend id="remedy-subcategory-label" className={labelClass}>
            Subcategory
            <span className="ml-2 font-normal text-app-neutral-600">
              {form.subcategory.length
                ? `${form.subcategory.length} selected`
                : 'Choose one or more'}
            </span>
          </legend>
          {tags.isPending ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Loading" />
          ) : (
            <ChipRow className="">
              {subcategoryOptions.map((name, i) => {
                const on = form.subcategory.includes(name);
                return (
                  <button
                    key={name}
                    id={i === 0 ? 'remedy-subcategory' : undefined}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      set(
                        'subcategory',
                        on ? form.subcategory.filter(s => s !== name) : [...form.subcategory, name],
                      )
                    }
                    className={clsx(
                      'h-9 shrink-0 rounded-full border px-4 font-app text-[15px] transition-colors',
                      on
                        ? 'border-primary bg-primary text-white'
                        : 'border-app-primary-400 text-app-primary-900 hover:bg-app-primary-100',
                    )}
                  >
                    {name}
                  </button>
                );
              })}
            </ChipRow>
          )}
          <ErrorText id="remedy-subcategory-error" text={err('subcategory')} />
        </fieldset>

        <div className="min-w-0">
          <span className={labelClass} id="remedy-description-label">
            Description
          </span>
          <RichTextEditor
            id="remedy-descriptionHtml"
            initialHtml={form.descriptionHtml}
            onChange={html => set('descriptionHtml', html)}
            invalid={!!err('descriptionHtml')}
            describedBy={errorId('descriptionHtml')}
            placeholder="Detailed description of the remedy..."
          />
          <ErrorText id="remedy-descriptionHtml-error" text={err('descriptionHtml')} />
        </div>

        <div className="grid grid-cols-3 gap-2 lg:gap-5">
          {(
            [
              ['npr', 'NPR', 'Rs.', '2500'],
              ['inr', 'INR', '₹', '1800'],
              ['usd', 'USD', '$', '25'],
            ] as const
          ).map(([field, label, prefix, placeholder]) => (
            <Field key={field} label={label} field={field} error={err(field)}>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-app text-[15px] font-medium text-primary">
                  {prefix}
                </span>
                <input
                  id={`remedy-${field}`}
                  inputMode="decimal"
                  placeholder={placeholder}
                  className={clsx(fieldClass, prefix.length > 1 ? 'pl-10 pr-2' : 'pl-7 pr-2')}
                  value={form[field]}
                  aria-invalid={!!err(field)}
                  aria-describedby={errorId(field)}
                  onChange={e => set(field, e.target.value.trim())}
                />
              </div>
            </Field>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 lg:gap-5">
          <Field label="Discount" field="discount" error={err('discount')}>
            <div className="relative">
              <input
                id="remedy-discount"
                inputMode="decimal"
                placeholder="e.g. 10"
                className={clsx(fieldClass, 'pr-9')}
                value={form.discount}
                aria-invalid={!!err('discount')}
                aria-describedby={errorId('discount')}
                onChange={e => set('discount', e.target.value.replaceAll('%', '').trim())}
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-app text-[16px] text-primary">
                %
              </span>
            </div>
          </Field>
          <Field label="Stock (qty)" field="stock" error={err('stock')}>
            <input
              id="remedy-stock"
              inputMode="numeric"
              placeholder="e.g. 50"
              className={fieldClass}
              value={form.stock}
              aria-invalid={!!err('stock')}
              aria-describedby={errorId('stock')}
              onChange={e => set('stock', e.target.value.trim())}
            />
          </Field>
        </div>

        <div className="rounded-2xl border border-app-primary-100 px-4 py-3">
          <DisplaySwitch value={form.isActive} onChange={v => set('isActive', v)} />
          <p className="mt-1 font-app text-[14px] text-app-neutral-600">
            {form.isActive
              ? 'Clients can see and buy this remedy.'
              : 'Hidden from clients until you switch it on.'}
          </p>
        </div>

        {save.isError ? (
          <p role="alert" className="text-center font-app text-[14px] text-app-angry-500">
            {errorText(
              save.error,
              `Could not ${saved ? 'update' : 'add'} remedy. Please try again.`,
            )}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2 lg:ml-auto lg:w-[420px]">
          <button
            type="button"
            onClick={cancel}
            disabled={save.isPending}
            className="h-12 rounded-full border border-primary font-app text-[16px] text-primary disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={save.isPending}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-primary font-app text-[16px] text-white disabled:opacity-60"
          >
            {save.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
            {saved ? 'Update Remedy' : 'Create Remedy'}
          </button>
        </div>
      </div>
    </form>
  );
}

function Field({
  label,
  field,
  error,
  children,
}: {
  label: string;
  field: RemedyFormField;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={`remedy-${field}`} className={labelClass}>
        {label}
      </label>
      {children}
      <ErrorText id={`remedy-${field}-error`} text={error} />
    </div>
  );
}

function ErrorText({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="mt-1 font-app text-[13px] leading-4 text-app-angry-500">
      {text}
    </p>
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

/**
 * The app's DraggableImagePicker: up to four photos, the first is the cover. Each photo uploads as soon as it is
 * picked (a spinner on it until then). Reorder with the arrows, or by dragging on a computer.
 */
function PhotoPicker({
  photos,
  setPhotos,
  error,
  onUploaded,
  onDeleteFresh,
  isFresh,
}: {
  photos: FormPhoto[];
  setPhotos: (update: (photos: FormPhoto[]) => FormPhoto[]) => void;
  error?: string;
  onUploaded: (mediaId: string) => void;
  onDeleteFresh: (mediaId: string) => void;
  isFresh: (mediaId: string) => boolean;
}) {
  const backend = useBackendClient();
  const input = useRef<HTMLInputElement>(null);
  const dragFrom = useRef<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const uploading = photos.some(p => p.uploading);
  const room = MAX_REMEDY_PHOTOS - photos.length;

  // Local previews are object URLs: free them when the page goes.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, []);

  const pick = async (files: File[]) => {
    setProblem(null);
    const bad = files.map(imageProblem).find(Boolean);
    const good = files.filter(f => !imageProblem(f));
    const chosen = good.slice(0, room);
    const notes: string[] = [];
    if (bad) notes.push(bad);
    if (good.length > room) {
      const extra = good.length - room;
      notes.push(
        `Only ${MAX_REMEDY_PHOTOS} photos are allowed: ${extra} extra photo${extra > 1 ? 's were' : ' was'} left out.`,
      );
    }
    if (notes.length) setProblem(notes.join(' '));
    if (!chosen.length) return;

    const stamp = Date.now();
    const temps: FormPhoto[] = chosen.map((file, i) => {
      const url = URL.createObjectURL(file);
      previews.current.add(url);
      return { key: `temp-${stamp}-${i}`, mediaId: null, url, uploading: true };
    });
    setPhotos(list => [...list, ...temps]);

    // One at a time, like the app (the upload route is rate limited).
    for (let i = 0; i < chosen.length; i++) {
      const temp = temps[i]!;
      try {
        const body = new FormData();
        body.append('image', chosen[i]!);
        const uploaded = await backend.post<RemedyMediaUpload>(REMEDY_MEDIA_API, body);
        if (!uploaded?.mediaId) throw new Error('no id');
        onUploaded(uploaded.mediaId);
        setPhotos(list =>
          list.map(p =>
            p.key === temp.key
              ? { key: uploaded.mediaId, mediaId: uploaded.mediaId, url: uploaded.url || p.url }
              : p,
          ),
        );
      } catch (e) {
        setPhotos(list => list.filter(p => p.key !== temp.key));
        setProblem(errorText(e, `Could not upload photo ${i + 1}. Please try again.`));
      }
    }
  };

  const remove = (photo: FormPhoto) => {
    // A photo uploaded on this page goes at once; a saved one only after Save (see removedPhotoIds).
    if (photo.mediaId && isFresh(photo.mediaId)) onDeleteFresh(photo.mediaId);
    setPhotos(list => list.filter(p => p.key !== photo.key));
  };

  return (
    <div className="min-w-0">
      <p className={labelClass}>
        Add Photos <span className="text-app-primary-500">*</span>
      </p>
      <p className="mb-3 font-app text-[14px] text-app-neutral-600">
        Up to {MAX_REMEDY_PHOTOS} photos. The first photo is the cover; use the arrows
        <span className="hidden lg:inline"> or drag a photo</span> to change the order.
      </p>
      <ul
        id="remedy-photos"
        tabIndex={-1}
        aria-describedby={error ? 'remedy-photos-error' : undefined}
        className="flex flex-wrap gap-3 outline-none"
      >
        {photos.map((photo, index) => (
          <li
            key={photo.key}
            draggable={!photo.uploading && !uploading}
            onDragStart={() => (dragFrom.current = index)}
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              const from = dragFrom.current;
              dragFrom.current = null;
              if (from === null || from === index) return;
              setPhotos(list => {
                const next = [...list];
                const [moved] = next.splice(from, 1);
                next.splice(index, 0, moved!);
                return next;
              });
            }}
            className="relative h-[104px] w-[104px] shrink-0 overflow-hidden rounded-2xl border border-app-primary-400 bg-app-primary-100 lg:h-[132px] lg:w-[132px] lg:cursor-grab"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- local previews and backend media URLs */}
            <img
              src={photo.url}
              alt={`Photo ${index + 1}`}
              className="h-full w-full object-cover"
            />
            {photo.uploading ? (
              <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                <Loader2 className="h-7 w-7 animate-spin text-white" aria-label="Uploading" />
              </span>
            ) : (
              <>
                {index === 0 ? (
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-primary px-2 py-0.5 font-app text-[11px] font-semibold text-white">
                    Cover
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => remove(photo)}
                  aria-label={`Remove photo ${index + 1}`}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-primary shadow"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
                {photos.length > 1 ? (
                  <span className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
                    <PhotoArrow
                      label={`Move photo ${index + 1} left`}
                      disabled={index === 0 || uploading}
                      onClick={() => setPhotos(list => movePhoto(list, index, -1))}
                      icon={ChevronLeft}
                    />
                    <PhotoArrow
                      label={`Move photo ${index + 1} right`}
                      disabled={index === photos.length - 1 || uploading}
                      onClick={() => setPhotos(list => movePhoto(list, index, 1))}
                      icon={ChevronRight}
                    />
                  </span>
                ) : null}
              </>
            )}
          </li>
        ))}
        {room > 0 ? (
          <li>
            <button
              type="button"
              disabled={uploading}
              onClick={() => input.current?.click()}
              className="flex h-[104px] w-[104px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-app-primary-400 font-app text-[14px] text-primary transition-colors hover:bg-app-primary-100 disabled:opacity-50 lg:h-[132px] lg:w-[132px]"
            >
              <ImagePlus className="h-7 w-7" aria-hidden />
              Add photo
            </button>
          </li>
        ) : null}
      </ul>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={e => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          void pick(files);
        }}
      />
      {problem ? (
        <p role="alert" className="mt-2 font-app text-[13px] leading-4 text-app-angry-500">
          {problem}
        </p>
      ) : null}
      <ErrorText id="remedy-photos-error" text={error} />
    </div>
  );
}

function PhotoArrow({
  label,
  disabled,
  onClick,
  icon: Icon,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  icon: typeof ChevronLeft;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-primary shadow disabled:invisible"
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}
