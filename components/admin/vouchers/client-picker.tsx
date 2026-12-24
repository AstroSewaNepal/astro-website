'use client';

import { useState } from 'react';
import { X } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { useClientSearch } from '@/hooks/use-vouchers-admin';
import { type VoucherClient, clientLabel } from '@/lib/vouchers-admin';

const contact = (c: VoucherClient) =>
  [c.fullName && c.email, c.phoneNumber].filter(Boolean).join(', ');

/** "Only for this client": search, pick one, or leave empty for a code everyone can use. */
export function ClientPicker({
  id,
  value,
  disabled,
  problem,
  onChange,
  onTyped,
}: {
  id: string;
  value: VoucherClient | null;
  disabled: boolean;
  problem: string | null;
  onChange: (client: VoucherClient | null) => void;
  onTyped: (text: string) => void;
}) {
  const [typed, setTyped] = useState('');
  const search = useClientSearch(typed);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border border-app-neutral-300 px-3 py-2">
        <div className="min-w-0 font-mukta text-sm">
          <p className="truncate text-app-neutral-800">{clientLabel(value)}</p>
          {contact(value) ? (
            <p className="truncate text-xs text-app-neutral-600">{contact(value)}</p>
          ) : null}
        </div>
        <button
          type="button"
          disabled={disabled}
          aria-label={`Remove ${clientLabel(value)}`}
          onClick={() => {
            setTyped('');
            onTyped('');
            onChange(null);
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-app-neutral-600 hover:bg-app-neutral-200"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    );
  }

  const found = search.current ? search.data : undefined;
  return (
    <div className="space-y-2">
      <Input
        id={id}
        type="search"
        value={typed}
        disabled={disabled}
        autoComplete="off"
        placeholder="Name, email or phone"
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? `${id}-status ${id}-problem` : `${id}-status`}
        onChange={event => {
          setTyped(event.target.value);
          onTyped(event.target.value);
        }}
        // Enter here must not create the voucher.
        onKeyDown={event => {
          if (event.key === 'Enter') event.preventDefault();
        }}
        className="font-mukta"
      />
      <p id={`${id}-status`} role="status" className="font-mukta text-xs text-app-neutral-600">
        {typed.trim().length < 2
          ? 'Leave empty for a code everyone can use.'
          : search.isError && search.current
            ? "We couldn't search the clients. Please try again."
            : !found
              ? 'Searching...'
              : found.length === 0
                ? 'No client found.'
                : 'Pick the client:'}
      </p>
      {problem ? (
        <p
          id={`${id}-problem`}
          role="alert"
          className="font-mukta text-sm font-medium text-app-angry-500"
        >
          {problem}
        </p>
      ) : null}
      {found?.length ? (
        <ul className="max-h-44 divide-y divide-app-neutral-300 overflow-y-auto rounded-md border border-app-neutral-300">
          {found.map(client => (
            <li key={client.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(client)}
                className="block w-full px-3 py-2 text-left font-mukta text-sm text-app-neutral-800 hover:bg-app-neutral-200"
              >
                <span className="block truncate">{clientLabel(client)}</span>
                {contact(client) ? (
                  <span className="block truncate text-xs text-app-neutral-600">
                    {contact(client)}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
