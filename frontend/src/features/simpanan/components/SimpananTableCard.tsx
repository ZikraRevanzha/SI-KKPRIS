import { Eye, Filter, Plus, Printer, Wallet } from 'lucide-react';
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
import type { TransaksiSimpananItem, TransaksiSimpananPaginatedData } from '../hooks/useSimpanan';
import { JenisTransaksiBadge, StatusKunciSimpananBadge } from './SimpananBadges';

export interface SimpananTableCardProps {
  data?: TransaksiSimpananPaginatedData;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  page: number;
  pageSize: number;
  adaFilterAktif: boolean;
  modeAnggota?: boolean;
  adalahBendahara?: boolean;
  onRetry: () => void;
  onResetFilter: () => void;
  onTambahBaru?: () => void;
  onDetail: (transaksiId: number) => void;
  onCetakKuitansi?: (noKuitansi: string) => void;
  onSaringAnggota?: (noAnggota: string) => void;
  onPageChange: (nextPage: number) => void;
}

export function SimpananTableCard({
  data,
  isPending,
  isError,
  errorMessage,
  isFetching,
  page,
  pageSize,
  adaFilterAktif,
  modeAnggota = false,
  adalahBendahara = false,
  onRetry,
  onResetFilter,
  onTambahBaru,
  onDetail,
  onCetakKuitansi,
  onSaringAnggota,
  onPageChange,
}: SimpananTableCardProps) {
  const showSkeleton = useDelayedLoading(isPending && !data);

  if (isError && !data) {
    return (
      <ErrorState
        title="Gagal memuat riwayat mutasi simpanan"
        message={errorMessage ?? 'Terjadi gangguan saat mengambil daftar transaksi simpanan.'}
        onRetry={onRetry}
        isRetrying={isFetching}
      />
    );
  }

  if (showSkeleton || (isPending && !data)) {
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

  const daftar = data?.results ?? [];
  const totalCount = data?.count ?? 0;
  const totalHalaman = Math.max(1, Math.ceil(totalCount / pageSize));

  if (daftar.length === 0) {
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
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">
            {formatTanggal(row.tanggal_transaksi, { gaya: 'pendek' })}
          </p>
          <p className="text-xs text-ink-muted">{row.no_kuitansi}</p>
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
                <p className="text-xs text-ink-muted">{row.anggota_no}</p>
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
      className: 'text-right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onDetail(row.id)}
            aria-label={`Lihat detail transaksi ${row.no_kuitansi}`}
            title="Lihat Detail Transaksi"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Detail</span>
          </Button>
          {onCetakKuitansi && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onCetakKuitansi(row.no_kuitansi)}
              aria-label={`Cetak kuitansi ${row.no_kuitansi}`}
              title="Cetak Bukti Transaksi (PDF)"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">Cetak Kuitansi</span>
            </Button>
          )}
          {!modeAnggota && onSaringAnggota && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onSaringAnggota(row.anggota_no)}
              aria-label={`Saring mutasi ${row.anggota_nama}`}
              title="Saring Mutasi Anggota Ini"
            >
              <Filter className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">Saring Anggota</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card>
      <Table
        columns={kolom}
        rows={daftar}
        rowKey={(row) => row.id}
        caption="Tabel riwayat mutasi simpanan anggota koperasi"
      />
      <CardFooter className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-secondary">
          Halaman <span className="font-semibold text-ink">{page}</span> dari{' '}
          <span className="font-semibold text-ink">{totalHalaman}</span> (Total{' '}
          <span className="font-semibold text-ink">{totalCount}</span> transaksi)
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
