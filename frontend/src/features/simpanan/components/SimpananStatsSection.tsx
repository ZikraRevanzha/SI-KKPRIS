import { CalendarClock, Lock, ShieldCheck, Wallet } from 'lucide-react';
import { Card, CardBody, ErrorState, Skeleton, SkeletonGroup, useDelayedLoading } from '@/components/ui';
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
      <SkeletonGroup label="Memuat ringkasan simpanan…" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, idx) => (
          <Card key={idx}>
            <CardBody className="flex items-start gap-3">
              <Skeleton className="h-11 w-11 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-7 w-36" />
                <Skeleton className="h-3.5 w-40" />
              </div>
            </CardBody>
          </Card>
        ))}
      </SkeletonGroup>
    );
  }

  if (!data) {
    return null;
  }

  const kartuStat = [
    {
      judul: 'Total Simpanan',
      nilai: formatRupiah(data.total_simpanan),
      keterangan: `SHR: ${formatRupiah(data.saldo_hari_raya)} · SBR: ${formatRupiah(data.saldo_berencana)}`,
      ikon: Wallet,
      sorot: true,
    },
    {
      judul: 'Simpanan Pokok',
      nilai: formatRupiah(data.saldo_pokok),
      keterangan: 'Rp 350.000 / anggota (Terkunci)',
      ikon: Lock,
      sorot: false,
    },
    {
      judul: 'Simpanan Wajib',
      nilai: formatRupiah(data.saldo_wajib),
      keterangan: 'Rp 150.000 / bulan (Terkunci)',
      ikon: CalendarClock,
      sorot: false,
    },
    {
      judul: 'Simpanan Khusus',
      nilai: formatRupiah(data.saldo_khusus),
      keterangan: 'Rp 500.000 / anggota (Terkunci)',
      ikon: ShieldCheck,
      sorot: false,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kartuStat.map((item) => {
        const Icon = item.ikon;
        return (
          <Card
            key={item.judul}
            className={item.sorot ? 'border-l-4 border-l-accent' : undefined}
          >
            <CardBody className="flex items-start gap-3.5">
              <span
                className={
                  item.sorot
                    ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-accent-tint text-accent-ink'
                    : 'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-brand'
                }
                aria-hidden="true"
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink-secondary">{item.judul}</p>
                <p className="uang-tabular mt-1 truncate text-xl font-bold text-ink">
                  {item.nilai}
                </p>
                <p className="mt-1 text-xs text-ink-muted">{item.keterangan}</p>
              </div>
            </CardBody>
          </Card>
        );
      })}
    </div>
  );
}
