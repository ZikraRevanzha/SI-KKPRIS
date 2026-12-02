import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

export type WizardStepNumber = 1 | 2 | 3;

interface StepDef {
  nomor: WizardStepNumber;
  label: string;
  deskripsi: string;
}

const DAFTAR_LANGKAH: readonly StepDef[] = [
  { nomor: 1, label: 'Pilih Akad', deskripsi: 'Murabahah, Ijarah, atau Hawalah' },
  { nomor: 2, label: 'Nominal & Tenor', deskripsi: 'Simulasi margin flat' },
  { nomor: 3, label: 'Agunan', deskripsi: 'Wajib bila pokok > Rp 70 jt' },
];

interface WizardStepperProps {
  stepAktif: WizardStepNumber;
  onPilihStep: (step: WizardStepNumber) => void;
}

export function WizardStepper({ stepAktif, onPilihStep }: WizardStepperProps) {
  return (
    <nav
      aria-label="Tahapan pengajuan pembiayaan"
      className="w-full rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5"
    >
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
                  'inline-flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 sm:w-auto',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                  sedangAktif
                    ? 'bg-brand-tint/65 font-semibold text-ink'
                    : sudahSelesai
                      ? 'font-medium text-brand hover:bg-brand-tint/45'
                      : 'text-ink-muted hover:bg-surface-subtle hover:text-ink',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
                    sedangAktif
                      ? 'border-brand bg-brand text-brand-ink ring-2 ring-accent/50'
                      : sudahSelesai
                        ? 'border-brand bg-brand-tint text-brand'
                        : 'border-border-strong bg-surface text-ink-muted',
                  )}
                >
                  {sudahSelesai ? <Check className="h-4 w-4" /> : langkah.nomor}
                </span>
                <span className="min-w-0">
                  <span className="block truncate">{langkah.label}</span>
                  <span className="block truncate text-xs font-normal text-ink-muted">
                    {langkah.deskripsi}
                  </span>
                </span>
              </button>

              {indeks < DAFTAR_LANGKAH.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'mx-2 hidden h-0.5 flex-1 rounded-full sm:block',
                    sudahSelesai ? 'bg-brand' : 'bg-border-soft',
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
