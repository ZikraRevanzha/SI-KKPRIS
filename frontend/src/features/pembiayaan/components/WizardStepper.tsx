import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

export type WizardStepNumber = 1 | 2 | 3;

interface StepDef {
  nomor: WizardStepNumber;
  label: string;
}

const DAFTAR_LANGKAH: readonly StepDef[] = [
  { nomor: 1, label: 'Pilih Akad' },
  { nomor: 2, label: 'Nominal & Tenor' },
  { nomor: 3, label: 'Agunan' },
];

interface WizardStepperProps {
  stepAktif: WizardStepNumber;
  onPilihStep: (step: WizardStepNumber) => void;
}

export function WizardStepper({ stepAktif, onPilihStep }: WizardStepperProps) {
  return (
    <nav aria-label="Tahapan pengajuan pembiayaan" className="w-full">
      <ol className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-2">
        {DAFTAR_LANGKAH.map((langkah, indeks) => {
          const sedangAktif = langkah.nomor === stepAktif;
          const sudahSelesai = langkah.nomor < stepAktif;

          return (
            <li
              key={langkah.nomor}
              className={cn('flex items-center', indeks < DAFTAR_LANGKAH.length - 1 && 'sm:flex-1')}
            >
              <button
                type="button"
                onClick={() => onPilihStep(langkah.nomor)}
                aria-current={sedangAktif ? 'step' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors duration-150',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                  sedangAktif
                    ? 'font-semibold text-ink'
                    : sudahSelesai
                      ? 'font-medium text-brand hover:bg-brand-tint/60'
                      : 'text-ink-muted hover:bg-surface-subtle hover:text-ink',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                    sedangAktif
                      ? 'border-brand bg-brand text-brand-ink'
                      : sudahSelesai
                        ? 'border-brand bg-brand-tint text-brand'
                        : 'border-border-strong bg-surface text-ink-muted',
                  )}
                >
                  {sudahSelesai ? <Check className="h-4 w-4" /> : langkah.nomor}
                </span>
                <span>{langkah.label}</span>
              </button>

              {indeks < DAFTAR_LANGKAH.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'mx-2 hidden h-px flex-1 sm:block',
                    sudahSelesai ? 'bg-brand' : 'bg-border-strong',
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
