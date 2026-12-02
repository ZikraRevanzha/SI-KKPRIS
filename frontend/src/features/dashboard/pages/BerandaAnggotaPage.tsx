import { ArrowUpRight, Lock, ReceiptText, Unlock, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import type { components } from '@/api/schema';
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  PageHeader,
  Table,
  type TableColumn,
} from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import { BerandaAnggotaSkeleton } from '../components/DashboardSkeleton';
import { StatusPembiayaanCard } from '../components/StatusPembiayaanCard';
import { useBerandaAnggotaRingkasan } from '../hooks/useBerandaAnggotaRingkasan';

type RiwayatItem = components['schemas']['RiwayatTerakhirAnggotaItem'];

const KOLOM_RIWAYAT: readonly TableColumn<RiwayatItem>[] = [
  {
    key: 'tanggal',
    header: 'Tanggal',
    render: (row) => (
      <span className="whitespace-nowrap text-ink-secondary">
        {formatTanggal(row.tanggal, { denganWaktu: true, gaya: 'pendek' })}
      </span>
    ),
  },
  {
    key: 'jenis',
    header: 'Jenis',
    render: (row) => <span className="font-medium text-ink">{row.jenis}</span>,
  },
  {
    key: 'keterangan',
    header: 'Keterangan',
    render: (row) => <span className="text-ink-secondary">{row.keterangan}</span>,
  },
  {
    key: 'jumlah',
    header: 'Jumlah',
    numeric: true,
    render: (row) => formatRupiah(row.jumlah),
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <Badge variant={row.tipe_badge === 'success' ? 'success' : 'warning'}>{row.status}</Badge>
    ),
  },
];

export function BerandaAnggotaPage() {
  const { data, isPending, isError, error, refetch, isFetching } = useBerandaAnggotaRingkasan();

  if (isPending) {
    return (
      <section>
        <PageHeader
          title="Beranda Anggota"
          description="Portal mandiri keanggotaan Koperasi KKPRIS SMK Negeri 1 Kota Solok."
        />
        <BerandaAnggotaSkeleton />
      </section>
    );
  }

  if (isError) {
    return (
      <section>
        <PageHeader
          title="Beranda Anggota"
          description="Portal mandiri keanggotaan Koperasi KKPRIS SMK Negeri 1 Kota Solok."
        />
        <ErrorState
          title="Gagal memuat beranda anggota"
          message={error.pesan}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      </section>
    );
  }

  const profil = data.anggota;

  return (
    <section className="space-y-6">
      <PageHeader
        title={profil ? `Beranda Anggota — ${profil.nama}` : 'Beranda Anggota'}
        description={
          <>
            {profil ? `No. Anggota ${profil.no_anggota} · ` : ''}
            Portal mandiri keanggotaan Koperasi KKPRIS SMK Negeri 1 Kota Solok.
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Kartu Ringkasan Simpanan Anggota */}
        <div className="flex flex-col justify-between rounded-xl border border-brand-hover bg-brand p-5 text-brand-ink shadow-[var(--shadow-card)] sm:p-6 xl:col-span-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-brand-muted">
                Total Simpanan Pribadi
              </p>
              <p className="uang-tabular mt-1.5 text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl">
                {formatRupiah(data.total_simpanan_anggota)}
              </p>
            </div>
            <div
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-ink"
            >
              <Wallet className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-brand-hover pt-4 text-xs">
            <div className="min-w-0">
              <p className="text-brand-muted">Pemilik Rekening</p>
              <p className="mt-0.5 truncate font-semibold text-brand-ink">
                {profil?.nama ?? 'Anggota KKPRIS'}
              </p>
            </div>
            <div className="min-w-0 text-right">
              <p className="text-brand-muted">No. Anggota</p>
              <p className="uang-tabular mt-0.5 truncate font-semibold text-brand-ink">
                {profil?.no_anggota ?? '-'}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to="/simpanan-saya"
              className="inline-flex min-h-11 sm:min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-hover px-3.5 text-xs font-semibold text-brand-ink transition-colors hover:bg-brand-active"
            >
              <span>Rincian Simpanan</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/pembiayaan/ajukan"
              className="inline-flex min-h-11 sm:min-h-10 flex-1 items-center justify-center rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-ink transition-opacity hover:opacity-95"
            >
              Ajukan Pembiayaan
            </Link>
          </div>
        </div>

        <div className="xl:col-span-8">
          {data.kartu_simpanan.length === 0 ? (
            <EmptyState
              title="Data skema simpanan belum tersedia"
              description="Silakan hubungi Bendahara Koperasi jika daftar simpanan Anda belum tampil."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.kartu_simpanan.map((item) => (
                <Card key={item.kode} className="flex flex-col justify-between p-4 sm:p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className={
                            item.dapat_ditarik
                              ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/40 bg-accent-tint text-accent-ink'
                              : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand/15 bg-brand-tint text-brand'
                          }
                        >
                          {item.dapat_ditarik ? (
                            <Unlock className="h-4 w-4" />
                          ) : (
                            <Lock className="h-4 w-4" />
                          )}
                        </span>
                        <span className="truncate text-sm font-semibold text-ink">{item.nama}</span>
                      </div>
                      <span className="shrink-0 rounded-md bg-brand-tint px-2 py-0.5 text-xs font-bold text-brand">
                        {item.kode}
                      </span>
                    </div>
                    <p className="uang-tabular mt-3.5 text-xl font-bold text-ink">
                      {formatRupiah(item.saldo)}
                    </p>
                  </div>
                  <p className="mt-2 text-xs text-ink-muted">
                    {item.dapat_ditarik ? 'Sukarela (dapat ditarik)' : 'Terkunci (wajib anggota)'}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <StatusPembiayaanCard pembiayaan={data.pembiayaan_aktif} />

      <Card className="overflow-hidden">
        <CardHeader action={<Badge variant="brand">Mutasi Simpanan &amp; Angsuran</Badge>}>
          <CardTitle>Riwayat Terakhir</CardTitle>
        </CardHeader>
        {data.riwayat_terakhir.length === 0 ? (
          <CardBody>
            <EmptyState
              icon={<ReceiptText className="h-5 w-5" />}
              title="Belum ada riwayat transaksi"
              description="Mutasi setoran, penarikan simpanan, dan pembayaran angsuran Anda akan tampil di sini."
            />
          </CardBody>
        ) : (
          <Table
            caption="Riwayat transaksi simpanan dan angsuran terakhir"
            columns={KOLOM_RIWAYAT}
            rows={data.riwayat_terakhir}
            rowKey={(row, idx) => `${row.tanggal}-${row.jenis}-${idx}`}
          />
        )}
      </Card>
    </section>
  );
}
