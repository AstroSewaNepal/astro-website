'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function AdminSearch({
  initial,
  onSearch,
}: {
  initial: string;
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
        placeholder="Search by name or email"
        aria-label="Search by name or email"
        className="h-8 w-72 max-w-full font-mukta text-sm"
      />
      <Button type="submit" variant="outline" size="sm" className="h-8 font-mukta text-sm">
        Search
      </Button>
    </form>
  );
}
