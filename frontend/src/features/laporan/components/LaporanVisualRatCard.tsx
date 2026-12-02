import { AlertTriangle } from 'lucide-react';
import { Badge, Card, CardBody, CardHeader, Skeleton, SkeletonGroup, useDelayedLoading } from '@/components/ui';
import { formatRupiah } from '@/lib/format';
import type { LaporanKeuanganRingkasanData } from '../hooks/useLaporanKeuangan';

export interface LaporanVisualRatCardProps {
  data?: LaporanKeuanganRingkasanData;
  isPending: boolean;
}

export function LaporanVisualRatCard({ data, isPending }: LaporanVisualRatCardProps) {
  const showSkeleton = useDelayedLoading(isPending && !data);

  if (showSkeleton || (isPending && !data)) {
    return (
      <Card>
        <CardBody>
          <SkeletonGroup label="Memuat ikhtisar triwulan dan RAT…" className="space-y-3">
            <Skeleton className="h-6 w-72" />
            <Skeleton className="h-44 w-full" />
          </SkeletonGroup>
        </CardBody>
      </Card>
    );
  }

  if (!data) {
    return null;
  }

  const { neraca_shu: neraca } = data;

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">
            Ringkasan Visual Arus Kas Triwulanan &amp; Neraca SHU RAT {data.tahun_buku}
          </h2>
          <p className="text-xs text-ink-secondary">{data.label_periode}</p>
        </div>
        <Badge
          variant="warning"
          icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Format sementara ({data.pnd_09_kode})
        </Badge>
      </CardHeader>

      <CardBody className="space-y-5">
        {/* PENDING PND-09: penanda eksplisit di UI bahwa format neraca & alokasi SHU masih sementara */}
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-md border border-status-warning-border bg-status-warning-bg px-3.5 py-2.5 text-xs text-status-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{data.pnd_09_catatan}</p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">
                Kas Masuk (Debit) vs Kas Keluar (Kredit) per Triwulan {data.tahun_buku}
              </h3>
              <div className="flex items-center gap-3 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brand" aria-hidden="true" />
                  Debit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-accent" aria-hidden="true" />
                  Kredit
                </span>
              </div>
            </div>

            <div className="relative rounded-xl border border-border bg-surface-subtle/60 p-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {neraca.ringkasan_triwulan.map((tw) => (
                  <div key={tw.kode} className="flex flex-col items-center gap-2">
                    <div className="flex h-32 w-full items-end justify-center gap-2 border-b border-border pb-1">
                      <div
                        className="w-4 rounded-t-md bg-brand transition-opacity hover:opacity-90"
                        style={{ height: `${tw.tinggi_debit}%` }}
                        title={`Debit ${tw.label}: ${formatRupiah(tw.debit)}`}
                      />
                      <div
                        className="w-4 rounded-t-md bg-accent transition-opacity hover:opacity-90"
                        style={{ height: `${tw.tinggi_kredit}%` }}
                        title={`Kredit ${tw.label}: ${formatRupiah(tw.kredit)}`}
                      />
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-semibold text-ink">{tw.label}</p>
                      <p className="uang-tabular text-xs text-ink-muted">{formatRupiah(tw.saldo)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">
              Ikhtisar Neraca &amp; Alokasi SHU RAT {data.tahun_buku} (Format Sementara)
            </h3>
            <dl className="divide-y divide-border rounded-lg border border-border bg-surface-subtle px-4 text-sm">
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-ink-secondary">Modal Simpanan Terkunci (SPK, SWJ, SKH)</dt>
                <dd className="uang-tabular font-semibold text-ink">
                  {formatRupiah(neraca.simpanan_terkunci)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-ink-secondary">Simpanan Sukarela (SHR &amp; SBR)</dt>
                <dd className="uang-tabular font-semibold text-ink">
                  {formatRupiah(neraca.simpanan_sukarela)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-ink-secondary">Total Piutang Pembiayaan Berjalan</dt>
                <dd className="uang-tabular font-semibold text-ink">
                  {formatRupiah(neraca.total_piutang_pembiayaan)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="font-semibold text-ink">Sisa Hasil Usaha (SHU) Bersih</dt>
                <dd className="uang-tabular font-bold text-brand">
                  {formatRupiah(neraca.shu_bersih)}
                </dd>
              </div>
            </dl>

            <ul className="grid grid-cols-1 gap-1.5 text-xs text-ink-secondary sm:grid-cols-2">
              {neraca.alokasi_shu.map((alok) => (
                <li
                  key={alok.komponen}
                  className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-2.5 py-1.5"
                >
                  <span className="truncate">
                    {alok.komponen} ({alok.persen}%)
                  </span>
                  <span className="uang-tabular shrink-0 font-semibold text-ink">
                    {formatRupiah(alok.nominal)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
