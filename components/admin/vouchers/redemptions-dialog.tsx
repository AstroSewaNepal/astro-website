'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { useVoucherRedemptions } from '@/hooks/use-vouchers-admin';
import { type AdminVoucher, type VoucherRedemption, clientLabel } from '@/lib/vouchers-admin';
import { priceLabel } from '@/lib/booking/packages';
import { Pager } from './pager';
import { StatusPill } from './status-pill';

const LIMIT = 10;
const COLUMNS = ['Client', 'Bought', 'Astrologer', 'Discount', 'Status', 'Date'];
const PRODUCT = { package: 'Package', plan: 'Subscription' };
const CELL = 'font-mukta text-sm text-app-neutral-700';

/** Everyone who used a code, with what they bought and from which astrologer. */
export function RedemptionsDialog({
  voucher,
  onClose,
}: {
  /** null = closed */
  voucher: AdminVoucher | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={voucher !== null} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="pr-8 font-mukta text-app-neutral-800">
            Who used {voucher?.code}
          </DialogTitle>
          <DialogDescription className="font-mukta text-app-neutral-600">
            {voucher ? `${voucher.label}. ${voucher.used} of ${voucher.maxUses} used.` : ''}
          </DialogDescription>
        </DialogHeader>
        {voucher ? <Redemptions key={voucher.id} voucherId={voucher.id} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function Redemptions({ voucherId }: { voucherId: string }) {
  const [page, setPage] = useState(1);
  const { data, isPending, isError, isFetching, refetch } = useVoucherRedemptions(
    voucherId,
    page,
    LIMIT,
  );
  if (isError) {
    return (
      <p role="alert" className="py-8 text-center font-mukta text-sm text-app-angry-500">
        We couldn&apos;t load this list.{' '}
        <button type="button" onClick={() => void refetch()} className="underline">
          Try again
        </button>
      </p>
    );
  }
  if (isPending) return <Skeleton className="h-40 w-full rounded" />;
  if (data.items.length === 0 && page === 1) {
    return (
      <p className="py-8 text-center font-mukta text-sm text-app-neutral-600">
        Nobody has used this code yet.
      </p>
    );
  }
  return (
    <div className={`min-w-0 ${isFetching ? 'opacity-60' : ''}`}>
      <Table>
        <TableHeader>
          <TableRow className="border-app-neutral-300">
            {COLUMNS.map(label => (
              <TableHead
                key={label}
                className="px-2 font-mukta text-xs uppercase tracking-wide text-app-neutral-600"
              >
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.items.map(row => (
            <TableRow key={row.id} className="border-app-neutral-300">
              <TableCell className={`${CELL} px-2`}>
                <p>{row.client ? clientLabel(row.client) : 'Deleted account'}</p>
                {row.client?.fullName && row.client.email ? (
                  <p className="text-xs text-app-neutral-600">{row.client.email}</p>
                ) : null}
              </TableCell>
              <TableCell className={`${CELL} px-2`}>
                {PRODUCT[row.productType] ?? row.productType}
              </TableCell>
              <TableCell className={`${CELL} px-2`}>
                {row.astrologer?.fullName ?? 'Not known'}
              </TableCell>
              <TableCell className={`${CELL} whitespace-nowrap px-2`}>
                <p>{priceLabel({ currency: row.currency, value: row.discountAmount })}</p>
                <p className="text-xs text-app-neutral-600">
                  {row.status === 'USED' ? 'Paid' : 'Price'}{' '}
                  {priceLabel({ currency: row.currency, value: row.finalAmount })}
                </p>
              </TableCell>
              <TableCell className="px-2">
                <StatusPill {...STATUS_PILL[row.status]} />
              </TableCell>
              <TableCell className={`${CELL} whitespace-nowrap px-2`}>
                {row.date
                  ? new Date(row.date).toLocaleString('en-GB', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })
                  : ''}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Pager
        page={page}
        limit={LIMIT}
        total={data.total}
        disabled={isFetching}
        onChange={setPage}
      />
    </div>
  );
}

const STATUS_PILL: Record<
  VoucherRedemption['status'],
  { tone: 'good' | 'waiting' | 'off'; label: string }
> = {
  USED: { tone: 'good', label: 'Used' },
  HELD: { tone: 'waiting', label: 'Paying now' },
  RELEASED: { tone: 'off', label: 'Not paid' },
};
