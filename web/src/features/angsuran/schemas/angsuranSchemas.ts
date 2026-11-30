import { z } from 'zod';
import { apakahNominalPositif } from '@/lib/format';

export const METODE_BAYAR_ANGSURAN_OPTIONS = [
  { value: 'TUNAI', label: 'Tunai' },
  { value: 'TRANSFER', label: 'Transfer Bank' },
  { value: 'POTONG_GAJI', label: 'Potong Gaji' },
] as const;

export const KANAL_NOTIFIKASI_OPTIONS = [
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'EMAIL', label: 'Email' },
] as const;

export const JADWAL_KIRIM_OPTIONS = [
  { value: 'Setiap tanggal 10', label: 'Setiap tanggal 10' },
  { value: 'H-3 Sebelum Cut-off Tanggal 24', label: 'H-3 Sebelum Cut-off Tanggal 24' },
  { value: 'Kirim Sekarang (Manual)', label: 'Kirim Sekarang (Manual)' },
] as const;

const POLA_NOMINAL_DESIMAL = /^\d{1,13}\.\d{2}$/;

export const bayarAngsuranSchema = z.object({
  nominal_bayar: z
    .string()
    .trim()
    .min(1, 'Nominal bayar wajib diisi.')
    .refine(
      (val) => POLA_NOMINAL_DESIMAL.test(val) && apakahNominalPositif(val),
      'Nominal bayar harus lebih besar dari Rp 0.',
    ),
  // PENDING PND-08: kolom potongan_margin dipertahankan apa adanya tanpa rumus otomatis.
  potongan_margin: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || POLA_NOMINAL_DESIMAL.test(val),
      'Format potongan margin tidak valid.',
    ),
  metode_bayar: z.enum(['TUNAI', 'TRANSFER', 'POTONG_GAJI'], {
    message: 'Metode pembayaran tidak valid.',
  }),
  nomor_referensi: z
    .string()
    .trim()
    .max(100, 'Nomor referensi maksimal 100 karakter.'),
});

export type BayarAngsuranFormValues = z.infer<typeof bayarAngsuranSchema>;

export const updatePotonganTokoSchema = z.object({
  nominal_simpanan_sukarela: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || POLA_NOMINAL_DESIMAL.test(val),
      'Format nominal belanja toko tidak valid.',
    ),
});

export type UpdatePotonganTokoFormValues = z.infer<typeof updatePotonganTokoSchema>;

export const konfirmasiLunasRekapSchema = z.object({
  nomor_referensi_transfer: z
    .string()
    .trim()
    .min(1, 'Nomor referensi transfer bank wajib diisi.')
    .max(100, 'Nomor referensi maksimal 100 karakter.'),
});

export type KonfirmasiLunasRekapFormValues = z.infer<typeof konfirmasiLunasRekapSchema>;

export const kirimNotifikasiSchema = z.object({
  jadwal_ids: z
    .array(z.number().int().positive())
    .min(1, 'Pilih minimal satu penerima tagihan angsuran.'),
  kanal: z
    .array(z.enum(['WHATSAPP', 'EMAIL']))
    .min(1, 'Pilih minimal satu kanal pengiriman (WhatsApp atau Email).'),
  jadwal_pengiriman: z
    .string()
    .trim()
    .min(1, 'Jadwal pengiriman wajib dipilih.')
    .max(100, 'Jadwal pengiriman maksimal 100 karakter.'),
  isi_pesan: z
    .string()
    .trim()
    .max(1000, 'Template pesan maksimal 1000 karakter.'),
});

export type KirimNotifikasiFormValues = z.infer<typeof kirimNotifikasiSchema>;
