import { ShieldCheck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  EmptyState,
  ErrorState,
  Skeleton,
  SkeletonGroup,
  Table,
  useDelayedLoading,
  type TableColumn,
} from '@/components/ui';
import { formatTanggal } from '@/lib/format';
import type { AuditTrailItem, AuditTrailPaginatedData } from '../hooks/useAuditTrail';

export interface AuditTrailTableCardProps {
  data?: AuditTrailPaginatedData;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  page: number;
  pageSize: number;
  adaFilterAktif: boolean;
  onRetry: () => void;
  onResetFilter: () => void;
  onPageChange: (nextPage: number) => void;
}

export function AuditTrailTableCard({
  data,
  isPending,
  isError,
  errorMessage,
  isFetching,
  page,
  pageSize,
  adaFilterAktif,
  onRetry,
  onResetFilter,
  onPageChange,
}: AuditTrailTableCardProps) {
  const showSkeleton = useDelayedLoading(isPending && !data);

  if (isError && !data) {
    return (
      <ErrorState
        title="Gagal memuat jejak audit sistem"
        message={errorMessage ?? 'Terjadi gangguan saat memuat log audit sistem.'}
        onRetry={onRetry}
        isRetrying={isFetching}
      />
    );
  }

  if (showSkeleton || (isPending && !data)) {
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

  const rows = data?.results ?? [];
  const totalCount = data?.count ?? 0;
  const totalHalaman = Math.max(1, Math.ceil(totalCount / pageSize));

  if (rows.length === 0) {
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
      render: (row) => (
        <Badge variant="info" icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}>
          {row.aksi}
        </Badge>
      ),
    },
    {
      key: 'tabel',
      header: 'Tabel & Record',
      render: (row) => (
        <span className="font-mono text-xs text-ink-secondary">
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
      render: (row) => (
        <span className="uang-tabular font-mono text-xs text-ink-secondary">{row.ip_address}</span>
      ),
    },
  ];

  return (
    <Card>
      <Table
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        caption="Tabel jejak audit sistem append-only"
      />
      <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-secondary">
          Halaman <span className="font-semibold text-ink">{page}</span> dari{' '}
          <span className="font-semibold text-ink">{totalHalaman}</span> (Total{' '}
          <span className="font-semibold text-ink">{totalCount}</span> log)
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!data?.previous || page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Sebelumnya
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!data?.next || page >= totalHalaman}
            onClick={() => onPageChange(page + 1)}
          >
            Berikutnya
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
