import { useState } from 'react';
import { Printer, ReceiptText } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Button, Dialog, useToast } from '@/components/ui';
import { unduhKuitansiPdf } from '@/features/laporan/hooks/useKuitansi';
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
  const { showToast } = useToast();
  const [sedangUnduh, setSedangUnduh] = useState(false);

  const handleUnduhPdf = async () => {
    if (!info || sedangUnduh) {
      return;
    }
    setSedangUnduh(true);
    try {
      await unduhKuitansiPdf(info.noKuitansi);
      showToast({
        variant: 'success',
        title: 'Kuitansi PDF diunduh',
        description: `Dokumen Kuitansi_${info.noKuitansi}.pdf berhasil diunduh.`,
      });
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengunduh berkas PDF kuitansi.';
      showToast({ variant: 'danger', title: 'Gagal mengunduh PDF', description: pesan });
    } finally {
      setSedangUnduh(false);
    }
  };

  return (
    <Dialog
      open={Boolean(info)}
      onClose={onClose}
      title="Bukti Pembayaran Angsuran"
      description="Ringkasan resmi kuitansi pembayaran angsuran yang telah dicatat."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={sedangUnduh}>
            Tutup
          </Button>
          {info && (
            <Button
              variant="primary"
              loading={sedangUnduh}
              loadingText="Mengunduh…"
              onClick={() => void handleUnduhPdf()}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Unduh Kuitansi PDF</span>
            </Button>
          )}
        </>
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
