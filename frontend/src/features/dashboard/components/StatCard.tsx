import type { ReactNode } from 'react';
import { Card } from '@/components/ui';
import { cn } from '@/lib/cn';

export type StatCardTone = 'brand' | 'accent' | 'success' | 'info' | 'warning' | 'danger';

export interface StatCardProps {
  label: string;
  value: string;
  meta: string;
  icon: ReactNode;
  tone?: StatCardTone;
  /** Menandai angka kunci dengan aksen emas tipis di sisi atas (dipakai hemat). */
  highlight?: boolean;
  numeric?: boolean;
}

const TONE_ICON_CLASSES: Record<StatCardTone, string> = {
  brand: 'border-brand/15 bg-brand-tint text-brand',
  accent: 'border-accent/40 bg-accent-tint text-accent-ink',
  success: 'border-status-success-border bg-status-success-bg text-status-success',
  info: 'border-status-info-border bg-status-info-bg text-status-info',
  warning: 'border-status-warning-border bg-status-warning-bg text-status-warning',
  danger: 'border-status-danger-border bg-status-danger-bg text-status-danger',
};

export function StatCard({
  label,
  value,
  meta,
  icon,
  tone,
  highlight = false,
  numeric = false,
}: StatCardProps) {
  const toneEfektif: StatCardTone = tone ?? (highlight ? 'accent' : 'brand');

  return (
    <Card
      className={cn(
        'flex h-full flex-col justify-between gap-3 p-5',
        highlight && 'border-t-[3px] border-t-accent',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-ink-secondary">{label}</p>
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border',
            TONE_ICON_CLASSES[toneEfektif],
          )}
        >
          {icon}
        </span>
      </div>

      <p
        className={cn(
          'text-xl font-bold leading-tight tracking-tight text-ink sm:text-2xl',
          numeric && 'uang-tabular',
        )}
        title={value}
      >
        {value}
      </p>

      <p className="text-xs leading-relaxed text-ink-muted">{meta}</p>
    </Card>
  );
}
