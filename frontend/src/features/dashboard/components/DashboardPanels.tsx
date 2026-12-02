import { Activity, AlertCircle, ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  EmptyState,
  type BadgeVariant,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatTanggal } from '@/lib/format';
import type { DashboardRingkasan } from '../hooks/useDashboardRingkasan';
import { DistribusiAkadCard, TrenSimpananChartCard } from './DashboardCharts';

function varianBadgeAksi(aksi: string): BadgeVariant {
  if (aksi.includes('GAGAL') || aksi.includes('DITOLAK') || aksi.includes('HAPUS')) {
    return 'danger';
  }
  if (aksi.includes('LOGOUT') || aksi.includes('RESIGN') || aksi.includes('TARIK')) {
    return 'warning';
  }
  return 'success';
}

function ikonAktivitas(aksi: string) {
  const varian = varianBadgeAksi(aksi);
  if (varian === 'danger') {
    return {
      bg: 'bg-status-danger-bg text-status-danger',
      Icon: AlertCircle,
    };
  }
  if (varian === 'warning') {
    return {
      bg: 'bg-status-warning-bg text-status-warning',
      Icon: ArrowLeftRight,
    };
  }
  return {
    bg: 'bg-status-success-bg text-status-success',
    Icon: CheckCircle2,
  };
}

export function DashboardVisualPanels({ data }: { data: DashboardRingkasan }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <TrenSimpananChartCard rincian={data.rincian_jenis_simpanan} />
      <DistribusiAkadCard distribusi={data.distribusi_akad} />
    </div>
  );
}

export function AktivitasTerbaruCard({
  aktivitas,
}: {
  aktivitas: DashboardRingkasan['aktivitas_terbaru'];
}) {
  return (
    <Card>
      <CardHeader action={<Badge variant="info">Audit Trail</Badge>}>
        <CardTitle>Aktivitas Terbaru</CardTitle>
      </CardHeader>
      <CardBody className="p-0">
        {aktivitas.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="Belum ada aktivitas tercatat"
              description="Riwayat transaksi dan aktivitas pengguna akan muncul di sini secara otomatis."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {aktivitas.map((log) => {
              const { bg, Icon } = ikonAktivitas(log.aksi);
              return (
                <li
                  key={log.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-subtle/60 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                    <div
                      aria-hidden="true"
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-soft',
                        bg,
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">{log.detail_perubahan}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Oleh <strong className="text-ink-secondary">{log.pengguna_nama}</strong> (
                        {log.pengguna_peran}) · Tabel{' '}
                        <code className="rounded bg-surface-subtle px-1.5 py-0.5 text-ink-secondary">
                          {log.nama_tabel}
                        </code>{' '}
                        · {formatTanggal(log.created_at, { denganWaktu: true, gaya: 'pendek' })}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 pl-13 sm:pl-0">
                    <Badge variant={varianBadgeAksi(log.aksi)}>{log.aksi}</Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
