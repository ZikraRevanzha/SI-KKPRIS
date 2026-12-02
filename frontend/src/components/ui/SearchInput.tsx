import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface SearchInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  clearLabel?: string;
  className?: string;
}

/**
 * Input pencarian seragam ala STREAMLYTICS-AI dengan ikon Search di kiri dan tombol bersihkan opsional.
 */
export function SearchInput({
  id,
  value,
  onChange,
  placeholder = 'Cari data…',
  ariaLabel,
  clearLabel = 'Hapus kata kunci pencarian',
  className,
}: SearchInputProps) {
  return (
    <div className={cn('relative w-full', className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
        aria-hidden="true"
      />
      <input
        id={id}
        type="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        value={value}
        aria-label={ariaLabel}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn(
          'min-h-11 sm:min-h-10 w-full rounded-lg border border-border-input bg-surface py-2 pl-9 text-base sm:text-sm text-ink',
          value ? 'pr-9' : 'pr-3.5',
          'placeholder:text-ink-muted transition-colors duration-150 hover:border-ink focus-visible:border-brand',
          '[&::-webkit-search-cancel-button]:hidden',
        )}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={clearLabel}
          className="absolute top-1/2 right-1.5 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
