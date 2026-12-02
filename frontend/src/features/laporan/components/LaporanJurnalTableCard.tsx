import { FileText, Printer } from 'lucide-react';
import {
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
import { formatRupiah, formatTanggal } from '@/lib/format';
import type {
  BarisJurnalLaporanItem,
  BarisJurnalLaporanPaginatedData,
} from '../hooks/useLaporanKeuangan';

export interface LaporanJurnalTableCardProps {
  data?: BarisJurnalLaporanPaginatedData;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  page: number;
  pageSize: number;
  labelPeriode?: string;
  onRetry: () => void;
  onPageChange: (nextPage: number) => void;
  onCetakKuitansi: (noKuitansi: string) => void;
}

export function LaporanJurnalTableCard({
  data,
  isPending,
  isError,
  errorMessage,
  isFetching,
  page,
  pageSize,
  labelPeriode,
  onRetry,
  onPageChange,
  onCetakKuitansi,
}: LaporanJurnalTableCardProps) {
  const showSkeleton = useDelayedLoading(isPending && !data);

  if (isError && !data) {
    return (
      <ErrorState
        title="Gagal memuat jurnal buku besar"
        message={errorMessage ?? 'Terjadi gangguan saat memuat daftar mutasi laporan keuangan.'}
        onRetry={onRetry}
        isRetrying={isFetching}
      />
    );
  }

  if (showSkeleton || (isPending && !data)) {
    return (
      <Card>
        <CardBody>
          <SkeletonGroup label="Memuat jurnal laporan keuangan…" className="space-y-3">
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
            icon={<FileText className="h-5 w-5" />}
            title="Belum ada mutasi pada periode ini"
            description={
              labelPeriode
                ? `Belum ada catatan jurnal transaksi untuk ${labelPeriode}.`
                : 'Belum ada catatan jurnal transaksi pada periode dan kategori yang dipilih.'
            }
          />
        </CardBody>
      </Card>
    );
  }

  const columns: TableColumn<BarisJurnalLaporanItem>[] = [
    {
      key: 'tanggal',
      header: 'Tanggal',
      render: (row) => (
        <span className="whitespace-nowrap font-semibold text-ink">
          {formatTanggal(row.tanggal, { gaya: 'pendek' })}
        </span>
      ),
    },
    {
      key: 'keterangan',
      header: 'Keterangan',
      render: (row) => (
        <div className="space-y-1">
          <p className="font-medium text-ink">{row.keterangan}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span>Kategori: {row.kategori}</span>
            {(row.tipe_kuitansi === 'SIMPANAN' || row.tipe_kuitansi === 'ANGSURAN') && (
              <button
                type="button"
                onClick={() => onCetakKuitansi(row.no_referensi)}
                className="inline-flex min-h-7 items-center gap-1 font-semibold text-brand underline hover:text-brand-hover"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kuitansi PDF</span>
              </button>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'debit',
      header: 'Debit',
      numeric: true,
      render: (row) => (
        <span className="font-semibold text-status-success">
          {/[1-9]/.test(row.debit) ? formatRupiah(row.debit) : '-'}
        </span>
      ),
    },
    {
      key: 'kredit',
      header: 'Kredit',
      numeric: true,
      render: (row) => (
        <span className="font-semibold text-status-danger">
          {/[1-9]/.test(row.kredit) ? formatRupiah(row.kredit) : '-'}
        </span>
      ),
    },
    {
      key: 'saldo',
      header: 'Saldo',
      numeric: true,
      render: (row) => <span className="font-bold text-brand">{formatRupiah(row.saldo)}</span>,
    },
  ];

  return (
    <Card>
      <Table
        columns={columns}
        rows={rows}
        rowKey={(row, idx) => `${row.no_referensi}-${row.tanggal}-${idx}`}
        caption="Tabel jurnal buku besar laporan keuangan koperasi"
      />
      <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-secondary">
          Halaman <span className="font-semibold text-ink">{page}</span> dari{' '}
          <span className="font-semibold text-ink">{totalHalaman}</span> (Total{' '}
          <span className="font-semibold text-ink">{totalCount}</span> baris jurnal)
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
