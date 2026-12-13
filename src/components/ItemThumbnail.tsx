import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';

interface ItemThumbnailProps {
  src?: string | null;
  alt: string;
  size?: 'sm' | 'md' | 'card';
  className?: string;
}

export function ItemThumbnail({
  src,
  alt,
  size = 'sm',
  className = '',
}: ItemThumbnailProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeClass =
    size === 'card'
      ? 'w-full aspect-[4/3] rounded-lg'
      : size === 'md'
        ? 'w-14 h-14 rounded-lg'
        : 'w-10 h-10 rounded-lg';

  const iconSize = size === 'card' ? 'w-8 h-8' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  if (!cleanSrc || failed) {
    return (
      <div
        className={`${sizeClass} bg-slate-100 border border-slate-200 text-slate-400 flex flex-col items-center justify-center shrink-0 ${className}`}
        aria-label={size === 'card' ? `No photo uploaded for ${alt}` : undefined}
        aria-hidden={size === 'card' ? undefined : true}
      >
        <Package className={iconSize} aria-hidden="true" />
        {size === 'card' && (
          <span className="mt-1.5 text-xs font-medium text-slate-500">No photo uploaded</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} object-cover border border-slate-200 bg-slate-50 shrink-0 ${className}`}
    />
  );
}
