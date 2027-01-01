import { useState } from 'react';
import { Film } from 'lucide-react';
import { DEFAULT_LOGO_ASSET } from '../types';

export function AndroidIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M17.523 15.341a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Zm-11.046 0a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Zm11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152L17.136 8.95C15.596 8.248 13.857 7.856 12 7.856c-1.857 0-3.596.392-5.136 1.094L4.84 5.446a.416.416 0 0 0-.567-.152.416.416 0 0 0-.152.567l1.997 3.46C2.688 11.186.344 14.658 0 18.76h24c-.344-4.102-2.688-7.574-6.118-9.439Z"
        fill="#3DDC84"
      />
    </svg>
  );
}

export function WindowsIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 3.5h9.2v8.2H2V3.5Z" fill="#38BDF8" />
      <path d="M12.3 3.5H22v8.2h-9.7V3.5Z" fill="#38BDF8" />
      <path d="M2 12.8h9.2V21H2v-8.2Z" fill="#38BDF8" />
      <path d="M12.3 12.8H22V21h-9.7v-8.2Z" fill="#38BDF8" />
    </svg>
  );
}

interface AppLogoProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  sizeClass?: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
}

/**
 * Displays the official CineVerse Movies logo inside a precision dark glass frame
 * with strict aspect-ratio preservation (object-contain, never cropped or distorted).
 */
export function AppLogo({
  src,
  fallbackSrc = DEFAULT_LOGO_ASSET,
  alt,
  sizeClass = 'w-10 h-10',
  className = '',
  loading = 'lazy',
  decoding = 'async',
}: AppLogoProps) {
  const [errored, setErrored] = useState(false);
  const [fallbackErrored, setFallbackErrored] = useState(false);

  const effectiveSrc = !errored && src ? src : fallbackSrc;

  if (fallbackErrored || (!src && !fallbackSrc)) {
    return (
      <div
        className={`${sizeClass} ${className} aspect-square rounded-xl bg-black/50 border border-white/12 flex items-center justify-center shrink-0`}
        aria-label={alt}
      >
        <Film className="w-1/2 h-1/2 text-slate-300" />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} ${className} aspect-square rounded-xl bg-[#050408]/92 border border-white/14 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-10px_rgba(0,0,0,0.85)] overflow-hidden flex items-center justify-center shrink-0 p-[4%]`}
    >
      <img
        src={effectiveSrc}
        alt={alt}
        loading={loading}
        decoding={decoding}
        referrerPolicy="no-referrer"
        onError={() => {
          if (!errored && src && src !== fallbackSrc) {
            setErrored(true);
          } else {
            setFallbackErrored(true);
          }
        }}
        className="w-full h-full object-contain select-none"
      />
    </div>
  );
}
