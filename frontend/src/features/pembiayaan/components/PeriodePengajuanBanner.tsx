import { Calendar } from 'lucide-react';
import { Badge } from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import type { ReferensiPengajuanResponse } from '../hooks/usePengajuanPembiayaan';

interface PeriodePengajuanBannerProps {
  referensi: ReferensiPengajuanResponse;
}

export function PeriodePengajuanBanner({ referensi }: PeriodePengajuanBannerProps) {
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-lg border border-dashed border-border-strong bg-surface p-4 sm:flex-row sm:items-start"
    >
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand"
      >
        <Calendar className="h-5 w-5" />
      </span>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-ink">
            Pengajuan dibuka tanggal 1–20 setiap bulan
          </p>
          {referensi.periode_buka ? (
            <Badge variant="success">
              Dibuka · Antrean #{referensi.no_antrean_berikutnya}
            </Badge>
          ) : (
            <Badge variant="warning">Ditutup Sementara</Badge>
          )}
        </div>

        <p className="text-sm text-ink-secondary">
          Tanggal sistem:{' '}
          <strong className="font-medium text-ink">
            {formatTanggal(referensi.tanggal_hari_ini)}
          </strong>
          . {referensi.pesan_periode}
        </p>

        <p className="text-xs text-ink-muted">
          Plafon di atas{' '}
          <strong className="uang-tabular font-semibold text-ink">
            {formatRupiah(referensi.batas_agunan)}
          </strong>{' '}
          wajib melampirkan dokumen agunan (BPKB atau Sertifikat) dengan ukuran maksimal 5 MB.
        </p>
      </div>
    </div>
  );
}
