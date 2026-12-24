'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function AdminSearch({
  initial,
  label = 'Search by name or email',
  onSearch,
}: {
  initial: string;
  label?: string;
  onSearch: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        onSearch(value.trim());
      }}
      className="flex items-center gap-2"
    >
      <Input
        type="search"
        value={value}
        onChange={e => setValue(e.target.value)}
        placeholder={label}
        aria-label={label}
        className="h-8 w-72 max-w-full font-mukta text-sm"
      />
      <Button type="submit" variant="outline" size="sm" className="h-8 font-mukta text-sm">
        Search
      </Button>
    </form>
  );
}
