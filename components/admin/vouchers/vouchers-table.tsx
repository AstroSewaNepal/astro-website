'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { type AdminVoucher, PRODUCT_LABELS, clientLabel, voucherState } from '@/lib/vouchers-admin';
import { Pager } from './pager';
import { StatusPill } from './status-pill';

const COLUMNS = ['Code', 'Discount', 'Works on', 'Uses', 'Only for', 'Status', 'Actions'];
const SKELETON_ROWS = ['sk-1', 'sk-2', 'sk-3', 'sk-4', 'sk-5'];
const STATE_PILL = {
  active: { tone: 'good', label: 'Active' },
  usedUp: { tone: 'off', label: 'Fully used' },
  ended: { tone: 'off', label: 'Ended' },
} as const;
const CELL = 'font-mukta text-sm text-app-neutral-700';

export function VouchersTable({
  data,
  isLoading,
  isFetching,
  filtered,
  page,
  limit,
  total,
  onPageChange,
  onShowUses,
  onEnd,
}: {
  data: AdminVoucher[];
  isLoading: boolean;
  isFetching: boolean;
  /** A search or a status is chosen: "nothing found" instead of "nothing yet". */
  filtered: boolean;
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  onShowUses: (voucher: AdminVoucher) => void;
  onEnd: (voucher: AdminVoucher) => void;
}) {
  return (
    <div className={isFetching && !isLoading ? 'opacity-60 transition-opacity duration-150' : ''}>
      <Table>
        <TableHeader>
          <TableRow className="border-app-neutral-300">
            {COLUMNS.map(label => (
              <TableHead
                key={label}
                className="whitespace-nowrap font-mukta text-xs uppercase tracking-wide text-app-neutral-600"
              >
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading
            ? SKELETON_ROWS.map(rowId => (
                <TableRow key={rowId} className="border-app-neutral-300">
                  {COLUMNS.map(label => (
                    <TableCell key={label}>
                      <Skeleton className="h-4 w-full rounded" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : data.map(voucher => (
                <TableRow
                  key={voucher.id}
                  className="border-app-neutral-300 hover:bg-app-neutral-200/60"
                >
                  <TableCell>
                    <p className="font-mukta text-sm font-semibold text-app-primary-800">
                      {voucher.code}
                    </p>
                    {voucher.createdAt ? (
                      <p className="whitespace-nowrap font-mukta text-xs text-app-neutral-600">
                        {new Date(voucher.createdAt).toLocaleDateString('en-GB', {
                          dateStyle: 'medium',
                        })}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className={`${CELL} min-w-[130px]`}>{voucher.label}</TableCell>
                  <TableCell className={CELL}>
                    {voucher.productTypes.map(type => PRODUCT_LABELS[type] ?? type).join(', ')}
                  </TableCell>
                  <TableCell className={`${CELL} whitespace-nowrap`}>
                    <p>
                      {voucher.used} of {voucher.maxUses} used
                    </p>
                    <p className="text-xs text-app-neutral-600">
                      {voucher.left} left
                      {voucher.held > 0 ? `, ${voucher.held} paying now` : ''}
                    </p>
                  </TableCell>
                  <TableCell className={CELL}>
                    {voucher.lockedTo ? (
                      <>
                        <p>{clientLabel(voucher.lockedTo)}</p>
                        {voucher.lockedTo.fullName && voucher.lockedTo.email ? (
                          <p className="text-xs text-app-neutral-600">{voucher.lockedTo.email}</p>
                        ) : null}
                      </>
                    ) : (
                      'Everyone'
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusPill {...STATE_PILL[voucherState(voucher)]} />
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onShowUses(voucher)}
                        aria-label={`Who used ${voucher.code}`}
                        className="h-8 font-mukta text-xs"
                      >
                        Who used it
                      </Button>
                      {voucher.status === 'ACTIVE' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onEnd(voucher)}
                          aria-label={`End ${voucher.code}`}
                          className="h-8 border-app-primary-400 font-mukta text-xs text-app-primary-800"
                        >
                          End
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}

          {!isLoading && data.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={COLUMNS.length}
                className="py-10 text-center font-mukta text-sm text-app-neutral-600"
              >
                {filtered ? 'No vouchers match this search.' : 'No vouchers yet.'}
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
      <Pager
        page={page}
        limit={limit}
        total={total}
        disabled={isFetching}
        onChange={onPageChange}
      />
    </div>
  );
}
