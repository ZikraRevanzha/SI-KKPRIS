import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ApiError } from '@/api/client';
import { Button, Dialog, Field, Input, Select, useToast } from '@/components/ui';
import { useEditAnggotaMutation, type AnggotaItem } from '../hooks/useAnggota';
import {
  anggotaEditSchema,
  STATUS_KEPEGAWAIAN_OPTIONS,
  type AnggotaEditFormValues,
} from '../schemas/anggotaSchemas';

export interface EditAnggotaDialogProps {
  anggota: AnggotaItem | null;
  onClose: () => void;
}

export function EditAnggotaDialog({ anggota, onClose }: EditAnggotaDialogProps) {
  const formId = useId();
  const { showToast } = useToast();
  const editMutation = useEditAnggotaMutation();
  const [galatUmum, setGalatUmum] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AnggotaEditFormValues>({
    resolver: zodResolver(anggotaEditSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      nama: anggota?.nama ?? '',
      nik: anggota?.nik ?? '',
      status_kepegawaian: anggota?.status_kepegawaian ?? 'PNS',
      masa_dinas_tahun: String(anggota?.masa_dinas_tahun ?? 0),
      no_hp: anggota?.no_hp ?? '',
    },
  });

  const handleTutup = () => {
    setGalatUmum(null);
    onClose();
  };

  const onSubmit = handleSubmit(async (values) => {
    if (!anggota) {
      return;
    }
    setGalatUmum(null);
    try {
      const hasil = await editMutation.mutateAsync({
        anggotaId: anggota.id,
        values,
      });
      showToast({
        variant: 'success',
        title: 'Profil anggota diperbarui',
        description: `Data ${hasil.no_anggota} (${hasil.nama}) berhasil disimpan.`,
      });
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldValid: readonly (keyof AnggotaEditFormValues)[] = [
          'nama',
          'nik',
          'status_kepegawaian',
          'masa_dinas_tahun',
          'no_hp',
        ];
        let adaGalatField = false;
        for (const namaField of fieldValid) {
          const pesanList = err.detail[namaField];
          if (pesanList && pesanList.length > 0) {
            setError(namaField, { type: 'server', message: pesanList[0] });
            adaGalatField = true;
          }
        }
        if (!adaGalatField || err.detail.non_field_errors?.length) {
          setGalatUmum(err.pesan);
        }
      } else {
        setGalatUmum('Gagal memperbarui profil anggota. Silakan coba lagi.');
      }
    }
  });

  return (
    <Dialog
      open={anggota !== null}
      onClose={editMutation.isPending ? () => undefined : handleTutup}
      title="Perbarui Data Anggota"
      description={anggota ? `${anggota.no_anggota} · ${anggota.nama}` : undefined}
      size="lg"
      lightDismiss={!editMutation.isPending}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={handleTutup}
            disabled={editMutation.isPending}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form={formId}
            loading={editMutation.isPending}
            loadingText="Menyimpan…"
          >
            Simpan Perubahan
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

        <Field id={`${formId}-no`} label="No. Anggota">
          <Input id={`${formId}-no`} type="text" value={anggota?.no_anggota ?? ''} disabled readOnly />
        </Field>

        <Field id={`${formId}-nama`} label="Nama Lengkap" required error={errors.nama?.message}>
          <Input
            id={`${formId}-nama`}
            type="text"
            autoComplete="name"
            hasError={Boolean(errors.nama)}
            aria-describedby={errors.nama ? `${formId}-nama-error` : undefined}
            {...register('nama')}
          />
        </Field>

        <Field id={`${formId}-nik`} label="No. KTP (NIK)" required error={errors.nik?.message}>
          <Input
            id={`${formId}-nik`}
            type="text"
            inputMode="numeric"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            hasError={Boolean(errors.nik)}
            aria-describedby={errors.nik ? `${formId}-nik-error` : undefined}
            {...register('nik')}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field
            id={`${formId}-kepeg`}
            label="Status Kepegawaian"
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
        </div>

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
            hasError={Boolean(errors.no_hp)}
            aria-describedby={errors.no_hp ? `${formId}-hp-error` : undefined}
            {...register('no_hp')}
          />
        </Field>
      </form>
    </Dialog>
  );
}
