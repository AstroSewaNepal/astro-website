'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useEndVoucher } from '@/hooks/use-vouchers-admin';
import type { AdminVoucher } from '@/lib/vouchers-admin';

export function EndVoucherDialog({
  voucher,
  onClose,
}: {
  /** null = closed */
  voucher: AdminVoucher | null;
  onClose: () => void;
}) {
  const end = useEndVoucher();
  const close = () => {
    if (end.isPending) return;
    end.reset();
    onClose();
  };
  return (
    <Dialog open={voucher !== null} onOpenChange={open => !open && close()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-mukta text-app-neutral-800">
            End {voucher?.code}?
          </DialogTitle>
          <DialogDescription className="font-mukta text-app-neutral-600">
            Nobody can use this code from now on. Payments that have already started still go
            through with the discount. This can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>

        {end.isError ? (
          <p role="alert" className="font-mukta text-sm text-app-angry-500">
            {end.error.message}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={close}
            disabled={end.isPending}
            className="font-mukta"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (voucher && !end.isPending) end.mutate(voucher.id, { onSuccess: onClose });
            }}
            disabled={end.isPending}
            className="bg-app-primary-800 font-mukta text-white hover:bg-app-primary-700"
          >
            {end.isPending ? 'Ending...' : 'End code'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
