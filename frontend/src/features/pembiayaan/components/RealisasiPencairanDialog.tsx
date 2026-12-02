import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Upload } from 'lucide-react';
import { ApiError } from '@/api/client';
import {
  Button,
  ConfirmDialog,
  CurrencyInput,
  Dialog,
  Field,
  Input,
  ProgressBar,
  Select,
  useToast,
} from '@/components/ui';
import { formatRupiah } from '@/lib/format';
import {
  useRealisasiPencairanMutation,
  type PembiayaanDetailResponse,
} from '../hooks/usePembiayaan';
import {
  realisasiPencairanSchema,
  validasiBerkasBuktiTransferLokal,
  type RealisasiPencairanFormValues,
} from '../schemas/pembiayaanSchemas';

export interface RealisasiPencairanDialogProps {
  open: boolean;
  detail: PembiayaanDetailResponse;
  onClose: () => void;
}

function tanggalHariIniIso(): string {
  const now = new Date();
  const tahun = now.getFullYear();
  const bulan = String(now.getMonth() + 1).padStart(2, '0');
  const hari = String(now.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

export function RealisasiPencairanDialog({
  open,
  detail,
  onClose,
}: RealisasiPencairanDialogProps) {
  const { showToast } = useToast();
  const mutasi = useRealisasiPencairanMutation();
  const [berkasBukti, setBerkasBukti] = useState<File | null>(null);
  const [galatBerkas, setGalatBerkas] = useState<string | null>(null);
  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [progresUnggah, setProgresUnggah] = useState<number | null>(null);
  const [draftKonfirmasi, setDraftKonfirmasi] = useState<RealisasiPencairanFormValues | null>(
    null,
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RealisasiPencairanFormValues>({
    resolver: zodResolver(realisasiPencairanSchema),
    defaultValues: {
      tanggal_realisasi: tanggalHariIniIso(),
      metode_pencairan: 'TRANSFER_BANK',
      nomor_referensi_bank: '',
      nominal_cair: detail.harga_pokok,
    },
  });

  const resetFormState = () => {
    reset({
      tanggal_realisasi: tanggalHariIniIso(),
      metode_pencairan: 'TRANSFER_BANK',
      nomor_referensi_bank: '',
      nominal_cair: detail.harga_pokok,
    });
    setBerkasBukti(null);
    setGalatBerkas(null);
    setGalatUmum(null);
    setProgresUnggah(null);
    setDraftKonfirmasi(null);
  };

  const handleTutup = () => {
    if (mutasi.isPending) {
      return;
    }
    resetFormState();
    onClose();
  };

  const handlePilihBerkas = (file: File | null) => {
    const pesan = validasiBerkasBuktiTransferLokal(file);
    if (pesan) {
      setGalatBerkas(pesan);
      setBerkasBukti(null);
      return;
    }
    setGalatBerkas(null);
    setBerkasBukti(file);
  };

  const handleValidSubmit = (values: RealisasiPencairanFormValues) => {
    if (galatBerkas) {
      return;
    }
    setGalatUmum(null);
    setDraftKonfirmasi(values);
  };

  const handleEksekusiRealisasi = async () => {
    if (!draftKonfirmasi || mutasi.isPending) {
      return;
    }
    setGalatUmum(null);
    if (berkasBukti) {
      setProgresUnggah(0);
    }
    try {
      await mutasi.mutateAsync({
        pembiayaanId: detail.id,
        values: draftKonfirmasi,
        buktiTransfer: berkasBukti,
        onProgress: berkasBukti ? (persen) => setProgresUnggah(persen) : undefined,
      });
      showToast({
        variant: 'success',
        title: 'Realisasi pencairan dicatat',
        description: `Status ${detail.no_pembiayaan} kini Aktif Berjalan dan ${detail.tenor_bulan} jadwal angsuran telah diterbitkan.`,
      });
      resetFormState();
      onClose();
    } catch (err) {
      setDraftKonfirmasi(null);
      setProgresUnggah(null);
      if (err instanceof ApiError) {
        if (err.detail) {
          for (const [field, messages] of Object.entries(err.detail)) {
            const first = messages[0];
            if (!first) continue;
            if (field === 'bukti_transfer') {
              setGalatBerkas(first);
            } else if (
              field === 'tanggal_realisasi' ||
              field === 'metode_pencairan' ||
              field === 'nomor_referensi_bank' ||
              field === 'nominal_cair'
            ) {
              setError(field, { message: first });
            }
          }
        }
        setGalatUmum(err.pesan);
      } else {
        setGalatUmum('Gagal mencatat realisasi pencairan.');
      }
    }
  };

  return (
    <>
      <Dialog
        open={open && !draftKonfirmasi}
        onClose={handleTutup}
        title="Catat Realisasi Pencairan"
        description="Pencairan fisik dana dilakukan di luar sistem; formulir ini mencatat konfirmasi dan menerbitkan kartu angsuran."
        size="lg"
        lightDismiss={!mutasi.isPending}
        footer={
          <>
            <Button type="button" variant="secondary" disabled={mutasi.isPending} onClick={handleTutup}>
              Batal
            </Button>
            <Button
              type="submit"
              form="form-realisasi-pencairan"
              disabled={mutasi.isPending}
            >
              Lanjut Konfirmasi
            </Button>
          </>
        }
      >
        <form
          id="form-realisasi-pencairan"
          noValidate
          onSubmit={handleSubmit(handleValidSubmit)}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="realisasi-tanggal"
              label="Tanggal Realisasi"
              required
              error={errors.tanggal_realisasi?.message}
            >
              <Input
                id="realisasi-tanggal"
                type="date"
                hasError={Boolean(errors.tanggal_realisasi)}
                {...register('tanggal_realisasi')}
              />
            </Field>

            <Field
              id="realisasi-metode"
              label="Metode Pencairan"
              required
              error={errors.metode_pencairan?.message}
            >
              <Select
                id="realisasi-metode"
                hasError={Boolean(errors.metode_pencairan)}
                {...register('metode_pencairan')}
              >
                <option value="TRANSFER_BANK">Transfer Bank</option>
                <option value="TUNAI">Tunai</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="realisasi-nominal"
              label="Nominal Dicairkan"
              required
              error={errors.nominal_cair?.message}
              hint={`Pokok akad: ${formatRupiah(detail.harga_pokok)}`}
            >
              <Controller
                control={control}
                name="nominal_cair"
                render={({ field }) => (
                  <CurrencyInput
                    id="realisasi-nominal"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    hasError={Boolean(errors.nominal_cair)}
                  />
                )}
              />
            </Field>

            <Field
              id="realisasi-referensi"
              label="No. Referensi Bank / Bukti"
              error={errors.nomor_referensi_bank?.message}
              hint="Kosongkan untuk nomor otomatis."
            >
              <Input
                id="realisasi-referensi"
                type="text"
                placeholder="Contoh: BNI-SOLOK-20261125"
                hasError={Boolean(errors.nomor_referensi_bank)}
                {...register('nomor_referensi_bank')}
              />
            </Field>
          </div>

          <Field
            id="realisasi-bukti"
            label="Unggah Bukti Transfer / Kwitansi (Opsional)"
            hint="Format PDF, JPG, JPEG, atau PNG maksimal 5 MB."
            error={galatBerkas ?? undefined}
          >
            <label
              htmlFor="realisasi-bukti"
              className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md border border-dashed border-border-input bg-surface-subtle px-3.5 py-2.5 text-sm text-ink-secondary transition-colors hover:border-brand"
            >
              <span className="truncate">
                {berkasBukti ? berkasBukti.name : 'Pilih berkas bukti pencairan…'}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-brand">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Pilih</span>
              </span>
              <input
                id="realisasi-bukti"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="sr-only"
                onChange={(e) => handlePilihBerkas(e.target.files?.[0] ?? null)}
              />
            </label>
          </Field>

          {galatUmum && (
            <div
              role="alert"
              className="rounded-md border border-status-danger-border bg-status-danger-bg px-3 py-2 text-xs text-status-danger"
            >
              {galatUmum}
            </div>
          )}
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(draftKonfirmasi)}
        onClose={() => setDraftKonfirmasi(null)}
        onConfirm={() => void handleEksekusiRealisasi()}
        title="Konfirmasi Realisasi Pencairan"
        description={`Catat realisasi pencairan ${detail.no_pembiayaan} dan terbitkan ${detail.tenor_bulan} jadwal angsuran? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Ya, Catat Realisasi"
        loading={mutasi.isPending}
        loadingText="Menyimpan…"
        variant="primary"
      >
        {draftKonfirmasi && (
          <div className="space-y-3">
            <div className="space-y-1.5 rounded-md border border-border bg-surface-subtle p-3 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Anggota</span>
                <span className="font-semibold text-ink">{detail.anggota_nama}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Nominal Cair</span>
                <span className="uang-tabular font-semibold text-brand">
                  {formatRupiah(draftKonfirmasi.nominal_cair)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Metode</span>
                <span className="font-medium text-ink">
                  {draftKonfirmasi.metode_pencairan === 'TRANSFER_BANK' ? 'Transfer Bank' : 'Tunai'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Tanggal Realisasi</span>
                <span className="font-medium text-ink">{draftKonfirmasi.tanggal_realisasi}</span>
              </div>
            </div>

            {progresUnggah !== null && (
              <ProgressBar value={progresUnggah} label="Mengunggah bukti pencairan" />
            )}
          </div>
        )}
      </ConfirmDialog>
    </>
  );
}
