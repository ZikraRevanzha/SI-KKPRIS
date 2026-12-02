import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button, Dialog, Field, Input } from '@/components/ui';
import { ApiError } from '@/api/client';
import { formatRupiah } from '@/lib/format';
import {
  useKonfirmasiLunasRekapMutation,
  type RekapPotongGajiHeaderItem,
} from '../hooks/useAngsuran';
import {
  konfirmasiLunasRekapSchema,
  type KonfirmasiLunasRekapFormValues,
} from '../schemas/angsuranSchemas';

export interface KonfirmasiLunasKolektifDialogProps {
  rekap: RekapPotongGajiHeaderItem | null;
  open: boolean;
  onClose: () => void;
  onSuccess: (rekap: RekapPotongGajiHeaderItem) => void;
}

interface KonfirmasiLunasIsiProps {
  rekap: RekapPotongGajiHeaderItem;
  onClose: () => void;
  onSuccess: (rekap: RekapPotongGajiHeaderItem) => void;
}

function KonfirmasiLunasIsi({ rekap, onClose, onSuccess }: KonfirmasiLunasIsiProps) {
  const mutation = useKonfirmasiLunasRekapMutation();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<KonfirmasiLunasRekapFormValues>({
    resolver: zodResolver(konfirmasiLunasRekapSchema),
    defaultValues: { nomor_referensi_transfer: `TRF-GAJI-${rekap.kode_rekap}` },
  });

  const onSubmit = async (values: KonfirmasiLunasRekapFormValues) => {
    setServerError(null);
    try {
      const hasil = await mutation.mutateAsync({
        rekapId: rekap.id,
        nomor_referensi_transfer: values.nomor_referensi_transfer,
      });
      onSuccess(hasil);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.pesan);
        const fieldErr = err.detail.nomor_referensi_transfer;
        if (fieldErr && fieldErr.length > 0) {
          setError('nomor_referensi_transfer', { message: fieldErr[0] });
        }
      } else {
        setServerError('Gagal mengonfirmasi pelunasan kolektif.');
      }
    }
  };

  return (
    <Dialog
      open
      onClose={mutation.isPending ? () => undefined : onClose}
      title={`Konfirmasi Pelunasan Kolektif (${rekap.kode_rekap})`}
      description="Tindakan ini tidak dapat dibatalkan."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Batal
          </Button>
          <Button
            type="button"
            onClick={() => void handleSubmit(onSubmit)()}
            loading={mutation.isPending}
            loadingText="Memproses…"
          >
            Konfirmasi Lunas Kolektif
          </Button>
        </>
      }
    >
      <form
        id="form-konfirmasi-lunas-rekap"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <div className="rounded-md border border-status-success-border bg-status-success-bg p-3.5 text-sm text-status-success">
          Konfirmasi ini akan menandai seluruh rincian pada <strong>{rekap.kode_rekap}</strong>{' '}
          (Total: <strong className="uang-tabular">{formatRupiah(rekap.total_tagihan)}</strong>)
          menjadi <strong>Terpotong Lunas</strong> serta otomatis membukukan setoran Simpanan Wajib
          dan pelunasan jadwal angsuran bulan ini.
        </div>

        {serverError ? (
          <div
            role="alert"
            className="rounded-md border border-status-danger-border bg-status-danger-bg px-3 py-2 text-sm text-status-danger"
          >
            {serverError}
          </div>
        ) : null}

        <Field
          label="Nomor Referensi Transfer Bank / Bukti Setor Gaji"
          id="input-ref-lunas-kolektif"
          error={errors.nomor_referensi_transfer?.message}
          required
        >
          <Input
            id="input-ref-lunas-kolektif"
            hasError={Boolean(errors.nomor_referensi_transfer)}
            disabled={mutation.isPending}
            {...register('nomor_referensi_transfer')}
          />
        </Field>
      </form>
    </Dialog>
  );
}

export function KonfirmasiLunasKolektifDialog({
  rekap,
  open,
  onClose,
  onSuccess,
}: KonfirmasiLunasKolektifDialogProps) {
  if (!open || !rekap) return null;
  return <KonfirmasiLunasIsi key={rekap.id} rekap={rekap} onClose={onClose} onSuccess={onSuccess} />;
}
