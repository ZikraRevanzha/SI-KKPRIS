import { useState } from 'react';
import { Printer } from 'lucide-react';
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
import { unduhKuitansiPdf } from '@/features/laporan/hooks/useKuitansi';
import { formatRupiah, formatTanggal } from '@/lib/format';
import { useSimpananDetail } from '../hooks/useSimpanan';
import { JenisTransaksiBadge, StatusKunciSimpananBadge } from './SimpananBadges';

export interface DetailTransaksiDialogProps {
  transaksiId: number | null;
  onClose: () => void;
}

export function DetailTransaksiDialog({ transaksiId, onClose }: DetailTransaksiDialogProps) {
  const { showToast } = useToast();
  const detailQuery = useSimpananDetail(transaksiId);
  const showSkeleton = useDelayedLoading(detailQuery.isPending && !detailQuery.data);
  const [sedangUnduh, setSedangUnduh] = useState(false);
  const data = detailQuery.data;

  const handleUnduhPdf = async () => {
    if (!data || sedangUnduh) {
      return;
    }
    setSedangUnduh(true);
    try {
      await unduhKuitansiPdf(data.no_kuitansi);
      showToast({
        variant: 'success',
        title: 'Kuitansi PDF diunduh',
        description: `Dokumen Kuitansi_${data.no_kuitansi}.pdf berhasil diunduh.`,
      });
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengunduh kuitansi PDF.';
      showToast({ variant: 'danger', title: 'Gagal mengunduh PDF', description: pesan });
    } finally {
      setSedangUnduh(false);
    }
  };

  return (
    <Dialog
      open={transaksiId !== null}
      onClose={onClose}
      title="Detail Transaksi Simpanan"
      description={data ? `No. Kuitansi ${data.no_kuitansi}` : 'Rincian mutasi simpanan anggota.'}
      className="max-w-lg"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={sedangUnduh}>
            Tutup
          </Button>
          {data && (
            <Button
              type="button"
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
      {detailQuery.isError && !data ? (
        <ErrorState
          title="Gagal memuat detail transaksi"
          message={detailQuery.error.pesan}
          onRetry={() => void detailQuery.refetch()}
          isRetrying={detailQuery.isFetching}
        />
      ) : showSkeleton || (detailQuery.isPending && !data) ? (
        <SkeletonGroup label="Memuat detail transaksi…" className="space-y-3">
          {Array.from({ length: 6 }, (_, idx) => (
            <Skeleton key={idx} className="h-8 w-full" />
          ))}
        </SkeletonGroup>
      ) : data ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <JenisTransaksiBadge jenis={data.jenis_transaksi} />
            <StatusKunciSimpananBadge dapatDitarik={data.jenis_simpanan_dapat_ditarik} />
          </div>

          <dl className="divide-y divide-border rounded-lg border border-border bg-surface-subtle px-4">
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">No. Kuitansi</dt>
              <dd className="font-semibold text-ink">{data.no_kuitansi}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">Tanggal &amp; Waktu</dt>
              <dd className="font-medium text-ink">
                {formatTanggal(data.tanggal_transaksi, { denganWaktu: true, gaya: 'pendek' })}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">Anggota</dt>
              <dd className="text-right font-medium text-ink">
                {data.anggota_nama} ({data.anggota_no})
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">Jenis Simpanan</dt>
              <dd className="font-medium text-ink">
                {data.jenis_simpanan_nama} ({data.jenis_simpanan_kode})
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">Metode Pembayaran</dt>
              <dd className="font-medium text-ink">{data.metode_bayar_label}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">Jumlah Nominal</dt>
              <dd className="uang-tabular font-bold text-ink">{formatRupiah(data.nominal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">Saldo Sebelum</dt>
              <dd className="uang-tabular text-ink-secondary">{formatRupiah(data.saldo_sebelum)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">Saldo Sesudah</dt>
              <dd className="uang-tabular font-bold text-brand">{formatRupiah(data.saldo_sesudah)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">Dicatat Oleh</dt>
              <dd className="font-medium text-ink">{data.bendahara_nama}</dd>
            </div>
            <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-secondary">Keterangan</dt>
              <dd className="text-right text-ink">{data.keterangan || '-'}</dd>
            </div>
          </dl>
        </div>
      ) : null}
    </Dialog>
  );
}
