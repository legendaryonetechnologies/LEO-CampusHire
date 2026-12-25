import { useState } from 'react';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  inverted?: boolean;
}

export function BrandLogo({ className, compact = false, inverted = false }: BrandLogoProps) {
  const [src, setSrc] = useState('/logo.png');
  const [failed, setFailed] = useState(false);

  const handleError = () => {
    if (src === '/logo.png') {
      setSrc('https://www.legendaryone.in/logo.png');
    } else {
      setFailed(true);
    }
  };

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      {!failed ? (
        <img
          src={src}
          alt="Legendary One logo"
          onError={handleError}
          className={cn(
            'h-8 w-8 rounded-lg object-contain bg-white/95 p-0.5 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700',
            compact && 'h-8 w-8'
          )}
        />
      ) : (
        <div
          aria-label="Legendary One"
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-royal-600 text-xs font-extrabold text-white shadow-sm"
        >
          LO
        </div>
      )}
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span
            className={cn(
              'font-display text-sm font-extrabold tracking-tight',
              inverted ? 'text-white' : 'text-royal-900 dark:text-white'
            )}
          >
            LEO <span className="text-teal-600 dark:text-teal-400">CampusHire</span>
          </span>
          <span
            className={cn(
              'text-[10px] font-medium tracking-wide',
              inverted ? 'text-blue-200' : 'text-slate-500 dark:text-slate-400'
            )}
          >
            Placement & Drive OS
          </span>
        </div>
      )}
    </div>
  );
}
