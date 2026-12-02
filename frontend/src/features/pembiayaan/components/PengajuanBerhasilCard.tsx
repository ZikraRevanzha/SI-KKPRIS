import { CheckCircle2, Download, FilePlus2, HandCoins } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ApiError, downloadFile } from '@/api/client';
import { Badge, Button, Card, CardBody, useToast } from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import type { PengajuanPembiayaanResponse } from '../hooks/usePengajuanPembiayaan';

interface PengajuanBerhasilCardProps {
  hasil: PengajuanPembiayaanResponse;
  onAjukanLagi: () => void;
}

export function PengajuanBerhasilCard({ hasil, onAjukanLagi }: PengajuanBerhasilCardProps) {
  const { showToast } = useToast();
  const [mengunduhId, setMengunduhId] = useState<number | null>(null);

  const handleUnduhAgunan = async (agunanId: number, endpoint: string, noReg: string) => {
    setMengunduhId(agunanId);
    try {
      await downloadFile(endpoint, `agunan_${noReg.replace(/\s+/g, '_')}`);
    } catch (err) {
      const pesan =
        err instanceof ApiError ? err.pesan : 'Gagal mengunduh berkas agunan. Silakan coba lagi.';
      showToast({ variant: 'danger', title: 'Unduhan gagal', description: pesan });
    } finally {
      setMengunduhId(null);
    }
  };

  return (
    <Card>
      <CardBody className="space-y-6 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-status-success-bg text-status-success"
          >
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-ink">Pengajuan Pembiayaan Berhasil Dikirim</h2>
              <Badge variant="info">{hasil.status_label}</Badge>
            </div>
            <p className="text-sm text-ink-secondary">
              Nomor Kontrak <strong className="text-ink">{hasil.no_pembiayaan}</strong> telah masuk
              antrean bulan ini dengan nomor antrean{' '}
              <strong className="uang-tabular text-ink">#{hasil.no_antrean}</strong>.
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-surface-subtle p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-muted">Akad Syariah</dt>
            <dd className="font-semibold text-ink">{hasil.jenis_akad_label}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Tanggal Pengajuan</dt>
            <dd className="font-semibold text-ink">{formatTanggal(hasil.tanggal_pengajuan)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Harga Pokok</dt>
            <dd className="uang-tabular font-semibold text-ink">
              {formatRupiah(hasil.harga_pokok)}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Tenor</dt>
            <dd className="uang-tabular font-semibold text-ink">{hasil.tenor_bulan} bulan</dd>
          </div>
          <div>
            <dt className="text-ink-muted">
              Angsuran/Bulan (Margin sementara {hasil.margin_persen}% · {hasil.kode_pending_margin})
            </dt>
            <dd className="uang-tabular text-base font-bold text-brand">
              {formatRupiah(hasil.angsuran_bulanan)}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Total Kewajiban</dt>
            <dd className="uang-tabular font-semibold text-ink">
              {formatRupiah(hasil.total_kewajiban)}
            </dd>
          </div>
        </dl>

        {hasil.agunan.length > 0 && (
          <div className="space-y-2 rounded-lg border border-border p-4">
            <h3 className="text-sm font-semibold text-ink">Dokumen Agunan Terlampir</h3>
            <ul className="space-y-2">
              {hasil.agunan.map((ag) => (
                <li
                  key={ag.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-ink">
                      {ag.jenis_agunan_label} · {ag.no_registrasi}
                    </p>
                    <p className="uang-tabular text-xs text-ink-muted">
                      Nilai taksiran: {formatRupiah(ag.nilai_taksiran)}
                    </p>
                  </div>
                  {ag.ada_berkas && ag.berkas_endpoint && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={mengunduhId === ag.id}
                      loadingText="Mengunduh…"
                      onClick={() =>
                        void handleUnduhAgunan(ag.id, ag.berkas_endpoint!, ag.no_registrasi)
                      }
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Unduh Berkas</span>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onAjukanLagi}>
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            <span>Ajukan Pembiayaan Baru</span>
          </Button>
          <Link
            to="/pembiayaan-saya"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover"
          >
            <HandCoins className="h-4 w-4" aria-hidden="true" />
            <span>Lihat Pembiayaan Saya</span>
          </Link>
        </div>
      </CardBody>
    </Card>
  );
}
