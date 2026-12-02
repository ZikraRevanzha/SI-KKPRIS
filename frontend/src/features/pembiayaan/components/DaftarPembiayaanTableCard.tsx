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
import type { PembiayaanListItem, PembiayaanPaginatedResponse } from '../hooks/usePembiayaan';
import { ProgressCicilan, StatusPembiayaanBadge } from './PembiayaanBadges';

export interface DaftarPembiayaanTableCardProps {
  data: PembiayaanPaginatedResponse | undefined;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  page: number;
  pageSize: number;
  adaFilterAktif: boolean;
  adalahBendahara: boolean;
  adalahKetua: boolean;
  onRetry: () => void;
  onResetFilter: () => void;
  onPageChange: (halamanBaru: number) => void;
}

export function DaftarPembiayaanTableCard({
  data,
  isPending,
  isError,
  errorMessage,
  page,
  pageSize,
  adaFilterAktif,
  adalahBendahara,
  adalahKetua,
  onRetry,
  onResetFilter,
  onPageChange,
}: DaftarPembiayaanTableCardProps) {
  if (isPending) {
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

  if (isError || !data) {
    return (
      <ErrorState
        title="Gagal memuat daftar pembiayaan"
        message={errorMessage ?? 'Terjadi kendala saat mengambil data pembiayaan.'}
        onRetry={onRetry}
      />
    );
  }

  if (data.results.length === 0) {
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

  const totalHalaman = Math.max(1, Math.ceil(data.count / pageSize));
  const awal = (page - 1) * pageSize + 1;
  const akhir = Math.min(data.count, page * pageSize);

  const columns: readonly TableColumn<PembiayaanListItem>[] = [
    {
      key: 'anggota',
      header: 'Anggota',
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-medium text-ink">{row.anggota_nama}</p>
          <p className="text-xs text-ink-muted">
            {row.no_pembiayaan} · Antrean #{row.no_antrean}
          </p>
        </div>
      ),
    },
    {
      key: 'akad',
      header: 'Akad',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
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
        <div>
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
      render: (row) => <StatusPembiayaanBadge status={row.status} label={row.status_label} />,
    },
    {
      key: 'aksi',
      header: 'Aksi',
      render: (row) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5 md:justify-start">
          <Link
            to={`/pembiayaan/${row.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
            aria-label={`Lihat detail ${row.no_pembiayaan}`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Detail</span>
          </Link>
          {adalahBendahara && row.status === 'DISETUJUI_KETUA' && (
            <Link
              to={`/pembiayaan/${row.id}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-brand px-3 text-xs font-medium text-brand-ink transition-colors hover:bg-brand-hover"
              aria-label={`Catat realisasi ${row.no_pembiayaan}`}
            >
              <WalletCards className="h-4 w-4" aria-hidden="true" />
              <span>Realisasi</span>
            </Link>
          )}
          {adalahKetua &&
            (row.status === 'MENUNGGU_VERIFIKASI' ||
              row.status === 'MENUNGGU_PERSETUJUAN_KETUA') && (
              <Link
                to="/persetujuan-kas"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-brand px-3 text-xs font-medium text-brand-ink transition-colors hover:bg-brand-hover"
                aria-label={`Buka persetujuan kas ${row.no_pembiayaan}`}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Otorisasi</span>
              </Link>
            )}
        </div>
      ),
    },
  ];

  return (
    <Card className="overflow-hidden">
      <div className="p-4 sm:p-5">
        <Table
          caption="Daftar kontrak pembiayaan syariah koperasi"
          columns={columns}
          rows={data.results}
          rowKey={(row) => row.id}
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-surface-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="text-xs text-ink-secondary">
          Menampilkan <span className="uang-tabular font-semibold text-ink">{awal}–{akhir}</span>{' '}
          dari <span className="uang-tabular font-semibold text-ink">{data.count}</span> kontrak
          (Halaman {page} dari {totalHalaman})
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!data.previous || page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Sebelumnya
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!data.next || page >= totalHalaman}
            onClick={() => onPageChange(page + 1)}
          >
            Berikutnya
          </Button>
        </div>
      </div>
    </Card>
  );
}
