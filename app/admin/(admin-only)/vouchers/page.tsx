'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';

import { AdminSearch } from '@/components/admin/admin-search';
import { CreateVoucherDialog } from '@/components/admin/vouchers/create-voucher-dialog';
import { EndVoucherDialog } from '@/components/admin/vouchers/end-voucher-dialog';
import { RedemptionsDialog } from '@/components/admin/vouchers/redemptions-dialog';
import { VouchersTable } from '@/components/admin/vouchers/vouchers-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useVouchers } from '@/hooks/use-vouchers-admin';
import type { AdminVoucher, VoucherStatus } from '@/lib/vouchers-admin';

const LIMIT = 20;
const STATUS_TABS = ['ALL', 'ACTIVE', 'ENDED'] as const;
type StatusTab = (typeof STATUS_TABS)[number];
const TAB_LABELS: Record<StatusTab, string> = { ALL: 'All', ACTIVE: 'Active', ENDED: 'Ended' };

export default function VouchersPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [ending, setEnding] = useState<AdminVoucher | null>(null);
  const [showing, setShowing] = useState<AdminVoucher | null>(null);

  const statusParam = searchParams.get('status') as StatusTab | null;
  const tab = statusParam && STATUS_TABS.includes(statusParam) ? statusParam : 'ALL';
  const page = Math.max(1, Math.floor(Number(searchParams.get('page'))) || 1);
  const search = searchParams.get('search') ?? '';

  const { data, isPending, isFetching, isError, error, refetch } = useVouchers({
    page,
    limit: LIMIT,
    search,
    status: tab === 'ALL' ? undefined : (tab satisfies VoucherStatus),
  });

  function updateParams(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.push(`?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-mukta text-2xl font-semibold text-app-neutral-800">Vouchers</h1>
          <p className="mt-0.5 font-mukta text-sm text-app-neutral-600">
            Discount codes clients type before paying. The astrologer still earns from the full
            price.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="gap-2 bg-app-primary-800 font-mukta text-white hover:bg-app-primary-700"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New voucher
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Tabs value={tab} onValueChange={next => updateParams({ status: next, page: '1' })}>
          <TabsList>
            {STATUS_TABS.map(id => (
              <TabsTrigger key={id} value={id} className="font-mukta text-sm">
                {TAB_LABELS[id]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <AdminSearch
          key={search}
          initial={search}
          label="Search by code"
          onSearch={value => updateParams({ search: value, page: '1' })}
        />
      </div>

      <Card className="rounded-2xl border-app-neutral-300 shadow-sm">
        <CardContent className="p-0">
          {isError ? (
            <p
              role="alert"
              className="px-6 py-10 text-center font-mukta text-sm text-app-angry-500"
            >
              {error.message || 'Failed to load the vouchers.'}{' '}
              <button type="button" onClick={() => void refetch()} className="underline">
                Try again
              </button>
            </p>
          ) : (
            <VouchersTable
              data={data?.items ?? []}
              isLoading={isPending}
              isFetching={isFetching}
              filtered={!!search || tab !== 'ALL'}
              page={page}
              limit={LIMIT}
              total={data?.total ?? 0}
              onPageChange={next => updateParams({ page: String(next) })}
              onShowUses={setShowing}
              onEnd={setEnding}
            />
          )}
        </CardContent>
      </Card>

      <CreateVoucherDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <EndVoucherDialog voucher={ending} onClose={() => setEnding(null)} />
      <RedemptionsDialog voucher={showing} onClose={() => setShowing(null)} />
    </div>
  );
}
