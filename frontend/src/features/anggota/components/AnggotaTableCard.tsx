import { Eye, LogOut, Pencil, Plus, UserX } from 'lucide-react';
import { Link } from 'react-router';
import {
  Button,
  Card,
  CardBody,
  EmptyState,
  ErrorState,
  Skeleton,
  Table,
  type TableColumn,
} from '@/components/ui';
import { apakahNominalPositif, formatRupiah } from '@/lib/format';
import type { AnggotaItem } from '../hooks/useAnggota';
import { StatusAnggotaBadge } from './AnggotaStatusBadge';

export interface AnggotaTableCardProps {
  items: readonly AnggotaItem[];
  totalCount: number;
  hasData: boolean;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  adaFilterAktif: boolean;
  adalahBendahara: boolean;
  labelKolomSimpanan: string;
  onRetry: () => void;
  onResetFilter: () => void;
  onTambahBaru: () => void;
  onDetail: (anggotaId: number) => void;
  onEdit: (anggota: AnggotaItem) => void;
  onNonaktifkan: (anggota: AnggotaItem) => void;
  onLoadMore: () => void;
}

export function AnggotaTableCard({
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
  adalahBendahara,
  labelKolomSimpanan,
  onRetry,
  onResetFilter,
  onTambahBaru,
  onDetail,
  onEdit,
  onNonaktifkan,
  onLoadMore,
}: AnggotaTableCardProps) {
  const columns: TableColumn<AnggotaItem>[] = [
    {
      key: 'no_anggota',
      header: 'No. Anggota',
      className: 'whitespace-nowrap',
      render: (row) => (
        <span className="uang-tabular whitespace-nowrap font-semibold text-ink">
          {row.no_anggota}
        </span>
      ),
    },
    {
      key: 'anggota',
      header: 'Anggota',
      render: (row) => (
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-xs font-bold text-brand sm:inline-flex"
          >
            {row.nama.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-ink">{row.nama}</p>
            <p className="text-xs text-ink-muted">
              NIK: {row.nik} · {row.status_kepegawaian_label} ({row.masa_dinas_tahun} thn) ·{' '}
              {row.no_hp}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      className: 'whitespace-nowrap',
      render: (row) => <StatusAnggotaBadge status={row.status} label={row.status_label} />,
    },
    {
      key: 'total_simpanan',
      header: labelKolomSimpanan,
      numeric: true,
      render: (row) => formatRupiah(row.total_simpanan),
    },
    {
      key: 'sisa_pembiayaan',
      header: 'Sisa Pembiayaan',
      numeric: true,
      render: (row) => (
        <span
          className={
            apakahNominalPositif(row.sisa_pembiayaan) ? 'font-semibold text-brand' : 'text-ink-muted'
          }
        >
          {formatRupiah(row.sisa_pembiayaan)}
        </span>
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
            aria-label={`Lihat detail ${row.nama}`}
            title="Lihat Detail Anggota"
            className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>
          {adalahBendahara && (
            <button
              type="button"
              onClick={() => onEdit(row)}
              aria-label={`Edit profil ${row.nama}`}
              title="Edit Profil Anggota"
              className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {adalahBendahara && row.status !== 'NON_AKTIF_KELUAR' && (
            <button
              type="button"
              onClick={() => onNonaktifkan(row)}
              aria-label={`Nonaktifkan ${row.nama}`}
              title="Nonaktifkan Anggota"
              className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-status-danger transition-colors hover:bg-status-danger-bg"
            >
              <UserX className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <Link
            to="/anggota/verifikasi-resign"
            aria-label={`Verifikasi pengunduran diri terkait ${row.nama}`}
            title="Verifikasi Pengunduran Diri"
            className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ),
    },
  ];

  if (isPending && !hasData) {
    return (
      <Card>
        <CardBody className="space-y-3" aria-busy="true">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </CardBody>
      </Card>
    );
  }

  if (isError && !hasData) {
    return (
      <Card>
        <CardBody>
          <ErrorState
            title="Gagal memuat daftar anggota"
            message={errorMessage ?? 'Terjadi kesalahan saat memuat daftar anggota.'}
            onRetry={onRetry}
            isRetrying={isFetching}
          />
        </CardBody>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            title={adaFilterAktif ? 'Tidak ada anggota yang cocok' : 'Belum ada data anggota'}
            description={
              adaFilterAktif
                ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh anggota.'
                : 'Tambahkan anggota koperasi pertama menggunakan tombol Anggota Baru.'
            }
            action={
              adaFilterAktif ? (
                <Button type="button" variant="secondary" onClick={onResetFilter}>
                  Reset Filter
                </Button>
              ) : adalahBendahara ? (
                <Button type="button" onClick={onTambahBaru}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Anggota Baru</span>
                </Button>
              ) : undefined
            }
          />
        </CardBody>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <Table
        caption="Daftar master anggota Koperasi KKPRIS SMKN 1 Kota Solok"
        columns={columns}
        rows={items}
        rowKey={(row) => row.id}
        totalCount={totalCount}
        itemLabel="anggota"
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </Card>
  );
}
