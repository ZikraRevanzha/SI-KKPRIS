import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ApiError } from '@/api/client';
import { Button, Dialog, Field, Input, Select, useToast } from '@/components/ui';
import { useBuatAnggotaMutation } from '../hooks/useAnggota';
import {
  anggotaBaruSchema,
  SKEMA_CICILAN_KHUSUS_OPTIONS,
  SKEMA_CICILAN_POKOK_OPTIONS,
  STATUS_KEPEGAWAIAN_OPTIONS,
  validasiBerkasLokal,
  type AnggotaBaruFormValues,
} from '../schemas/anggotaSchemas';
import { FileDropzone } from './AnggotaStatusBadge';

export interface FormAnggotaBaruDialogProps {
  open: boolean;
  onClose: () => void;
  noAnggotaBerikutnya?: string;
}

function tanggalHariIniIso(): string {
  const sekarang = new Date();
  const tahun = sekarang.getFullYear();
  const bulan = String(sekarang.getMonth() + 1).padStart(2, '0');
  const hari = String(sekarang.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

export function FormAnggotaBaruDialog({
  open,
  onClose,
  noAnggotaBerikutnya,
}: FormAnggotaBaruDialogProps) {
  const formId = useId();
  const { showToast } = useToast();
  const buatMutation = useBuatAnggotaMutation();

  const [berkasKtp, setBerkasKtp] = useState<File | null>(null);
  const [galatBerkas, setGalatBerkas] = useState<string | null>(null);
  const [progresUnggah, setProgresUnggah] = useState<number | null>(null);
  const [galatUmum, setGalatUmum] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<AnggotaBaruFormValues>({
    resolver: zodResolver(anggotaBaruSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      nama: '',
      nik: '',
      status_kepegawaian: 'PNS',
      masa_dinas_tahun: '5',
      no_hp: '',
      tanggal_masuk: tanggalHariIniIso(),
      cicilan_simpanan_pokok: 'LUNAS_AWAL',
      cicilan_simpanan_khusus: 'LUNAS_AWAL',
    },
  });

  const resetDanTutup = () => {
    reset({
      nama: '',
      nik: '',
      status_kepegawaian: 'PNS',
      masa_dinas_tahun: '5',
      no_hp: '',
      tanggal_masuk: tanggalHariIniIso(),
      cicilan_simpanan_pokok: 'LUNAS_AWAL',
      cicilan_simpanan_khusus: 'LUNAS_AWAL',
    });
    setBerkasKtp(null);
    setGalatBerkas(null);
    setProgresUnggah(null);
    setGalatUmum(null);
    onClose();
  };

  const handlePilihBerkas = (file: File | null) => {
    const pesan = validasiBerkasLokal(file);
    if (pesan) {
      setGalatBerkas(pesan);
      setBerkasKtp(null);
      return;
    }
    setGalatBerkas(null);
    setBerkasKtp(file);
  };

  const onSubmit = handleSubmit(async (values) => {
    setGalatUmum(null);
    setGalatBerkas(null);
    if (berkasKtp) {
      setProgresUnggah(0);
    }

    try {
      const hasil = await buatMutation.mutateAsync({
        values,
        berkasKtp,
        onProgress: berkasKtp ? (persen) => setProgresUnggah(persen) : undefined,
      });
      showToast({
        variant: 'success',
        title: 'Anggota baru berhasil disimpan',
        description: `${hasil.nama} terdaftar dengan nomor ${hasil.no_anggota}.`,
      });
      resetDanTutup();
    } catch (err) {
      setProgresUnggah(null);
      if (err instanceof ApiError) {
        const fieldValid: readonly (keyof AnggotaBaruFormValues)[] = [
          'nama',
          'nik',
          'status_kepegawaian',
          'masa_dinas_tahun',
          'no_hp',
          'tanggal_masuk',
          'cicilan_simpanan_pokok',
          'cicilan_simpanan_khusus',
        ];
        let adaGalatField = false;
        for (const namaField of fieldValid) {
          const pesanList = err.detail[namaField];
          if (pesanList && pesanList.length > 0) {
            setError(namaField, { type: 'server', message: pesanList[0] });
            adaGalatField = true;
          }
        }
        if (err.detail.berkas_ktp?.[0]) {
          setGalatBerkas(err.detail.berkas_ktp[0]);
          adaGalatField = true;
        }
        if (!adaGalatField || err.detail.non_field_errors?.length) {
          setGalatUmum(err.pesan);
        }
      } else {
        setGalatUmum('Gagal menyimpan anggota baru. Silakan coba lagi.');
      }
    }
  });

  return (
    <Dialog
      open={open}
      onClose={buatMutation.isPending ? () => undefined : resetDanTutup}
      title="Form Anggota Baru"
      description="Nomor anggota dibuat otomatis oleh server saat data disimpan."
      lightDismiss={!buatMutation.isPending}
      className="max-w-2xl"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={resetDanTutup}
            disabled={buatMutation.isPending}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form={formId}
            loading={buatMutation.isPending}
            loadingText="Menyimpan…"
          >
            Simpan
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        {galatUmum && (
          <div
            role="alert"
            className="rounded-md border border-status-danger-border bg-status-danger-bg px-3.5 py-2.5 text-sm font-medium text-status-danger"
          >
            {galatUmum}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field id={`${formId}-nama`} label="Nama" required error={errors.nama?.message}>
            <Input
              id={`${formId}-nama`}
              type="text"
              autoComplete="name"
              placeholder="Nama lengkap beserta gelar"
              hasError={Boolean(errors.nama)}
              aria-describedby={errors.nama ? `${formId}-nama-error` : undefined}
              {...register('nama')}
            />
          </Field>

          <Field id={`${formId}-nik`} label="No. KTP" required error={errors.nik?.message}>
            <Input
              id={`${formId}-nik`}
              type="text"
              inputMode="numeric"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={20}
              placeholder="16 digit NIK KTP"
              hasError={Boolean(errors.nik)}
              aria-describedby={errors.nik ? `${formId}-nik-error` : undefined}
              {...register('nik')}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field
            id={`${formId}-no-anggota`}
            label="No. Anggota"
            hint="Nomor akhir ditetapkan otomatis oleh server."
          >
            <Input
              id={`${formId}-no-anggota`}
              type="text"
              value={noAnggotaBerikutnya ? `${noAnggotaBerikutnya} (otomatis)` : 'Dibuat otomatis'}
              disabled
              readOnly
            />
          </Field>

          <Field
            id={`${formId}-kepeg`}
            label="Status"
            required
            error={errors.status_kepegawaian?.message}
          >
            <Select
              id={`${formId}-kepeg`}
              hasError={Boolean(errors.status_kepegawaian)}
              {...register('status_kepegawaian')}
            >
              {STATUS_KEPEGAWAIAN_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field
            id={`${formId}-hp`}
            label="No. HP / WhatsApp"
            required
            error={errors.no_hp?.message}
          >
            <Input
              id={`${formId}-hp`}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0812xxxxxxxx"
              hasError={Boolean(errors.no_hp)}
              aria-describedby={errors.no_hp ? `${formId}-hp-error` : undefined}
              {...register('no_hp')}
            />
          </Field>

          <Field
            id={`${formId}-masa`}
            label="Masa Dinas (Tahun)"
            required
            error={errors.masa_dinas_tahun?.message}
          >
            <Input
              id={`${formId}-masa`}
              type="text"
              inputMode="numeric"
              maxLength={2}
              hasError={Boolean(errors.masa_dinas_tahun)}
              aria-describedby={errors.masa_dinas_tahun ? `${formId}-masa-error` : undefined}
              {...register('masa_dinas_tahun')}
            />
          </Field>

          <Field
            id={`${formId}-tgl`}
            label="Tanggal Masuk"
            required
            error={errors.tanggal_masuk?.message}
          >
            <Input
              id={`${formId}-tgl`}
              type="date"
              hasError={Boolean(errors.tanggal_masuk)}
              aria-describedby={errors.tanggal_masuk ? `${formId}-tgl-error` : undefined}
              {...register('tanggal_masuk')}
            />
          </Field>
        </div>

        <FileDropzone
          id={`${formId}-ktp`}
          label="Unggah Fotokopi KTP"
          helperText="Opsional · Maksimal 5 MB (PDF, JPG, JPEG, atau PNG)"
          file={berkasKtp}
          error={galatBerkas}
          disabled={buatMutation.isPending}
          uploadProgress={progresUnggah}
          onFileChange={handlePilihBerkas}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field
            id={`${formId}-pokok`}
            label="Cicilan Simpanan Pokok"
            error={errors.cicilan_simpanan_pokok?.message}
          >
            <Select id={`${formId}-pokok`} {...register('cicilan_simpanan_pokok')}>
              {SKEMA_CICILAN_POKOK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            id={`${formId}-khusus`}
            label="Cicilan Simpanan Khusus"
            error={errors.cicilan_simpanan_khusus?.message}
          >
            <Select id={`${formId}-khusus`} {...register('cicilan_simpanan_khusus')}>
              {SKEMA_CICILAN_KHUSUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
