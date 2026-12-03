import { useEffect } from 'react';
import { formatUtcDateOnly, formatUtcInstant, sealedDurationDays } from '../lib/format.ts';
import type { TimezoneOption, UnlockedCapsuleDetail } from '../types.ts';
import { SafeImage } from './SafeImage.tsx';

interface CapsuleModalProps {
  capsule: UnlockedCapsuleDetail | null;
  displayTimezone: TimezoneOption;
  onClose: () => void;
}

export function CapsuleModal({ capsule, displayTimezone, onClose }: CapsuleModalProps) {
  useEffect(() => {
    if (!capsule) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [capsule, onClose]);

  if (!capsule) return null;

  const sealedDays = sealedDurationDays(capsule.sealedAtUtc, capsule.unlockAtUtc);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="capsule-modal-title"
      className="fixed inset-0 z-50 bg-light-scrim/50 dark:bg-dark-scrim/70 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-lg flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-mono-sm text-success dark:text-emerald-300 tabular-nums">
              Unlocked {formatUtcInstant(capsule.unlockAtUtc, displayTimezone)}
            </span>
            <h3
              id="capsule-modal-title"
              className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface"
            >
              {capsule.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close capsule"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="p-5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
          <p className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface text-pretty whitespace-pre-line">
            {capsule.letter}
          </p>
          <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline tabular-nums">
            Written on {formatUtcDateOnly(capsule.sealedAtUtc, displayTimezone)} · Sealed for {sealedDays}{' '}
            {sealedDays === 1 ? 'day' : 'days'}
          </span>
        </div>

        {capsule.media.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {capsule.media.map((item) => (
              <div
                key={item.id}
                className="rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <SafeImage
                  src={item.url}
                  alt={item.alt}
                  className="w-full h-40 object-cover"
                  fallbackLabel={item.alt}
                />
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:opacity-90 transition-colors"
          >
            Close letter
          </button>
        </div>
      </div>
    </div>
  );
}
