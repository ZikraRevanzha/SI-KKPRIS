import { useState } from 'react';
import { ApiError } from '@/api/client';
import { Button, ConfirmDialog, Dialog, Field, Select, Textarea, useToast } from '@/components/ui';
import { formatRupiah } from '@/lib/format';
import {
  useVerifikasiBendaharaMutation,
  type PembiayaanDetailResponse,
} from '../hooks/usePembiayaan';

export interface VerifikasiBendaharaDialogProps {
  open: boolean;
  detail: PembiayaanDetailResponse;
  onClose: () => void;
}

export function VerifikasiBendaharaDialog({
  open,
  detail,
  onClose,
}: VerifikasiBendaharaDialogProps) {
  const { showToast } = useToast();
  const mutasi = useVerifikasiBendaharaMutation();
  const [keputusan, setKeputusan] = useState<'DISETUJUI' | 'DITOLAK'>('DISETUJUI');
  const [catatan, setCatatan] = useState('');
  const [konfirmasiTerbuka, setKonfirmasiTerbuka] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const handleTutup = () => {
    if (mutasi.isPending) {
      return;
    }
    setKeputusan('DISETUJUI');
    setCatatan('');
    setGalat(null);
    setKonfirmasiTerbuka(false);
    onClose();
  };

  const handleEksekusi = async () => {
    if (mutasi.isPending) {
      return;
    }
    setGalat(null);
    try {
      await mutasi.mutateAsync({
        pembiayaanId: detail.id,
        values: { keputusan, catatan: catatan.trim() },
      });
      showToast({
        variant: keputusan === 'DISETUJUI' ? 'success' : 'warning',
        title:
          keputusan === 'DISETUJUI'
            ? 'Verifikasi Bendahara selesai'
            : 'Pengajuan ditolak Bendahara',
        description:
          keputusan === 'DISETUJUI'
            ? `${detail.no_pembiayaan} diteruskan ke antrean Persetujuan Kas Ketua.`
            : `${detail.no_pembiayaan} telah ditolak pada tahap verifikasi administrasi.`,
      });
      setKeputusan('DISETUJUI');
      setCatatan('');
      setGalat(null);
      setKonfirmasiTerbuka(false);
      onClose();
    } catch (err) {
      setKonfirmasiTerbuka(false);
      setGalat(err instanceof ApiError ? err.pesan : 'Gagal memproses verifikasi Bendahara.');
    }
  };

  return (
    <>
      <Dialog
        open={open && !konfirmasiTerbuka}
        onClose={handleTutup}
        title="Verifikasi Administrasi (Level 1)"
        description={`Verifikasi berkas pengajuan ${detail.no_pembiayaan} sebelum diteruskan ke Ketua.`}
        size="lg"
        lightDismiss={!mutasi.isPending}
        footer={
          <>
            <Button type="button" variant="secondary" disabled={mutasi.isPending} onClick={handleTutup}>
              Batal
            </Button>
            <Button
              type="button"
              variant={keputusan === 'DISETUJUI' ? 'primary' : 'danger'}
              disabled={mutasi.isPending}
              onClick={() => setKonfirmasiTerbuka(true)}
            >
              {keputusan === 'DISETUJUI' ? 'Teruskan ke Ketua' : 'Tolak Pengajuan'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-md border border-border bg-surface-subtle p-3 text-xs">
            <p className="font-semibold text-ink">
              {detail.anggota_nama} ({detail.anggota_no})
            </p>
            <p className="mt-1 text-ink-secondary">
              {detail.jenis_akad_label} · Pokok{' '}
              <span className="uang-tabular font-semibold text-ink">
                {formatRupiah(detail.harga_pokok)}
              </span>{' '}
              · Tenor {detail.tenor_bulan} bulan
            </p>
          </div>

          <Field id="verifikasi-keputusan" label="Keputusan Verifikasi" required>
            <Select
              id="verifikasi-keputusan"
              value={keputusan}
              onChange={(e) => setKeputusan(e.target.value as 'DISETUJUI' | 'DITOLAK')}
            >
              <option value="DISETUJUI">Setujui & Teruskan ke Ketua</option>
              <option value="DITOLAK">Tolak Pengajuan</option>
            </Select>
          </Field>

          <Field
            id="verifikasi-catatan"
            label="Catatan Bendahara (Opsional)"
            hint="Contoh: Kelengkapan administrasi dan agunan telah diperiksa."
          >
            <Textarea
              id="verifikasi-catatan"
              rows={3}
              maxLength={255}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
            />
          </Field>

          {galat && (
            <div
              role="alert"
              className="rounded-md border border-status-danger-border bg-status-danger-bg px-3 py-2 text-xs text-status-danger"
            >
              {galat}
            </div>
          )}
        </div>
      </Dialog>

      <ConfirmDialog
        open={konfirmasiTerbuka}
        onClose={() => setKonfirmasiTerbuka(false)}
        onConfirm={() => void handleEksekusi()}
        title={
          keputusan === 'DISETUJUI'
            ? 'Konfirmasi Verifikasi Bendahara'
            : 'Konfirmasi Penolakan Pengajuan'
        }
        description={
          keputusan === 'DISETUJUI'
            ? `Pengajuan ${detail.no_pembiayaan} akan diteruskan ke Ketua untuk persetujuan pengeluaran kas.`
            : `Pengajuan ${detail.no_pembiayaan} akan berstatus Ditolak dan tidak dapat diproses ulang.`
        }
        confirmLabel={keputusan === 'DISETUJUI' ? 'Ya, Teruskan' : 'Ya, Tolak'}
        loading={mutasi.isPending}
        loadingText="Menyimpan…"
        variant={keputusan === 'DISETUJUI' ? 'primary' : 'danger'}
      />
    </>
  );
}
