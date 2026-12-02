import { useState } from 'react';
import { Download } from 'lucide-react';
import { ApiError, downloadFile } from '@/api/client';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  EmptyState,
  Table,
  useToast,
  type TableColumn,
} from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import type { PengunduranDiriItem } from '../hooks/usePengunduranDiri';
import {
  StatusKliringBadge,
  StatusPengajuanResignBadge,
} from './AnggotaStatusBadge';

export function RiwayatResignCard({ riwayat }: { riwayat: readonly PengunduranDiriItem[] }) {
  const { showToast } = useToast();
  const [mengunduhId, setMengunduhId] = useState<number | null>(null);

  const handleUnduhSurat = async (item: PengunduranDiriItem) => {
    setMengunduhId(item.id);
    try {
      await downloadFile(
        `/api/v1/pengunduran-diri/${item.id}/berkas/?jenis=surat`,
        `surat_resign_${item.anggota_no.toLowerCase()}.pdf`,
      );
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengunduh berkas surat.';
      showToast({ variant: 'danger', title: 'Unduhan gagal', description: pesan });
    } finally {
      setMengunduhId(null);
    }
  };

  const columns: TableColumn<PengunduranDiriItem>[] = [
    {
      key: 'tanggal',
      header: 'Tanggal Pengajuan',
      render: (row) => formatTanggal(row.tanggal_pengajuan, { gaya: 'pendek' }),
    },
    {
      key: 'alasan',
      header: 'Alasan Keluar',
      render: (row) => <span className="font-medium text-ink">{row.alasan_keluar}</span>,
    },
    {
      key: 'simpanan',
      header: 'Total Simpanan',
      numeric: true,
      render: (row) => formatRupiah(row.total_hak_simpanan),
    },
    {
      key: 'kewajiban',
      header: 'Sisa Pembiayaan',
      numeric: true,
      render: (row) => formatRupiah(row.total_kewajiban_pembiayaan),
    },
    {
      key: 'selisih',
      header: 'Selisih Akhir',
      numeric: true,
      render: (row) => (
        <span className="font-bold text-ink">{formatRupiah(row.selisih_akhir)}</span>
      ),
    },
    {
      key: 'kliring',
      header: 'Status Kliring',
      render: (row) => (
        <StatusKliringBadge status={row.status_kliring} label={row.status_kliring_label} />
      ),
    },
    {
      key: 'status',
      header: 'Status Pengajuan',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <StatusPengajuanResignBadge
            status={row.status_pengajuan}
            label={row.status_pengajuan_label}
          />
          {row.surat_tersedia && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              loading={mengunduhId === row.id}
              loadingText="Mengunduh…"
              onClick={() => void handleUnduhSurat(row)}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Surat</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Status Permohonan Pengunduran Diri Saya</CardTitle>
      </CardHeader>
      {riwayat.length === 0 ? (
        <CardBody>
          <EmptyState
            title="Belum ada riwayat pengunduran diri"
            description="Riwayat pengajuan dan hasil perhitungan kliring Bendahara akan tampil di sini setelah Anda mengajukan permohonan."
          />
        </CardBody>
      ) : (
        <Table
          caption="Riwayat permohonan pengunduran diri saya"
          columns={columns}
          rows={riwayat}
          rowKey={(row) => row.id}
        />
      )}
    </Card>
  );
}
