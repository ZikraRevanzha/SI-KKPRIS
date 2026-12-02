import { ArrowRight, GraduationCap, Info, RefreshCw, ShoppingBag } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { JenisAkadKartuItem } from '../hooks/usePengajuanPembiayaan';

function ikonAkad(nama: JenisAkadKartuItem['nama']) {
  switch (nama) {
    case 'MURABAHAH':
      return ShoppingBag;
    case 'IJARAH':
      return GraduationCap;
    case 'HAWALAH':
      return RefreshCw;
  }
}

interface StepPilihAkadProps {
  daftarAkad: readonly JenisAkadKartuItem[];
  selectedAkadId: number;
  errorMessage?: string;
  onSelectAkad: (akadId: number) => void;
  onLanjut: () => void;
}

export function StepPilihAkad({
  daftarAkad,
  selectedAkadId,
  errorMessage,
  onSelectAkad,
  onLanjut,
}: StepPilihAkadProps) {
  return (
    <div className="space-y-5">
      <fieldset className="space-y-3" aria-invalid={errorMessage ? 'true' : 'false'}>
        <legend className="sr-only">Pilih Skema Akad Syariah</legend>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {daftarAkad.map((akad) => {
            const terpilih = selectedAkadId === akad.id;
            const Icon = ikonAkad(akad.nama);

            return (
              <label
                key={akad.id}
                className={cn(
                  'kkpris-radio-card flex cursor-pointer flex-col justify-between rounded-lg p-5',
                  terpilih && 'kkpris-radio-card-selected',
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface-subtle px-4 py-5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-11 w-11 items-center justify-center rounded-md',
                        terpilih ? 'bg-brand text-brand-ink' : 'bg-brand-tint text-brand',
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-right text-xs font-medium text-ink-secondary">
                      {akad.tag}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-ink">{akad.judul}</h2>
                      {terpilih && <Badge variant="accent">Dipilih</Badge>}
                    </div>
                    <p className="text-sm text-ink-secondary">{akad.deskripsi}</p>
                  </div>

                  {/* PENDING PND-02: perlakuan Hawalah belum dikonfirmasi koperasi */}
                  {akad.kode_pending && akad.catatan_pending && (
                    <div className="flex items-start gap-2 rounded-md border border-status-warning-border bg-status-warning-bg px-3 py-2 text-xs text-status-warning">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        <strong>{akad.kode_pending}:</strong> {akad.catatan_pending}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-dashed border-border pt-3">
                  <span className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-ink">
                    <input
                      type="radio"
                      name="jenis_akad_id"
                      value={akad.id}
                      checked={terpilih}
                      onChange={() => onSelectAkad(akad.id)}
                      className="kkpris-radio-input h-5 w-5 cursor-pointer"
                    />
                    <span>Pilih {akad.judul}</span>
                  </span>
                  <span className="text-xs font-medium text-ink-muted">
                    Maks. {akad.tenor_maks_bulan} bln · Flat
                  </span>
                </div>
              </label>
            );
          })}
        </div>

        {errorMessage && (
          <p role="alert" className="text-sm font-medium text-status-danger">
            {errorMessage}
          </p>
        )}
      </fieldset>

      <div className="flex justify-end">
        <Button type="button" onClick={onLanjut} className="w-full sm:w-auto">
          <span>Lanjut</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
