import { z } from 'zod';
import { apakahNominalPositif } from '@/lib/format';

export const UKURAN_MAKS_BERKAS_AGUNAN = 5 * 1024 * 1024; // 5 MB
export const EKSTENSI_BERKAS_AGUNAN = ['.pdf', '.jpg', '.jpeg', '.png'] as const;

export const OPSI_AKAD_FILTER = [
  { value: '', label: 'Semua Akad' },
  { value: 'MURABAHAH', label: 'Murabahah' },
  { value: 'IJARAH', label: 'Ijarah' },
  { value: 'HAWALAH', label: 'Hawalah' },
] as const;

export const OPSI_STATUS_FILTER = [
  { value: '', label: 'Semua Status' },
  { value: 'MENUNGGU_VERIFIKASI', label: 'Menunggu Verifikasi' },
  { value: 'MENUNGGU_PERSETUJUAN_KETUA', label: 'Menunggu Persetujuan Ketua' },
  { value: 'DISETUJUI_KETUA', label: 'Disetujui Ketua' },
  { value: 'AKTIF', label: 'Aktif Berjalan' },
  { value: 'LUNAS', label: 'Lunas' },
  { value: 'DITOLAK', label: 'Ditolak' },
] as const;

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


export const keputusanOtorisasiSchema = z.object({
  keputusan: z.enum(['DISETUJUI', 'DITOLAK'], {
    message: 'Keputusan wajib dipilih (Disetujui atau Ditolak).',
  }),
  catatan: z
    .string()
    .trim()
    .max(255, 'Catatan maksimal 255 karakter.'),
});

export type KeputusanOtorisasiFormValues = z.infer<typeof keputusanOtorisasiSchema>;

export const realisasiPencairanSchema = z.object({
  tanggal_realisasi: z
    .string()
    .trim()
    .min(1, 'Tanggal realisasi wajib diisi.')
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal realisasi harus YYYY-MM-DD.'),
  metode_pencairan: z.enum(['TRANSFER_BANK', 'TUNAI'], {
    message: 'Metode pencairan wajib dipilih.',
  }),
  nomor_referensi_bank: z
    .string()
    .trim()
    .max(100, 'Nomor referensi maksimal 100 karakter.'),
  nominal_cair: z
    .string()
    .trim()
    .min(1, 'Nominal pencairan wajib diisi.')
    .refine(
      (val) => apakahNominalPositif(val),
      'Nominal pencairan harus lebih besar dari Rp 0.',
    ),
});

export type RealisasiPencairanFormValues = z.infer<typeof realisasiPencairanSchema>;

export function validasiBerkasBuktiTransferLokal(file: File | null): string | null {
  if (!file) {
    return null;
  }
  const namaLower = file.name.toLowerCase();
  const formatValid = EKSTENSI_BERKAS_AGUNAN.some((ext) => namaLower.endsWith(ext));
  if (!formatValid) {
    return 'Format bukti pencairan harus PDF, JPG, JPEG, atau PNG.';
  }
  if (file.size <= 0) {
    return 'Berkas bukti pencairan tidak boleh kosong.';
  }
  if (file.size > UKURAN_MAKS_BERKAS_AGUNAN) {
    return 'Ukuran berkas bukti pencairan melebihi batas maksimum 5 MB.';
  }
  return null;
}
