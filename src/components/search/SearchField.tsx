'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/Field';

/** Search box on the results page — keeps the query in the URL. */
export function SearchField({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const router = useRouter();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        router.push(`/search?q=${encodeURIComponent(query.trim())}`);
      }}
      className="flex flex-wrap items-center gap-3"
      role="search"
    >
      <SearchInput
        label="Search the platform"
        placeholder="Name, specialty, journal, track…"
        value={query}
        autoFocus
        onChange={(event) => setQuery(event.target.value)}
        wrapperClassName="min-w-[16rem] flex-1"
      />
      <Button type="submit">Search</Button>
    </form>
  );
}
