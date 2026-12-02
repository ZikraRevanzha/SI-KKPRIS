import { useState } from 'react';
import { AlertTriangle, Download, FileText, ShieldCheck } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Badge, Button, Card, useToast } from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import {
  unduhBerkasAgunan,
  unduhBuktiRealisasi,
  type PembiayaanDetailResponse,
} from '../hooks/usePembiayaan';
import { StatusPembiayaanBadge } from './PembiayaanBadges';

export interface RingkasanAkadCardProps {
  detail: PembiayaanDetailResponse;
}

export function RingkasanAkadCard({ detail }: RingkasanAkadCardProps) {
  const { showToast } = useToast();
  const [unduhId, setUnduhId] = useState<string | null>(null);

  const handleUnduhAgunan = async (agunanId: number, noRegistrasi: string) => {
    const kunci = `agunan-${agunanId}`;
    setUnduhId(kunci);
    try {
      await unduhBerkasAgunan(agunanId, noRegistrasi);
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengunduh berkas agunan.';
      showToast({ variant: 'danger', title: 'Gagal mengunduh', description: pesan });
    } finally {
      setUnduhId(null);
    }
  };

  const handleUnduhBukti = async () => {
    setUnduhId('bukti-realisasi');
    try {
      await unduhBuktiRealisasi(detail.id, detail.no_pembiayaan);
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengunduh bukti pencairan.';
      showToast({ variant: 'danger', title: 'Gagal mengunduh', description: pesan });
    } finally {
      setUnduhId(null);
    }
  };

  return (
    <Card className="space-y-5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Ringkasan Akad</h2>
          <p className="text-xs text-ink-secondary">
            {detail.no_pembiayaan} · Antrean #{detail.no_antrean} · Diajukan{' '}
            {formatTanggal(detail.tanggal_pengajuan)}
          </p>
        </div>
        <StatusPembiayaanBadge status={detail.status} label={detail.status_label} />
      </div>

      {/* Grid 2 kolom sesuai wireframe 14 Detail Pembiayaan.png */}
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
        <div className="flex items-baseline justify-between gap-3 border-b border-surface-subtle pb-2">
          <dt className="text-ink-muted">Anggota</dt>
          <dd className="text-right font-medium text-ink">
            {detail.anggota_nama}{' '}
            <span className="text-xs text-ink-muted">({detail.anggota_no})</span>
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-b border-surface-subtle pb-2">
          <dt className="text-ink-muted">Akad</dt>
          <dd className="text-right font-medium text-ink">
            {detail.jenis_akad_label} ({detail.metode_margin})
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-3 border-b border-surface-subtle pb-2">
          <dt className="text-ink-muted">Jumlah (Pokok)</dt>
          <dd className="uang-tabular text-right font-semibold text-ink">
            {formatRupiah(detail.harga_pokok)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-b border-surface-subtle pb-2">
          <dt className="text-ink-muted">Margin/Ujrah ({detail.margin_persen}%/bln)</dt>
          <dd className="uang-tabular text-right font-medium text-ink">
            {formatRupiah(detail.total_margin)}
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-3 border-b border-surface-subtle pb-2">
          <dt className="text-ink-muted">Tenor</dt>
          <dd className="uang-tabular text-right font-medium text-ink">
            {detail.tenor_bulan} bulan
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-b border-surface-subtle pb-2">
          <dt className="text-ink-muted">Angsuran/Bulan</dt>
          <dd className="uang-tabular text-right font-semibold text-brand">
            {formatRupiah(detail.angsuran_bulanan)}
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-3 border-b border-surface-subtle pb-2">
          <dt className="text-ink-muted">Total Kewajiban</dt>
          <dd className="uang-tabular text-right font-semibold text-ink">
            {formatRupiah(detail.total_kewajiban)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-b border-surface-subtle pb-2">
          <dt className="text-ink-muted">Sisa Kewajiban</dt>
          <dd className="uang-tabular text-right font-semibold text-ink">
            {formatRupiah(detail.sisa_kewajiban)}
          </dd>
        </div>
      </dl>

      <div className="rounded-md bg-surface-subtle p-3 text-xs text-ink-secondary">
        <span className="font-semibold text-ink">Tujuan Pembiayaan:</span> {detail.tujuan_pembiayaan}
      </div>

      {/* PENDING PND-01 & PND-02: penanda aturan sementara */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
        <Badge variant="warning" icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}>
          {detail.kode_pending_margin}: {detail.catatan_margin}
        </Badge>
        {detail.kode_pending_akad && detail.catatan_akad && (
          <Badge variant="info">{detail.kode_pending_akad}: Perlakuan Hawalah sementara</Badge>
        )}
      </div>

      {/* Agunan jika terlampir */}
      {detail.agunan.length > 0 && (
        <div className="space-y-2 border-t border-border pt-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Dokumen Agunan</span>
          </h3>
          <div className="space-y-2">
            {detail.agunan.map((ag) => (
              <div
                key={ag.id}
                className="flex flex-col gap-2 rounded-md border border-border bg-surface-subtle p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-ink">
                    {ag.jenis_agunan_label} · {ag.no_registrasi}
                  </p>
                  <p className="text-ink-secondary">
                    Nilai taksiran:{' '}
                    <span className="uang-tabular font-medium text-ink">
                      {formatRupiah(ag.nilai_taksiran)}
                    </span>
                  </p>
                </div>
                {ag.ada_berkas && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={unduhId === `agunan-${ag.id}`}
                    loadingText="Mengunduh…"
                    onClick={() => void handleUnduhAgunan(ag.id, ag.no_registrasi)}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Unduh Berkas</span>
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Realisasi Pencairan jika sudah dicatat */}
      {detail.realisasi && (
        <div className="space-y-2 border-t border-border pt-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <FileText className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Konfirmasi Realisasi Pencairan</span>
          </h3>
          <div className="flex flex-col gap-3 rounded-md border border-status-success-border bg-status-success-bg p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-status-success">
              <p className="font-semibold">
                Cair {formatRupiah(detail.realisasi.nominal_cair)} via{' '}
                {detail.realisasi.metode_pencairan_label}
              </p>
              <p>
                Tanggal {formatTanggal(detail.realisasi.tanggal_realisasi)} · Ref:{' '}
                {detail.realisasi.nomor_referensi_bank} · Oleh {detail.realisasi.bendahara_nama}
              </p>
            </div>
            {detail.realisasi.ada_bukti_fisik && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={unduhId === 'bukti-realisasi'}
                loadingText="Mengunduh…"
                onClick={() => void handleUnduhBukti()}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh Bukti</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
