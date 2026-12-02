import { useId, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ApiError } from '@/api/client';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Skeleton,
  Textarea,
  useToast,
} from '@/components/ui';
import { apakahNominalNegatif, formatRupiah, formatTanggal } from '@/lib/format';
import {
  usePengunduranDiriDetail,
  useProsesResignMutation,
  type KeputusanResign,
} from '../hooks/usePengunduranDiri';
import { validasiBerkasLokal } from '../schemas/anggotaSchemas';
import { FileDropzone, StatusPengajuanResignBadge } from './AnggotaStatusBadge';
import { KliringRingkasanBox } from './KliringRingkasanBox';

export interface PanelPerhitunganResignProps {
  pengunduranId: number | null;
  adalahBendahara: boolean;
}

export function PanelPerhitunganResign({
  pengunduranId,
  adalahBendahara,
}: PanelPerhitunganResignProps) {
  const catatanId = useId();
  const { showToast } = useToast();
  const { data, isPending, isError, error, refetch, isFetching } =
    usePengunduranDiriDetail(pengunduranId);
  const prosesMutation = useProsesResignMutation();

  const [catatan, setCatatan] = useState('');
  const [beritaAcara, setBeritaAcara] = useState<File | null>(null);
  const [galatBerkas, setGalatBerkas] = useState<string | null>(null);
  const [progresUnggah, setProgresUnggah] = useState<number | null>(null);
  const [konfirmasiAksi, setKonfirmasiAksi] = useState<
    Exclude<KeputusanResign, 'HITUNG_ULANG'> | null
  >(null);

  if (pengunduranId === null) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Perhitungan</CardTitle>
        </CardHeader>
        <CardBody>
          <EmptyState
            title="Belum ada pengajuan dipilih"
            description="Pilih salah satu permohonan pengunduran diri pada tabel di sebelah kiri untuk meninjau perhitungan kliring."
          />
        </CardBody>
      </Card>
    );
  }

  if (isPending) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Perhitungan</CardTitle>
        </CardHeader>
        <CardBody className="space-y-4" aria-busy="true">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-28 w-full" />
        </CardBody>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Perhitungan</CardTitle>
        </CardHeader>
        <CardBody>
          <ErrorState
            title="Gagal memuat detail kliring"
            message={error.pesan}
            onRetry={() => void refetch()}
            isRetrying={isFetching}
          />
        </CardBody>
      </Card>
    );
  }

  const selisihNegatif = apakahNominalNegatif(data.selisih_akhir);
  const dapatDiproses = adalahBendahara && data.status_pengajuan === 'MENUNGGU_VERIFIKASI';

  const handlePilihBeritaAcara = (file: File | null) => {
    const pesan = validasiBerkasLokal(file);
    if (pesan) {
      setGalatBerkas(pesan);
      setBeritaAcara(null);
      return;
    }
    setGalatBerkas(null);
    setBeritaAcara(file);
  };

  const jalankanProses = async (keputusan: KeputusanResign) => {
    if (keputusan === 'VERIFIKASI' && beritaAcara) {
      setProgresUnggah(0);
    }
    try {
      const hasil = await prosesMutation.mutateAsync({
        pengunduranId: data.id,
        keputusan,
        catatan,
        beritaAcara: keputusan === 'VERIFIKASI' ? beritaAcara : null,
        onProgress:
          keputusan === 'VERIFIKASI' && beritaAcara
            ? (persen) => setProgresUnggah(persen)
            : undefined,
      });
      setKonfirmasiAksi(null);
      setProgresUnggah(null);
      setBeritaAcara(null);
      setCatatan('');

      if (keputusan === 'HITUNG_ULANG') {
        showToast({
          variant: 'info',
          title: 'Kliring diperbarui',
          description: `Selisih terbaru ${hasil.anggota_nama}: ${formatRupiah(hasil.selisih_akhir)}.`,
        });
      } else if (keputusan === 'TOLAK') {
        showToast({
          variant: 'warning',
          title: 'Pengajuan ditolak',
          description: `Permohonan ${hasil.anggota_nama} ditolak; status anggota kembali Aktif.`,
        });
      } else {
        showToast({
          variant: 'success',
          title: 'Kliring selesai diverifikasi',
          description: `${hasil.anggota_nama} (${hasil.anggota_no}) kini berstatus Non-Aktif Keluar.`,
        });
      }
    } catch (err) {
      setProgresUnggah(null);
      setKonfirmasiAksi(null);
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal memproses verifikasi kliring.';
      showToast({ variant: 'danger', title: 'Proses gagal', description: pesan });
    }
  };

  return (
    <>
      <Card>
        <CardHeader
          action={
            <StatusPengajuanResignBadge
              status={data.status_pengajuan}
              label={data.status_pengajuan_label}
            />
          }
        >
          <CardTitle>Perhitungan</CardTitle>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {data.anggota_no} — {data.anggota_nama}
          </p>
        </CardHeader>

        <CardBody className="space-y-4">
          <KliringRingkasanBox data={data} />

          {dapatDiproses ? (
            <div className="space-y-4 border-t border-border pt-4">
              <Field id={catatanId} label="Catatan Verifikasi (Opsional)">
                <Textarea
                  id={catatanId}
                  rows={2}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Catatan audit kliring atau alasan penolakan..."
                  disabled={prosesMutation.isPending}
                />
              </Field>

              <FileDropzone
                label="Berita Acara Kliring (Opsional)"
                helperText="PDF, JPG, JPEG, atau PNG (maks. 5 MB)"
                file={beritaAcara}
                error={galatBerkas}
                disabled={prosesMutation.isPending}
                uploadProgress={progresUnggah}
                onFileChange={handlePilihBeritaAcara}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={prosesMutation.isPending && konfirmasiAksi === null}
                  loadingText="Menghitung…"
                  onClick={() => void jalankanProses('HITUNG_ULANG')}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Hitung Ulang</span>
                </Button>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={prosesMutation.isPending}
                    onClick={() => setKonfirmasiAksi('TOLAK')}
                  >
                    Tolak
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={prosesMutation.isPending}
                    onClick={() => setKonfirmasiAksi('VERIFIKASI')}
                  >
                    Verifikasi
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="border-t border-border pt-3 text-xs text-ink-secondary">
              <p>
                Status keputusan: <strong className="text-ink">{data.status_pengajuan_label}</strong>
                {data.tanggal_keputusan
                  ? ` pada ${formatTanggal(data.tanggal_keputusan, { gaya: 'pendek' })}`
                  : ''}
                {data.bendahara_nama ? ` oleh ${data.bendahara_nama}` : ''}.
              </p>
              {!adalahBendahara && data.status_pengajuan === 'MENUNGGU_VERIFIKASI' && (
                <p className="mt-1 text-ink-muted">
                  Keputusan verifikasi atau penolakan kliring hanya dapat dilakukan oleh Bendahara.
                </p>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      <ConfirmDialog
        open={konfirmasiAksi === 'VERIFIKASI'}
        onClose={() => setKonfirmasiAksi(null)}
        onConfirm={() => void jalankanProses('VERIFIKASI')}
        variant="danger"
        title="Selesaikan Verifikasi Kliring?"
        description={`Keanggotaan ${data.anggota_nama} (${data.anggota_no}) akan diubah menjadi Non-Aktif Keluar dan akun loginnya akan dinonaktifkan.`}
        confirmLabel="Ya, Verifikasi & Nonaktifkan"
        loading={prosesMutation.isPending}
        loadingText="Memverifikasi…"
      >
        <p className="text-sm text-ink-secondary">
          Selisih kliring akhir:{' '}
          <strong className="uang-tabular text-ink">{formatRupiah(data.selisih_akhir)}</strong> (
          {selisihNegatif ? 'Disetor anggota ke Koperasi' : 'Dikembalikan ke anggota'}). Tindakan
          ini tidak dapat dibatalkan.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={konfirmasiAksi === 'TOLAK'}
        onClose={() => setKonfirmasiAksi(null)}
        onConfirm={() => void jalankanProses('TOLAK')}
        variant="primary"
        title="Tolak Permohonan Pengunduran Diri?"
        description={`Permohonan ${data.anggota_nama} (${data.anggota_no}) akan ditolak dan status keanggotaannya dikembalikan menjadi Aktif.`}
        confirmLabel="Ya, Tolak Pengajuan"
        loading={prosesMutation.isPending}
        loadingText="Memproses…"
      />
    </>
  );
}
