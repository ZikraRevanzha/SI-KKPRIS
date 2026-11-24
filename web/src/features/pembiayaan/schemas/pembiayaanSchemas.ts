import { z } from 'zod';
import { apakahNominalPositif } from '@/lib/format';

export const UKURAN_MAKS_BERKAS_AGUNAN = 5 * 1024 * 1024; // 5 MB
export const EKSTENSI_BERKAS_AGUNAN = ['.pdf', '.jpg', '.jpeg', '.png'] as const;

export const ajukanPembiayaanSchema = z.object({
  jenis_akad_id: z
    .number({ message: 'Skema akad syariah wajib dipilih.' })
    .int('Skema akad syariah tidak valid.')
    .min(1, 'Skema akad syariah wajib dipilih.'),
  harga_pokok: z
    .string()
    .trim()
    .min(1, 'Nominal pembiayaan wajib diisi.')
    .refine((val) => apakahNominalPositif(val), 'Nominal pembiayaan harus lebih besar dari Rp 0.'),
  tenor_bulan: z
    .number({ message: 'Tenor pembiayaan wajib dipilih.' })
    .int('Tenor pembiayaan harus berupa bilangan bulat.')
    .min(1, 'Tenor pembiayaan minimal 1 bulan.')
    .max(72, 'Tenor pembiayaan maksimal 72 bulan.'),
  tujuan_pembiayaan: z
    .string()
    .trim()
    .max(255, 'Tujuan pembiayaan maksimal 255 karakter.'),
  jenis_agunan: z.enum(['', 'BPKB_MOTOR', 'BPKB_MOBIL', 'SERTIFIKAT_TANAH_RUMAH']),
  no_registrasi: z
    .string()
    .trim()
    .max(100, 'Nomor BPKB / Sertifikat maksimal 100 karakter.'),
  nilai_taksiran: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || apakahNominalPositif(val),
      'Nilai taksiran agunan harus lebih besar dari Rp 0.',
    ),
});

export type AjukanPembiayaanFormValues = z.infer<typeof ajukanPembiayaanSchema>;

export function validasiBerkasAgunanLokal(file: File | null): string | null {
  if (!file) {
    return null;
  }
  const namaLower = file.name.toLowerCase();
  const formatValid = EKSTENSI_BERKAS_AGUNAN.some((ext) => namaLower.endsWith(ext));
  if (!formatValid) {
    return 'Format berkas agunan harus PDF, JPG, JPEG, atau PNG.';
  }
  if (file.size <= 0) {
    return 'Berkas agunan tidak boleh kosong.';
  }
  if (file.size > UKURAN_MAKS_BERKAS_AGUNAN) {
    return 'Ukuran berkas agunan melebihi batas maksimum 5 MB.';
  }
  return null;
}
