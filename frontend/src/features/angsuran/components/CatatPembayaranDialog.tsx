import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import {
  Button,
  ConfirmDialog,
  CurrencyInput,
  Dialog,
  Field,
  Input,
  Select,
} from '@/components/ui';
import { ApiError } from '@/api/client';
import { formatRupiah, formatTanggal } from '@/lib/format';
import {
  useBayarAngsuranMutation,
  type BayarAngsuranOutputData,
  type JadwalAngsuranKelolaItem,
} from '../hooks/useAngsuran';
import {
  bayarAngsuranSchema,
  METODE_BAYAR_ANGSURAN_OPTIONS,
  type BayarAngsuranFormValues,
} from '../schemas/angsuranSchemas';

export interface CatatPembayaranDialogProps {
  jadwal: JadwalAngsuranKelolaItem | null;
  onClose: () => void;
  onSuccess: (hasil: BayarAngsuranOutputData) => void;
}

interface CatatPembayaranIsiProps {
  jadwal: JadwalAngsuranKelolaItem;
  onClose: () => void;
  onSuccess: (hasil: BayarAngsuranOutputData) => void;
}

function CatatPembayaranIsi({ jadwal, onClose, onSuccess }: CatatPembayaranIsiProps) {
  const mutation = useBayarAngsuranMutation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<BayarAngsuranFormValues | null>(null);

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<BayarAngsuranFormValues>({
    resolver: zodResolver(bayarAngsuranSchema),
    defaultValues: {
      nominal_bayar: jadwal.jumlah_angsuran,
      potongan_margin: '0.00',
      metode_bayar: 'TUNAI',
      nomor_referensi: '',
    },
  });

  const ajukanKonfirmasi = (values: BayarAngsuranFormValues) => {
    setServerError(null);
    setPendingConfirm(values);
  };

  const jalankanSimpan = async () => {
    if (!pendingConfirm) return;
    try {
      const hasil = await mutation.mutateAsync({
        jadwalId: jadwal.id,
        nominal_bayar: pendingConfirm.nominal_bayar,
        potongan_margin: pendingConfirm.potongan_margin || '0.00',
        metode_bayar: pendingConfirm.metode_bayar,
        nomor_referensi: pendingConfirm.nomor_referensi,
      });
      setPendingConfirm(null);
      onSuccess(hasil);
    } catch (err) {
      setPendingConfirm(null);
      if (err instanceof ApiError) {
        setServerError(err.pesan);
        for (const [field, pesanList] of Object.entries(err.detail)) {
          if (
            field === 'nominal_bayar' ||
            field === 'potongan_margin' ||
            field === 'metode_bayar' ||
            field === 'nomor_referensi'
          ) {
            setError(field, { message: pesanList[0] ?? err.pesan });
          }
        }
      } else {
        setServerError('Gagal mencatat pembayaran angsuran.');
      }
    }
  };

  return (
    <>
      <Dialog
        open={!pendingConfirm}
        onClose={mutation.isPending ? () => undefined : onClose}
        title="Catat Pembayaran Angsuran"
        description={`${jadwal.no_pembiayaan} — ${jadwal.anggota_nama} (Angsuran ke-${jadwal.angsuran_ke})`}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
              Batal
            </Button>
            <Button
              type="button"
              onClick={() => void handleSubmit(ajukanKonfirmasi)()}
              loading={mutation.isPending}
              loadingText="Menyimpan…"
            >
              Simpan Pembayaran
            </Button>
          </>
        }
      >
        <form
          id="form-catat-pembayaran"
          onSubmit={handleSubmit(ajukanKonfirmasi)}
          className="space-y-4"
          noValidate
        >
          <div className="rounded-md border border-border bg-surface-subtle p-3.5 text-sm">
            <p className="font-semibold text-ink">
              Tagihan Angsuran ke-{jadwal.angsuran_ke} ({jadwal.jenis_akad_label})
            </p>
            <p className="mt-1 text-ink-secondary">
              Jatuh Tempo: {formatTanggal(jadwal.jatuh_tempo)} • Nominal:{' '}
              <strong className="uang-tabular text-brand">
                {formatRupiah(jadwal.jumlah_angsuran)}
              </strong>
            </p>
          </div>

          {serverError ? (
            <div
              role="alert"
              className="rounded-md border border-status-danger-border bg-status-danger-bg px-3 py-2 text-sm text-status-danger"
            >
              {serverError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field
              label="Nominal Bayar (Rp)"
              id="bayar-nominal"
              error={errors.nominal_bayar?.message}
              required
            >
              <Controller
                control={control}
                name="nominal_bayar"
                render={({ field }) => (
                  <CurrencyInput
                    id="bayar-nominal"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    hasError={Boolean(errors.nominal_bayar)}
                    disabled={mutation.isPending}
                  />
                )}
              />
            </Field>

            <Field
              label="Metode Pembayaran"
              id="bayar-metode"
              error={errors.metode_bayar?.message}
              required
            >
              <Select
                id="bayar-metode"
                hasError={Boolean(errors.metode_bayar)}
                disabled={mutation.isPending}
                {...register('metode_bayar')}
              >
                {METODE_BAYAR_ANGSURAN_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {/* PENDING PND-08: kolom muqashah/potongan margin dipertahankan tanpa rumus otomatis */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field
              label="Potongan Margin / Muqashah (Rp)"
              id="bayar-potongan-margin"
              error={errors.potongan_margin?.message}
            >
              <Controller
                control={control}
                name="potongan_margin"
                render={({ field }) => (
                  <CurrencyInput
                    id="bayar-potongan-margin"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    hasError={Boolean(errors.potongan_margin)}
                    disabled={mutation.isPending}
                  />
                )}
              />
            </Field>

            <Field
              label="No. Referensi / Keterangan"
              id="bayar-referensi"
              error={errors.nomor_referensi?.message}
            >
              <Input
                id="bayar-referensi"
                placeholder="Contoh: TUNAI-KASIR / TRF-BRI"
                hasError={Boolean(errors.nomor_referensi)}
                disabled={mutation.isPending}
                {...register('nomor_referensi')}
              />
            </Field>
          </div>

          <div className="flex items-start gap-2 rounded-md border border-status-info-border bg-status-info-bg p-3 text-xs text-status-info">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              <strong>Catatan PND-08:</strong> Aturan pelunasan dipercepat dan besaran potongan
              margin (muqashah) belum dikonfirmasi koperasi; isi Rp 0 bila pembayaran reguler.
            </p>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        onConfirm={jalankanSimpan}
        title="Konfirmasi Pencatatan Pembayaran"
        description="Tindakan ini akan menandai jadwal angsuran menjadi LUNAS dan menerbitkan nomor kuitansi pembayaran."
        confirmLabel="Ya, Catat Lunas"
        variant="primary"
        loading={mutation.isPending}
        loadingText="Menyimpan…"
      >
        {pendingConfirm ? (
          <p className="text-sm text-ink-secondary">
            Catat pembayaran <strong>Angsuran ke-{jadwal.angsuran_ke}</strong> atas nama{' '}
            <strong>{jadwal.anggota_nama}</strong> ({jadwal.no_pembiayaan}) sebesar{' '}
            <strong className="uang-tabular text-ink">
              {formatRupiah(pendingConfirm.nominal_bayar)}
            </strong>
            ?
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}

export function CatatPembayaranDialog({
  jadwal,
  onClose,
  onSuccess,
}: CatatPembayaranDialogProps) {
  if (!jadwal) return null;
  return <CatatPembayaranIsi key={jadwal.id} jadwal={jadwal} onClose={onClose} onSuccess={onSuccess} />;
}
