import { useState } from 'react';
import { isSafeImageUrl } from '../lib/format.ts';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  icon?: string;
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-64 object-cover',
  fallbackLabel,
  icon = 'photo_camera',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || !isSafeImageUrl(src) || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-light-surface-container dark:bg-dark-surface-container-high flex flex-col items-center justify-center gap-2 text-light-on-surface-variant dark:text-dark-on-surface-variant p-4 text-center`}
      >
        <span className="material-symbols-outlined text-headline-md opacity-70" aria-hidden="true">
          {icon}
        </span>
        {fallbackLabel && <span className="font-label text-label-sm opacity-80">{fallbackLabel}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
