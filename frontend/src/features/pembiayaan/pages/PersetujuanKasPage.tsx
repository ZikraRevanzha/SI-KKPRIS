import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  RotateCcw,
  Search,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '@/app/authContext';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  SearchInput,
  Select,
  Skeleton,
  Table,
  type TableColumn,
} from '@/components/ui';
import { StatCard } from '@/features/dashboard/components/StatCard';
import { formatRupiah, formatTanggal } from '@/lib/format';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';
import {
  KonfirmasiPersetujuanDialog,
  type TargetPersetujuanKas,
} from '../components/KonfirmasiPersetujuanDialog';
import { StatusPembiayaanBadge } from '../components/PembiayaanBadges';
import { OPSI_STATUS_FILTER } from '../schemas/pembiayaanSchemas';
import {
  usePersetujuanKasList,
  usePersetujuanKasRingkasan,
  type PembiayaanListItem,
} from '../hooks/usePembiayaan';

export function PersetujuanKasPage() {
  const { user } = useAuth();
  const adalahKetua = user?.peran === 'KETUA';

  const [draftQ, setDraftQ] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');

  const [targetModal, setTargetModal] = useState<TargetPersetujuanKas | null>(null);
  const [keputusanModal, setKeputusanModal] = useState<'DISETUJUI' | 'DITOLAK'>('DISETUJUI');

  const ringkasanQuery = usePersetujuanKasRingkasan();
  const listQuery = usePersetujuanKasList({
    q: appliedQ,
    status: appliedStatus,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });

  const handleFilter = (event: FormEvent) => {
    event.preventDefault();
    setAppliedQ(draftQ.trim());
    setAppliedStatus(draftStatus);
  };

  const handleReset = () => {
    setDraftQ('');
    setDraftStatus('');
    setAppliedQ('');
    setAppliedStatus('');
  };

  const bukaModal = (row: PembiayaanListItem, keputusan: 'DISETUJUI' | 'DITOLAK') => {
    setKeputusanModal(keputusan);
    setTargetModal({
      id: row.id,
      noPembiayaan: row.no_pembiayaan,
      noAntrean: row.no_antrean,
      anggotaNama: row.anggota_nama,
      jenisAkadLabel: row.jenis_akad_label,
      hargaPokok: row.harga_pokok,
      tenorBulan: row.tenor_bulan,
      tujuanPembiayaan: row.tujuan_pembiayaan,
      sudahDiverifikasiBendahara: row.verifikasi_bendahara?.keputusan === 'DISETUJUI',
    });
  };

  const adaFilter = Boolean(appliedQ || appliedStatus);
  const { items: daftarKas, totalCount } = gabungkanHalamanInfinite(listQuery.data?.pages);

  const columns: readonly TableColumn<PembiayaanListItem>[] = [
    {
      key: 'no',
      header: 'No',
      className: 'whitespace-nowrap',
      render: (row) => (
        <div className="space-y-0.5 whitespace-nowrap">
          <p className="uang-tabular font-semibold text-ink">{row.no_pembiayaan}</p>
          <p className="text-xs text-ink-muted">Antrean #{row.no_antrean}</p>
        </div>
      ),
    },
    {
      key: 'tanggal',
      header: 'Tanggal',
      className: 'whitespace-nowrap',
      render: (row) => (
        <span className="whitespace-nowrap">{formatTanggal(row.tanggal_pengajuan)}</span>
      ),
    },
    {
      key: 'keperluan',
      header: 'Keperluan',
      render: (row) => (
        <div className="max-w-xs space-y-0.5">
          <p className="font-medium text-ink">{row.tujuan_pembiayaan}</p>
          <p className="text-xs text-ink-muted">
            {row.jenis_akad_label} · Tenor {row.tenor_bulan} bln
          </p>
        </div>
      ),
    },
    {
      key: 'jumlah',
      header: 'Jumlah',
      numeric: true,
      render: (row) => formatRupiah(row.harga_pokok),
    },
    {
      key: 'diajukan_oleh',
      header: 'Diajukan Oleh',
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-medium text-ink">{row.anggota_nama}</p>
          <p className="uang-tabular text-xs text-ink-muted">{row.anggota_no}</p>
        </div>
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
      render: (row) => {
        const bisaDiprosesKetua =
          adalahKetua &&
          (row.status === 'MENUNGGU_VERIFIKASI' || row.status === 'MENUNGGU_PERSETUJUAN_KETUA');
        return (
          <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
            {bisaDiprosesKetua ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => bukaModal(row, 'DITOLAK')}
                >
                  Tolak
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => bukaModal(row, 'DISETUJUI')}
                >
                  Setujui
                </Button>
              </>
            ) : (
              <Link
                to={`/pembiayaan/${row.id}`}
                className="inline-flex h-11 md:h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border-input bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Detail</span>
              </Link>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        title="Persetujuan Kas"
        description="Otorisasi pengeluaran kas pembiayaan oleh Ketua Koperasi sebelum Bendahara mencatat realisasi pencairan (Two-Man Rule)."
      />

      {ringkasanQuery.isPending ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
          aria-busy="true"
          aria-label="Memuat statistik persetujuan kas"
        >
          {[0, 1, 2].map((idx) => (
            <Card key={idx} className="space-y-3 p-5">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-9 w-9 shrink-0" rounded="md" />
              </div>
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-3.5 w-28" />
            </Card>
          ))}
        </div>
      ) : ringkasanQuery.isError || !ringkasanQuery.data ? (
        <ErrorState
          title="Gagal memuat ringkasan persetujuan kas"
          message={ringkasanQuery.error?.pesan ?? 'Terjadi kesalahan saat mengambil ringkasan kas.'}
          onRetry={() => void ringkasanQuery.refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <StatCard
            label="Pengajuan Kas"
            value={formatRupiah(ringkasanQuery.data.total_pengajuan_nominal)}
            meta={`${ringkasanQuery.data.total_pengajuan_count} pengajuan tercatat`}
            icon={<Wallet className="h-4 w-4" />}
            numeric
          />
          <StatCard
            label="Menunggu Persetujuan"
            value={formatRupiah(ringkasanQuery.data.menunggu_nominal)}
            meta={`${ringkasanQuery.data.menunggu_count} pengajuan butuh keputusan`}
            icon={<Clock className="h-4 w-4" />}
            highlight
            numeric
          />
          <StatCard
            label="Disetujui"
            value={formatRupiah(ringkasanQuery.data.disetujui_nominal)}
            meta={`${ringkasanQuery.data.disetujui_count} kontrak telah diotorisasi`}
            icon={<CheckCircle2 className="h-4 w-4" />}
            tone="success"
            numeric
          />
        </div>
      )}

      <Card className="p-4 sm:p-5">
        <search>
          <form
            onSubmit={handleFilter}
            aria-label="Filter antrean persetujuan kas"
            className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-6">
              <label
                htmlFor="filter-kas-q"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Cari Pengajuan
              </label>
              <SearchInput
                id="filter-kas-q"
                value={draftQ}
                onChange={setDraftQ}
                placeholder="No. pembiayaan, nama anggota, atau keperluan…"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="filter-kas-status"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Status
              </label>
              <Select
                id="filter-kas-status"
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value)}
              >
                {OPSI_STATUS_FILTER.map((opsi) => (
                  <option key={opsi.value || 'semua'} value={opsi.value}>
                    {opsi.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-center gap-2 md:col-span-2 md:justify-end">
              <Button type="submit" className="flex-1 md:flex-none">
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Filter</span>
              </Button>
              {adaFilter && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleReset}
                  aria-label="Reset filter persetujuan kas"
                  title="Reset filter persetujuan kas"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </form>
        </search>
      </Card>

      {listQuery.isPending && !listQuery.data ? (
        <Card className="p-4 sm:p-5" aria-busy="true" aria-label="Memuat antrean persetujuan kas">
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            {[0, 1, 2, 3].map((idx) => (
              <Skeleton key={idx} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      ) : listQuery.isError && !listQuery.data ? (
        <ErrorState
          title="Gagal memuat daftar persetujuan kas"
          message={listQuery.error?.pesan ?? 'Terjadi kendala saat memuat antrean persetujuan kas.'}
          onRetry={() => void listQuery.refetch()}
        />
      ) : daftarKas.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="h-6 w-6" aria-hidden="true" />}
          title={adaFilter ? 'Tidak ada pengajuan yang cocok' : 'Belum ada pengajuan pengeluaran kas'}
          description={
            adaFilter
              ? 'Ubah kata kunci atau status filter untuk menampilkan data lainnya.'
              : 'Pengajuan pembiayaan anggota yang memerlukan persetujuan Ketua akan tampil di sini.'
          }
          action={
            adaFilter ? (
              <Button type="button" variant="secondary" onClick={handleReset}>
                Reset Filter
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table
            caption="Daftar pengajuan pengeluaran kas pembiayaan"
            columns={columns}
            rows={daftarKas}
            rowKey={(row) => row.id}
            totalCount={totalCount}
            itemLabel="pengajuan"
            hasNextPage={Boolean(listQuery.hasNextPage)}
            isFetchingNextPage={listQuery.isFetchingNextPage}
            onLoadMore={() => void listQuery.fetchNextPage()}
          />
        </Card>
      )}

      <KonfirmasiPersetujuanDialog
        target={targetModal}
        keputusan={keputusanModal}
        onClose={() => setTargetModal(null)}
      />
    </section>
  );
}
