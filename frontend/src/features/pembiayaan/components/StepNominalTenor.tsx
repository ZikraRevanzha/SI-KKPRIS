import { AlertTriangle, ArrowLeft, ArrowRight, Calculator, Info } from 'lucide-react';
import { Controller, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CurrencyInput,
  ErrorState,
  Field,
  Input,
  Select,
  Skeleton,
} from '@/components/ui';
import { formatRupiah } from '@/lib/format';
import type {
  JenisAkadKartuItem,
  ReferensiPengajuanResponse,
  SimulasiPembiayaanResponse,
} from '../hooks/usePengajuanPembiayaan';
import type { AjukanPembiayaanFormValues } from '../schemas/pembiayaanSchemas';

interface StepNominalTenorProps {
  formId: string;
  control: Control<AjukanPembiayaanFormValues>;
  register: UseFormRegister<AjukanPembiayaanFormValues>;
  errors: FieldErrors<AjukanPembiayaanFormValues>;
  referensi: ReferensiPengajuanResponse;
  akadTerpilih: JenisAkadKartuItem | undefined;
  simulasi: SimulasiPembiayaanResponse | undefined;
  simulasiLoading: boolean;
  simulasiError: string | null;
  simulasiRetrying: boolean;
  onRetrySimulasi: () => void;
  onKembali: () => void;
  onLanjut: () => void;
}

