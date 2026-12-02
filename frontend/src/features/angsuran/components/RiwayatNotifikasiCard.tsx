import { CheckCircle2, Clock, MailCheck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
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
  page: number;
  hasNext: boolean;
  hasPrevious: boolean;
  isLoading: boolean;
  onPageChange: (nextPage: number) => void;
}

export function RiwayatNotifikasiCard({
  rows,
  count,
  page,
  hasNext,
  hasPrevious,
  isLoading,
  onPageChange,
}: RiwayatNotifikasiCardProps) {
  const columns: TableColumn<NotifikasiRiwayatItem>[] = [
    {
      key: 'waktu_kirim',
      header: 'Waktu Kirim',
      render: (row) => (
        <span className="text-xs text-ink-secondary">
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
          <p className="text-xs text-ink-muted">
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

  const totalHalaman = Math.max(1, Math.ceil(count / 20));

  return (
    <Card>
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
        <>
          <Table
            caption="Riwayat log pengiriman notifikasi pengingat tagihan"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
          />
          <CardFooter className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-muted">
              Halaman {page} dari {totalHalaman} (Total {count} log)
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
        </>
      )}
    </Card>
  );
}
