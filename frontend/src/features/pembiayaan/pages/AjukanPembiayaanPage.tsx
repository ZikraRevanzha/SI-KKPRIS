import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { ApiError } from '@/api/client';
import {
  Card,
  CardBody,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  useToast,
} from '@/components/ui';
import { apakahNominalPositif, formatRupiah } from '@/lib/format';
import { stepTransitionProps } from '@/lib/motion';
import { PengajuanBerhasilCard } from '../components/PengajuanBerhasilCard';
import { PeriodePengajuanBanner } from '../components/PeriodePengajuanBanner';
import { StepAgunan } from '../components/StepAgunan';
import { StepNominalTenor } from '../components/StepNominalTenor';
import { StepPilihAkad } from '../components/StepPilihAkad';
import { WizardStepper, type WizardStepNumber } from '../components/WizardStepper';
import {
  useAjukanPembiayaanMutation,
  useReferensiPengajuan,
  useSimulasiPembiayaan,
  type PengajuanPembiayaanResponse,
} from '../hooks/usePengajuanPembiayaan';
import {
  ajukanPembiayaanSchema,
  validasiBerkasAgunanLokal,
  type AjukanPembiayaanFormValues,
} from '../schemas/pembiayaanSchemas';

function buatKunciIdempotensi(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ajk-${crypto.randomUUID()}`;
  }
  return `ajk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function AjukanPembiayaanPage() {
  const formId = useId();
  const { showToast } = useToast();
  const referensiQuery = useReferensiPengajuan();
  const ajukanMutation = useAjukanPembiayaanMutation();

  const [stepAktif, setStepAktif] = useState<WizardStepNumber>(1);
  const [berkasAgunan, setBerkasAgunan] = useState<File | null>(null);
  const [galatBerkas, setGalatBerkas] = useState<string | null>(null);
  const [progresUnggah, setProgresUnggah] = useState<number | null>(null);
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [konfirmasiData, setKonfirmasiData] = useState<AjukanPembiayaanFormValues | null>(null);
  const [hasilPengajuan, setHasilPengajuan] = useState<PengajuanPembiayaanResponse | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => buatKunciIdempotensi());

  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    trigger,
    reset,
    formState: { errors },
  } = useForm<AjukanPembiayaanFormValues>({
    resolver: zodResolver(ajukanPembiayaanSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      jenis_akad_id: 0,
      harga_pokok: '12000000.00',
      tenor_bulan: 12,
      tujuan_pembiayaan: '',
      jenis_agunan: '',
      no_registrasi: '',
      nilai_taksiran: '',
    },
  });

  const watchedAkadId = useWatch({ control, name: 'jenis_akad_id' });
  const watchedPokok = useWatch({ control, name: 'harga_pokok' });
  const watchedTenor = useWatch({ control, name: 'tenor_bulan' });

  // Tetapkan akad pertama secara otomatis saat referensi selesai dimuat
  const akadDefaultId = referensiQuery.data?.daftar_akad[0]?.id ?? 0;
  const akadEfektifId = watchedAkadId > 0 ? watchedAkadId : akadDefaultId;

  useEffect(() => {
    if (watchedAkadId === 0 && akadDefaultId > 0) {
      setValue('jenis_akad_id', akadDefaultId, { shouldValidate: false });
    }
  }, [akadDefaultId, setValue, watchedAkadId]);

  // Debounce nominal 250 ms sebelum memanggil endpoint simulasi server
  const [debouncedPokok, setDebouncedPokok] = useState(watchedPokok);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPokok(watchedPokok);
    }, 250);
    return () => clearTimeout(timer);
  }, [watchedPokok]);

  const simulasiParams = useMemo(
    () => ({
      jenis_akad_id: akadEfektifId > 0 ? akadEfektifId : null,
      harga_pokok: debouncedPokok,
      tenor_bulan: watchedTenor,
    }),
    [akadEfektifId, debouncedPokok, watchedTenor],
  );

  const simulasiQuery = useSimulasiPembiayaan(
    simulasiParams,
    Boolean(referensiQuery.data) && stepAktif >= 2,
  );

  const wajibAgunan = Boolean(simulasiQuery.data?.wajib_agunan);

  const fokusField = (idElemen: string) => {
    setTimeout(() => {
      const el = document.getElementById(idElemen);
      el?.focus();
    }, 0);
  };

  const handlePilihBerkas = (file: File | null) => {
    const pesan = validasiBerkasAgunanLokal(file);
    if (pesan) {
      setGalatBerkas(pesan);
      setBerkasAgunan(null);
      return;
    }
    setGalatBerkas(null);
    setBerkasAgunan(file);
  };

  const handleLanjutDariStep1 = async () => {
    setGalatUmum(null);
    const valid = await trigger('jenis_akad_id');
    if (valid) {
      setStepAktif(2);
    }
  };

  const handleLanjutDariStep2 = async () => {
    setGalatUmum(null);
    const valid = await trigger(['harga_pokok', 'tenor_bulan', 'tujuan_pembiayaan']);
    if (!valid) {
      if (errors.harga_pokok) {
        fokusField(`${formId}-harga-pokok`);
      } else if (errors.tenor_bulan) {
        fokusField(`${formId}-tenor`);
      }
      return;
    }
    setStepAktif(3);
  };

  const handleNavigasiStepper = async (tujuan: WizardStepNumber) => {
    setGalatUmum(null);
    if (tujuan <= stepAktif) {
      setStepAktif(tujuan);
      return;
    }
    if (stepAktif === 1) {
      const ok1 = await trigger('jenis_akad_id');
      if (!ok1) return;
      if (tujuan === 2) {
        setStepAktif(2);
        return;
      }
    }
    const ok2 = await trigger(['harga_pokok', 'tenor_bulan', 'tujuan_pembiayaan']);
    if (ok2) {
      setStepAktif(tujuan);
    }
  };

  const onFormValid = handleSubmit((values) => {
    setGalatUmum(null);
    if (wajibAgunan) {
      let adaKurang = false;
      if (!values.jenis_agunan) {
        setError('jenis_agunan', {
          type: 'manual',
          message: 'Jenis agunan wajib dipilih untuk pembiayaan di atas Rp 70.000.000.',
        });
        adaKurang = true;
      }
      if (!values.no_registrasi.trim()) {
        setError('no_registrasi', {
          type: 'manual',
          message: 'Nomor BPKB / Sertifikat wajib diisi untuk pembiayaan di atas Rp 70.000.000.',
        });
        adaKurang = true;
      }
      if (!berkasAgunan) {
        setGalatBerkas(
          'Pembiayaan di atas Rp 70.000.000 wajib melampirkan berkas dokumen agunan (BPKB / Sertifikat).',
        );
        adaKurang = true;
      }
      if (adaKurang) {
        if (!values.jenis_agunan) {
          fokusField(`${formId}-jenis-agunan`);
        } else if (!values.no_registrasi.trim()) {
          fokusField(`${formId}-no-registrasi`);
        } else {
          fokusField(`${formId}-berkas-agunan`);
        }
        return;
      }
    }
    setKonfirmasiData(values);
  });

  const jalankanSubmitPengajuan = async () => {
    if (!konfirmasiData) return;
    if (berkasAgunan) {
      setProgresUnggah(0);
    }

    try {
      const hasil = await ajukanMutation.mutateAsync({
        values: konfirmasiData,
        berkasAgunan,
        idempotencyKey,
        onProgress: berkasAgunan ? (persen) => setProgresUnggah(persen) : undefined,
      });
      setKonfirmasiData(null);
      setProgresUnggah(null);
      setHasilPengajuan(hasil);
      setIdempotencyKey(buatKunciIdempotensi());
      showToast({
        variant: 'success',
        title: 'Pengajuan pembiayaan berhasil dikirim',
        description: `Nomor ${hasil.no_pembiayaan} · Antrean #${hasil.no_antrean}. Menunggu verifikasi Bendahara.`,
      });
    } catch (err) {
      setKonfirmasiData(null);
      setProgresUnggah(null);
      if (err instanceof ApiError) {
        let adaFieldError = false;
        let stepTarget: WizardStepNumber | null = null;

        if (err.detail.jenis_akad_id?.[0]) {
          setError('jenis_akad_id', { type: 'server', message: err.detail.jenis_akad_id[0] });
          adaFieldError = true;
          stepTarget = 1;
        }
        if (err.detail.harga_pokok?.[0]) {
          setError('harga_pokok', { type: 'server', message: err.detail.harga_pokok[0] });
          adaFieldError = true;
          stepTarget = stepTarget ?? 2;
        }
        if (err.detail.tenor_bulan?.[0]) {
          setError('tenor_bulan', { type: 'server', message: err.detail.tenor_bulan[0] });
          adaFieldError = true;
          stepTarget = stepTarget ?? 2;
        }
        if (err.detail.tujuan_pembiayaan?.[0]) {
          setError('tujuan_pembiayaan', {
            type: 'server',
            message: err.detail.tujuan_pembiayaan[0],
          });
          adaFieldError = true;
          stepTarget = stepTarget ?? 2;
        }
        if (err.detail.jenis_agunan?.[0]) {
          setError('jenis_agunan', { type: 'server', message: err.detail.jenis_agunan[0] });
          adaFieldError = true;
          stepTarget = stepTarget ?? 3;
        }
        if (err.detail.no_registrasi?.[0]) {
          setError('no_registrasi', { type: 'server', message: err.detail.no_registrasi[0] });
          adaFieldError = true;
          stepTarget = stepTarget ?? 3;
        }
        if (err.detail.nilai_taksiran?.[0]) {
          setError('nilai_taksiran', { type: 'server', message: err.detail.nilai_taksiran[0] });
          adaFieldError = true;
          stepTarget = stepTarget ?? 3;
        }
        if (err.detail.berkas_agunan?.[0]) {
          setGalatBerkas(err.detail.berkas_agunan[0]);
          adaFieldError = true;
          stepTarget = stepTarget ?? 3;
        }

        if (stepTarget !== null) {
          setStepAktif(stepTarget);
        }
        if (!adaFieldError || err.detail.non_field_errors?.[0] || err.detail.idempotency_key?.[0]) {
          setGalatUmum(err.pesan);
        }
      } else {
        setGalatUmum('Gagal mengirim pengajuan pembiayaan. Silakan coba lagi.');
      }
    }
  };

  const handleResetPengajuanBaru = () => {
    setHasilPengajuan(null);
    setStepAktif(1);
    setBerkasAgunan(null);
    setGalatBerkas(null);
    setGalatUmum(null);
    setProgresUnggah(null);
    setIdempotencyKey(buatKunciIdempotensi());
    reset({
      jenis_akad_id: akadDefaultId,
      harga_pokok: '12000000.00',
      tenor_bulan: 12,
      tujuan_pembiayaan: '',
      jenis_agunan: '',
      no_registrasi: '',
      nilai_taksiran: '',
    });
  };

  if (hasilPengajuan) {
    return (
      <section className="space-y-6">
        <PageHeader
          title="Ajukan Pembiayaan"
          description="Pengajuan pembiayaan syariah anggota dengan simulasi margin flat dan penomoran antrean otomatis."
          actions={
            <Link
              to="/pembiayaan-saya"
              className="inline-flex min-h-11 sm:min-h-10 items-center justify-center rounded-lg border border-border-input bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-subtle"
            >
              Pembiayaan Saya
            </Link>
          }
        />
        <PengajuanBerhasilCard
          hasil={hasilPengajuan}
          onAjukanLagi={handleResetPengajuanBaru}
        />
      </section>
    );
  }

  if (referensiQuery.isPending) {
    return (
      <section className="space-y-6">
        <PageHeader
          title="Ajukan Pembiayaan"
          description="Formulir pengajuan pembiayaan syariah anggota dengan simulasi margin flat dari server."
        />
        <Card>
          <CardBody className="space-y-4 p-6" aria-busy="true">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-10 w-full" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-56 w-full" />
            </div>
          </CardBody>
        </Card>
      </section>
    );
  }

  if (referensiQuery.isError) {
    return (
      <section className="space-y-6">
        <PageHeader
          title="Ajukan Pembiayaan"
          description="Formulir pengajuan pembiayaan syariah anggota Koperasi KKPRIS."
        />
        <ErrorState
          title="Gagal memuat referensi pengajuan pembiayaan"
          message={referensiQuery.error.pesan}
          onRetry={() => void referensiQuery.refetch()}
          isRetrying={referensiQuery.isFetching}
        />
      </section>
    );
  }

  const referensi = referensiQuery.data;
  if (referensi.daftar_akad.length === 0) {
    return (
      <section className="space-y-6">
        <PageHeader
          title="Ajukan Pembiayaan"
          description="Formulir pengajuan pembiayaan syariah anggota Koperasi KKPRIS."
        />
        <EmptyState
          title="Skema akad syariah belum tersedia"
          description="Data master akad pembiayaan (Murabahah, Ijarah, Hawalah) belum dikonfigurasi. Silakan hubungi Bendahara Koperasi."
        />
      </section>
    );
  }

  const akadTerpilih = referensi.daftar_akad.find((a) => a.id === akadEfektifId);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Ajukan Pembiayaan"
        description="Pengajuan pembiayaan syariah anggota dengan simulasi margin flat dan penomoran antrean otomatis."
        actions={
          <Link
            to="/pembiayaan-saya"
            className="inline-flex min-h-11 sm:min-h-10 items-center justify-center rounded-lg border border-border-input bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-subtle"
          >
            Pembiayaan Saya
          </Link>
        }
      />

      <PeriodePengajuanBanner referensi={referensi} />

      <WizardStepper
        stepAktif={stepAktif}
        onPilihStep={(tujuan) => void handleNavigasiStepper(tujuan)}
      />

          {galatUmum && (
            <div
              role="alert"
              className="rounded-md border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm font-medium text-status-danger"
            >
              {galatUmum}
            </div>
          )}

          <form id={formId} onSubmit={onFormValid} noValidate>
            <AnimatePresence mode="wait" initial={false}>
              {stepAktif === 1 && (
                <motion.div key="step-1" {...stepTransitionProps}>
                  <StepPilihAkad
                    daftarAkad={referensi.daftar_akad}
                    selectedAkadId={akadEfektifId}
                    errorMessage={errors.jenis_akad_id?.message}
                    onSelectAkad={(id) => {
                      setValue('jenis_akad_id', id, { shouldValidate: true });
                      clearErrors('jenis_akad_id');
                    }}
                    onLanjut={() => void handleLanjutDariStep1()}
                  />
                </motion.div>
              )}

              {stepAktif === 2 && (
                <motion.div key="step-2" {...stepTransitionProps}>
                  <StepNominalTenor
                    formId={formId}
                    control={control}
                    register={register}
                    errors={errors}
                    referensi={referensi}
                    akadTerpilih={akadTerpilih}
                    simulasi={apakahNominalPositif(watchedPokok) ? simulasiQuery.data : undefined}
                    simulasiLoading={simulasiQuery.isPending || simulasiQuery.isFetching}
                    simulasiError={simulasiQuery.isError ? simulasiQuery.error.pesan : null}
                    simulasiRetrying={simulasiQuery.isFetching}
                    onRetrySimulasi={() => void simulasiQuery.refetch()}
                    onKembali={() => setStepAktif(1)}
                    onLanjut={() => void handleLanjutDariStep2()}
                  />
                </motion.div>
              )}

              {stepAktif === 3 && (
                <motion.div key="step-3" {...stepTransitionProps}>
                  <StepAgunan
                    formId={formId}
                    control={control}
                    register={register}
                    errors={errors}
                    referensi={referensi}
                    akadTerpilih={akadTerpilih}
                    simulasi={simulasiQuery.data}
                    wajibAgunan={wajibAgunan}
                    berkasAgunan={berkasAgunan}
                    galatBerkas={galatBerkas}
                    progresUnggah={progresUnggah}
                    sedangMengirim={ajukanMutation.isPending}
                    onPilihBerkas={handlePilihBerkas}
                    onKembali={() => setStepAktif(2)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </form>

          <ConfirmDialog
            open={konfirmasiData !== null}
            onClose={() => setKonfirmasiData(null)}
            onConfirm={() => void jalankanSubmitPengajuan()}
            title="Konfirmasi Pengajuan Pembiayaan"
            description={
              konfirmasiData
                ? `Anda akan mengajukan pembiayaan ${akadTerpilih?.judul ?? ''} sebesar ${formatRupiah(konfirmasiData.harga_pokok)} dengan tenor ${konfirmasiData.tenor_bulan} bulan. Pengajuan akan masuk antrean verifikasi Bendahara dan persetujuan kas Ketua.`
                : ''
            }
        confirmLabel="Ya, Kirim Pengajuan"
        cancelLabel="Periksa Lagi"
        loading={ajukanMutation.isPending}
      />
    </section>
  );
}
