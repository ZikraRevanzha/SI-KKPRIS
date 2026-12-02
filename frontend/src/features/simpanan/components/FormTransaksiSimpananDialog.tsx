import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ApiError } from '@/api/client';
import {
  Button,
  ConfirmDialog,
  CurrencyInput,
  Dialog,
  Field,
  Input,
  Select,
  useToast,
} from '@/components/ui';
import { formatRupiah } from '@/lib/format';
import {
  useCatatSimpananMutation,
  useSimpananSaldoAnggota,
  type AnggotaOpsiRingkasItem,
  type JenisSimpananDetailItem,
} from '../hooks/useSimpanan';
import {
  JENIS_TRANSAKSI_OPTIONS,
  METODE_BAYAR_OPTIONS,
  transaksiSimpananSchema,
  type TransaksiSimpananFormValues,
} from '../schemas/simpananSchemas';
import { SaldoAnggotaPreviewBox } from './SaldoAnggotaPreviewBox';

export interface FormTransaksiSimpananDialogProps {
  open: boolean;
  onClose: () => void;
  onBerhasilCatat?: (noKuitansi: string) => void;
  daftarAnggota: AnggotaOpsiRingkasItem[];
  daftarJenisSimpanan: JenisSimpananDetailItem[];
}

function buatKunciIdempotensi(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `smp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const NILAI_AWAL: TransaksiSimpananFormValues = {
  anggota_id: '',
  jenis_simpanan_id: '',
  jenis_transaksi: 'SETOR',
  metode_bayar: 'TUNAI',
  nominal: '',
  keterangan: '',
};

export function FormTransaksiSimpananDialog({
  open,
  onClose,
  onBerhasilCatat,
  daftarAnggota,
  daftarJenisSimpanan,
}: FormTransaksiSimpananDialogProps) {
  const formId = useId();
  const { showToast } = useToast();
  const catatMutation = useCatatSimpananMutation();

  const [galatUmum, setGalatUmum] = useState<string | null>(null);
  const [konfirmasiTarik, setKonfirmasiTarik] = useState<TransaksiSimpananFormValues | null>(null);
  const [kunciIdem, setKunciIdem] = useState<string>(() => buatKunciIdempotensi());
  const sedangKirimRef = useRef<boolean>(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<TransaksiSimpananFormValues>({
    resolver: zodResolver(transaksiSimpananSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    shouldFocusError: true,
    defaultValues: NILAI_AWAL,
  });

  const anggotaIdStr = useWatch({ control, name: 'anggota_id' });
  const jenisSimpananIdStr = useWatch({ control, name: 'jenis_simpanan_id' });
  const jenisTransaksi = useWatch({ control, name: 'jenis_transaksi' });

  const anggotaIdNum = /^\d+$/.test(anggotaIdStr) ? parseInt(anggotaIdStr, 10) : null;
  const saldoAnggotaQuery = useSimpananSaldoAnggota(open ? anggotaIdNum : null);

  const jenisTerpilih = daftarJenisSimpanan.find((js) => String(js.id) === jenisSimpananIdStr);
  const anggotaTerpilih = daftarAnggota.find((ag) => String(ag.id) === anggotaIdStr);

  const resetDanTutup = () => {
    reset(NILAI_AWAL);
    setGalatUmum(null);
    setKonfirmasiTarik(null);
    setKunciIdem(buatKunciIdempotensi());
    sedangKirimRef.current = false;
    onClose();
  };

  const kirimKeServer = async (values: TransaksiSimpananFormValues) => {
    if (sedangKirimRef.current || catatMutation.isPending) {
      return;
    }
    sedangKirimRef.current = true;
    setGalatUmum(null);

    try {
      const hasil = await catatMutation.mutateAsync({
        anggota_id: parseInt(values.anggota_id, 10),
        jenis_simpanan_id: parseInt(values.jenis_simpanan_id, 10),
        jenis_transaksi: values.jenis_transaksi,
        metode_bayar: values.metode_bayar,
        nominal: values.nominal,
        keterangan: values.keterangan,
        idempotency_key: kunciIdem,
      });
      showToast({
        variant: 'success',
        title: `Transaksi ${hasil.jenis_transaksi === 'SETOR' ? 'setoran' : 'penarikan'} tersimpan`,
        description: `${hasil.jenis_simpanan_nama} sebesar ${formatRupiah(hasil.nominal)} untuk ${hasil.anggota_nama} (${hasil.no_kuitansi}).`,
      });
      resetDanTutup();
      onBerhasilCatat?.(hasil.no_kuitansi);
    } catch (err) {
      setKonfirmasiTarik(null);
      setKunciIdem(buatKunciIdempotensi());
      if (err instanceof ApiError) {
        const fieldValid: readonly (keyof TransaksiSimpananFormValues)[] = [
          'anggota_id',
          'jenis_simpanan_id',
          'jenis_transaksi',
          'metode_bayar',
          'nominal',
          'keterangan',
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
        setGalatUmum('Gagal menyimpan transaksi simpanan. Silakan coba lagi.');
      }
    } finally {
      sedangKirimRef.current = false;
    }
  };

  const tanganiSubmitValid = async (values: TransaksiSimpananFormValues) => {
    if (values.jenis_transaksi === 'TARIK' && jenisTerpilih?.dapat_ditarik) {
      setKonfirmasiTarik(values);
      return;
    }
    await kirimKeServer(values);
  };

  const handleUbahJenisSimpanan = (nilaiBaru: string) => {
    setValue('jenis_simpanan_id', nilaiBaru, { shouldValidate: true });
    const objBaru = daftarJenisSimpanan.find((js) => String(js.id) === nilaiBaru);
    if (
      objBaru &&
      getValues('jenis_transaksi') === 'SETOR' &&
      !getValues('nominal') &&
      /[1-9]/.test(objBaru.nominal_default)
    ) {
      setValue('nominal', objBaru.nominal_default, { shouldValidate: false });
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={catatMutation.isPending ? () => undefined : resetDanTutup}
        title="Transaksi Baru"
        description="Catat setoran atau penarikan simpanan anggota dengan proteksi simpanan terkunci (BR-08)."
        lightDismiss={!catatMutation.isPending}
        className="max-w-xl"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={resetDanTutup}
              disabled={catatMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form={formId}
              loading={catatMutation.isPending}
              loadingText="Menyimpan…"
            >
              Simpan
            </Button>
          </>
        }
      >
        <form
          id={formId}
          onSubmit={(event) => void handleSubmit(tanganiSubmitValid)(event)}
          noValidate
          className="space-y-4"
        >
          {galatUmum && (
            <div
              role="alert"
              className="rounded-md border border-status-danger-border bg-status-danger-bg px-3.5 py-2.5 text-sm font-medium text-status-danger"
            >
              {galatUmum}
            </div>
          )}

          <Field
            id={`${formId}-anggota`}
            label="Anggota"
            required
            error={errors.anggota_id?.message}
          >
            <Select
              id={`${formId}-anggota`}
              required
              hasError={Boolean(errors.anggota_id)}
              aria-describedby={errors.anggota_id ? `${formId}-anggota-error` : undefined}
              {...register('anggota_id')}
            >
              <option value="">Pilih Anggota Koperasi</option>
              {daftarAnggota.map((ag) => (
                <option key={ag.id} value={String(ag.id)}>
                  {ag.no_anggota} — {ag.nama}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            id={`${formId}-jenis`}
            label="Jenis Simpanan"
            required
            error={errors.jenis_simpanan_id?.message}
          >
            <Select
              id={`${formId}-jenis`}
              required
              hasError={Boolean(errors.jenis_simpanan_id)}
              aria-describedby={errors.jenis_simpanan_id ? `${formId}-jenis-error` : undefined}
              value={jenisSimpananIdStr}
              onChange={(e) => handleUbahJenisSimpanan(e.target.value)}
            >
              <option value="">Pilih Jenis Simpanan</option>
              {daftarJenisSimpanan.map((js) => (
                <option key={js.id} value={String(js.id)}>
                  {js.nama} ({js.kode}) — {js.dapat_ditarik ? 'Sukarela' : 'Terkunci'}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field
              id={`${formId}-trx`}
              label="Setor/Tarik"
              required
              error={errors.jenis_transaksi?.message}
            >
              <Select
                id={`${formId}-trx`}
                required
                hasError={Boolean(errors.jenis_transaksi)}
                aria-describedby={errors.jenis_transaksi ? `${formId}-trx-error` : undefined}
                {...register('jenis_transaksi')}
              >
                {JENIS_TRANSAKSI_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              id={`${formId}-metode`}
              label="Metode Bayar"
              required
              error={errors.metode_bayar?.message}
            >
              <Select
                id={`${formId}-metode`}
                hasError={Boolean(errors.metode_bayar)}
                {...register('metode_bayar')}
              >
                {METODE_BAYAR_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <SaldoAnggotaPreviewBox
            saldoData={saldoAnggotaQuery.data}
            isPending={Boolean(anggotaIdNum && saldoAnggotaQuery.isPending)}
            jenisTerpilih={jenisTerpilih}
            jenisTransaksi={jenisTransaksi}
          />

          <Field
            id={`${formId}-nominal`}
            label="Jumlah"
            required
            hint="Masukkan nominal dalam Rupiah; gunakan koma untuk sen bila diperlukan."
            error={errors.nominal?.message}
          >
            <Controller
              control={control}
              name="nominal"
              render={({ field }) => (
                <CurrencyInput
                  id={`${formId}-nominal`}
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  hasError={Boolean(errors.nominal)}
                  aria-describedby={errors.nominal ? `${formId}-nominal-error` : undefined}
                  placeholder="0"
                  enterKeyHint="next"
                />
              )}
            />
          </Field>

          <Field
            id={`${formId}-ket`}
            label="Keterangan"
            hint="Opsional. Kosongkan untuk memakai keterangan otomatis."
            error={errors.keterangan?.message}
          >
            <Input
              id={`${formId}-ket`}
              type="text"
              maxLength={255}
              enterKeyHint="done"
              placeholder="Keterangan mutasi simpanan (opsional)"
              hasError={Boolean(errors.keterangan)}
              aria-describedby={errors.keterangan ? `${formId}-ket-error` : undefined}
              {...register('keterangan')}
            />
          </Field>
        </form>
      </Dialog>

      <ConfirmDialog
        open={konfirmasiTarik !== null}
        onClose={() => (catatMutation.isPending ? undefined : setKonfirmasiTarik(null))}
        onConfirm={() => {
          if (konfirmasiTarik) {
            void kirimKeServer(konfirmasiTarik);
          }
        }}
        variant="primary"
        title="Konfirmasi Penarikan Simpanan"
        description={
          konfirmasiTarik
            ? `Tarik ${jenisTerpilih?.nama ?? 'simpanan'} sebesar ${formatRupiah(konfirmasiTarik.nominal)} untuk ${anggotaTerpilih ? `${anggotaTerpilih.nama} (${anggotaTerpilih.no_anggota})` : 'anggota terpilih'}? Saldo simpanan anggota akan berkurang setelah disimpan.`
            : ''
        }
        confirmLabel={
          konfirmasiTarik ? `Ya, Tarik ${formatRupiah(konfirmasiTarik.nominal)}` : 'Ya, Tarik'
        }
        loading={catatMutation.isPending}
        loadingText="Menyimpan…"
      />
    </>
  );
}
