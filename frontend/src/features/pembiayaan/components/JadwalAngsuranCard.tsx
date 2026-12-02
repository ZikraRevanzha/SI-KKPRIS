import { useState } from 'react';
import { Info } from 'lucide-react';
import { Badge, Button, Card, Table, type TableColumn } from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import type { JadwalAngsuranItem, PembiayaanDetailResponse } from '../hooks/usePembiayaan';
import { StatusJadwalBadge } from './PembiayaanBadges';

const BARIS_PER_HALAMAN = 6;

export interface JadwalAngsuranCardProps {
  detail: PembiayaanDetailResponse;
}

export function JadwalAngsuranCard({ detail }: JadwalAngsuranCardProps) {
  const [halaman, setHalaman] = useState(1);
  const semuaBaris = detail.jadwal_angsuran;
  const totalHalaman = Math.max(1, Math.ceil(semuaBaris.length / BARIS_PER_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);
  const awalIdx = (halamanAktif - 1) * BARIS_PER_HALAMAN;
  const barisTampil = semuaBaris.slice(awalIdx, awalIdx + BARIS_PER_HALAMAN);

  const columns: readonly TableColumn<JadwalAngsuranItem>[] = [
    {
      key: 'angsuran_ke',
      header: 'Bulan Ke',
      render: (row) => (
        <span className="uang-tabular font-medium text-ink">Bulan ke-{row.angsuran_ke}</span>
      ),
    },
    {
      key: 'jatuh_tempo',
      header: 'Jatuh Tempo',
      render: (row) => formatTanggal(row.jatuh_tempo),
    },
    {
      key: 'porsi_pokok',
      header: 'Pokok',
      numeric: true,
      render: (row) => formatRupiah(row.porsi_pokok),
    },
    {
      key: 'porsi_margin',
      header: 'Margin',
      numeric: true,
      render: (row) => formatRupiah(row.porsi_margin),
    },
    {
      key: 'jumlah_angsuran',
      header: 'Total',
      numeric: true,
      render: (row) => formatRupiah(row.jumlah_angsuran),
    },
    {
      key: 'status_bayar',
      header: 'Status',
      render: (row) => <StatusJadwalBadge status={row.status_bayar} label={row.status_bayar_label} />,
    },
  ];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-base font-semibold text-ink">Jadwal Angsuran</h2>
          <p className="text-xs text-ink-secondary">
            {detail.jadwal_sudah_terbit
              ? `${detail.lunas_count} dari ${detail.tenor_bulan} angsuran telah lunas.`
              : 'Pratinjau kartu angsuran sebelum realisasi pencairan dicatat.'}
          </p>
        </div>
        {detail.ada_selisih_pembulatan && (
          <Badge variant="accent">Angsuran akhir serap sisa pembulatan</Badge>
        )}
      </div>

      {/* PENDING PND-07: tandai pratinjau awal angsuran sementara sebelum dikonfirmasi koperasi */}
      {!detail.jadwal_sudah_terbit && detail.catatan_jadwal && (
        <div
          role="note"
          className="flex items-start gap-2.5 border-b border-status-info-border bg-status-info-bg px-4 py-2.5 text-xs text-status-info sm:px-5"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <span className="font-semibold">[{detail.kode_pending_jadwal ?? 'PND-07'}]</span>{' '}
            {detail.catatan_jadwal}
          </p>
        </div>
      )}

      <div className="p-4 sm:p-5">
        <Table
          caption="Kartu jadwal angsuran pembiayaan"
          columns={columns}
          rows={barisTampil}
          rowKey={(row) => row.id ?? row.angsuran_ke}
        />

        <div className="mt-4 grid grid-cols-1 gap-2 rounded-md border border-border bg-surface-subtle p-3 text-xs sm:grid-cols-3">
          <div>
            <span className="text-ink-muted">Total Pokok Jadwal</span>
            <p className="uang-tabular mt-0.5 font-semibold text-ink">
              {formatRupiah(detail.total_pokok_jadwal)}
            </p>
          </div>
          <div>
            <span className="text-ink-muted">Total Margin Jadwal</span>
            <p className="uang-tabular mt-0.5 font-semibold text-ink">
              {formatRupiah(detail.total_margin_jadwal)}
            </p>
          </div>
          <div>
            <span className="text-ink-muted">Total Kewajiban Jadwal</span>
            <p className="uang-tabular mt-0.5 font-semibold text-brand">
              {formatRupiah(detail.total_angsuran_jadwal)}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-surface-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="text-xs text-ink-secondary">
          Menampilkan bulan{' '}
          <span className="uang-tabular font-semibold text-ink">
            {awalIdx + 1}–{Math.min(awalIdx + BARIS_PER_HALAMAN, semuaBaris.length)}
          </span>{' '}
          dari <span className="uang-tabular font-semibold text-ink">{semuaBaris.length}</span>{' '}
          angsuran
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={halamanAktif <= 1}
            onClick={() => setHalaman((prev) => Math.max(1, prev - 1))}
          >
            Sebelumnya
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={halamanAktif >= totalHalaman}
            onClick={() => setHalaman((prev) => Math.min(totalHalaman, prev + 1))}
          >
            Berikutnya
          </Button>
        </div>
      </div>
    </Card>
  );
}
