import { Banknote, CheckCircle2, Coins, Wallet } from 'lucide-react';
import { Card, ErrorState, Skeleton } from '@/components/ui';
import { StatCard } from '@/features/dashboard/components/StatCard';
import { formatRupiah } from '@/lib/format';
import type { PembiayaanRingkasanResponse } from '../hooks/usePembiayaan';

export interface DaftarPembiayaanStatsProps {
  data: PembiayaanRingkasanResponse | undefined;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

export function DaftarPembiayaanStats({
  data,
  isPending,
  isError,
  errorMessage,
  onRetry,
}: DaftarPembiayaanStatsProps) {
  if (isPending) {
    return (
      <div
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-busy="true"
        aria-label="Memuat ringkasan pembiayaan"
      >
        {[0, 1, 2, 3].map((idx) => (
          <Card key={idx} className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-9 shrink-0" rounded="md" />
            </div>
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-3.5 w-32" />
          </Card>
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Gagal memuat ringkasan pembiayaan"
        message={errorMessage ?? 'Terjadi kesalahan saat mengambil statistik pembiayaan.'}
        onRetry={onRetry}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Total Pembiayaan"
        value={formatRupiah(data.total_pembiayaan)}
        meta={`${data.jumlah_kontrak_total} kontrak tercatat`}
        icon={<Banknote className="h-4 w-4" />}
        numeric
      />
      <StatCard
        label="Pembiayaan Aktif"
        value={formatRupiah(data.nominal_pembiayaan_aktif)}
        meta={`${data.jumlah_pembiayaan_aktif} kontrak berjalan`}
        icon={<CheckCircle2 className="h-4 w-4" />}
        highlight
        numeric
      />
      <StatCard
        label="Total Angsuran"
        value={formatRupiah(data.total_angsuran_masuk)}
        meta={`${data.jumlah_cicilan_masuk} kali pembayaran masuk`}
        icon={<Coins className="h-4 w-4" />}
        numeric
      />
      <StatCard
        label="Sisa Pembiayaan"
        value={formatRupiah(data.sisa_pembiayaan)}
        meta={
          data.menunggu_tindakan_count > 0
            ? `${data.menunggu_tindakan_count} menunggu verifikasi/realisasi`
            : 'Tidak ada antrean tindakan'
        }
        icon={<Wallet className="h-4 w-4" />}
        numeric
      />
    </div>
  );
}
