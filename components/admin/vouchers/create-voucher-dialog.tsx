'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateVoucher } from '@/hooks/use-vouchers-admin';
import {
  type DiscountType,
  EMPTY_VOUCHER_FORM,
  PRODUCT_LABELS,
  VOUCHER_PRODUCTS,
  type VoucherClient,
  type VoucherFormValues,
  discountPreview,
  toCreateInput,
  voucherFormSchema,
} from '@/lib/vouchers-admin';
import { ClientPicker } from './client-picker';

const TYPES: { id: DiscountType; label: string }[] = [
  { id: 'PERCENT', label: 'Percent (%)' },
  { id: 'FLAT', label: 'Flat amount (Rs)' },
];
const LABEL = 'font-mukta text-sm font-medium text-app-neutral-700';
const HINT = 'font-mukta text-xs text-app-neutral-600';
const CHOICE =
  'flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-app-neutral-300 px-3 py-2 font-mukta text-sm text-app-neutral-800 has-[:checked]:border-app-primary-800 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-app-primary-400';

export function CreateVoucherDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateVoucher();
  const close = () => {
    if (create.isPending) return;
    create.reset();
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={next => !next && close()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto p-4 sm:max-w-md sm:p-6">
        <DialogHeader>
          <DialogTitle className="font-mukta text-app-neutral-800">New voucher</DialogTitle>
          <DialogDescription className="font-mukta text-app-neutral-600">
            A code can&apos;t be edited later. To change it, end it and make a new one.
          </DialogDescription>
        </DialogHeader>
        <VoucherForm create={create} onCancel={close} onCreated={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function VoucherForm({
  create,
  onCancel,
  onCreated,
}: {
  create: ReturnType<typeof useCreateVoucher>;
  onCancel: () => void;
  onCreated: () => void;
}) {
  const [client, setClient] = useState<VoucherClient | null>(null);
  const [clientText, setClientText] = useState('');
  const [clientProblem, setClientProblem] = useState<string | null>(null);
  const form = useForm<VoucherFormValues>({
    resolver: zodResolver(voucherFormSchema),
    defaultValues: EMPTY_VOUCHER_FORM,
  });
  const { control } = form;
  const [discountType, value, maxDiscount] = useWatch({
    control,
    name: ['discountType', 'value', 'maxDiscount'],
  });
  const preview = discountPreview({ discountType, value, maxDiscount });
  const percent = discountType === 'PERCENT';

  const submit = (values: VoucherFormValues) => {
    if (create.isPending) return;
    // A name typed but not picked would make a code for everyone.
    if (!client && clientText.trim()) {
      setClientProblem('Pick the client from the list, or clear this box.');
      document.getElementById('voucher-client')?.focus();
      return;
    }
    create.mutate(toCreateInput(values, client), { onSuccess: onCreated });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} noValidate className="min-w-0 space-y-4">
        <FormField
          control={control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={LABEL}>Code</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  onChange={event => field.onChange(event.target.value.toUpperCase())}
                  maxLength={20}
                  placeholder="PACKAGE10"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="font-mukta"
                />
              </FormControl>
              <FormDescription className={HINT}>
                3 to 20 letters and numbers. Clients can type it in any case.
              </FormDescription>
              <FormMessage className="font-mukta text-app-angry-500" />
            </FormItem>
          )}
        />

        <fieldset className="space-y-2">
          <legend className={LABEL}>Discount type</legend>
          <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
            {TYPES.map(type => (
              <label key={type.id} className={CHOICE}>
                <input
                  type="radio"
                  value={type.id}
                  {...form.register('discountType')}
                  className="h-4 w-4 accent-app-primary-800 outline-none"
                />
                {type.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2">
          <FormField
            control={control}
            name="value"
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel className={LABEL}>{percent ? 'Percent off' : 'Rupees off'}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={percent ? '20' : '100'}
                    className="font-mukta"
                  />
                </FormControl>
                <FormMessage className="font-mukta text-app-angry-500" />
              </FormItem>
            )}
          />
          {percent ? (
            <FormField
              control={control}
              name="maxDiscount"
              render={({ field }) => (
                <FormItem className="min-w-0">
                  <FormLabel className={LABEL}>Max discount in Rs (optional)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="No limit"
                      className="font-mukta"
                    />
                  </FormControl>
                  <FormMessage className="font-mukta text-app-angry-500" />
                </FormItem>
              )}
            />
          ) : null}
        </div>

        <div
          aria-live="polite"
          className="rounded-md bg-app-secondary px-3 py-2 font-mukta text-sm text-app-neutral-700"
        >
          {preview ? (
            <>
              Clients see: <b className="text-app-primary-800">{preview.text}</b>
              {preview.rupeesOnly ? (
                <span className="block text-xs">Works only for payments in Nepali rupees.</span>
              ) : null}
            </>
          ) : (
            'Enter the discount to see what clients will read.'
          )}
        </div>

        <FormField
          control={control}
          name="productTypes"
          render={({ field, fieldState }) => (
            <fieldset
              className="space-y-2"
              aria-describedby={fieldState.error ? 'voucher-products-problem' : undefined}
            >
              <legend className={LABEL}>Works on</legend>
              <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                {VOUCHER_PRODUCTS.map((type, i) => (
                  <label key={type} className={CHOICE}>
                    <input
                      ref={i === 0 ? field.ref : undefined}
                      type="checkbox"
                      checked={field.value.includes(type)}
                      onBlur={field.onBlur}
                      onChange={event =>
                        field.onChange(
                          VOUCHER_PRODUCTS.filter(t =>
                            t === type ? event.target.checked : field.value.includes(t),
                          ),
                        )
                      }
                      className="h-4 w-4 accent-app-primary-800 outline-none"
                    />
                    {PRODUCT_LABELS[type]}
                  </label>
                ))}
              </div>
              {fieldState.error ? (
                <p
                  id="voucher-products-problem"
                  className="font-mukta text-sm font-medium text-app-angry-500"
                >
                  {fieldState.error.message}
                </p>
              ) : null}
            </fieldset>
          )}
        />

        <FormField
          control={control}
          name="maxUses"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={LABEL}>Uses</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="10"
                  className="font-mukta"
                />
              </FormControl>
              <FormDescription className={HINT}>
                How many times it can be used in total. Each client can use it once.
              </FormDescription>
              <FormMessage className="font-mukta text-app-angry-500" />
            </FormItem>
          )}
        />

        <div className="space-y-2">
          <label htmlFor="voucher-client" className={LABEL}>
            Only for this client (optional)
          </label>
          <ClientPicker
            id="voucher-client"
            value={client}
            disabled={create.isPending}
            problem={clientProblem}
            onTyped={text => {
              setClientText(text);
              setClientProblem(null);
            }}
            onChange={picked => {
              setClient(picked);
              setClientProblem(null);
              // One client can use a code once, so one use is all it needs.
              if (picked) form.setValue('maxUses', '1', { shouldValidate: true });
            }}
          />
        </div>

        {create.isError ? (
          <p role="alert" className="font-mukta text-sm text-app-angry-500">
            {create.error.message || 'Could not create the voucher. Please try again.'}
          </p>
        ) : null}

        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={create.isPending}
            className="font-mukta"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={create.isPending}
            className="bg-app-primary-800 font-mukta text-white hover:bg-app-primary-700"
          >
            {create.isPending ? 'Creating...' : 'Create voucher'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
