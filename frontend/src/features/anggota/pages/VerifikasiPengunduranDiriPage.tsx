import { useId, useState } from 'react';
import { ArrowLeft, Eye, RefreshCw } from 'lucide-react';
import { Link } from 'react-router';
import { ApiError } from '@/api/client';
import { useAuth } from '@/app/authContext';
import {
  Button,
  Card,
  CardBody,
  EmptyState,
  ErrorState,
  PageHeader,
  Select,
  Skeleton,
  Table,
  useToast,
  type TableColumn,
} from '@/components/ui';
import { formatTanggal } from '@/lib/format';
import { StatusPengajuanResignBadge } from '../components/AnggotaStatusBadge';
import { PanelPerhitunganResign } from '../components/PanelPerhitunganResign';
import {
  usePengunduranDiriList,
  useProsesResignMutation,
  type PengunduranDiriItem,
} from '../hooks/usePengunduranDiri';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';
import { STATUS_PENGAJUAN_RESIGN_OPTIONS } from '../schemas/anggotaSchemas';

export function VerifikasiPengunduranDiriPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const filterId = useId();
  const adalahBendahara = user?.peran === 'BENDAHARA';

  const [statusFilter, setStatusFilter] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [menghitungId, setMenghitungId] = useState<number | null>(null);

  const listQuery = usePengunduranDiriList({
    status_pengajuan: statusFilter,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });
  const prosesMutation = useProsesResignMutation();

  const { items: daftar, totalCount } = gabungkanHalamanInfinite(listQuery.data?.pages);
  const totalMenunggu = listQuery.data?.pages[0]?.total_menunggu ?? 0;
  const defaultId =
    daftar.find((item) => item.status_pengajuan === 'MENUNGGU_VERIFIKASI')?.id ??
    daftar[0]?.id ??
    null;
  const activeId =
    selectedId !== null && daftar.some((item) => item.id === selectedId) ? selectedId : defaultId;

  const handleHitungUlangBaris = async (item: PengunduranDiriItem) => {
    setMenghitungId(item.id);
    setSelectedId(item.id);
    try {
      await prosesMutation.mutateAsync({
        pengunduranId: item.id,
        keputusan: 'HITUNG_ULANG',
      });
      showToast({
        variant: 'info',
        title: 'Perhitungan kliring diperbarui',
        description: `Saldo kliring ${item.anggota_nama} telah diselaraskan dengan transaksi terbaru.`,
      });
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal menghitung ulang kliring.';
      showToast({ variant: 'danger', title: 'Gagal menghitung ulang', description: pesan });
    } finally {
      setMenghitungId(null);
    }
  };

  const columns: TableColumn<PengunduranDiriItem>[] = [
    {
      key: 'anggota',
      header: 'Anggota',
      render: (row) => (
        <div className={row.id === activeId ? 'border-l-4 border-accent pl-2.5' : ''}>
          <p className="font-semibold text-ink">{row.anggota_nama}</p>
          <p className="text-xs text-ink-muted">
            {row.anggota_no} · {row.anggota_status_kepegawaian_label}
          </p>
        </div>
      ),
    },
    {
      key: 'tanggal',
      header: 'Tanggal Pengajuan',
      className: 'whitespace-nowrap',
      render: (row) => (
        <span className="whitespace-nowrap">
          {formatTanggal(row.tanggal_pengajuan, { gaya: 'pendek' })}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      className: 'whitespace-nowrap',
      render: (row) => (
        <StatusPengajuanResignBadge
          status={row.status_pengajuan}
          label={row.status_pengajuan_label}
        />
      ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'whitespace-nowrap text-right',
      render: (row) => (
        <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedId(row.id)}
            aria-label={`Tinjau perhitungan kliring ${row.anggota_nama}`}
            aria-pressed={row.id === activeId}
            title="Tinjau Perhitungan Kliring"
            className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>
          {adalahBendahara && row.status_pengajuan === 'MENUNGGU_VERIFIKASI' && (
            <button
              type="button"
              disabled={menghitungId === row.id}
              onClick={() => void handleHitungUlangBaris(row)}
              aria-label={`Hitung ulang kliring ${row.anggota_nama}`}
              title="Hitung Ulang Kliring"
              className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        title="Verifikasi Pengunduran Diri"
        description="Audit kliring saldo simpanan terhadap sisa kewajiban pembiayaan anggota sebelum penonaktifan keanggotaan."
        actions={
          <>
            <div className="w-full sm:w-56">
              <label htmlFor={filterId} className="sr-only">
                Filter status pengajuan
              </label>
              <Select
                id={filterId}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Semua Status</option>
                {STATUS_PENGAJUAN_RESIGN_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <Link
              to="/anggota"
              className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-lg border border-border-input bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Data Anggota</span>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card className="overflow-hidden">
            {listQuery.isPending && !listQuery.data ? (
              <CardBody className="space-y-3" aria-busy="true">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </CardBody>
            ) : listQuery.isError && !listQuery.data ? (
              <CardBody>
                <ErrorState
                  title="Gagal memuat daftar pengajuan"
                  message={listQuery.error.pesan}
                  onRetry={() => void listQuery.refetch()}
                  isRetrying={listQuery.isFetching}
                />
              </CardBody>
            ) : daftar.length === 0 ? (
              <CardBody>
                <EmptyState
                  title="Belum ada pengajuan pengunduran diri"
                  description={
                    statusFilter
                      ? 'Tidak ada pengajuan dengan status yang dipilih.'
                      : 'Permohonan pengunduran diri dari anggota akan muncul pada daftar ini.'
                  }
                  action={
                    statusFilter ? (
                      <Button type="button" variant="secondary" onClick={() => setStatusFilter('')}>
                        Tampilkan Semua
                      </Button>
                    ) : undefined
                  }
                />
              </CardBody>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-border bg-surface-subtle/60 px-4 py-2.5 text-xs text-ink-secondary">
                  <span>
                    <strong className="uang-tabular text-ink">{totalMenunggu}</strong> menunggu
                    verifikasi
                  </span>
                  <span>
                    Total <strong className="uang-tabular text-ink">{totalCount}</strong> pengajuan
                  </span>
                </div>
                <Table
                  caption="Daftar permohonan pengunduran diri anggota"
                  columns={columns}
                  rows={daftar}
                  rowKey={(row) => row.id}
                  totalCount={totalCount}
                  itemLabel="pengajuan"
                  hasNextPage={Boolean(listQuery.hasNextPage)}
                  isFetchingNextPage={listQuery.isFetchingNextPage}
                  onLoadMore={() => void listQuery.fetchNextPage()}
                />
              </>
            )}
          </Card>
        </div>

        <div className="lg:col-span-5">
          <PanelPerhitunganResign
            key={activeId ?? 'resign-none'}
            pengunduranId={activeId}
            adalahBendahara={adalahBendahara}
          />
        </div>
      </div>
    </section>
  );
}