export function StepNominalTenor({
  formId,
  control,
  register,
  errors,
  referensi,
  akadTerpilih,
  simulasi,
  simulasiLoading,
  simulasiError,
  simulasiRetrying,
  onRetrySimulasi,
  onKembali,
  onLanjut,
}: StepNominalTenorProps) {
  const nominalId = `${formId}-harga-pokok`;
  const tenorId = `${formId}-tenor`;
  const tujuanId = `${formId}-tujuan`;

  return (
    <Card>
      <CardBody className="space-y-6 p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field
            id={nominalId}
            label="Nominal"
            required
            hint={`Plafon di atas ${formatRupiah(referensi.batas_agunan)} wajib melampirkan dokumen agunan.`}
            error={errors.harga_pokok?.message}
          >
            <Controller
              name="harga_pokok"
              control={control}
              render={({ field }) => (
                <CurrencyInput
                  id={nominalId}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  hasError={Boolean(errors.harga_pokok)}
                  aria-describedby={
                    errors.harga_pokok ? `${nominalId}-error` : `${nominalId}-hint`
                  }
                  placeholder="12.000.000"
                />
              )}
            />
          </Field>

          <Field
            id={tenorId}
            label="Tenor"
            required
            hint={`maks. ${akadTerpilih?.tenor_maks_bulan ?? referensi.tenor_maks_bulan} bulan`}
            error={errors.tenor_bulan?.message}
          >
            <Controller
              name="tenor_bulan"
              control={control}
              render={({ field }) => (
                <Select
                  id={tenorId}
                  value={String(field.value)}
                  onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10))}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  hasError={Boolean(errors.tenor_bulan)}
                  aria-describedby={errors.tenor_bulan ? `${tenorId}-error` : `${tenorId}-hint`}
                >
                  {referensi.pilihan_tenor.map((bulan) => (
                    <option key={bulan} value={bulan}>
                      {bulan} Bulan
                    </option>
                  ))}
                </Select>
              )}
            />
          </Field>
        </div>

        <Field
          id={tujuanId}
          label="Tujuan / Keperluan Pembiayaan"
          hint="Opsional · Misal pembelian laptop kerja, biaya pendidikan anak, atau renovasi rumah."
          error={errors.tujuan_pembiayaan?.message}
        >
          <Input
            id={tujuanId}
            type="text"
            maxLength={255}
            hasError={Boolean(errors.tujuan_pembiayaan)}
            aria-describedby={
              errors.tujuan_pembiayaan ? `${tujuanId}-error` : `${tujuanId}-hint`
            }
            placeholder="Contoh: Biaya pendidikan anak semester berjalan"
            {...register('tujuan_pembiayaan')}
          />
        </Field>

        {/* KOTAK PRATINJAU ANGSURAN — 100% dari server POST /api/v1/pembiayaan/simulasi/ */}
        <section
          aria-label="Pratinjau Angsuran"
          className="space-y-4 rounded-lg border border-border bg-surface-subtle p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-brand" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-ink">Pratinjau Angsuran</h2>
            </div>
            {akadTerpilih && <Badge variant="brand">{akadTerpilih.judul}</Badge>}
          </div>

          {/* PENDING PND-01: penanda margin sementara dari API (settings.MARGIN_PERSEN_SEMENTARA) */}
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-md border border-status-warning-border bg-status-warning-bg px-3.5 py-2.5 text-xs text-status-warning"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                Margin sementara (belum dikonfirmasi koperasi) — {referensi.kode_pending_margin}
              </p>
              <p>
                Simulasi dihitung server memakai margin contoh{' '}
                <strong className="uang-tabular">
                  {simulasi?.margin_persen ?? referensi.margin_persen_sementara}% / bulan
                </strong>{' '}
                (metode flat).
              </p>
            </div>
          </div>

          {/* PENDING PND-02: penanda perlakuan Hawalah jika dipilih */}
          {simulasi?.kode_pending_akad && simulasi.catatan_akad && (
            <div className="flex items-start gap-2 rounded-md border border-status-info-border bg-status-info-bg px-3.5 py-2.5 text-xs text-status-info">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>{simulasi.kode_pending_akad}:</strong> {simulasi.catatan_akad}
              </span>
            </div>
          )}

          {simulasiLoading && !simulasi ? (
            <div className="space-y-3" aria-busy="true">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-6 w-full" />
            </div>
          ) : simulasiError ? (
            <ErrorState
              title="Gagal menghitung simulasi angsuran"
              message={simulasiError}
              onRetry={onRetrySimulasi}
              isRetrying={simulasiRetrying}
            />
          ) : simulasi ? (
            <div className="space-y-3" aria-live="polite">
              <dl className="divide-y divide-border text-sm">
                <div className="flex items-baseline justify-between gap-4 py-2">
                  <dt className="text-ink-secondary">Pokok/Bulan</dt>
                  <dd className="uang-tabular text-right font-medium text-ink">
                    {formatRupiah(simulasi.porsi_pokok)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2">
                  <dt className="text-ink-secondary">Margin/Ujrah</dt>
                  <dd className="uang-tabular text-right font-medium text-ink">
                    {formatRupiah(simulasi.porsi_margin)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="font-semibold text-ink">Angsuran/Bulan</dt>
                  <dd className="uang-tabular text-right text-base font-bold text-brand">
                    {formatRupiah(simulasi.angsuran_bulanan)}
                  </dd>
                </div>
                {simulasi.ada_selisih_pembulatan && (
                  <div className="flex items-baseline justify-between gap-4 py-2 text-xs">
                    <dt className="text-ink-secondary">
                      Angsuran Terakhir (penyesuaian pembulatan)
                    </dt>
                    <dd className="uang-tabular text-right font-semibold text-ink">
                      {formatRupiah(simulasi.angsuran_terakhir)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-ink-muted">
                <span>
                  Margin flat ({simulasi.margin_persen}% / bulan · Total margin:{' '}
                  <strong className="uang-tabular text-ink">
                    {formatRupiah(simulasi.total_margin)}
                  </strong>
                  )
                </span>
                <span>
                  Total Kewajiban:{' '}
                  <strong className="uang-tabular font-semibold text-ink">
                    {formatRupiah(simulasi.total_kewajiban)}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs text-ink-secondary">Status persyaratan agunan:</span>
                {simulasi.wajib_agunan ? (
                  <Badge variant="warning">
                    Wajib Agunan (&gt; {formatRupiah(simulasi.batas_agunan)})
                  </Badge>
                ) : (
                  <Badge variant="success">
                    Tanpa Agunan (&le; {formatRupiah(simulasi.batas_agunan)})
                  </Badge>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">
              Masukkan nominal pembiayaan yang valid untuk melihat pratinjau angsuran dari server.
            </p>
          )}
        </section>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onKembali} className="w-full sm:w-auto">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali</span>
          </Button>
          <Button type="button" onClick={onLanjut} className="w-full sm:w-auto">
            <span>Lanjut</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
