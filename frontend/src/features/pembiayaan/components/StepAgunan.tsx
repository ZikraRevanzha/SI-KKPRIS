import { ArrowLeft, CheckCircle2, FileText, Send, UploadCloud, X } from 'lucide-react';
import { Controller, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import {
  Badge,
  Button,
  CurrencyInput,
  Field,
  Input,
  ProgressBar,
  Select,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatRupiah } from '@/lib/format';
import type {
  JenisAkadKartuItem,
  ReferensiPengajuanResponse,
  SimulasiPembiayaanResponse,
} from '../hooks/usePengajuanPembiayaan';
import type { AjukanPembiayaanFormValues } from '../schemas/pembiayaanSchemas';

interface StepAgunanProps {
  formId: string;
  control: Control<AjukanPembiayaanFormValues>;
  register: UseFormRegister<AjukanPembiayaanFormValues>;
  errors: FieldErrors<AjukanPembiayaanFormValues>;
  referensi: ReferensiPengajuanResponse;
  akadTerpilih: JenisAkadKartuItem | undefined;
  simulasi: SimulasiPembiayaanResponse | undefined;
  wajibAgunan: boolean;
  berkasAgunan: File | null;
  galatBerkas: string | null;
  progresUnggah: number | null;
  sedangMengirim: boolean;
  onPilihBerkas: (file: File | null) => void;
  onKembali: () => void;
}

export function StepAgunan({
  formId,
  control,
  register,
  errors,
  referensi,
  akadTerpilih,
  simulasi,
  wajibAgunan,
  berkasAgunan,
  galatBerkas,
  progresUnggah,
  sedangMengirim,
  onPilihBerkas,
  onKembali,
}: StepAgunanProps) {
  const jenisId = `${formId}-jenis-agunan`;
  const noRegId = `${formId}-no-registrasi`;
  const taksiranId = `${formId}-nilai-taksiran`;
  const berkasId = `${formId}-berkas-agunan`;

  return (
    <div className="space-y-5">
      {/* Panel Agunan garis putus-putus sesuai Wireframe Ajukan Pembiayaan — Agunan.png */}
      <section className="space-y-5 rounded-lg border border-dashed border-border-strong bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">Agunan</h2>
            <p className="mt-0.5 text-sm text-ink-secondary">
              Hanya wajib jika nominal &gt; {formatRupiah(referensi.batas_agunan)}
            </p>
          </div>
          {wajibAgunan ? (
            <Badge variant="warning">
              Wajib Agunan (&gt; {formatRupiah(referensi.batas_agunan)})
            </Badge>
          ) : (
            <Badge variant="success">
              Opsional (&le; {formatRupiah(referensi.batas_agunan)})
            </Badge>
          )}
        </div>

        {!wajibAgunan && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-md border border-status-success-border bg-status-success-bg px-4 py-3 text-sm text-status-success"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              Nominal pengajuan tidak melebihi{' '}
              <strong className="uang-tabular">{formatRupiah(referensi.batas_agunan)}</strong>{' '}
              sehingga dokumen agunan <strong>tidak diwajibkan</strong>. Anda dapat langsung
              menekan tombol <strong>Ajukan</strong>, atau melampirkan agunan secara sukarela.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field
            id={jenisId}
            label="Jenis Agunan"
            required={wajibAgunan}
            error={errors.jenis_agunan?.message}
          >
            <Select
              id={jenisId}
              disabled={sedangMengirim}
              hasError={Boolean(errors.jenis_agunan)}
              aria-describedby={errors.jenis_agunan ? `${jenisId}-error` : undefined}
              {...register('jenis_agunan')}
            >
              <option value="">-- Pilih Jenis Agunan --</option>
              {referensi.daftar_jenis_agunan.map((opsi) => (
                <option key={opsi.kode} value={opsi.kode}>
                  {opsi.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            id={noRegId}
            label="Nomor BPKB / Nomor Sertifikat (SHM)"
            required={wajibAgunan}
            error={errors.no_registrasi?.message}
          >
            <Input
              id={noRegId}
              type="text"
              maxLength={100}
              disabled={sedangMengirim}
              hasError={Boolean(errors.no_registrasi)}
              aria-describedby={errors.no_registrasi ? `${noRegId}-error` : undefined}
              placeholder="Contoh: BPKB No. L-9812345 / BA 1234 PK"
              {...register('no_registrasi')}
            />
          </Field>
        </div>

        <Field
          id={taksiranId}
          label="Nilai Taksiran Agunan"
          hint="Opsional · Perkiraan nilai pasar aset agunan."
          error={errors.nilai_taksiran?.message}
        >
          <Controller
            name="nilai_taksiran"
            control={control}
            render={({ field }) => (
              <CurrencyInput
                id={taksiranId}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
                disabled={sedangMengirim}
                hasError={Boolean(errors.nilai_taksiran)}
                aria-describedby={
                  errors.nilai_taksiran ? `${taksiranId}-error` : `${taksiranId}-hint`
                }
                placeholder="95.000.000"
              />
            )}
          />
        </Field>

        {/* Dropzone Unggah BPKB / Sertifikat dengan ProgressBar */}
        <div className="space-y-2">
          <label htmlFor={berkasId} className="block text-sm font-medium text-ink">
            BPKB / Sertifikat{' '}
            {wajibAgunan && (
              <span aria-hidden="true" className="text-status-danger">
                *
              </span>
            )}
          </label>

          <div
            className={cn(
              'relative flex min-h-36 flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors duration-150',
              galatBerkas
                ? 'border-status-danger bg-status-danger-bg'
                : 'border-border-strong bg-surface-subtle hover:border-brand',
              sedangMengirim && 'opacity-70',
            )}
          >
            <input
              id={berkasId}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              disabled={sedangMengirim}
              aria-invalid={galatBerkas ? 'true' : 'false'}
              aria-describedby={galatBerkas ? `${berkasId}-error` : `${berkasId}-hint`}
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                onPilihBerkas(file);
                e.target.value = '';
              }}
              className="sr-only"
            />

            {berkasAgunan ? (
              <div className="flex flex-col items-center gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-tint text-brand">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="max-w-full break-all text-sm font-semibold text-ink">
                  {berkasAgunan.name}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <label
                    htmlFor={berkasId}
                    className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-border-strong bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-surface-subtle"
                  >
                    Ganti Berkas
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={sedangMengirim}
                    onClick={() => onPilihBerkas(null)}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span>Hapus</span>
                  </Button>
                </div>
              </div>
            ) : (
              <label
                htmlFor={berkasId}
                className="flex cursor-pointer flex-col items-center gap-2"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-md bg-brand-tint text-brand">
                  <UploadCloud className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-ink">
                  Pilih berkas pindaian BPKB / Sertifikat Tanah
                </span>
                <span id={`${berkasId}-hint`} className="text-xs text-ink-muted">
                  Format PDF, JPG, JPEG, atau PNG · Maksimal 5 MB
                </span>
              </label>
            )}
          </div>

          {progresUnggah !== null && (
            <ProgressBar
              value={progresUnggah}
              label="Mengunggah dokumen agunan…"
              tone="brand"
            />
          )}

          {galatBerkas && (
            <p id={`${berkasId}-error`} role="alert" className="text-sm font-medium text-status-danger">
              {galatBerkas}
            </p>
          )}
        </div>

        {/* Ringkasan Singkat Pengajuan */}
        {simulasi && (
          <div className="rounded-md border border-border bg-surface-subtle p-4 text-sm">
            <p className="mb-2 font-semibold text-ink">Ringkasan Pengajuan Anda</p>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Akad Syariah</dt>
                <dd className="font-medium text-ink">{akadTerpilih?.judul ?? '-'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Tenor</dt>
                <dd className="uang-tabular font-medium text-ink">{simulasi.tenor_bulan} bulan</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Harga Pokok</dt>
                <dd className="uang-tabular text-right font-medium text-ink">
                  {formatRupiah(simulasi.harga_pokok)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-secondary">Angsuran/Bulan</dt>
                <dd className="uang-tabular text-right font-semibold text-brand">
                  {formatRupiah(simulasi.angsuran_bulanan)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </section>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="secondary"
          disabled={sedangMengirim}
          onClick={onKembali}
          className="w-full sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali</span>
        </Button>
        <Button
          type="submit"
          loading={sedangMengirim}
          loadingText="Mengajukan…"
          className="w-full sm:w-auto"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Ajukan</span>
        </Button>
      </div>
    </div>
  );
}
