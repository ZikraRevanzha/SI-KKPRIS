import { z } from 'zod';
import { apakahNominalPositif } from '@/lib/format';

export const JENIS_TRANSAKSI_OPTIONS = [
  { value: 'SETOR', label: 'Setor Simpanan' },
  { value: 'TARIK', label: 'Tarik Simpanan Sukarela' },
] as const;

export const METODE_BAYAR_OPTIONS = [
  { value: 'TUNAI', label: 'Tunai' },
  { value: 'TRANSFER', label: 'Transfer Bank' },
  { value: 'POTONG_GAJI', label: 'Potong Gaji' },
] as const;

const POLA_NOMINAL_DESIMAL = /^\d{1,13}\.\d{2}$/;

export const transaksiSimpananSchema = z.object({
  anggota_id: z.string().trim().min(1, 'Anggota wajib dipilih.'),
  jenis_simpanan_id: z.string().trim().min(1, 'Jenis simpanan wajib dipilih.'),
  jenis_transaksi: z.enum(['SETOR', 'TARIK'], {
    message: 'Jenis transaksi wajib dipilih.',
  }),
  metode_bayar: z.enum(['TUNAI', 'TRANSFER', 'POTONG_GAJI'], {
    message: 'Metode pembayaran tidak valid.',
  }),
  nominal: z
    .string()
    .trim()
    .min(1, 'Jumlah nominal wajib diisi.')
    .refine(
      (val) => POLA_NOMINAL_DESIMAL.test(val) && apakahNominalPositif(val),
      'Jumlah nominal harus lebih besar dari Rp 0.',
    ),
  keterangan: z.string().trim().max(255, 'Keterangan maksimal 255 karakter.'),
});

export type TransaksiSimpananFormValues = z.infer<typeof transaksiSimpananSchema>;
