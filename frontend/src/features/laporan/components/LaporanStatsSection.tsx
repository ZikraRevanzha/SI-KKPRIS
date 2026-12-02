import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react';
import { Card, Skeleton, SkeletonGroup, useDelayedLoading } from '@/components/ui';
import { StatCard } from '@/features/dashboard/components/StatCard';
import { formatRupiah } from '@/lib/format';
import type { LaporanKeuanganRingkasanData } from '../hooks/useLaporanKeuangan';

export interface LaporanStatsSectionProps {
  data?: LaporanKeuanganRingkasanData;
  isPending: boolean;
}

export function LaporanStatsSection({ data, isPending }: LaporanStatsSectionProps) {
  const showSkeleton = useDelayedLoading(isPending && !data);

  if (showSkeleton || (isPending && !data)) {
    return (
      <SkeletonGroup
        label="Memuat ringkasan arus kas…"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        {Array.from({ length: 3 }, (_, idx) => (
          <Card key={idx} className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-9 shrink-0" rounded="md" />
            </div>
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-3.5 w-32" />
          </Card>
        ))}
      </SkeletonGroup>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <StatCard
        label="Total Debit"
        value={formatRupiah(data.total_debit)}
        meta={`Arus kas masuk (${data.label_periode})`}
        icon={<ArrowDownLeft className="h-4 w-4" />}
        tone="success"
        numeric
      />
      <StatCard
        label="Total Kredit"
        value={formatRupiah(data.total_kredit)}
        meta={`Arus kas keluar & realisasi (${data.label_periode})`}
        icon={<ArrowUpRight className="h-4 w-4" />}
        tone="danger"
        numeric
      />
      <StatCard
        label="Saldo"
        value={formatRupiah(data.saldo_akhir)}
        meta={`SHU Bersih ${data.tahun_buku}: ${formatRupiah(data.neraca_shu.shu_bersih)}`}
        icon={<Wallet className="h-4 w-4" />}
        highlight
        numeric
      />
    </div>
  );
}
