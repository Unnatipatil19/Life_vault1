import { useMemo } from 'react';
import { SafeImage } from '../components/SafeImage.tsx';
import { formatIsoDate } from '../lib/format.ts';
import type { GalleryItem } from '../types.ts';

interface GalleryViewProps {
  items: GalleryItem[];
  searchQuery: string;
  onSelectMemory: (memoryId: string) => void;
  onNewMemory: () => void;
}

export function GalleryView({ items, searchQuery, onSelectMemory, onNewMemory }: GalleryViewProps) {
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.memoryTitle.toLowerCase().includes(q) ||
        item.memoryCategory.toLowerCase().includes(q) ||
        item.memoryLocation.toLowerCase().includes(q) ||
        item.alt.toLowerCase().includes(q),
    );
  }, [items, searchQuery]);

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-light-outline-variant dark:border-dark-outline-variant pb-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface">
            Media gallery
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
            Private photographs attached to your memories, delivered through owner-scoped signed access.
          </p>
        </div>
        <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          {items.length} {items.length === 1 ? 'photo' : 'photos'} · Private bucket
        </span>
      </section>

      {filtered.length === 0 ? (
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-10 text-center flex flex-col items-center gap-3">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {items.length === 0 ? 'No private photographs yet' : 'No photos match your search'}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            {items.length === 0
              ? 'Attach JPEG, PNG, or WebP photos when capturing a memory to see them organized here.'
              : 'Try searching by a different memory title, category, or location.'}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={onNewMemory}
              className="px-5 py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg"
            >
              Add memory with photo
            </button>
          )}
        </section>
      ) : (
        <section aria-label="Memory media items" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          {filtered.map((item) => (
            <button
              key={item.mediaId}
              type="button"
              onClick={() => onSelectMemory(item.memoryId)}
              className="text-left group bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden shadow-sm flex flex-col transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <SafeImage
                src={item.url}
                alt={item.alt}
                className="w-full h-56 object-cover"
                fallbackLabel={item.memoryTitle}
              />
              <div className="p-4 flex flex-col gap-1 w-full">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {item.memoryTitle}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {formatIsoDate(item.memoryEventDate)} · {item.memoryCategory}
                </span>
              </div>
            </button>
          ))}
        </section>
      )}
    </main>
  );
}
