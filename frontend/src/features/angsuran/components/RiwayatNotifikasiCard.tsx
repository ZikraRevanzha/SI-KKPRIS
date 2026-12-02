import { CheckCircle2, Clock, MailCheck } from 'lucide-react';
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
  Table,
  type TableColumn,
} from '@/components/ui';
import { formatTanggal } from '@/lib/format';
import type { NotifikasiRiwayatItem } from '../hooks/useAngsuran';

export interface RiwayatNotifikasiCardProps {
  rows: readonly NotifikasiRiwayatItem[];
  count: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isLoading: boolean;
  onLoadMore: () => void;
}

export function RiwayatNotifikasiCard({
  rows,
  count,
  hasNextPage,
  isFetchingNextPage,
  isLoading,
  onLoadMore,
}: RiwayatNotifikasiCardProps) {
  const columns: TableColumn<NotifikasiRiwayatItem>[] = [
    {
      key: 'waktu_kirim',
      header: 'Waktu Kirim',
      className: 'whitespace-nowrap',
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-ink-secondary">
          {formatTanggal(row.waktu_kirim, { denganWaktu: true, gaya: 'pendek' })}
        </span>
      ),
    },
    {
      key: 'anggota',
      header: 'Anggota',
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.anggota_nama}</p>
          <p className="uang-tabular whitespace-nowrap text-xs text-ink-muted">
            {row.anggota_no} • {row.no_pembiayaan} (Ke-{row.angsuran_ke})
          </p>
        </div>
      ),
    },
    {
      key: 'kanal',
      header: 'Kanal & Tujuan',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.kanal_kirim_label}</p>
          <p className="text-xs text-ink-muted">{row.tujuan_kirim}</p>
        </div>
      ),
    },
    {
      key: 'isi_pesan',
      header: 'Ringkasan Pesan',
      render: (row) => (
        <p className="line-clamp-2 max-w-md text-xs text-ink-secondary">{row.isi_pesan}</p>
      ),
    },
    {
      key: 'status_kirim',
      header: 'Status',
      className: 'whitespace-nowrap',
      render: (row) =>
        row.status_kirim === 'TERKIRIM' ? (
          <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}>
            {row.status_kirim_label}
          </Badge>
        ) : (
          <Badge variant="neutral" icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}>
            {row.status_kirim_label}
          </Badge>
        ),
    },
  ];

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>Log Pengiriman Notifikasi</CardTitle>
        <Badge variant="neutral" icon={<MailCheck className="h-3.5 w-3.5" aria-hidden="true" />}>
          {count} Log
        </Badge>
      </CardHeader>

      {isLoading ? (
        <CardBody className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-11 w-full" />
          ))}
        </CardBody>
      ) : rows.length === 0 ? (
        <CardBody>
          <EmptyState
            icon={<MailCheck className="h-6 w-6" aria-hidden="true" />}
            title="Belum ada riwayat notifikasi"
            description="Riwayat pengiriman pengingat tagihan akan tampil di sini setelah Anda mengirim notifikasi."
          />
        </CardBody>
      ) : (
        <Table
          caption="Riwayat log pengiriman notifikasi pengingat tagihan"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          totalCount={count}
          itemLabel="log"
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={onLoadMore}
        />
      )}
    </Card>
  );
}
