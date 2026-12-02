import { forwardRef, useState, type ChangeEvent, type FocusEvent, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { formatNilaiInputRupiah, olahInputRupiah } from '@/lib/format';

export interface CurrencyInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'onChange'> {
  /** String desimal standar API (mis. "1500000.00") atau "" bila kosong. */
  value: string;
  /** Mengirimkan string desimal standar API (mis. "1500000.00") atau "" bila kosong. */
  onChange: (decimalValue: string) => void;
  hasError?: boolean;
}

/**
 * Komponen input nominal Rupiah berpresisi string (AGENTS.md 4.E):
 * - Menggunakan type="text" + inputMode="decimal" (bukan type="number").
 * - Memformat pemisah ribuan saat mengetik dan selalu mengirim string desimal ("1500000.00").
 * - Nol penggunaan parseFloat, Number(), atau aritmetika uang di browser.
 */
export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(
  function CurrencyInput(
    { value, onChange, onBlur, hasError = false, disabled, className, placeholder = '0', ...props },
    ref,
  ) {
    const [rawDraft, setRawDraft] = useState<string | null>(null);
    const nilaiTampil = rawDraft !== null ? rawDraft : formatNilaiInputRupiah(value);

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      const { tampilan, desimal } = olahInputRupiah(event.target.value);
      setRawDraft(tampilan);
      onChange(desimal);
    };

    const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
      setRawDraft(null);
      onBlur?.(event);
    };

    return (
      <div
        className={cn(
          'flex min-h-11 sm:min-h-10 w-full items-center rounded-lg border bg-surface transition-colors duration-150',
          'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand',
          disabled && 'cursor-not-allowed bg-surface-subtle text-ink-muted',
          hasError
            ? 'border-status-danger focus-within:outline-status-danger'
            : 'border-border-input hover:border-ink focus-within:border-brand',
          className,
        )}
      >
        <span
          aria-hidden="true"
          className="select-none border-r border-border px-3 py-2 text-sm font-medium text-ink-secondary"
        >
          Rp
        </span>
        <input
          ref={ref}
          type="text"
          inputMode="decimal"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          disabled={disabled}
          value={nilaiTampil}
          placeholder={placeholder}
          aria-invalid={hasError ? 'true' : 'false'}
          onChange={handleChange}
          onBlur={handleBlur}
          className={cn(
            'uang-tabular min-h-11 w-full bg-transparent px-3 py-2 text-right text-base text-ink',
            'placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed disabled:text-ink-muted',
          )}
          {...props}
        />
      </div>
    );
  },
);
