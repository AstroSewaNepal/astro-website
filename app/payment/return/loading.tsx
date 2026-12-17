import { Loader2 } from 'lucide-react';

/**
 * Shown the moment a buyer comes back from a gateway (paid or cancelled), while the server checks the session and
 * draws the page; before this the screen sat empty on the paper background for several seconds (boss,
 * 2026-12-17). Same look as the page's own "Verifying payment..." card.
 */
export default function PaymentReturnLoading() {
  return (
    <div
      role="status"
      className="mx-auto flex w-full max-w-[440px] flex-col items-center gap-3 py-12 text-center"
    >
      <Loader2 className="h-12 w-12 animate-spin text-primary" aria-hidden />
      <h1 className="font-raleway text-[24px] font-semibold text-primary">Loading...</h1>
      <p className="font-app text-[16px] text-[#4a4a4a]">Checking your payment, please wait.</p>
    </div>
  );
}
