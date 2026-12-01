'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import clsx from 'clsx';

/** Desktop top bar search: opens Astro Connect filtered by the name (its `q` filter, lib/astrologers/list.ts). */
export function ShellSearch({ className }: { className?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  return (
    <form
      role="search"
      onSubmit={e => {
        e.preventDefault();
        const q = query.trim();
        router.push(q ? `/astrologers?q=${encodeURIComponent(q)}` : '/astrologers');
      }}
      className={clsx(
        'h-11 w-full max-w-[420px] items-center gap-2.5 rounded-full border border-app-primary-100 bg-white/70 px-4',
        'transition-colors focus-within:border-primary/50 focus-within:bg-white',
        className,
      )}
    >
      <Search className="h-[18px] w-[18px] shrink-0 text-app-primary-500" aria-hidden />
      <input
        type="search"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Search astrologers"
        aria-label="Search astrologers"
        className="min-w-0 flex-1 bg-transparent font-app text-[15px] text-app-primary-900 outline-none placeholder:text-app-primary-500/80"
      />
    </form>
  );
}
