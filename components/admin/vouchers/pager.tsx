import { ChevronLeft, ChevronRight } from 'lucide-react';

/** "1 to 20 of 45" with previous / next; fits a 320 px phone. */
export function Pager({
  page,
  limit,
  total,
  disabled,
  onChange,
}: {
  page: number;
  limit: number;
  total: number;
  disabled: boolean;
  onChange: (page: number) => void;
}) {
  if (total === 0) return null;
  const pages = Math.max(1, Math.ceil(total / limit));
  const button =
    'flex h-10 w-10 items-center justify-center rounded text-app-neutral-700 hover:bg-app-neutral-200 disabled:pointer-events-none disabled:opacity-40';
  return (
    <div className="flex items-center justify-end gap-2 border-t border-app-neutral-300 px-4 py-1.5">
      <span className="font-mukta text-sm text-app-neutral-600">
        {page > pages
          ? `Page ${page} of ${pages}`
          : `${(page - 1) * limit + 1} to ${Math.min(page * limit, total)} of ${total}`}
      </span>
      <button
        type="button"
        aria-label="Previous page"
        disabled={disabled || page <= 1}
        onClick={() => onChange(Math.min(page - 1, pages))}
        className={button}
      >
        <ChevronLeft className="h-5 w-5" aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Next page"
        disabled={disabled || page >= pages}
        onClick={() => onChange(page + 1)}
        className={button}
      >
        <ChevronRight className="h-5 w-5" aria-hidden />
      </button>
    </div>
  );
}
