import { CalendarCheck, ReceiptText } from 'lucide-react';
import {
  Button,
  Card,
  CardBody,
  EmptyState,
  Skeleton,
  Table,
  type TableColumn,
} from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import type {
  BuktiPembayaranAngsuranItem,
  JadwalAngsuranKelolaItem,
} from '../hooks/useAngsuran';
import { StatusJadwalBadge } from './AngsuranBadges';

export interface AngsuranTableCardProps {
  rows: readonly JadwalAngsuranKelolaItem[];
  count: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  bolehCatatBayar: boolean;
  onLoadMore: () => void;
  onCatatPembayaran: (jadwal: JadwalAngsuranKelolaItem) => void;
  onLihatBukti: (jadwal: JadwalAngsuranKelolaItem, bukti: BuktiPembayaranAngsuranItem) => void;
}

export function AngsuranTableCard({
  rows,
  count,
  hasNextPage,
  isFetchingNextPage,
  isLoading,
  bolehCatatBayar,
  onLoadMore,
  onCatatPembayaran,
  onLihatBukti,
}: AngsuranTableCardProps) {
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

  if (rows.length === 0) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={<CalendarCheck className="h-6 w-6" aria-hidden="true" />}
            title="Belum ada jadwal angsuran"
            description="Tidak ditemukan jadwal angsuran aktif atau lunas pada filter pembiayaan ini."
          />
        </CardBody>
      </Card>
    );
  }

  const columns: TableColumn<JadwalAngsuranKelolaItem>[] = [
    {
      key: 'angsuran_ke',
      header: 'Bulan Ke',
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">Bulan ke-{row.angsuran_ke}</p>
          <p className="uang-tabular text-xs text-ink-muted">
            {row.anggota_nama} ({row.no_pembiayaan})
          </p>
        </div>
      ),
    },
    {
      key: 'jatuh_tempo',
      header: 'Jatuh Tempo',
      className: 'whitespace-nowrap',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="font-medium text-ink">{formatTanggal(row.jatuh_tempo)}</p>
          <p className="text-xs text-ink-muted">
            {row.tanggal_bayar
              ? `Dibayar: ${formatTanggal(row.tanggal_bayar)} (${row.cara_bayar_label ?? '-'})`
              : 'Cut-off Potong Gaji Tgl 24'}
          </p>
        </div>
      ),
    },
    {
      key: 'jumlah_angsuran',
      header: 'Jumlah',
      numeric: true,
      render: (row) => (
        <div className="text-right whitespace-nowrap">
          <p className="uang-tabular font-semibold text-ink">
            {formatRupiah(row.jumlah_angsuran)}
          </p>
          <p className="uang-tabular text-xs text-ink-muted">
            Pokok {formatRupiah(row.porsi_pokok)} • Margin {formatRupiah(row.porsi_margin)}
          </p>
        </div>
      ),
    },
    {
      key: 'status_bayar',
      header: 'Status',
      className: 'whitespace-nowrap',
      render: (row) => <StatusJadwalBadge status={row.status_bayar} />,
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'whitespace-nowrap text-right',
      render: (row) => {
        if (row.status_bayar === 'BELUM_LUNAS') {
          return bolehCatatBayar ? (
            <Button size="sm" onClick={() => onCatatPembayaran(row)}>
              Catat Pembayaran
            </Button>
          ) : (
            <span className="text-xs text-ink-muted">Menunggu Pembayaran</span>
          );
        }
        if (row.bukti) {
          return (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<ReceiptText className="h-4 w-4" aria-hidden="true" />}
              onClick={() => onLihatBukti(row, row.bukti as BuktiPembayaranAngsuranItem)}
            >
              Bukti Bayar
            </Button>
          );
        }
        return <span className="text-xs text-ink-muted">Lunas</span>;
      },
    },
  ];

  return (
    <Card className="overflow-hidden">
      <Table
        caption="Daftar jadwal dan status pembayaran angsuran pembiayaan"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        totalCount={count}
        itemLabel="jadwal angsuran"
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </Card>
  );
}
