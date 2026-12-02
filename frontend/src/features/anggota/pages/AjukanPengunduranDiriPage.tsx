import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Info } from 'lucide-react';
import { Link } from 'react-router';
import { ApiError } from '@/api/client';
import {
  Button,
  Card,
  CardBody,
  ConfirmDialog,
  ErrorState,
  Field,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from '@/components/ui';
import { apakahNominalNegatif, formatRupiah, formatTanggal } from '@/lib/format';
import { FileDropzone } from '../components/AnggotaStatusBadge';
import { RiwayatResignCard } from '../components/RiwayatResignCard';
import { useAjukanResignMutation, usePengunduranDiriSaya } from '../hooks/usePengunduranDiri';
import {
  ajukanResignSchema,
  validasiBerkasLokal,
  type AjukanResignFormValues,
} from '../schemas/anggotaSchemas';

export function AjukanPengunduranDiriPage() {
  const formId = useId();
  const { showToast } = useToast();
  const statusQuery = usePengunduranDiriSaya();
  const ajukanMutation = useAjukanResignMutation();

  const [berkasSurat, setBerkasSurat] = useState<File | null>(null);
  const [galatBerkas, setGalatBerkas] = useState<string | null>(null);
  const [progresUnggah, setProgresUnggah] = useState<number | null>(null);
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [konfirmasiData, setKonfirmasiData] = useState<AjukanResignFormValues | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<AjukanResignFormValues>({
    resolver: zodResolver(ajukanResignSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { alasan: '', keterangan: '' },
  });

  const handlePilihSurat = (file: File | null) => {
    const pesan = validasiBerkasLokal(file);
    if (pesan) {
      setGalatBerkas(pesan);
      setBerkasSurat(null);
      return;
    }
    setGalatBerkas(null);
    setBerkasSurat(file);
  };

  const onFormValid = handleSubmit((values) => {
    setGalatUmum(null);
    setKonfirmasiData(values);
  });

  const jalankanPengajuan = async () => {
    if (!konfirmasiData) {
      return;
    }
    if (berkasSurat) {
      setProgresUnggah(0);
    }
    try {
      const hasil = await ajukanMutation.mutateAsync({
        values: konfirmasiData,
        berkasSurat,
        onProgress: berkasSurat ? (persen) => setProgresUnggah(persen) : undefined,
      });
      setKonfirmasiData(null);
      setProgresUnggah(null);
      setBerkasSurat(null);
      reset({ alasan: '', keterangan: '' });
      showToast({
        variant: 'success',
        title: 'Permohonan pengunduran diri diajukan',
        description: `Estimasi selisih kliring: ${formatRupiah(hasil.selisih_akhir)}. Menunggu verifikasi Bendahara.`,
      });
    } catch (err) {
      setKonfirmasiData(null);
      setProgresUnggah(null);
      if (err instanceof ApiError) {
        if (err.detail.alasan?.[0]) {
          setError('alasan', { type: 'server', message: err.detail.alasan[0] });
        }
        if (err.detail.keterangan?.[0]) {
          setError('keterangan', { type: 'server', message: err.detail.keterangan[0] });
        }
        if (err.detail.surat_pengunduran_diri?.[0]) {
          setGalatBerkas(err.detail.surat_pengunduran_diri[0]);
        }
        if (!err.detail.alasan && !err.detail.keterangan && !err.detail.surat_pengunduran_diri) {
          setGalatUmum(err.pesan);
        }
      } else {
        setGalatUmum('Gagal mengirim permohonan pengunduran diri. Silakan coba lagi.');
      }
    }
  };

  if (statusQuery.isPending) {
    return (
      <section className="space-y-6">
        <PageHeader
          title="Ajukan Pengunduran Diri"
          description="Formulir permohonan berhenti dari keanggotaan Koperasi KKPRIS SMKN 1 Kota Solok beserta estimasi kliring saldo."
        />
        <Card>
          <CardBody className="space-y-4" aria-busy="true">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </CardBody>
        </Card>
      </section>
    );
  }

  if (statusQuery.isError) {
    return (
      <section className="space-y-6">
        <PageHeader
          title="Ajukan Pengunduran Diri"
          description="Formulir permohonan berhenti dari keanggotaan Koperasi KKPRIS SMKN 1 Kota Solok."
        />
        <ErrorState
          title="Gagal memuat data pengunduran diri"
          message={statusQuery.error.pesan}
          onRetry={() => void statusQuery.refetch()}
          isRetrying={statusQuery.isFetching}
        />
      </section>
    );
  }

  const data = statusQuery.data;
  const formTerkunci =
    data.pengajuan_aktif !== null || data.anggota_status === 'NON_AKTIF_KELUAR';
  const estimasiNegatif = apakahNominalNegatif(data.estimasi_selisih);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Ajukan Pengunduran Diri"
        description="Formulir permohonan berhenti dari keanggotaan Koperasi KKPRIS SMKN 1 Kota Solok beserta estimasi kliring simpanan dan kewajiban."
      />

      <Card>
        <CardBody className="space-y-5 p-6">
          {data.pengajuan_aktif && (
            <div
              role="status"
              className="rounded-md border border-status-warning-border bg-status-warning-bg px-4 py-3 text-sm text-status-warning"
            >
              Permohonan pengunduran diri Anda pada tanggal{' '}
              <strong>
                {formatTanggal(data.pengajuan_aktif.tanggal_pengajuan, { gaya: 'pendek' })}
              </strong>{' '}
              sedang <strong>Menunggu Verifikasi Bendahara</strong>.
            </div>
          )}

          {galatUmum && (
            <div
              role="alert"
              className="rounded-md border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm font-medium text-status-danger"
            >
              {galatUmum}
            </div>
          )}

          <form id={formId} onSubmit={onFormValid} noValidate className="space-y-5">
            <Field id={`${formId}-alasan`} label="Alasan" required error={errors.alasan?.message}>
              <Select
                id={`${formId}-alasan`}
                disabled={formTerkunci || ajukanMutation.isPending}
                hasError={Boolean(errors.alasan)}
                aria-describedby={errors.alasan ? `${formId}-alasan-error` : undefined}
                {...register('alasan')}
              >
                <option value="">Pilih alasan pengunduran diri</option>
                {data.pilihan_alasan.map((opsi) => (
                  <option key={opsi} value={opsi}>
                    {opsi}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              id={`${formId}-ket`}
              label="Keterangan"
              hint="Opsional · Misal nomor SK mutasi/pensiun atau tanggal efektif."
              error={errors.keterangan?.message}
            >
              <Textarea
                id={`${formId}-ket`}
                rows={4}
                disabled={formTerkunci || ajukanMutation.isPending}
                hasError={Boolean(errors.keterangan)}
                aria-describedby={
                  errors.keterangan ? `${formId}-ket-error` : `${formId}-ket-hint`
                }
                placeholder="Keterangan tambahan mengenai permohonan pengunduran diri..."
                {...register('keterangan')}
              />
            </Field>

            <FileDropzone
              id={`${formId}-surat`}
              label="Surat pengunduran diri"
              helperText={`Pastikan surat ditandatangani oleh ${data.anggota_nama} (${data.anggota_no}) · Maks. 5 MB`}
              file={berkasSurat}
              error={galatBerkas}
              disabled={formTerkunci || ajukanMutation.isPending}
              uploadProgress={progresUnggah}
              onFileChange={handlePilihSurat}
            />

            <div className="flex items-start gap-3 rounded-md border border-border bg-surface-subtle p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand">
                <Info className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-ink">
                  Total simpanan dikurangi sisa pembiayaan akan dihitung oleh Bendahara
                </p>
                <p className="text-xs text-ink-secondary">
                  Estimasi saat ini — Total Simpanan:{' '}
                  <strong className="uang-tabular text-ink">
                    {formatRupiah(data.estimasi_simpanan)}
                  </strong>{' '}
                  · Sisa Pembiayaan:{' '}
                  <strong className="uang-tabular text-ink">
                    {formatRupiah(data.estimasi_kewajiban)}
                  </strong>{' '}
                  · Estimasi Selisih:{' '}
                  <strong
                    className={
                      estimasiNegatif
                        ? 'uang-tabular text-status-danger'
                        : 'uang-tabular text-status-success'
                    }
                  >
                    {formatRupiah(data.estimasi_selisih)} ({data.estimasi_status_kliring_label})
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Link
                to="/beranda"
                className="inline-flex min-h-11 sm:min-h-10 items-center justify-center rounded-lg border border-border-input bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
              >
                Batal
              </Link>
              <Button
                type="submit"
                disabled={formTerkunci}
                loading={ajukanMutation.isPending}
                loadingText="Mengirim…"
              >
                Ajukan
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <RiwayatResignCard riwayat={data.riwayat_resign} />

      <ConfirmDialog
        open={konfirmasiData !== null}
        onClose={() => setKonfirmasiData(null)}
        onConfirm={() => void jalankanPengajuan()}
        variant="primary"
        title="Ajukan Pengunduran Diri?"
        description="Status keanggotaan Anda akan berubah menjadi Proses Resign dan Bendahara akan melakukan audit kliring akhir."
        confirmLabel="Ya, Ajukan Sekarang"
        loading={ajukanMutation.isPending}
        loadingText="Mengirim…"
      >
        <p className="text-sm text-ink-secondary">
          Estimasi selisih saat ini:{' '}
          <strong className="uang-tabular text-ink">{formatRupiah(data.estimasi_selisih)}</strong> (
          {data.estimasi_status_kliring_label}).
        </p>
      </ConfirmDialog>
    </section>
  );
}
