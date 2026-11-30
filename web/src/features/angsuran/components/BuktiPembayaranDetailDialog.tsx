import { ReceiptText } from 'lucide-react';
import { Button, Dialog } from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';

export interface BuktiPembayaranInfo {
  noKuitansi: string;
  tanggalBayar: string;
  anggotaLabel: string;
  kontrakLabel: string;
  angsuranLabel: string;
  metodeLabel: string;
  nominalBayar: string;
  potonganMargin: string;
  nomorReferensi?: string | null;
}

export interface BuktiPembayaranDetailDialogProps {
  info: BuktiPembayaranInfo | null;
  onClose: () => void;
}

export function BuktiPembayaranDetailDialog({ info, onClose }: BuktiPembayaranDetailDialogProps) {
  return (
    <Dialog
      open={Boolean(info)}
      onClose={onClose}
      title="Bukti Pembayaran Angsuran"
      description="Ringkasan kuitansi pembayaran angsuran yang telah dicatat. Unduhan PDF kuitansi tersedia pada modul Kuitansi (Tahap 14A)."
      footer={
        <Button variant="primary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      {info ? (
        <div className="space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-brand-tint text-brand">
            <ReceiptText className="h-6 w-6" aria-hidden="true" />
          </div>
          <dl className="divide-y divide-border rounded-md border border-border bg-surface-subtle px-4 text-sm">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">No. Kuitansi</dt>
              <dd className="font-semibold text-ink">{info.noKuitansi}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Tanggal Bayar</dt>
              <dd className="font-medium text-ink">
                {formatTanggal(info.tanggalBayar, { denganWaktu: true })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Anggota</dt>
              <dd className="font-medium text-ink">{info.anggotaLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Kontrak &amp; Akad</dt>
              <dd className="font-medium text-ink">{info.kontrakLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Angsuran</dt>
              <dd className="font-medium text-ink">{info.angsuranLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Metode Bayar</dt>
              <dd className="font-medium text-ink">
                {info.metodeLabel}
                {info.nomorReferensi ? ` (${info.nomorReferensi})` : ''}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-ink-muted">Jumlah Dibayar</dt>
              <dd className="uang-tabular font-bold text-brand">
                {formatRupiah(info.nominalBayar)}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
    </Dialog>
  );
}
