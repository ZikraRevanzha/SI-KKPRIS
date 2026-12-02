import { useState } from 'react';
import { Printer, ReceiptText } from 'lucide-react';
import { ApiError } from '@/api/client';
import {
  Button,
  Dialog,
  ErrorState,
  Skeleton,
  SkeletonGroup,
  useDelayedLoading,
  useToast,
} from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import { unduhKuitansiPdf, useKuitansiDetail } from '../hooks/useKuitansi';

export interface CetakKuitansiDialogProps {
  noKuitansi: string | null;
  onClose: () => void;
}

export function CetakKuitansiDialog({ noKuitansi, onClose }: CetakKuitansiDialogProps) {
  const { showToast } = useToast();
  const detailQuery = useKuitansiDetail(noKuitansi);
  const showSkeleton = useDelayedLoading(detailQuery.isPending && !detailQuery.data);
  const [sedangUnduh, setSedangUnduh] = useState(false);

  const data = detailQuery.data;
  const judul =
    data?.tipe_kuitansi === 'ANGSURAN' ? 'Cetak Bukti Pembayaran' : 'Cetak Bukti Transaksi';

  const handleUnduhPdf = async () => {
    if (!noKuitansi || sedangUnduh) {
      return;
    }
    setSedangUnduh(true);
    try {
      await unduhKuitansiPdf(noKuitansi);
      showToast({
        variant: 'success',
        title: 'Kuitansi PDF diunduh',
        description: `Dokumen Kuitansi_${noKuitansi}.pdf berhasil diunduh.`,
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
      open={Boolean(noKuitansi)}
      onClose={onClose}
      title={judul}
      description={
        noKuitansi
          ? `Pratinjau resmi kuitansi nomor ${noKuitansi} sebelum diunduh dalam format PDF.`
          : 'Pratinjau resmi kuitansi digital.'
      }
      className="max-w-lg"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={sedangUnduh}>
            Tutup
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!data}
            loading={sedangUnduh}
            loadingText="Mengunduh…"
            onClick={() => void handleUnduhPdf()}
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Unduh PDF</span>
          </Button>
        </>
      }
    >
      {detailQuery.isError && !data ? (
        <ErrorState
          title="Gagal memuat pratinjau kuitansi"
          message={detailQuery.error.pesan}
          onRetry={() => void detailQuery.refetch()}
          isRetrying={detailQuery.isFetching}
        />
      ) : showSkeleton || (detailQuery.isPending && !data) ? (
        <SkeletonGroup label="Memuat pratinjau kuitansi…" className="space-y-3">
          {Array.from({ length: 6 }, (_, idx) => (
            <Skeleton key={idx} className="h-8 w-full" />
          ))}
        </SkeletonGroup>
      ) : data?.simpanan ? (
        <div className="space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-brand-tint text-brand">
            <ReceiptText className="h-6 w-6" aria-hidden="true" />
          </div>
          <dl className="divide-y divide-border rounded-md border border-border bg-surface-subtle px-4 text-sm">
            <RowDetail label="No. Kuitansi" value={data.simpanan.no_kuitansi} bold />
            <RowDetail
              label="Tanggal"
              value={formatTanggal(data.simpanan.tanggal_transaksi, { denganWaktu: true, gaya: 'pendek' })}
            />
            <RowDetail
              label="Anggota"
              value={`${data.simpanan.anggota_nama} (${data.simpanan.anggota_no})`}
            />
            <RowDetail
              label="Jenis Simpanan"
              value={`${data.simpanan.jenis_simpanan_nama} (${data.simpanan.jenis_simpanan_kode})`}
            />
            <RowDetail
              label="Transaksi & Metode"
              value={`${data.simpanan.jenis_transaksi_label} • ${data.simpanan.metode_bayar_label}`}
            />
            <RowDetail label="Nominal" value={formatRupiah(data.simpanan.nominal)} tabular bold />
            <RowDetail label="Saldo Sebelum" value={formatRupiah(data.simpanan.saldo_sebelum)} tabular />
            <RowDetail
              label="Saldo Sesudah"
              value={formatRupiah(data.simpanan.saldo_sesudah)}
              tabular
              brand
            />
            <RowDetail label="Dicatat Oleh" value={data.simpanan.bendahara_nama} />
          </dl>
        </div>
      ) : data?.angsuran ? (
        <div className="space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-brand-tint text-brand">
            <ReceiptText className="h-6 w-6" aria-hidden="true" />
          </div>
          <dl className="divide-y divide-border rounded-md border border-border bg-surface-subtle px-4 text-sm">
            <RowDetail label="No. Kuitansi" value={data.angsuran.no_kuitansi} bold />
            <RowDetail
              label="Tanggal Bayar"
              value={formatTanggal(data.angsuran.tanggal_bayar, { denganWaktu: true, gaya: 'pendek' })}
            />
            <RowDetail
              label="Anggota"
              value={`${data.angsuran.anggota_nama} (${data.angsuran.anggota_no})`}
            />
            <RowDetail
              label="Kontrak & Akad"
              value={`${data.angsuran.no_pembiayaan} — ${data.angsuran.jenis_akad_label}`}
            />
            <RowDetail
              label="Angsuran"
              value={`Bulan ke-${data.angsuran.angsuran_ke} dari ${data.angsuran.tenor_bulan}`}
            />
            <RowDetail
              label="Metode & Referensi"
              value={`${data.angsuran.metode_bayar_label} (${data.angsuran.nomor_referensi})`}
            />
            <RowDetail
              label="Jumlah Dibayar"
              value={formatRupiah(data.angsuran.nominal_bayar)}
              tabular
              brand
            />
            <RowDetail label="Dicatat Oleh" value={data.angsuran.bendahara_nama} />
          </dl>
        </div>
      ) : null}
    </Dialog>
  );
}

function RowDetail({
  label,
  value,
  tabular = false,
  bold = false,
  brand = false,
}: {
  label: string;
  value: string;
  tabular?: boolean;
  bold?: boolean;
  brand?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-ink-muted">{label}</dt>
      <dd
        className={[
          'text-right',
          tabular ? 'uang-tabular' : '',
          brand ? 'font-bold text-brand' : bold ? 'font-semibold text-ink' : 'font-medium text-ink',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {value}
      </dd>
    </div>
  );
}
