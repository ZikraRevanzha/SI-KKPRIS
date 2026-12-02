import { CalendarClock, Eye, Pencil } from 'lucide-react';
import { Link } from 'react-router';
import {
  Button,
  Card,
  CardBody,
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
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  bolehEditToko: boolean;
  labelPeriode: string;
  onLoadMore: () => void;
  onEditBelanjaToko: (detail: DetailRekapGajiItem) => void;
  onGenerateRekap?: () => void;
}

export function RekapGajiTableCard({
  rekapAktif,
  rows,
  count,
  hasNextPage,
  isFetchingNextPage,
  isLoading,
  bolehEditToko,
  labelPeriode,
  onLoadMore,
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
            <span className="uang-tabular whitespace-nowrap">{row.anggota_no}</span>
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
        <div className="text-right whitespace-nowrap">
          <p className="uang-tabular">{formatRupiah(row.nominal_angsuran)}</p>
          {row.no_pembiayaan ? (
            <p className="uang-tabular text-xs text-ink-muted">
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
      className: 'whitespace-nowrap text-right',
      render: (row) => (
        <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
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
            className="inline-flex h-10 sm:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border-input bg-surface px-2.5 text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simpanan</span>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border bg-surface-subtle px-4 py-3.5 sm:px-5">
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

      <Table
        caption={`Rincian Rekap Potong Gaji ${rekapAktif.kode_rekap}`}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        totalCount={count}
        itemLabel="anggota dalam rekap"
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </Card>
  );
}
