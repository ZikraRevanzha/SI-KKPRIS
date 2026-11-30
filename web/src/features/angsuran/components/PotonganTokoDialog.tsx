import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Button, CurrencyInput, Dialog, Field } from '@/components/ui';
import { ApiError } from '@/api/client';
import {
  useUpdatePotonganTokoMutation,
  type DetailRekapGajiItem,
} from '../hooks/useAngsuran';
import {
  updatePotonganTokoSchema,
  type UpdatePotonganTokoFormValues,
} from '../schemas/angsuranSchemas';

export interface PotonganTokoDialogProps {
  detail: DetailRekapGajiItem | null;
  onClose: () => void;
  onSuccess: (namaAnggota: string) => void;
}

interface PotonganTokoIsiProps {
  detail: DetailRekapGajiItem;
  onClose: () => void;
  onSuccess: (namaAnggota: string) => void;
}

function PotonganTokoIsi({ detail, onClose, onSuccess }: PotonganTokoIsiProps) {
  const mutation = useUpdatePotonganTokoMutation();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<UpdatePotonganTokoFormValues>({
    resolver: zodResolver(updatePotonganTokoSchema),
    defaultValues: { nominal_simpanan_sukarela: detail.nominal_simpanan_sukarela },
  });

  const onSubmit = async (values: UpdatePotonganTokoFormValues) => {
    setServerError(null);
    try {
      await mutation.mutateAsync({
        detailId: detail.id,
        nominal_simpanan_sukarela: values.nominal_simpanan_sukarela || '0.00',
      });
      onSuccess(detail.anggota_nama);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.pesan);
        const detailErr = err.detail.nominal_simpanan_sukarela;
        if (detailErr && detailErr.length > 0) {
          setError('nominal_simpanan_sukarela', { message: detailErr[0] });
        }
      } else {
        setServerError('Gagal memperbarui potongan belanja toko.');
      }
    }
  };

  return (
    <Dialog
      open
      onClose={mutation.isPending ? () => undefined : onClose}
      title="Atur Potongan Belanja Toko / Sukarela"
      description={`${detail.anggota_nama} (${detail.anggota_no})`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Batal
          </Button>
          <Button
            type="button"
            onClick={() => void handleSubmit(onSubmit)()}
            loading={mutation.isPending}
            loadingText="Menyimpan…"
          >
            Simpan
          </Button>
        </>
      }
    >
      <form
        id="form-potongan-toko"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        {serverError ? (
          <div
            role="alert"
            className="rounded-md border border-status-danger-border bg-status-danger-bg px-3 py-2 text-sm text-status-danger"
          >
            {serverError}
          </div>
        ) : null}

        <Field
          label="Nominal Belanja Toko / Sukarela (Rp)"
          id="input-potongan-toko"
          error={errors.nominal_simpanan_sukarela?.message}
        >
          <Controller
            control={control}
            name="nominal_simpanan_sukarela"
            render={({ field }) => (
              <CurrencyInput
                id="input-potongan-toko"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                hasError={Boolean(errors.nominal_simpanan_sukarela)}
                disabled={mutation.isPending}
              />
            )}
          />
        </Field>
      </form>
    </Dialog>
  );
}

export function PotonganTokoDialog({ detail, onClose, onSuccess }: PotonganTokoDialogProps) {
  if (!detail) return null;
  return <PotonganTokoIsi key={detail.id} detail={detail} onClose={onClose} onSuccess={onSuccess} />;
}
