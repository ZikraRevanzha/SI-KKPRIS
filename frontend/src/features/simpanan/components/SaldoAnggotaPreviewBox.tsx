import { AlertTriangle, Lock, Wallet } from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { formatRupiah } from '@/lib/format';
import type { JenisSimpananDetailItem, SaldoAnggotaSimpananData } from '../hooks/useSimpanan';

export interface SaldoAnggotaPreviewBoxProps {
  saldoData?: SaldoAnggotaSimpananData;
  isPending: boolean;
  jenisTerpilih?: JenisSimpananDetailItem;
  jenisTransaksi: 'SETOR' | 'TARIK';
}

export function SaldoAnggotaPreviewBox({
  saldoData,
  isPending,
  jenisTerpilih,
  jenisTransaksi,
}: SaldoAnggotaPreviewBoxProps) {
  const adalahTarikTerkunci = Boolean(
    jenisTransaksi === 'TARIK' && jenisTerpilih && !jenisTerpilih.dapat_ditarik,
  );
  const rincianJenis = jenisTerpilih
    ? saldoData?.rincian_saldo.find((item) => item.id === jenisTerpilih.id)
    : undefined;

  return (
    <div className="space-y-2.5">
      {isPending && (
        <div className="rounded-md border border-border bg-surface-subtle p-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-2 h-5 w-32" />
        </div>
      )}

      {!isPending && saldoData && (
        <div className="rounded-md border border-border bg-surface-subtle px-3.5 py-2.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
              <Wallet className="h-4 w-4 text-brand" aria-hidden="true" />
              {rincianJenis ? `Saldo ${rincianJenis.nama}` : 'Total Simpanan Anggota'}
            </span>
            <span className="uang-tabular font-bold text-brand">
              {formatRupiah(rincianJenis ? rincianJenis.saldo : saldoData.total_keseluruhan)}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Terkunci: <span className="uang-tabular">{formatRupiah(saldoData.total_terkunci)}</span> ·
            Sukarela: <span className="uang-tabular">{formatRupiah(saldoData.total_sukarela)}</span>
          </p>
        </div>
      )}

      {adalahTarikTerkunci && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-status-warning-border bg-status-warning-bg px-3.5 py-2.5 text-xs font-medium text-status-warning"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Simpanan Pokok, Wajib, dan Khusus bersifat terkunci dan tidak dapat ditarik selama
            anggota aktif (BR-08). Penarikan hanya berlaku untuk Simpanan Hari Raya dan Simpanan
            Berencana.
          </span>
        </div>
      )}

      {jenisTransaksi === 'TARIK' && jenisTerpilih?.dapat_ditarik && (
        <div className="flex items-start gap-2.5 rounded-md border border-status-info-border bg-status-info-bg px-3.5 py-2 text-xs text-status-info">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Penarikan simpanan sukarela memerlukan konfirmasi sebelum dicatat dan tidak dapat
            melebihi saldo tersedia.
          </span>
        </div>
      )}
    </div>
  );
}
