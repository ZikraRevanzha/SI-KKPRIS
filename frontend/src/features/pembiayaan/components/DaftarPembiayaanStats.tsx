import { Banknote, CheckCircle2, Coins, Wallet } from 'lucide-react';
import { Card, ErrorState, Skeleton } from '@/components/ui';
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
          <Card key={idx} className="space-y-3 p-4 sm:p-5">
            <Skeleton className="h-4 w-28" />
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

  const kartu = [
    {
      label: 'Total Pembiayaan',
      nilai: formatRupiah(data.total_pembiayaan),
      keterangan: `${data.jumlah_kontrak_total} kontrak tercatat`,
      ikon: Banknote,
      aksen: false,
    },
    {
      label: 'Pembiayaan Aktif',
      nilai: formatRupiah(data.nominal_pembiayaan_aktif),
      keterangan: `${data.jumlah_pembiayaan_aktif} kontrak berjalan`,
      ikon: CheckCircle2,
      aksen: true,
    },
    {
      label: 'Total Angsuran',
      nilai: formatRupiah(data.total_angsuran_masuk),
      keterangan: `${data.jumlah_cicilan_masuk} kali pembayaran masuk`,
      ikon: Coins,
      aksen: false,
    },
    {
      label: 'Sisa Pembiayaan',
      nilai: formatRupiah(data.sisa_pembiayaan),
      keterangan:
        data.menunggu_tindakan_count > 0
          ? `${data.menunggu_tindakan_count} menunggu verifikasi/realisasi`
          : 'Tidak ada antrean tindakan',
      ikon: Wallet,
      aksen: false,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kartu.map((item) => {
        const Ikon = item.ikon;
        return (
          <Card key={item.label} className="flex items-start gap-3.5 p-4 sm:p-5">
            <div
              className={
                item.aksen
                  ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-accent-tint text-accent-ink'
                  : 'flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand'
              }
            >
              <Ikon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink-muted">{item.label}</p>
              <p className="uang-tabular mt-1 truncate text-lg font-semibold text-ink sm:text-xl">
                {item.nilai}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">{item.keterangan}</p>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
