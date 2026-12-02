import { z } from 'zod';

export const STATUS_KEPEGAWAIAN_OPTIONS = [
  { value: 'PNS', label: 'PNS' },
  { value: 'PPPK', label: 'PPPK' },
  { value: 'HONORER', label: 'Honorer' },
  { value: 'PENSIUNAN', label: 'Pensiunan' },
  { value: 'PINDAH_TUGAS', label: 'Pindah Tugas' },
] as const;

export const STATUS_ANGGOTA_OPTIONS = [
  { value: 'AKTIF', label: 'Aktif' },
  { value: 'PROSES_RESIGN', label: 'Proses Resign' },
  { value: 'NON_AKTIF_KELUAR', label: 'Non-Aktif Keluar' },
] as const;

export const SKEMA_CICILAN_POKOK_OPTIONS = [
  { value: 'LUNAS_AWAL', label: 'Setor Lunas di Awal (Rp 350.000)' },
  { value: 'CICIL_2X', label: 'Cicilan 2x Potong Gaji (Rp 175.000 / bulan)' },
  { value: 'CICIL_5X', label: 'Cicilan 5x Potong Gaji (Rp 70.000 / bulan)' },
  { value: 'BELUM_SETOR', label: 'Catat Nanti Melalui Menu Simpanan' },
] as const;

export const SKEMA_CICILAN_KHUSUS_OPTIONS = [
  { value: 'LUNAS_AWAL', label: 'Setor Lunas di Awal (Rp 500.000)' },
  { value: 'CICIL_2X', label: 'Cicilan 2x Potong Gaji (Rp 250.000 / bulan)' },
  { value: 'CICIL_5X', label: 'Cicilan 5x Potong Gaji (Rp 100.000 / bulan)' },
  { value: 'BELUM_SETOR', label: 'Catat Nanti Melalui Menu Simpanan' },
] as const;

export const STATUS_PENGAJUAN_RESIGN_OPTIONS = [
  { value: 'MENUNGGU_VERIFIKASI', label: 'Menunggu Verifikasi Bendahara' },
  { value: 'DISETUJUI_KELUAR', label: 'Disetujui Keluar' },
  { value: 'DITOLAK', label: 'Ditolak' },
] as const;

const UKURAN_MAKS_BERKAS = 5 * 1024 * 1024;
const EKSTENSI_VALID = /\.(pdf|jpe?g|png)$/i;

export function validasiBerkasLokal(file: File | null | undefined): string | null {
  if (!file) {
    return null;
  }
  if (!EKSTENSI_VALID.test(file.name)) {
    return 'Format berkas harus PDF, JPG, JPEG, atau PNG.';
  }
  if (file.size > UKURAN_MAKS_BERKAS) {
    return 'Ukuran berkas melebihi batas maksimum 5 MB.';
  }
  return null;
}

const statusKepegawaianSchema = z.enum(['PNS', 'PPPK', 'HONORER', 'PENSIUNAN', 'PINDAH_TUGAS'], {
  error: 'Status kepegawaian wajib dipilih.',
});

const skemaCicilanSchema = z.enum(['LUNAS_AWAL', 'CICIL_2X', 'CICIL_5X', 'BELUM_SETOR']);

export const anggotaBaruSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(150, 'Nama lengkap maksimal 150 karakter.'),
  nik: z
    .string()
    .trim()
    .min(8, 'Nomor KTP (NIK) minimal 8 digit.')
    .max(20, 'Nomor KTP (NIK) maksimal 20 karakter.')
    .regex(/^\d+$/, 'Nomor KTP (NIK) hanya boleh berisi angka.'),
  status_kepegawaian: statusKepegawaianSchema,
  masa_dinas_tahun: z
    .string()
    .trim()
    .refine((val) => val !== '' && /^\d+$/.test(val), 'Masa dinas harus berupa angka bulat.')
    .refine(
      (val) => {
        const n = parseInt(val, 10);
        return n >= 0 && n <= 60;
      },
      'Masa dinas harus antara 0 sampai 60 tahun.',
    ),
  no_hp: z
    .string()
    .trim()
    .min(8, 'Nomor HP minimal 8 digit.')
    .max(20, 'Nomor HP maksimal 20 karakter.'),
  tanggal_masuk: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal masuk wajib diisi dengan format yang benar.'),
  cicilan_simpanan_pokok: skemaCicilanSchema,
  cicilan_simpanan_khusus: skemaCicilanSchema,
});

export type AnggotaBaruFormValues = z.infer<typeof anggotaBaruSchema>;

export const anggotaEditSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(150, 'Nama lengkap maksimal 150 karakter.'),
  nik: z
    .string()
    .trim()
    .min(8, 'Nomor KTP (NIK) minimal 8 digit.')
    .max(20, 'Nomor KTP (NIK) maksimal 20 karakter.')
    .regex(/^\d+$/, 'Nomor KTP (NIK) hanya boleh berisi angka.'),
  status_kepegawaian: statusKepegawaianSchema,
  masa_dinas_tahun: z
    .string()
    .trim()
    .refine((val) => val !== '' && /^\d+$/.test(val), 'Masa dinas harus berupa angka bulat.')
    .refine(
      (val) => {
        const n = parseInt(val, 10);
        return n >= 0 && n <= 60;
      },
      'Masa dinas harus antara 0 sampai 60 tahun.',
    ),
  no_hp: z
    .string()
    .trim()
    .min(8, 'Nomor HP minimal 8 digit.')
    .max(20, 'Nomor HP maksimal 20 karakter.'),
});

export type AnggotaEditFormValues = z.infer<typeof anggotaEditSchema>;

export const ajukanResignSchema = z.object({
  alasan: z.string().trim().min(1, 'Alasan pengunduran diri wajib dipilih.'),
  keterangan: z.string().trim().max(200, 'Keterangan maksimal 200 karakter.'),
});

export type AjukanResignFormValues = z.infer<typeof ajukanResignSchema>;
