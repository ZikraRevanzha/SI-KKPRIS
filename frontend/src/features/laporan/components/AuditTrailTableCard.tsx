import { ShieldCheck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardBody,
  EmptyState,
  ErrorState,
  Skeleton,
  SkeletonGroup,
  Table,
  useDelayedLoading,
  type TableColumn,
} from '@/components/ui';
import { formatTanggal } from '@/lib/format';
import type { AuditTrailItem } from '../hooks/useAuditTrail';

export interface AuditTrailTableCardProps {
  items: readonly AuditTrailItem[];
  totalCount: number;
  hasData: boolean;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  adaFilterAktif: boolean;
  onRetry: () => void;
  onResetFilter: () => void;
  onLoadMore: () => void;
}

export function AuditTrailTableCard({
  items,
  totalCount,
  hasData,
  isPending,
  isError,
  errorMessage,
  isFetching,
  hasNextPage,
  isFetchingNextPage,
  adaFilterAktif,
  onRetry,
  onResetFilter,
  onLoadMore,
}: AuditTrailTableCardProps) {
  const showSkeleton = useDelayedLoading(isPending && !hasData);

  if (isError && !hasData) {
    return (
      <ErrorState
        title="Gagal memuat jejak audit sistem"
        message={errorMessage ?? 'Terjadi gangguan saat memuat log audit sistem.'}
        onRetry={onRetry}
        isRetrying={isFetching}
      />
    );
  }

  if (showSkeleton || (isPending && !hasData)) {
    return (
      <Card>
        <CardBody>
          <SkeletonGroup label="Memuat jejak audit sistem…" className="space-y-3">
            {Array.from({ length: 6 }, (_, idx) => (
              <Skeleton key={idx} className="h-12 w-full" />
            ))}
          </SkeletonGroup>
        </CardBody>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title={
              adaFilterAktif
                ? 'Tidak ada jejak audit yang cocok dengan filter'
                : 'Belum ada catatan jejak audit'
            }
            description={
              adaFilterAktif
                ? 'Ubah rentang tanggal, pengguna, atau kata kunci untuk melihat catatan audit lainnya.'
                : 'Rekaman aktivitas sensitif sistem akan tercatat secara otomatis di sini.'
            }
            action={
              adaFilterAktif ? (
                <Button type="button" variant="secondary" onClick={onResetFilter}>
                  Atur Ulang Filter
                </Button>
              ) : undefined
            }
          />
        </CardBody>
      </Card>
    );
  }

  const columns: TableColumn<AuditTrailItem>[] = [
    {
      key: 'waktu',
      header: 'Waktu (WIB)',
      className: 'whitespace-nowrap',
      render: (row) => (
        <span className="uang-tabular whitespace-nowrap font-semibold text-ink">
          {formatTanggal(row.created_at, { denganWaktu: true, gaya: 'pendek' })}
        </span>
      ),
    },
    {
      key: 'pengguna',
      header: 'Pengguna & Peran',
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.pengguna_nama}</p>
          <p className="text-xs text-ink-muted">
            {row.pengguna_username} ({row.pengguna_peran})
          </p>
        </div>
      ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'whitespace-nowrap',
      render: (row) => (
        <Badge variant="info" icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}>
          {row.aksi}
        </Badge>
      ),
    },
    {
      key: 'tabel',
      header: 'Tabel & Record',
      className: 'whitespace-nowrap',
      render: (row) => (
        <span className="font-mono whitespace-nowrap text-xs text-ink-secondary">
          {row.nama_tabel} #{row.record_id}
        </span>
      ),
    },
    {
      key: 'detail',
      header: 'Detail Perubahan',
      render: (row) => <p className="max-w-md text-sm text-ink">{row.detail_perubahan}</p>,
    },
    {
      key: 'ip',
      header: 'Alamat IP',
      className: 'whitespace-nowrap',
      render: (row) => (
        <span className="uang-tabular whitespace-nowrap font-mono text-xs text-ink-secondary">
          {row.ip_address}
        </span>
      ),
    },
  ];

  return (
    <Card className="overflow-hidden">
      <Table
        columns={columns}
        rows={items}
        rowKey={(row) => row.id}
        caption="Tabel jejak audit sistem append-only"
        totalCount={totalCount}
        itemLabel="log"
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </Card>
  );
}
