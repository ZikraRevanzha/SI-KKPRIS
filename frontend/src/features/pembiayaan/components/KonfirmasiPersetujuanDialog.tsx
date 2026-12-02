import { useState } from 'react';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Button, Dialog, Field, Textarea, useToast } from '@/components/ui';
import { formatRupiah } from '@/lib/format';
import { usePersetujuanKasMutation } from '../hooks/usePembiayaan';

export interface TargetPersetujuanKas {
  id: number;
  noPembiayaan: string;
  noAntrean: number;
  anggotaNama: string;
  jenisAkadLabel: string;
  hargaPokok: string;
  tenorBulan: number;
  tujuanPembiayaan: string;
  sudahDiverifikasiBendahara: boolean;
}

export interface KonfirmasiPersetujuanDialogProps {
  target: TargetPersetujuanKas | null;
  keputusan: 'DISETUJUI' | 'DITOLAK';
  onClose: () => void;
}

/**
 * Modal Konfirmasi Persetujuan (Two-Man Rule: Bendahara -> Ketua)
 * sesuai wireframe 16 Konfirmasi Persetujuan.png dan AGENTS.md 6.6.
 */
export function KonfirmasiPersetujuanDialog({
  target,
  keputusan,
  onClose,
}: KonfirmasiPersetujuanDialogProps) {
  const { showToast } = useToast();
  const mutasi = usePersetujuanKasMutation();
  const [catatan, setCatatan] = useState('');
  const [galatLokal, setGalatLokal] = useState<string | null>(null);

  const adalahSetuju = keputusan === 'DISETUJUI';

  const handleTutup = () => {
    if (mutasi.isPending) {
      return;
    }
    setCatatan('');
    setGalatLokal(null);
    onClose();
  };

  const handleKonfirmasi = async () => {
    if (!target || mutasi.isPending) {
      return;
    }
    setGalatLokal(null);
    try {
      await mutasi.mutateAsync({
        pembiayaanId: target.id,
        values: {
          keputusan,
          catatan: catatan.trim(),
        },
      });
      showToast({
        variant: adalahSetuju ? 'success' : 'warning',
        title: adalahSetuju ? 'Pengeluaran kas disetujui' : 'Pengajuan pembiayaan ditolak',
        description: adalahSetuju
          ? `${target.noPembiayaan} disetujui Ketua. Bendahara kini dapat mencatat realisasi pencairan.`
          : `${target.noPembiayaan} telah ditolak pada tahap persetujuan kas.`,
      });
      setCatatan('');
      setGalatLokal(null);
      onClose();
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal memproses persetujuan kas.';
      setGalatLokal(pesan);
    }
  };

  return (
    <Dialog
      open={Boolean(target)}
      onClose={handleTutup}
      title="Konfirmasi Persetujuan"
      description={
        adalahSetuju
          ? 'Otorisasi pengeluaran kas oleh Ketua Koperasi (Two-Man Rule).'
          : 'Penolakan permohonan pengeluaran kas oleh Ketua Koperasi.'
      }
      size="lg"
      lightDismiss={!mutasi.isPending}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={mutasi.isPending}
            autoFocus={!adalahSetuju}
            onClick={handleTutup}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant={adalahSetuju ? 'primary' : 'danger'}
            loading={mutasi.isPending}
            loadingText={adalahSetuju ? 'Menyetujui…' : 'Menolak…'}
            onClick={() => void handleKonfirmasi()}
          >
            {adalahSetuju ? 'Setujui' : 'Tolak'}
          </Button>
        </>
      }
    >
      {target && (
        <div className="space-y-4">
          {/* Stepper Horizontal 2 Titik (Bendahara ——— Ketua) sesuai Konfirmasi Persetujuan.png */}
          <div
            className="flex items-center justify-center gap-3 rounded-lg border border-border bg-surface-subtle px-4 py-4"
            aria-label="Alur otorisasi Two-Man Rule"
          >
            <div className="flex flex-col items-center gap-1.5 text-center">
              <span
                className={
                  target.sudahDiverifikasiBendahara
                    ? 'flex h-9 w-9 items-center justify-center rounded-full bg-brand text-brand-ink'
                    : 'flex h-9 w-9 items-center justify-center rounded-full border-2 border-border-strong bg-surface text-ink-muted'
                }
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-medium text-ink">Bendahara</span>
              <span className="text-[11px] text-ink-muted">
                {target.sudahDiverifikasiBendahara ? 'Terverifikasi' : 'Pengajuan'}
              </span>
            </div>

            <div
              aria-hidden="true"
              className="mb-5 h-0.5 flex-1 bg-border-strong"
            />

            <div className="flex flex-col items-center gap-1.5 text-center">
              <span
                className={
                  adalahSetuju
                    ? 'flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-ink'
                    : 'flex h-9 w-9 items-center justify-center rounded-full bg-status-danger-bg text-status-danger'
                }
              >
                {adalahSetuju ? (
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <span className="text-xs font-semibold text-ink">Ketua</span>
              <span className="text-[11px] text-ink-muted">
                {adalahSetuju ? 'Menyetujui Kas' : 'Menolak Kas'}
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-md border border-border bg-surface p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">No. Pembiayaan</span>
              <span className="font-semibold text-ink">
                {target.noPembiayaan} (Antrean #{target.noAntrean})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">Anggota</span>
              <span className="font-medium text-ink">{target.anggotaNama}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-muted">Akad & Tenor</span>
              <span className="font-medium text-ink">
                {target.jenisAkadLabel} · {target.tenorBulan} bulan
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
              <span className="text-ink-muted">Nominal Pengeluaran Kas</span>
              <span className="uang-tabular text-sm font-semibold text-brand">
                {formatRupiah(target.hargaPokok)}
              </span>
            </div>
            <p className="border-t border-border pt-2 text-ink-secondary">
              Keperluan: {target.tujuanPembiayaan}
            </p>
          </div>

          <Field
            id="catatan-persetujuan-kas"
            label="Catatan Ketua (Opsional)"
            hint="Tercatat pada riwayat persetujuan dan Audit Trail."
          >
            <Textarea
              id="catatan-persetujuan-kas"
              rows={2}
              maxLength={255}
              placeholder={
                adalahSetuju
                  ? 'Contoh: Pengeluaran kas disetujui untuk segera direalisasikan Bendahara.'
                  : 'Contoh: Menunggu ketersediaan likuiditas kas bulan berikutnya.'
              }
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
            />
          </Field>

          {galatLokal && (
            <div
              role="alert"
              className="rounded-md border border-status-danger-border bg-status-danger-bg px-3 py-2 text-xs text-status-danger"
            >
              {galatLokal}
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
