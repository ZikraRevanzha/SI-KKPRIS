import { Eye, FileSearch, ShieldCheck, WalletCards } from 'lucide-react';
import { Link } from 'react-router';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  Table,
  type TableColumn,
} from '@/components/ui';
import { formatRupiah } from '@/lib/format';
import type { PembiayaanListItem } from '../hooks/usePembiayaan';
import { ProgressCicilan, StatusPembiayaanBadge } from './PembiayaanBadges';

export interface DaftarPembiayaanTableCardProps {
  items: readonly PembiayaanListItem[];
  totalCount: number;
  hasData: boolean;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  adaFilterAktif: boolean;
  adalahBendahara: boolean;
  adalahKetua: boolean;
  onRetry: () => void;
  onResetFilter: () => void;
  onLoadMore: () => void;
}

export function DaftarPembiayaanTableCard({
  items,
  totalCount,
  hasData,
  isPending,
  isError,
  errorMessage,
  hasNextPage,
  isFetchingNextPage,
  adaFilterAktif,
  adalahBendahara,
  adalahKetua,
  onRetry,
  onResetFilter,
  onLoadMore,
}: DaftarPembiayaanTableCardProps) {
  if (isPending && !hasData) {
    return (
      <Card className="p-4 sm:p-5" aria-busy="true" aria-label="Memuat daftar pembiayaan">
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          {[0, 1, 2, 3, 4].map((idx) => (
            <Skeleton key={idx} className="h-12 w-full" />
          ))}
        </div>
      </Card>
    );
  }

  if (isError && !hasData) {
    return (
      <ErrorState
        title="Gagal memuat daftar pembiayaan"
        message={errorMessage ?? 'Terjadi kendala saat mengambil data pembiayaan.'}
        onRetry={onRetry}
      />
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<FileSearch className="h-6 w-6" aria-hidden="true" />}
        title={adaFilterAktif ? 'Tidak ada pembiayaan yang cocok' : 'Belum ada data pembiayaan'}
        description={
          adaFilterAktif
            ? 'Ubah kata kunci pencarian, jenis akad, atau status untuk melihat kontrak lainnya.'
            : 'Pengajuan pembiayaan yang dikirim anggota akan muncul pada daftar ini.'
        }
        action={
          adaFilterAktif ? (
            <Button type="button" variant="secondary" onClick={onResetFilter}>
              Reset Filter
            </Button>
          ) : undefined
        }
      />
    );
  }

  const columns: readonly TableColumn<PembiayaanListItem>[] = [
    {
      key: 'anggota',
      header: 'Anggota',
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-medium text-ink">{row.anggota_nama}</p>
          <p className="uang-tabular whitespace-nowrap text-xs text-ink-muted">
            {row.no_pembiayaan} · Antrean #{row.no_antrean}
          </p>
        </div>
      ),
    },
    {
      key: 'akad',
      header: 'Akad',
      className: 'whitespace-nowrap',
      render: (row) => (
        <div className="flex flex-nowrap items-center gap-1.5">
          <Badge variant="brand">{row.jenis_akad_label}</Badge>
          {row.wajib_agunan && <Badge variant="accent">Agunan</Badge>}
        </div>
      ),
    },
    {
      key: 'jumlah',
      header: 'Jumlah',
      numeric: true,
      render: (row) => formatRupiah(row.harga_pokok),
    },
    {
      key: 'margin',
      header: 'Margin/Ujrah',
      numeric: true,
      render: (row) => (
        <div className="whitespace-nowrap">
          <p>{formatRupiah(row.total_margin)}</p>
          <p className="text-xs font-normal text-ink-muted">{row.margin_persen}%/bln</p>
        </div>
      ),
    },
    {
      key: 'tenor',
      header: 'Tenor',
      numeric: true,
      render: (row) => `${row.tenor_bulan} bln`,
    },
    {
      key: 'progress',
      header: 'Progress',
      render: (row) => (
        <ProgressCicilan
          lunasCount={row.lunas_count}
          tenorBulan={row.tenor_bulan}
          persen={row.persen_progress}
        />
      ),
    },
    {
      key: 'angsuran',
      header: 'Angsuran/Bulan',
      numeric: true,
      render: (row) => formatRupiah(row.angsuran_bulanan),
    },
    {
      key: 'status',
      header: 'Status',
      className: 'whitespace-nowrap',
      render: (row) => <StatusPembiayaanBadge status={row.status} label={row.status_label} />,
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'whitespace-nowrap text-right',
      render: (row) => (
        <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
          <Link
            to={`/pembiayaan/${row.id}`}
            className="inline-flex h-11 md:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border-input bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
            aria-label={`Lihat detail ${row.no_pembiayaan}`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Detail</span>
          </Link>
          {adalahBendahara && row.status === 'DISETUJUI_KETUA' && (
            <Link
              to={`/pembiayaan/${row.id}`}
              className="inline-flex h-11 md:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-brand px-2.5 text-xs font-medium text-brand-ink transition-colors hover:bg-brand-hover"
              aria-label={`Catat realisasi ${row.no_pembiayaan}`}
            >
              <WalletCards className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Realisasi</span>
            </Link>
          )}
          {adalahKetua &&
            (row.status === 'MENUNGGU_VERIFIKASI' ||
              row.status === 'MENUNGGU_PERSETUJUAN_KETUA') && (
              <Link
                to="/persetujuan-kas"
                className="inline-flex h-11 md:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-brand px-2.5 text-xs font-medium text-brand-ink transition-colors hover:bg-brand-hover"
                aria-label={`Buka persetujuan kas ${row.no_pembiayaan}`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Otorisasi</span>
              </Link>
            )}
        </div>
      ),
    },
  ];

  return (
    <Card className="overflow-hidden">
      <Table
        caption="Daftar kontrak pembiayaan syariah koperasi"
        columns={columns}
        rows={items}
        rowKey={(row) => row.id}
        totalCount={totalCount}
        itemLabel="kontrak"
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </Card>
  );
}
