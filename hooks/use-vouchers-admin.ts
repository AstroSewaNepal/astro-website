'use client';

import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useBackendClient } from '@/hooks/use-backend-client';
import {
  type AdminVoucher,
  type CreateVoucherInput,
  type VoucherClient,
  type VoucherRedemption,
  type VoucherStatus,
  adminPage,
  vouchersPath,
} from '@/lib/vouchers-admin';

const KEY = 'admin-vouchers';
const SEARCH_DELAY_MS = 350;
const MIN_SEARCH_LENGTH = 2;

export function useVouchers(q: {
  page: number;
  limit: number;
  search: string;
  status?: VoucherStatus;
}) {
  const backend = useBackendClient();
  return useQuery({
    queryKey: [KEY, 'list', q.page, q.limit, q.search, q.status ?? ''],
    queryFn: async () => adminPage(await backend.request<AdminVoucher[]>('GET', vouchersPath(q))),
    placeholderData: keepPreviousData,
  });
}

export function useCreateVoucher() {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateVoucherInput) => backend.post('/vouchers/admin', input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useEndVoucher() {
  const backend = useBackendClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => backend.patch(`/vouchers/admin/${encodeURIComponent(id)}/end`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });
}

export function useVoucherRedemptions(id: string, page: number, limit: number) {
  const backend = useBackendClient();
  return useQuery({
    queryKey: [KEY, 'redemptions', id, page, limit],
    queryFn: async () =>
      adminPage(
        await backend.request<VoucherRedemption[]>(
          'GET',
          `/vouchers/admin/${encodeURIComponent(id)}/redemptions?page=${page}&limit=${limit}`,
        ),
      ),
    placeholderData: keepPreviousData,
  });
}

/** Clients to lock a code to, searched as the admin types. */
export function useClientSearch(typed: string) {
  const backend = useBackendClient();
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [typed]);
  const ready = search.length >= MIN_SEARCH_LENGTH;
  const query = useQuery({
    queryKey: [KEY, 'clients', search],
    queryFn: async () =>
      (await backend.get<VoucherClient[] | null>(
        `/vouchers/admin/clients?search=${encodeURIComponent(search)}`,
      )) ?? [],
    enabled: ready,
  });
  return {
    ...query,
    /** The list belongs to what is in the box right now. */
    current: ready && search === typed.trim(),
  };
}
