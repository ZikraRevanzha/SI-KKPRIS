import { useState } from 'react';
import { Banknote, CheckCircle2, Eye, FilePlus2, HandCoins, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Select,
  Skeleton,
  Table,
  type TableColumn,
} from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import { ProgressCicilan, StatusPembiayaanBadge } from '../components/PembiayaanBadges';
import { OPSI_STATUS_FILTER } from '../schemas/pembiayaanSchemas';
import {
  usePembiayaanSayaList,
  usePembiayaanSayaRingkasan,
  type PembiayaanListItem,
} from '../hooks/usePembiayaan';

const PAGE_SIZE = 20;

export function PembiayaanSayaPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const ringkasanQuery = usePembiayaanSayaRingkasan();
  const listQuery = usePembiayaanSayaList({
    status: statusFilter,
    page,
    page_size: PAGE_SIZE,
  });

  const dataList = listQuery.data;
  const totalHalaman = dataList ? Math.max(1, Math.ceil(dataList.count / PAGE_SIZE)) : 1;

  const columns: readonly TableColumn<PembiayaanListItem>[] = [
    {
      key: 'kontrak',
      header: 'Kontrak & Antrean',
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-medium text-ink">{row.no_pembiayaan}</p>
          <p className="text-xs text-ink-muted">
            Antrean #{row.no_antrean} · {formatTanggal(row.tanggal_pengajuan)}
          </p>
        </div>
      ),
    },
    {
      key: 'akad',
      header: 'Akad',
      render: (row) => <Badge variant="brand">{row.jenis_akad_label}</Badge>,
    },
    {
      key: 'pokok',
      header: 'Pokok',
      numeric: true,
      render: (row) => formatRupiah(row.harga_pokok),
    },
    {
      key: 'angsuran',
      header: 'Angsuran/Bulan',
      numeric: true,
      render: (row) => formatRupiah(row.angsuran_bulanan),
    },
    {
      key: 'progress',
      header: 'Progress',
      render: (row) => (
        <ProgressCicilan
          lunasCount={row.lunas_count}
          tenorBulan={row.tenor_bulan}
          persen={row.persen_progress}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusPembiayaanBadge status={row.status} label={row.status_label} />,
    },
    {
      key: 'aksi',
      header: 'Aksi',
      render: (row) => (
        <Link
          to={`/pembiayaan/${row.id}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          <span>Detail & Jadwal</span>
        </Link>
      ),
    },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        title="Pembiayaan Saya"
        description="Pantau status pengajuan, nomor antrean, sisa kewajiban, dan jadwal angsuran kontrak pembiayaan syariah Anda."
        actions={
          <Link
            to="/pembiayaan/ajukan"
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            <span>Ajukan Pembiayaan</span>
          </Link>
        }
      />

      {ringkasanQuery.isPending ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
          aria-busy="true"
          aria-label="Memuat ringkasan pembiayaan Anda"
        >
          {[0, 1, 2].map((idx) => (
            <Card key={idx} className="space-y-3 p-4 sm:p-5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-7 w-40" />
            </Card>
          ))}
        </div>
      ) : ringkasanQuery.isError || !ringkasanQuery.data ? (
        <ErrorState
          title="Gagal memuat ringkasan pembiayaan Anda"
          message={ringkasanQuery.error?.pesan ?? 'Terjadi kendala saat memuat ringkasan pembiayaan.'}
          onRetry={() => void ringkasanQuery.refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="flex items-start gap-3.5 p-4 sm:p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand">
              <Banknote className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink-muted">Total Pokok Pembiayaan</p>
              <p className="uang-tabular mt-1 text-xl font-semibold text-ink">
                {formatRupiah(ringkasanQuery.data.total_pokok_anggota)}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {ringkasanQuery.data.jumlah_kontrak} kontrak tercatat
              </p>
            </div>
          </Card>

          <Card className="flex items-start gap-3.5 p-4 sm:p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-status-success-bg text-status-success">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink-muted">Total Angsuran Terbayar</p>
              <p className="uang-tabular mt-1 text-xl font-semibold text-ink">
                {formatRupiah(ringkasanQuery.data.total_terbayar_anggota)}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {ringkasanQuery.data.jumlah_aktif} pembiayaan aktif
              </p>
            </div>
          </Card>

          <Card className="flex items-start gap-3.5 p-4 sm:p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-accent-tint text-accent-ink">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink-muted">Sisa Kewajiban Berjalan</p>
              <p className="uang-tabular mt-1 text-xl font-semibold text-ink">
                {formatRupiah(ringkasanQuery.data.sisa_kewajiban_anggota)}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {ringkasanQuery.data.jumlah_menunggu > 0
                  ? `${ringkasanQuery.data.jumlah_menunggu} pengajuan dalam proses`
                  : 'Tidak ada pengajuan menunggu'}
              </p>
            </div>
          </Card>
        </div>
      )}

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <p className="text-sm font-semibold text-ink">Daftar Kontrak Pembiayaan Anda</p>
        <div className="w-full sm:w-64">
          <label htmlFor="filter-pembiayaan-saya-status" className="sr-only">
            Filter status pembiayaan
          </label>
          <Select
            id="filter-pembiayaan-saya-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            {OPSI_STATUS_FILTER.map((opsi) => (
              <option key={opsi.value || 'semua'} value={opsi.value}>
                {opsi.label}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {listQuery.isPending ? (
        <Card className="p-4 sm:p-5" aria-busy="true" aria-label="Memuat daftar pembiayaan Anda">
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </Card>
      ) : listQuery.isError || !dataList ? (
        <ErrorState
          title="Gagal memuat daftar pembiayaan Anda"
          message={listQuery.error?.pesan ?? 'Terjadi kendala saat mengambil daftar pembiayaan.'}
          onRetry={() => void listQuery.refetch()}
        />
      ) : dataList.results.length === 0 ? (
        <EmptyState
          icon={<HandCoins className="h-6 w-6" aria-hidden="true" />}
          title={
            statusFilter ? 'Tidak ada kontrak dengan status tersebut' : 'Belum ada kontrak pembiayaan'
          }
          description={
            statusFilter
              ? 'Pilih "Semua Status" untuk menampilkan seluruh riwayat pembiayaan Anda.'
              : 'Anda belum memiliki pengajuan atau kontrak pembiayaan syariah. Ajukan pembiayaan pada tanggal 1–20 setiap bulan.'
          }
          action={
            statusFilter ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setStatusFilter('');
                  setPage(1);
                }}
              >
                Tampilkan Semua
              </Button>
            ) : (
              <Link
                to="/pembiayaan/ajukan"
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>Ajukan Pembiayaan</span>
              </Link>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="p-4 sm:p-5">
            <Table
              caption="Daftar kontrak pembiayaan pribadi anggota"
              columns={columns}
              rows={dataList.results}
              rowKey={(row) => row.id}
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-border bg-surface-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-ink-secondary">
              Total <span className="uang-tabular font-semibold text-ink">{dataList.count}</span>{' '}
              kontrak (Halaman {page} dari {totalHalaman})
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!dataList.previous || page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Sebelumnya
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!dataList.next || page >= totalHalaman}
                onClick={() => setPage((p) => Math.min(totalHalaman, p + 1))}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </Card>
      )}
    </section>
  );
}
