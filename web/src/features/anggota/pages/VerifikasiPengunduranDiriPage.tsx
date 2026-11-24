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
import { STATUS_PENGAJUAN_RESIGN_OPTIONS } from '../schemas/anggotaSchemas';

const PAGE_SIZE = 20;

export function VerifikasiPengunduranDiriPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const filterId = useId();
  const adalahBendahara = user?.peran === 'BENDAHARA';

  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [menghitungId, setMenghitungId] = useState<number | null>(null);

  const listQuery = usePengunduranDiriList({
    status_pengajuan: statusFilter,
    page,
    page_size: PAGE_SIZE,
  });
  const prosesMutation = useProsesResignMutation();

  const daftar = listQuery.data?.results ?? [];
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
      render: (row) => formatTanggal(row.tanggal_pengajuan, { gaya: 'pendek' }),
    },
    {
      key: 'status',
      header: 'Status',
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
      className: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedId(row.id)}
            aria-label={`Tinjau perhitungan kliring ${row.anggota_nama}`}
            aria-pressed={row.id === activeId}
            title="Tinjau Perhitungan Kliring"
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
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
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border-input bg-surface text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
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
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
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
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border-input bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Data Anggota</span>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card>
            {listQuery.isPending ? (
              <CardBody className="space-y-3" aria-busy="true">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </CardBody>
            ) : listQuery.isError ? (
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
                <Table
                  caption="Daftar permohonan pengunduran diri anggota"
                  columns={columns}
                  rows={daftar}
                  rowKey={(row) => row.id}
                />

                <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-5 py-3.5 sm:flex-row">
                  <p className="text-xs text-ink-secondary">
                    <strong className="text-ink">{listQuery.data.total_menunggu}</strong> menunggu
                    verifikasi · Total <strong className="text-ink">{listQuery.data.count}</strong>{' '}
                    pengajuan
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={!listQuery.data.previous || page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Sebelumnya
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={!listQuery.data.next}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Berikutnya
                    </Button>
                  </div>
                </div>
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
