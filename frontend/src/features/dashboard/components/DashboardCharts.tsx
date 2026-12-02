import { motion } from 'motion/react';
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  EmptyState,
  ProgressBar,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatRupiah } from '@/lib/format';
import { KKPRIS_EASE } from '@/lib/motion';
import type { DashboardRingkasan } from '../hooks/useDashboardRingkasan';

const DONUT_COLORS = [
  'var(--color-brand)',
  'var(--color-accent)',
  'var(--color-status-info)',
] as const;

export function TrenSimpananChartCard({
  rincian,
}: {
  rincian: DashboardRingkasan['rincian_jenis_simpanan'];
}) {
  return (
    <Card className="lg:col-span-7">
      <CardHeader action={<Badge variant="brand">5 Skema Simpanan</Badge>}>
        <CardTitle>Tren Simpanan</CardTitle>
      </CardHeader>
      <CardBody>
        {rincian.length === 0 ? (
          <EmptyState
            title="Belum ada skema simpanan"
            description="Master jenis simpanan belum tersedia pada sistem."
          />
        ) : (
          <>
            <div className="relative pt-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-10 bottom-7 flex flex-col justify-between"
              >
                <span className="border-b border-dashed border-border-soft" />
                <span className="border-b border-dashed border-border-soft" />
                <span className="border-b border-border" />
              </div>

              <div className="relative z-10 grid grid-cols-5 items-end gap-2 sm:gap-4">
                {rincian.map((item, idx) => {
                  const tinggi = Math.max(8, Math.min(100, item.tinggi_persen));
                  return (
                    <div key={item.kode} className="flex min-w-0 flex-col items-center gap-2">
                      <span
                        className="uang-tabular w-full truncate text-center text-[0.7rem] font-semibold text-ink-secondary sm:text-xs"
                        title={`${item.nama}: ${formatRupiah(item.saldo)}`}
                      >
                        {formatRupiah(item.saldo)}
                      </span>
                      <div className="flex h-44 w-full items-end justify-center px-1 pb-0.5">
                        <motion.div
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            duration: 0.35,
                            delay: idx * 0.04,
                            ease: KKPRIS_EASE,
                          }}
                          style={{ height: `${tinggi}%`, transformOrigin: 'bottom' }}
                          aria-label={`${item.nama} sebesar ${formatRupiah(item.saldo)}`}
                          className={cn(
                            'w-full max-w-8 rounded-t-md transition-opacity hover:opacity-90',
                            item.dapat_ditarik ? 'bg-accent' : 'bg-brand',
                          )}
                        />
                      </div>
                      <span className="text-xs font-semibold text-ink">{item.kode}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-brand" aria-hidden="true" />
                Terkunci (Pokok, Wajib, Khusus)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-accent" aria-hidden="true" />
                Sukarela (Hari Raya, Berencana)
              </span>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}

export function DistribusiAkadCard({
  distribusi,
}: {
  distribusi: DashboardRingkasan['distribusi_akad'];
}) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const totalPersen = distribusi.reduce((acc, item) => acc + Math.max(0, item.persen), 0);

  const segmen = distribusi.reduce<
    Array<{
      kode: string;
      label: string;
      persen: number;
      jumlah: number;
      nominal: string;
      color: string;
      length: number;
      offset: number;
    }>
  >((acc, item, index) => {
    const porsi = totalPersen > 0 ? Math.max(0, item.persen) / totalPersen : 0;
    const length = porsi * circumference;
    const akumulasi = acc.reduce((sum, prev) => sum + prev.length, 0);
    acc.push({
      kode: item.kode,
      label: item.label,
      persen: item.persen,
      jumlah: item.jumlah,
      nominal: item.nominal,
      color: DONUT_COLORS[index % DONUT_COLORS.length],
      length,
      offset: -akumulasi,
    });
    return acc;
  }, []);

  const totalAkad = distribusi.reduce((acc, item) => acc + item.jumlah, 0);

  return (
    <Card className="lg:col-span-5">
      <CardHeader action={<Badge variant="neutral">Margin Flat</Badge>}>
        <CardTitle>Distribusi Akad</CardTitle>
      </CardHeader>
      <CardBody className="flex flex-col justify-between gap-5">
        {distribusi.length === 0 ? (
          <EmptyState
            title="Belum ada data akad"
            description="Belum ada pengajuan pembiayaan syariah yang tercatat."
          />
        ) : (
          <div className="space-y-5">
            {totalPersen > 0 && (
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="relative h-28 w-28 shrink-0">
                  <svg
                    viewBox="0 0 100 100"
                    className="h-full w-full -rotate-90"
                    role="img"
                    aria-label={`Komposisi ${totalAkad} akad pembiayaan`}
                  >
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke="var(--color-border-soft)"
                      strokeWidth="12"
                    />
                    {segmen.map((seg) =>
                      seg.length > 0 ? (
                        <circle
                          key={seg.kode}
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="12"
                          strokeDasharray={`${seg.length} ${circumference}`}
                          strokeDashoffset={seg.offset}
                          strokeLinecap="butt"
                        />
                      ) : null,
                    )}
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="uang-tabular text-lg font-bold leading-none text-ink">
                      {totalAkad}
                    </span>
                    <span className="mt-0.5 text-[0.6875rem] font-medium text-ink-muted">
                      Akad
                    </span>
                  </div>
                </div>

                <ul className="w-full space-y-2 text-xs">
                  {segmen.map((seg) => (
                    <li key={seg.kode} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: seg.color }}
                        />
                        {seg.label}
                      </span>
                      <span className="uang-tabular font-semibold text-ink-secondary">
                        {seg.persen}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-3.5">
              {distribusi.map((akad) => (
                <div key={akad.kode} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-ink">{akad.label}</span>
                    <span className="uang-tabular text-xs font-medium text-ink-secondary">
                      {akad.jumlah} akad · {formatRupiah(akad.nominal)}
                    </span>
                  </div>
                  <ProgressBar
                    value={akad.persen}
                    label={`Porsi ${akad.label}`}
                    showPercent={false}
                    tone="brand"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="border-t border-border pt-3.5 text-xs text-ink-muted">
          Batas pokok tanpa agunan: <strong className="text-ink">Rp 70.000.000</strong> · Tenor
          maksimal: <strong className="text-ink">72 bulan</strong>
        </p>
      </CardBody>
    </Card>
  );
}
