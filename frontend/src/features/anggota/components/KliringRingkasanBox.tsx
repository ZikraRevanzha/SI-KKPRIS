import { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileText } from 'lucide-react';
import { ApiError, downloadFile } from '@/api/client';
import { Button, useToast } from '@/components/ui';
import { apakahNominalNegatif, formatRupiah, formatTanggal } from '@/lib/format';
import type { PengunduranDiriDetail } from '../hooks/usePengunduranDiri';

export function KliringRingkasanBox({ data }: { data: PengunduranDiriDetail }) {
  const { showToast } = useToast();
  const [mengunduhJenis, setMengunduhJenis] = useState<'surat' | 'berita_acara' | null>(null);
  const selisihNegatif = apakahNominalNegatif(data.selisih_akhir);

  const handleUnduhBerkas = async (jenis: 'surat' | 'berita_acara') => {
    setMengunduhJenis(jenis);
    try {
      const namaFile =
        jenis === 'surat'
          ? `surat_resign_${data.anggota_no.toLowerCase()}.pdf`
          : `berita_acara_${data.anggota_no.toLowerCase()}.pdf`;
      await downloadFile(`/api/v1/pengunduran-diri/${data.id}/berkas/?jenis=${jenis}`, namaFile);
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengunduh berkas.';
      showToast({ variant: 'danger', title: 'Unduhan gagal', description: pesan });
    } finally {
      setMengunduhJenis(null);
    }
  };

  return (
    <div className="space-y-4">
      <dl className="divide-y divide-border rounded-md border border-border bg-surface">
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
          <dt className="text-ink-secondary">Total Simpanan</dt>
          <dd className="uang-tabular font-semibold text-ink">
            {formatRupiah(data.total_hak_simpanan)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
          <dt className="text-ink-secondary">Sisa Pembiayaan</dt>
          <dd className="uang-tabular font-semibold text-ink">
            {formatRupiah(data.total_kewajiban_pembiayaan)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 bg-surface-subtle px-4 py-3 text-sm font-bold text-ink">
          <dt>Selisih</dt>
          <dd className="uang-tabular text-base">{formatRupiah(data.selisih_akhir)}</dd>
        </div>
      </dl>

      <div className="rounded-md border border-dashed border-border-strong bg-surface-subtle px-3.5 py-2.5">
        <p className="text-xs font-semibold text-ink-secondary">Rincian Saldo 5 Skema Simpanan</p>
        <div className="mt-1.5 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
          {data.rincian_simpanan.map((rs) => (
            <div key={rs.kode} className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">{rs.kode}</span>
              <span className="uang-tabular font-semibold text-ink">{formatRupiah(rs.saldo)}</span>
            </div>
          ))}
        </div>
      </div>

      <div
        className={
          selisihNegatif
            ? 'flex items-start gap-2.5 rounded-md border border-status-danger-border bg-status-danger-bg p-3.5 text-sm text-status-danger'
            : 'flex items-start gap-2.5 rounded-md border border-status-success-border bg-status-success-bg p-3.5 text-sm text-status-success'
        }
      >
        {selisihNegatif ? (
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        )}
        <div>
          <p className="text-xs font-medium">Dikembalikan ke anggota / Disetor anggota</p>
          <p className="mt-0.5 font-semibold">
            {selisihNegatif
              ? `Disetor anggota ke Koperasi sebesar ${formatRupiah(data.selisih_akhir)}`
              : `Dikembalikan ke anggota sebesar ${formatRupiah(data.selisih_akhir)}`}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-medium text-ink">Surat pengunduran diri</h3>
        <div className="rounded-md border border-border bg-surface-subtle p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-semibold text-ink">{data.alasan_keluar}</p>
              <p className="text-xs text-ink-muted">
                Diajukan {formatTanggal(data.tanggal_pengajuan, { gaya: 'pendek' })}
              </p>
              <p className="truncate text-xs text-ink-secondary">
                Berkas: {data.surat_permohonan_url}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {data.surat_tersedia ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={mengunduhJenis === 'surat'}
                loadingText="Mengunduh…"
                onClick={() => void handleUnduhBerkas('surat')}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh Surat</span>
              </Button>
            ) : (
              <span className="text-xs text-ink-muted">Berkas fisik surat tidak diunggah.</span>
            )}
            {data.berita_acara_tersedia && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={mengunduhJenis === 'berita_acara'}
                loadingText="Mengunduh…"
                onClick={() => void handleUnduhBerkas('berita_acara')}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh Berita Acara</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
