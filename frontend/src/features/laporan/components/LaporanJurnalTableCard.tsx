import { FileText, Printer } from 'lucide-react';
import {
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
import { formatRupiah, formatTanggal } from '@/lib/format';
import type { BarisJurnalLaporanItem } from '../hooks/useLaporanKeuangan';

export interface LaporanJurnalTableCardProps {
  items: readonly BarisJurnalLaporanItem[];
  totalCount: number;
  hasData: boolean;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  labelPeriode?: string;
  onRetry: () => void;
  onLoadMore: () => void;
  onCetakKuitansi: (noKuitansi: string) => void;
}

export function LaporanJurnalTableCard({
  items,
  totalCount,
  hasData,
  isPending,
  isError,
  errorMessage,
  isFetching,
  hasNextPage,
  isFetchingNextPage,
  labelPeriode,
  onRetry,
  onLoadMore,
  onCetakKuitansi,
}: LaporanJurnalTableCardProps) {
  const showSkeleton = useDelayedLoading(isPending && !hasData);

  if (isError && !hasData) {
    return (
      <ErrorState
        title="Gagal memuat jurnal buku besar"
        message={errorMessage ?? 'Terjadi gangguan saat memuat daftar mutasi laporan keuangan.'}
        onRetry={onRetry}
        isRetrying={isFetching}
      />
    );
  }

  if (showSkeleton || (isPending && !hasData)) {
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

  if (items.length === 0) {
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
      className: 'whitespace-nowrap',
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
                className="inline-flex min-h-7 cursor-pointer items-center gap-1 font-semibold text-brand underline hover:text-brand-hover"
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
    <Card className="overflow-hidden">
      <Table
        columns={columns}
        rows={items}
        rowKey={(row, idx) => `${row.no_referensi}-${row.tanggal}-${idx}`}
        caption="Tabel jurnal buku besar laporan keuangan koperasi"
        totalCount={totalCount}
        itemLabel="baris jurnal"
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </Card>
  );
}
