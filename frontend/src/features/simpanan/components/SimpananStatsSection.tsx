import { CalendarClock, Lock, ShieldCheck, Wallet } from 'lucide-react';
import { Card, ErrorState, Skeleton, SkeletonGroup, useDelayedLoading } from '@/components/ui';
import { StatCard } from '@/features/dashboard/components/StatCard';
import { formatRupiah } from '@/lib/format';
import type { SimpananRingkasanData } from '../hooks/useSimpanan';

export interface SimpananStatsSectionProps {
  data?: SimpananRingkasanData;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  onRetry: () => void;
}

export function SimpananStatsSection({
  data,
  isPending,
  isError,
  errorMessage,
  isFetching,
  onRetry,
}: SimpananStatsSectionProps) {
  const showSkeleton = useDelayedLoading(isPending && !data);

  if (isError && !data) {
    return (
      <ErrorState
        title="Gagal memuat ringkasan simpanan"
        message={errorMessage ?? 'Terjadi gangguan saat mengambil saldo simpanan.'}
        onRetry={onRetry}
        isRetrying={isFetching}
      />
    );
  }

  if (showSkeleton || (isPending && !data)) {
    return (
      <SkeletonGroup
        label="Memuat ringkasan simpanan…"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {Array.from({ length: 4 }, (_, idx) => (
          <Card key={idx} className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-9 shrink-0" rounded="md" />
            </div>
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-3 w-32" />
          </Card>
        ))}
      </SkeletonGroup>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Total Simpanan"
        value={formatRupiah(data.total_simpanan)}
        meta={`SHR: ${formatRupiah(data.saldo_hari_raya)} · SBR: ${formatRupiah(data.saldo_berencana)}`}
        icon={<Wallet className="h-4 w-4" />}
        highlight
        numeric
      />
      <StatCard
        label="Simpanan Pokok"
        value={formatRupiah(data.saldo_pokok)}
        meta="Rp 350.000 / anggota (Terkunci)"
        icon={<Lock className="h-4 w-4" />}
        numeric
      />
      <StatCard
        label="Simpanan Wajib"
        value={formatRupiah(data.saldo_wajib)}
        meta="Rp 150.000 / bulan (Terkunci)"
        icon={<CalendarClock className="h-4 w-4" />}
        numeric
      />
      <StatCard
        label="Simpanan Khusus"
        value={formatRupiah(data.saldo_khusus)}
        meta="Rp 500.000 / anggota (Terkunci)"
        icon={<ShieldCheck className="h-4 w-4" />}
        numeric
      />
    </div>
  );
}
