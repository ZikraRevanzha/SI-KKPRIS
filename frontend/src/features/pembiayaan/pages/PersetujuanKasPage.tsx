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
  Input,
  PageHeader,
  Select,
  Skeleton,
  Table,
  type TableColumn,
} from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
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

const PAGE_SIZE = 20;

export function PersetujuanKasPage() {
  const { user } = useAuth();
  const adalahKetua = user?.peran === 'KETUA';

  const [draftQ, setDraftQ] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [page, setPage] = useState(1);

  const [targetModal, setTargetModal] = useState<TargetPersetujuanKas | null>(null);
  const [keputusanModal, setKeputusanModal] = useState<'DISETUJUI' | 'DITOLAK'>('DISETUJUI');

  const ringkasanQuery = usePersetujuanKasRingkasan();
  const listQuery = usePersetujuanKasList({
    q: appliedQ,
    status: appliedStatus,
    page,
    page_size: PAGE_SIZE,
  });

  const handleFilter = (event: FormEvent) => {
    event.preventDefault();
    setAppliedQ(draftQ.trim());
    setAppliedStatus(draftStatus);
    setPage(1);
  };

  const handleReset = () => {
    setDraftQ('');
    setDraftStatus('');
    setAppliedQ('');
    setAppliedStatus('');
    setPage(1);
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
  const dataList = listQuery.data;
  const totalHalaman = dataList ? Math.max(1, Math.ceil(dataList.count / PAGE_SIZE)) : 1;

  const columns: readonly TableColumn<PembiayaanListItem>[] = [
    {
      key: 'no',
      header: 'No',
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-medium text-ink">{row.no_pembiayaan}</p>
          <p className="text-xs text-ink-muted">Antrean #{row.no_antrean}</p>
        </div>
      ),
    },
    {
      key: 'tanggal',
      header: 'Tanggal',
      render: (row) => formatTanggal(row.tanggal_pengajuan),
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
          <p className="text-xs text-ink-muted">{row.anggota_no}</p>
        </div>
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
      render: (row) => {
        const bisaDiprosesKetua =
          adalahKetua &&
          (row.status === 'MENUNGGU_VERIFIKASI' || row.status === 'MENUNGGU_PERSETUJUAN_KETUA');
        return (
          <div className="flex flex-wrap items-center justify-end gap-1.5 md:justify-start">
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
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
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

      {/* 3 Kartu Statistik sesuai wireframe 15 Persetujuan Kas.png */}
      {ringkasanQuery.isPending ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
          aria-busy="true"
          aria-label="Memuat statistik persetujuan kas"
        >
          {[0, 1, 2].map((idx) => (
            <Card key={idx} className="space-y-3 p-4 sm:p-5">
              <Skeleton className="h-4 w-32" />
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
          <Card className="flex items-start gap-3.5 p-4 sm:p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink-muted">Pengajuan Kas</p>
              <p className="uang-tabular mt-1 text-xl font-semibold text-ink">
                {formatRupiah(ringkasanQuery.data.total_pengajuan_nominal)}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {ringkasanQuery.data.total_pengajuan_count} pengajuan tercatat
              </p>
            </div>
          </Card>

          <Card className="flex items-start gap-3.5 p-4 sm:p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-accent-tint text-accent-ink">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink-muted">Menunggu Persetujuan</p>
              <p className="uang-tabular mt-1 text-xl font-semibold text-ink">
                {formatRupiah(ringkasanQuery.data.menunggu_nominal)}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {ringkasanQuery.data.menunggu_count} pengajuan butuh keputusan
              </p>
            </div>
          </Card>

          <Card className="flex items-start gap-3.5 p-4 sm:p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-status-success-bg text-status-success">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink-muted">Disetujui</p>
              <p className="uang-tabular mt-1 text-xl font-semibold text-ink">
                {formatRupiah(ringkasanQuery.data.disetujui_nominal)}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {ringkasanQuery.data.disetujui_count} kontrak telah diotorisasi
              </p>
            </div>
          </Card>
        </div>
      )}

      {/* Filter pencarian */}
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
              <Input
                id="filter-kas-q"
                type="search"
                placeholder="No. pembiayaan, nama anggota, atau keperluan…"
                value={draftQ}
                onChange={(e) => setDraftQ(e.target.value)}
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
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </form>
        </search>
      </Card>

      {/* Tabel antrean persetujuan kas */}
      {listQuery.isPending ? (
        <Card className="p-4 sm:p-5" aria-busy="true" aria-label="Memuat antrean persetujuan kas">
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            {[0, 1, 2, 3].map((idx) => (
              <Skeleton key={idx} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      ) : listQuery.isError || !dataList ? (
        <ErrorState
          title="Gagal memuat daftar persetujuan kas"
          message={listQuery.error?.pesan ?? 'Terjadi kendala saat memuat antrean persetujuan kas.'}
          onRetry={() => void listQuery.refetch()}
        />
      ) : dataList.results.length === 0 ? (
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
          <div className="p-4 sm:p-5">
            <Table
              caption="Daftar pengajuan pengeluaran kas pembiayaan"
              columns={columns}
              rows={dataList.results}
              rowKey={(row) => row.id}
            />
          </div>

          <div className="flex flex-col gap-3 border-t border-border bg-surface-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-ink-secondary">
              Total <span className="uang-tabular font-semibold text-ink">{dataList.count}</span>{' '}
              pengajuan (Halaman {page} dari {totalHalaman})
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

      <KonfirmasiPersetujuanDialog
        target={targetModal}
        keputusan={keputusanModal}
        onClose={() => setTargetModal(null)}
      />
    </section>
  );
}
