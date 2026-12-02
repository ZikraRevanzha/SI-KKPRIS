import { Eye, Filter, Plus, Printer, Wallet } from 'lucide-react';
import {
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
import { formatRupiah, formatTanggal } from '@/lib/format';
import type { TransaksiSimpananItem } from '../hooks/useSimpanan';
import { JenisTransaksiBadge, StatusKunciSimpananBadge } from './SimpananBadges';

export interface SimpananTableCardProps {
  items: readonly TransaksiSimpananItem[];
  totalCount: number;
  hasData: boolean;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  adaFilterAktif: boolean;
  modeAnggota?: boolean;
  adalahBendahara?: boolean;
  onRetry: () => void;
  onResetFilter: () => void;
  onTambahBaru?: () => void;
  onDetail: (transaksiId: number) => void;
  onCetakKuitansi?: (noKuitansi: string) => void;
  onSaringAnggota?: (noAnggota: string) => void;
  onLoadMore: () => void;
}

export function SimpananTableCard({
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
  modeAnggota = false,
  adalahBendahara = false,
  onRetry,
  onResetFilter,
  onTambahBaru,
  onDetail,
  onCetakKuitansi,
  onSaringAnggota,
  onLoadMore,
}: SimpananTableCardProps) {
  const showSkeleton = useDelayedLoading(isPending && !hasData);

  if (isError && !hasData) {
    return (
      <ErrorState
        title="Gagal memuat riwayat mutasi simpanan"
        message={errorMessage ?? 'Terjadi gangguan saat mengambil daftar transaksi simpanan.'}
        onRetry={onRetry}
        isRetrying={isFetching}
      />
    );
  }

  if (showSkeleton || (isPending && !hasData)) {
    return (
      <Card>
        <CardBody>
          <SkeletonGroup label="Memuat riwayat mutasi simpanan…" className="space-y-3">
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
            icon={<Wallet className="h-5 w-5" />}
            title={
              adaFilterAktif
                ? 'Tidak ada transaksi yang cocok dengan filter'
                : 'Belum ada riwayat mutasi simpanan'
            }
            description={
              adaFilterAktif
                ? 'Ubah kata kunci pencarian atau atur ulang filter untuk melihat mutasi simpanan lainnya.'
                : modeAnggota
                  ? 'Riwayat setoran dan penarikan simpanan Anda akan muncul di sini setelah dicatat Bendahara.'
                  : 'Mulai catat setoran atau penarikan simpanan anggota melalui tombol Transaksi Baru.'
            }
            action={
              adaFilterAktif ? (
                <Button type="button" variant="secondary" onClick={onResetFilter}>
                  Atur Ulang Filter
                </Button>
              ) : adalahBendahara && onTambahBaru ? (
                <Button type="button" onClick={onTambahBaru}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Transaksi Baru</span>
                </Button>
              ) : undefined
            }
          />
        </CardBody>
      </Card>
    );
  }

  const kolom: TableColumn<TransaksiSimpananItem>[] = [
    {
      key: 'tanggal',
      header: 'Tanggal',
      className: 'whitespace-nowrap',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="font-semibold text-ink">
            {formatTanggal(row.tanggal_transaksi, { gaya: 'pendek' })}
          </p>
          <p className="uang-tabular text-xs text-ink-muted">{row.no_kuitansi}</p>
        </div>
      ),
    },
    ...(modeAnggota
      ? []
      : [
          {
            key: 'anggota',
            header: 'Anggota',
            render: (row: TransaksiSimpananItem) => (
              <div>
                <p className="font-semibold text-ink">{row.anggota_nama}</p>
                <p className="uang-tabular text-xs text-ink-muted">{row.anggota_no}</p>
              </div>
            ),
          },
        ]),
    {
      key: 'jenis',
      header: 'Jenis',
      render: (row) => (
        <div className="space-y-1">
          <p className="font-semibold text-ink">{row.jenis_simpanan_nama}</p>
          <StatusKunciSimpananBadge dapatDitarik={row.jenis_simpanan_dapat_ditarik} />
        </div>
      ),
    },
    {
      key: 'transaksi',
      header: 'Transaksi',
      className: 'whitespace-nowrap',
      render: (row) => <JenisTransaksiBadge jenis={row.jenis_transaksi} />,
    },
    {
      key: 'nominal',
      header: 'Jumlah',
      numeric: true,
      render: (row) => <span className="font-semibold text-ink">{formatRupiah(row.nominal)}</span>,
    },
    {
      key: 'saldo_sebelum',
      header: 'Saldo Sebelum',
      numeric: true,
      render: (row) => (
        <span className="text-ink-secondary">{formatRupiah(row.saldo_sebelum)}</span>
      ),
    },
    {
      key: 'saldo_sesudah',
      header: 'Saldo Sesudah',
      numeric: true,
      render: (row) => (
        <span className="font-semibold text-brand">{formatRupiah(row.saldo_sesudah)}</span>
      ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'whitespace-nowrap text-right',
      render: (row) => (
        <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => onDetail(row.id)}
            aria-label={`Lihat detail transaksi ${row.no_kuitansi}`}
            title="Lihat Detail Transaksi"
            className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>
          {onCetakKuitansi && (
            <button
              type="button"
              onClick={() => onCetakKuitansi(row.no_kuitansi)}
              aria-label={`Cetak kuitansi ${row.no_kuitansi}`}
              title="Cetak Bukti Transaksi (PDF)"
              className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {!modeAnggota && onSaringAnggota && (
            <button
              type="button"
              onClick={() => onSaringAnggota(row.anggota_no)}
              aria-label={`Saring mutasi ${row.anggota_nama}`}
              title="Saring Mutasi Anggota Ini"
              className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
            >
              <Filter className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card className="overflow-hidden">
      <Table
        columns={kolom}
        rows={items}
        rowKey={(row) => row.id}
        caption="Tabel riwayat mutasi simpanan anggota koperasi"
        totalCount={totalCount}
        itemLabel="transaksi"
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </Card>
  );
}
