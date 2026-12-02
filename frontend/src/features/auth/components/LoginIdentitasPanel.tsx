import { CalendarClock, HandCoins, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { KKPRIS_EASE } from '@/lib/motion';

const PILAR_KKPRIS = [
  {
    judul: '5 Skema Simpanan',
    ringkas: 'Pokok, Khusus, Wajib, Hari Raya, dan Berencana dengan proteksi simpanan terkunci.',
    ikon: Wallet,
  },
  {
    judul: '3 Akad Syariah Tanpa Denda',
    ringkas: 'Murabahah, Ijarah, dan Hawalah bermargin flat serta agunan > Rp 70 juta.',
    ikon: HandCoins,
  },
  {
    judul: 'Otorisasi Berjenjang & Potong Gaji',
    ringkas: 'Persetujuan kas oleh Ketua (Two-Man Rule) dan rekap potong gaji setiap tanggal 24.',
    ikon: CalendarClock,
  },
] as const;

export function LoginIdentitasPanel() {
  return (
    <section
      aria-label="Informasi Koperasi KKPRIS"
      className="order-2 flex h-full flex-col justify-between bg-brand p-6 text-brand-ink sm:p-8 lg:order-1 lg:col-span-6 lg:p-10"
    >
      <div>
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-ink"
          >
            KK
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold leading-tight tracking-tight text-brand-ink">
              SI-KKPRIS
            </p>
            <p className="text-xs text-brand-muted">SMK Negeri 1 Kota Solok</p>
          </div>
        </div>

        <h2 className="mt-7 text-xl font-bold leading-snug tracking-tight text-brand-ink sm:text-2xl">
          Sistem Informasi Pembiayaan &amp; Koperasi Syariah
        </h2>

        <ul className="mt-6 space-y-3">
          {PILAR_KKPRIS.map((item, idx) => {
            const Icon = item.ikon;
            return (
              <motion.li
                key={item.judul}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: 0.06 * (idx + 1), ease: KKPRIS_EASE }}
                className="flex items-start gap-3.5 rounded-lg border border-brand-hover bg-brand-hover/65 p-3.5"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-active text-accent"
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-brand-ink">{item.judul}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-brand-muted">{item.ringkas}</p>
                </div>
              </motion.li>
            );
          })}
        </ul>
      </div>

      <p className="mt-8 border-t border-brand-hover pt-4 text-xs text-brand-muted">
        Koperasi Pegawai Republik Indonesia Sejahtera (KKPRIS)
      </p>
    </section>
  );
}
