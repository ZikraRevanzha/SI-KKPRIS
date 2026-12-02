import { CalendarClock, Eye, Pencil } from 'lucide-react';
import { Link } from 'react-router';
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  EmptyState,
  Skeleton,
  Table,
  type TableColumn,
} from '@/components/ui';
import { formatRupiah } from '@/lib/format';
import type {
  DetailRekapGajiItem,
  RekapPotongGajiHeaderItem,
} from '../hooks/useAngsuran';
import { StatusPotonganBadge } from './AngsuranBadges';

export interface RekapGajiTableCardProps {
  rekapAktif: RekapPotongGajiHeaderItem | null;
  rows: readonly DetailRekapGajiItem[];
  count: number;
  page: number;
  hasNext: boolean;
  hasPrevious: boolean;
  isLoading: boolean;
  bolehEditToko: boolean;
  labelPeriode: string;
  onPageChange: (nextPage: number) => void;
  onEditBelanjaToko: (detail: DetailRekapGajiItem) => void;
  onGenerateRekap?: () => void;
}

export function RekapGajiTableCard({
  rekapAktif,
  rows,
  count,
  page,
  hasNext,
  hasPrevious,
  isLoading,
  bolehEditToko,
  labelPeriode,
  onPageChange,
  onEditBelanjaToko,
  onGenerateRekap,
}: RekapGajiTableCardProps) {
  if (isLoading) {
    return (
      <Card>
        <CardBody className="space-y-3" aria-busy="true">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} className="h-12 w-full" />
          ))}
        </CardBody>
      </Card>
    );
  }

  if (!rekapAktif || rows.length === 0) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={<CalendarClock className="h-6 w-6" aria-hidden="true" />}
            title="Belum ada rekap potong gaji"
            description={`Belum ada rincian potong gaji untuk periode ${labelPeriode}.`}
            action={
              bolehEditToko && onGenerateRekap ? (
                <Button onClick={onGenerateRekap}>Generate Rekap</Button>
              ) : undefined
            }
          />
        </CardBody>
      </Card>
    );
  }

  const dapatUbahToko = bolehEditToko && rekapAktif.status_rekap !== 'LUNAS_KOLEKTIF';

  const columns: TableColumn<DetailRekapGajiItem>[] = [
    {
      key: 'anggota',
      header: 'Anggota',
      render: (row) => (
        <div className="space-y-1">
          <p className="font-semibold text-ink">{row.anggota_nama}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span>{row.anggota_no}</span>
            <StatusPotonganBadge status={row.status_potongan} />
          </div>
        </div>
      ),
    },
    {
      key: 'nominal_simpanan_wajib',
      header: 'Simpanan Wajib',
      numeric: true,
      render: (row) => (
        <span className="uang-tabular">{formatRupiah(row.nominal_simpanan_wajib)}</span>
      ),
    },
    {
      key: 'nominal_angsuran',
      header: 'Angsuran',
      numeric: true,
      render: (row) => (
        <div className="text-right">
          <p className="uang-tabular">{formatRupiah(row.nominal_angsuran)}</p>
          {row.no_pembiayaan ? (
            <p className="text-xs text-ink-muted">
              {row.no_pembiayaan} (Ke-{row.angsuran_ke})
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'nominal_simpanan_sukarela',
      header: 'Belanja Toko',
      numeric: true,
      render: (row) => (
        <span className="uang-tabular">{formatRupiah(row.nominal_simpanan_sukarela)}</span>
      ),
    },
    {
      key: 'subtotal_potongan',
      header: 'Total Potongan',
      numeric: true,
      render: (row) => (
        <span className="uang-tabular font-bold text-brand">
          {formatRupiah(row.subtotal_potongan)}
        </span>
      ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-2">
          {dapatUbahToko ? (
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Ubah belanja toko ${row.anggota_nama}`}
              leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => onEditBelanjaToko(row)}
            >
              Ubah Toko
            </Button>
          ) : null}
          <Link
            to={`/simpanan?q=${encodeURIComponent(row.anggota_no)}`}
            aria-label={`Lihat simpanan ${row.anggota_nama}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simpanan</span>
          </Link>
        </div>
      ),
    },
  ];

  const totalHalaman = Math.max(1, Math.ceil(count / 20));

  return (
    <Card>
      <Table
        caption={`Rincian Rekap Potong Gaji ${rekapAktif.kode_rekap}`}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
      />

      <div className="border-t border-border bg-surface-subtle px-4 py-3.5 sm:px-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <p className="text-xs font-medium text-ink-muted">Total Simpanan Wajib</p>
            <p className="uang-tabular mt-0.5 text-sm font-bold text-ink">
              {formatRupiah(rekapAktif.total_simpanan_wajib)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">Total Angsuran</p>
            <p className="uang-tabular mt-0.5 text-sm font-bold text-ink">
              {formatRupiah(rekapAktif.total_angsuran)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">Total Belanja Toko</p>
            <p className="uang-tabular mt-0.5 text-sm font-bold text-ink">
              {formatRupiah(rekapAktif.total_belanja_toko)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">Total Tagihan Keseluruhan</p>
            <p className="uang-tabular mt-0.5 text-base font-bold text-brand">
              {formatRupiah(rekapAktif.total_tagihan)}
            </p>
          </div>
        </div>
      </div>

      <CardFooter className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-muted">
          Halaman {page} dari {totalHalaman} (Total {count} anggota dalam rekap)
        </p>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!hasPrevious}
            onClick={() => onPageChange(page - 1)}
          >
            Sebelumnya
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={!hasNext}
            onClick={() => onPageChange(page + 1)}
          >
            Berikutnya
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
