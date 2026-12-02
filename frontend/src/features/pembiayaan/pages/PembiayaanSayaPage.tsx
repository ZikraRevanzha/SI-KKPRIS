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
import { StatCard } from '@/features/dashboard/components/StatCard';
import { formatRupiah, formatTanggal } from '@/lib/format';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';
import { ProgressCicilan, StatusPembiayaanBadge } from '../components/PembiayaanBadges';
import { OPSI_STATUS_FILTER } from '../schemas/pembiayaanSchemas';
import {
  usePembiayaanSayaList,
  usePembiayaanSayaRingkasan,
  type PembiayaanListItem,
} from '../hooks/usePembiayaan';

export function PembiayaanSayaPage() {
  const [statusFilter, setStatusFilter] = useState('');

  const ringkasanQuery = usePembiayaanSayaRingkasan();
  const listQuery = usePembiayaanSayaList({
    status: statusFilter,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });

  const { items: daftarKontrak, totalCount } = gabungkanHalamanInfinite(listQuery.data?.pages);

  const columns: readonly TableColumn<PembiayaanListItem>[] = [
    {
      key: 'kontrak',
      header: 'Kontrak & Antrean',
      className: 'whitespace-nowrap',
      render: (row) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <p className="uang-tabular font-semibold text-ink">{row.no_pembiayaan}</p>
          <p className="text-xs text-ink-muted">
            Antrean #{row.no_antrean} · {formatTanggal(row.tanggal_pengajuan)}
          </p>
        </div>
      ),
    },
    {
      key: 'akad',
      header: 'Akad',
      className: 'whitespace-nowrap',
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
      className: 'whitespace-nowrap',
      render: (row) => <StatusPembiayaanBadge status={row.status} label={row.status_label} />,
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'whitespace-nowrap text-right',
      render: (row) => (
        <div className="inline-flex flex-nowrap items-center justify-end">
          <Link
            to={`/pembiayaan/${row.id}`}
            className="inline-flex h-11 md:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border-input bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Detail & Jadwal</span>
          </Link>
        </div>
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
            className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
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
            <Card key={idx} className="space-y-3 p-5">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-9 w-9 shrink-0" rounded="md" />
              </div>
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-3.5 w-24" />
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
          <StatCard
            label="Total Pokok Pembiayaan"
            value={formatRupiah(ringkasanQuery.data.total_pokok_anggota)}
            meta={`${ringkasanQuery.data.jumlah_kontrak} kontrak tercatat`}
            icon={<Banknote className="h-4 w-4" />}
            numeric
          />
          <StatCard
            label="Total Angsuran Terbayar"
            value={formatRupiah(ringkasanQuery.data.total_terbayar_anggota)}
            meta={`${ringkasanQuery.data.jumlah_aktif} pembiayaan aktif`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
            numeric
          />
          <StatCard
            label="Sisa Kewajiban Berjalan"
            value={formatRupiah(ringkasanQuery.data.sisa_kewajiban_anggota)}
            meta={
              ringkasanQuery.data.jumlah_menunggu > 0
                ? `${ringkasanQuery.data.jumlah_menunggu} pengajuan dalam proses`
                : 'Tidak ada pengajuan menunggu'
            }
            icon={<Wallet className="h-4 w-4" />}
            highlight
            numeric
          />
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
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {OPSI_STATUS_FILTER.map((opsi) => (
              <option key={opsi.value || 'semua'} value={opsi.value}>
                {opsi.label}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {listQuery.isPending && !listQuery.data ? (
        <Card className="p-4 sm:p-5" aria-busy="true" aria-label="Memuat daftar pembiayaan Anda">
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </Card>
      ) : listQuery.isError && !listQuery.data ? (
        <ErrorState
          title="Gagal memuat daftar pembiayaan Anda"
          message={listQuery.error?.pesan ?? 'Terjadi kendala saat mengambil daftar pembiayaan.'}
          onRetry={() => void listQuery.refetch()}
        />
      ) : daftarKontrak.length === 0 ? (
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
              <Button type="button" variant="secondary" onClick={() => setStatusFilter('')}>
                Tampilkan Semua
              </Button>
            ) : (
              <Link
                to="/pembiayaan/ajukan"
                className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>Ajukan Pembiayaan</span>
              </Link>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table
            caption="Daftar kontrak pembiayaan pribadi anggota"
            columns={columns}
            rows={daftarKontrak}
            rowKey={(row) => row.id}
            totalCount={totalCount}
            itemLabel="kontrak"
            hasNextPage={Boolean(listQuery.hasNextPage)}
            isFetchingNextPage={listQuery.isFetchingNextPage}
            onLoadMore={() => void listQuery.fetchNextPage()}
          />
        </Card>
      )}
    </section>
  );
}
