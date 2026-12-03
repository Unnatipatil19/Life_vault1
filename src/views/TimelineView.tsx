import { useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage.tsx';
import { formatIsoDate } from '../lib/format.ts';
import type { Memory } from '../types.ts';

interface TimelineViewProps {
  memories: Memory[];
  searchQuery: string;
  onSelectMemory: (memoryId: string) => void;
  onNewMemory: () => void;
}

const TIMELINE_CATEGORIES = ['All', 'Milestones', 'Family', 'Travel', 'Career', 'Uncategorized'] as const;

export function TimelineView({ memories, searchQuery, onSelectMemory, onNewMemory }: TimelineViewProps) {
  const [category, setCategory] = useState<string>('All');
  const [yearFilter, setYearFilter] = useState<string>('all');

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    let hasUndated = false;
    for (const m of memories) {
      if (m.eventDate) {
        years.add(m.eventDate.slice(0, 4));
      } else {
        hasUndated = true;
      }
    }
    return {
      years: Array.from(years).sort((a, b) => b.localeCompare(a)),
      hasUndated,
    };
  }, [memories]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memories.filter((m) => {
      const okCat = category === 'All' || m.category === category;
      const year = m.eventDate ? m.eventDate.slice(0, 4) : 'undated';
      const okYear = yearFilter === 'all' || year === yearFilter;
      const okQ =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.story.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q);
      return okCat && okYear && okQ;
    });
  }, [memories, category, yearFilter, searchQuery]);

  const groups = useMemo(() => {
    const map = new Map<string, Memory[]>();
    for (const m of filtered) {
      const key = m.eventDate ? m.eventDate.slice(0, 4) : 'Undated';
      const arr = map.get(key) ?? [];
      arr.push(m);
      map.set(key, arr);
    }
    const keys = Array.from(map.keys()).sort((a, b) => {
      if (a === 'Undated') return 1;
      if (b === 'Undated') return -1;
      return b.localeCompare(a);
    });
    return keys.map((key) => ({ year: key, items: map.get(key)! }));
  }, [filtered]);

  const spanText = useMemo(() => {
    if (availableYears.years.length === 0) return `${memories.length} memories`;
    const minY = availableYears.years[availableYears.years.length - 1];
    const maxY = availableYears.years[0];
    return minY === maxY
      ? `${memories.length} ${memories.length === 1 ? 'memory' : 'memories'} · ${maxY}`
      : `${memories.length} memories · ${minY}–${maxY}`;
  }, [memories.length, availableYears.years]);

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {/* Page Header & Filter Bar */}
      <section className="flex flex-col gap-6 border-b border-light-outline-variant dark:border-dark-outline-variant pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface">
              Timeline
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
              Your private memories ordered chronologically by event date, with undated entries grouped separately.
            </p>
          </div>
          <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {spanText}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter timeline by category">
            {TIMELINE_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <label
              htmlFor="year-select"
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Year
            </label>
            <select
              id="year-select"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-sm focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus:outline-none"
            >
              <option value="all">All years</option>
              {availableYears.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
              {availableYears.hasUndated && <option value="undated">Undated</option>}
            </select>
          </div>
        </div>
      </section>

      {/* Chronological Groups */}
      {groups.length === 0 ? (
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-3">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {memories.length === 0 ? 'No memories recorded yet' : 'No memories match these filters'}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            {memories.length === 0
              ? 'Capture your first dated milestone, trip, or reflection to build your personal timeline.'
              : 'Clear your category, year, or search filter to view the rest of your archive.'}
          </p>
          {memories.length === 0 ? (
            <button
              type="button"
              onClick={onNewMemory}
              className="px-5 py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg"
            >
              Capture first memory
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setYearFilter('all');
              }}
              className="px-5 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm"
            >
              Reset filters
            </button>
          )}
        </section>
      ) : (
        groups.map((group) => (
          <section key={group.year} aria-labelledby={`year-${group.year}`} className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <h2
                id={`year-${group.year}`}
                className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums"
              >
                {group.year}
              </h2>
              <span className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm tabular-nums">
                {group.items.length} {group.items.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {group.items.map((memory) => {
                const cover = memory.media[0];
                return (
                  <button
                    key={memory.id}
                    type="button"
                    onClick={() => onSelectMemory(memory.id)}
                    className="text-left h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden shadow-sm flex flex-col transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    {cover && (
                      <SafeImage
                        src={cover.url}
                        alt={cover.alt}
                        className="w-full h-56 object-cover"
                        fallbackLabel={memory.title}
                      />
                    )}
                    <div className="p-6 flex flex-col gap-3 flex-1 w-full">
                      <header className="flex flex-wrap items-center justify-between gap-2 w-full">
                        <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatIsoDate(memory.eventDate)}
                          {memory.location ? ` · ${memory.location}` : ''}
                        </span>
                        <span className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm">
                          {memory.category}
                        </span>
                      </header>
                      <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                        {memory.title}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty line-clamp-3">
                        {memory.story || 'Open memory to view details.'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}
    </main>
  );
}
