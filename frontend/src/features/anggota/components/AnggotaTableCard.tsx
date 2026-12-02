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
import type { AnggotaItem, AnggotaPaginated } from '../hooks/useAnggota';
import { StatusAnggotaBadge } from './AnggotaStatusBadge';

export interface AnggotaTableCardProps {
  data?: AnggotaPaginated;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  page: number;
  pageSize: number;
  adaFilterAktif: boolean;
  adalahBendahara: boolean;
  labelKolomSimpanan: string;
  onRetry: () => void;
  onResetFilter: () => void;
  onTambahBaru: () => void;
  onDetail: (anggotaId: number) => void;
  onEdit: (anggota: AnggotaItem) => void;
  onNonaktifkan: (anggota: AnggotaItem) => void;
  onPageChange: (page: number) => void;
}

export function AnggotaTableCard({
  data,
  isPending,
  isError,
  errorMessage,
  isFetching,
  page,
  pageSize,
  adaFilterAktif,
  adalahBendahara,
  labelKolomSimpanan,
  onRetry,
  onResetFilter,
  onTambahBaru,
  onDetail,
  onEdit,
  onNonaktifkan,
  onPageChange,
}: AnggotaTableCardProps) {
  const columns: TableColumn<AnggotaItem>[] = [
    {
      key: 'no_anggota',
      header: 'No. Anggota',
      render: (row) => <span className="font-semibold text-ink">{row.no_anggota}</span>,
    },
    {
      key: 'anggota',
      header: 'Anggota',
      render: (row) => (
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-tint text-sm font-semibold text-brand sm:inline-flex"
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
      className: 'text-right',
      render: (row) => (
        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => onDetail(row.id)}
            aria-label={`Lihat detail ${row.nama}`}
            title="Lihat Detail Anggota"
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>
          {adalahBendahara && (
            <button
              type="button"
              onClick={() => onEdit(row)}
              aria-label={`Edit profil ${row.nama}`}
              title="Edit Profil Anggota"
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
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
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-status-danger transition-colors hover:bg-status-danger-bg"
            >
              <UserX className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <Link
            to="/anggota/verifikasi-resign"
            aria-label={`Verifikasi pengunduran diri terkait ${row.nama}`}
            title="Verifikasi Pengunduran Diri"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ),
    },
  ];

  if (isPending) {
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

  if (isError || !data) {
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

  if (data.results.length === 0) {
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

  const totalHalaman = Math.max(1, Math.ceil(data.count / pageSize));

  return (
    <Card>
      <Table
        caption="Daftar master anggota Koperasi KKPRIS SMKN 1 Kota Solok"
        columns={columns}
        rows={data.results}
        rowKey={(row) => row.id}
      />
      <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-5 py-3.5 sm:flex-row">
        <p className="text-xs text-ink-secondary">
          Menampilkan halaman <strong className="text-ink">{page}</strong> dari{' '}
          <strong className="text-ink">{totalHalaman}</strong> (Total{' '}
          <strong className="text-ink">{data.count}</strong> anggota)
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={!data.previous || page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            Sebelumnya
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={!data.next}
            onClick={() => onPageChange(page + 1)}
          >
            Berikutnya
          </Button>
        </div>
      </div>
    </Card>
  );
}
