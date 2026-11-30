import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react';
import { Card, CardBody, Skeleton, SkeletonGroup, useDelayedLoading } from '@/components/ui';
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
          <Card key={idx}>
            <CardBody className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-4 w-32" />
            </CardBody>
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
      <Card>
        <CardBody className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-status-success-bg text-status-success">
            <ArrowDownLeft className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-ink-secondary">Total Debit</p>
            <p className="uang-tabular mt-1 text-xl font-bold text-ink">
              {formatRupiah(data.total_debit)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">Arus kas masuk ({data.label_periode})</p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-status-danger-bg text-status-danger">
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-ink-secondary">Total Kredit</p>
            <p className="uang-tabular mt-1 text-xl font-bold text-ink">
              {formatRupiah(data.total_kredit)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Arus kas keluar &amp; realisasi ({data.label_periode})
            </p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-ink-secondary">Saldo</p>
            <p className="uang-tabular mt-1 text-xl font-bold text-brand">
              {formatRupiah(data.saldo_akhir)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              SHU Bersih {data.tahun_buku}:{' '}
              <span className="uang-tabular font-semibold text-ink">
                {formatRupiah(data.neraca_shu.shu_bersih)}
              </span>
            </p>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
