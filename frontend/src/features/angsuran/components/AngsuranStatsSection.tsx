import { CheckCircle2, Clock, Wallet } from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { StatCard } from '@/features/dashboard/components/StatCard';
import { formatRupiah } from '@/lib/format';
import type { AngsuranRingkasanData } from '../hooks/useAngsuran';

export interface AngsuranStatsSectionProps {
  ringkasan?: AngsuranRingkasanData;
  isLoading: boolean;
}

export function AngsuranStatsSection({ ringkasan, isLoading }: AngsuranStatsSectionProps) {
  if (isLoading || !ringkasan) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-busy="true">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="space-y-3 rounded-xl border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-9 w-9 shrink-0" rounded="md" />
            </div>
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-3 w-36" />
          </div>
        ))}
      </div>
    );
  }

  const kontrakInfo = ringkasan.pembiayaan_terpilih
    ? `${ringkasan.pembiayaan_terpilih.no_pembiayaan} (${ringkasan.pembiayaan_terpilih.jenis_akad_label})`
    : 'Akumulasi pokok + margin kontrak terpilih';

  return (
    <section aria-label="Ringkasan angsuran pembiayaan" className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <StatCard
        label="Total Pembiayaan"
        value={formatRupiah(ringkasan.total_pembiayaan)}
        meta={kontrakInfo}
        icon={<Wallet className="h-5 w-5" aria-hidden="true" />}
        numeric
        highlight
      />
      <StatCard
        label="Terbayar"
        value={formatRupiah(ringkasan.terbayar_nominal)}
        meta={`${ringkasan.lunas_count} bulan angsuran telah lunas`}
        icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        numeric
      />
      <StatCard
        label="Sisa"
        value={formatRupiah(ringkasan.sisa_nominal)}
        meta={`${ringkasan.belum_count} bulan angsuran belum lunas`}
        icon={<Clock className="h-5 w-5" aria-hidden="true" />}
        numeric
      />
    </section>
  );
}
