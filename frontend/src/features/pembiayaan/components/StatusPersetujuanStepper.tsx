import { CheckCircle2, Circle, Info, XCircle } from 'lucide-react';
import { Card } from '@/components/ui';
import { formatTanggal } from '@/lib/format';
import type { PembiayaanDetailResponse } from '../hooks/usePembiayaan';

export interface StatusPersetujuanStepperProps {
  detail: PembiayaanDetailResponse;
}

export function StatusPersetujuanStepper({ detail }: StatusPersetujuanStepperProps) {
  const ditolak = detail.status === 'DITOLAK';

  const langkah = [
    {
      judul: 'Diajukan',
      selesai: detail.step_diajukan_selesai,
      gagal: false,
      sub: `${formatTanggal(detail.tanggal_pengajuan)} · Antrean #${detail.no_antrean}`,
      catatan: detail.verifikasi_bendahara
        ? `Verifikasi Bendahara (${detail.verifikasi_bendahara.pejabat_nama}): ${detail.verifikasi_bendahara.keputusan_label}${detail.verifikasi_bendahara.catatan ? ` — ${detail.verifikasi_bendahara.catatan}` : ''}`
        : 'Menunggu verifikasi administrasi Bendahara.',
    },
    {
      judul: 'Disetujui Ketua',
      selesai: detail.step_ketua_selesai,
      gagal: ditolak && detail.persetujuan_ketua?.keputusan === 'DITOLAK',
      sub: detail.persetujuan_ketua
        ? `${formatTanggal(detail.persetujuan_ketua.waktu_keputusan, { denganWaktu: true })} · ${detail.persetujuan_ketua.pejabat_nama}`
        : ditolak
          ? 'Ditolak sebelum tahap persetujuan Ketua'
          : 'Menunggu otorisasi pengeluaran kas Ketua (Two-Man Rule)',
      catatan: detail.persetujuan_ketua?.catatan ?? null,
    },
    {
      judul: 'Direalisasikan',
      selesai: detail.step_realisasi_selesai,
      gagal: false,
      sub: detail.realisasi
        ? `${formatTanggal(detail.realisasi.tanggal_realisasi)} · ${detail.realisasi.metode_pencairan_label}`
        : detail.step_ketua_selesai
          ? 'Siap dicatat realisasi pencairannya oleh Bendahara'
          : 'Menunggu persetujuan Ketua sebelum realisasi',
      catatan: detail.realisasi
        ? `Ref: ${detail.realisasi.nomor_referensi_bank} · Dicatat oleh ${detail.realisasi.bendahara_nama}`
        : null,
    },
  ];

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <h2 className="text-base font-semibold text-ink">Status Persetujuan</h2>
        <ol className="mt-4 space-y-4">
          {langkah.map((item, idx) => {
            const terakhir = idx === langkah.length - 1;
            return (
              <li key={item.judul} className="relative flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={
                      item.gagal
                        ? 'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-status-danger-bg text-status-danger'
                        : item.selesai
                          ? 'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-brand-ink'
                          : 'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface text-ink-muted'
                    }
                  >
                    {item.gagal ? (
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                    ) : item.selesai ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                  {!terakhir && (
                    <span
                      aria-hidden="true"
                      className={
                        item.selesai
                          ? 'mt-1 w-0.5 flex-1 bg-brand'
                          : 'mt-1 w-0.5 flex-1 bg-border'
                      }
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1 pb-2">
                  <p className="text-sm font-semibold text-ink">{item.judul}</p>
                  <p className="mt-0.5 text-xs text-ink-secondary">{item.sub}</p>
                  {item.catatan && (
                    <p className="mt-1.5 rounded-md bg-surface-subtle px-2.5 py-1.5 text-xs text-ink-secondary">
                      {item.catatan}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>

      <div
        role="note"
        className="flex items-start gap-3 rounded-lg border border-dashed border-border-strong bg-surface-subtle p-4 text-xs leading-relaxed text-ink-secondary"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        <p>Pencairan fisik dana dilakukan di luar sistem; sistem hanya mencatat konfirmasi.</p>
      </div>
    </div>
  );
}
