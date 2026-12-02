import { useState, type FormEvent } from 'react';
import { Info, Wallet } from 'lucide-react';
import {
  Badge,
  Card,
  CardBody,
  ErrorState,
  PageHeader,
  Skeleton,
  SkeletonGroup,
  useDelayedLoading,
} from '@/components/ui';
import { CetakKuitansiDialog } from '@/features/laporan/components/CetakKuitansiDialog';
import { formatRupiah } from '@/lib/format';
import { DetailTransaksiDialog } from '../components/DetailTransaksiDialog';
import { StatusKunciSimpananBadge } from '../components/SimpananBadges';
import { SimpananFilterBar } from '../components/SimpananFilterBar';
import { SimpananTableCard } from '../components/SimpananTableCard';
import { useSimpananSayaList, useSimpananSayaRingkasan } from '../hooks/useSimpanan';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';

export function SimpananSayaPage() {
  const [draftJenis, setDraftJenis] = useState('');
  const [draftTransaksi, setDraftTransaksi] = useState('');
  const [appliedJenis, setAppliedJenis] = useState('');
  const [appliedTransaksi, setAppliedTransaksi] = useState('');
  const [detailTransaksiId, setDetailTransaksiId] = useState<number | null>(null);
  const [cetakKuitansiNo, setCetakKuitansiNo] = useState<string | null>(null);

  const ringkasanQuery = useSimpananSayaRingkasan();
  const listQuery = useSimpananSayaList({
    jenis_simpanan: appliedJenis,
    jenis_transaksi: appliedTransaksi,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });

  const showRingkasanSkeleton = useDelayedLoading(ringkasanQuery.isPending && !ringkasanQuery.data);
  const dataRingkasan = ringkasanQuery.data;

  const handleTerapkanFilter = (event: FormEvent) => {
    event.preventDefault();
    setAppliedJenis(draftJenis);
    setAppliedTransaksi(draftTransaksi);
  };

  const handleResetFilter = () => {
    setDraftJenis('');
    setDraftTransaksi('');
    setAppliedJenis('');
    setAppliedTransaksi('');
  };

  const adaFilterAktif = Boolean(appliedJenis || appliedTransaksi);
  const { items: daftarSimpanan, totalCount } = gabungkanHalamanInfinite(listQuery.data?.pages);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Simpanan Saya"
        description={
          dataRingkasan
            ? `Rincian saldo berjalan 5 skema simpanan & riwayat mutasi ${dataRingkasan.anggota_nama} (${dataRingkasan.anggota_no}).`
            : 'Rincian saldo berjalan 5 skema simpanan dan riwayat mutasi pribadi Anda.'
        }
        actions={
          dataRingkasan ? (
            <Badge
              variant="accent"
              icon={<Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />}
              className="px-3 py-1.5 text-sm"
            >
              <span className="uang-tabular">
                Total: {formatRupiah(dataRingkasan.total_keseluruhan)}
              </span>
            </Badge>
          ) : undefined
        }
      />

      {ringkasanQuery.isError && !dataRingkasan ? (
        <ErrorState
          title="Gagal memuat saldo simpanan Anda"
          message={ringkasanQuery.error.pesan}
          onRetry={() => void ringkasanQuery.refetch()}
          isRetrying={ringkasanQuery.isFetching}
        />
      ) : showRingkasanSkeleton || (ringkasanQuery.isPending && !dataRingkasan) ? (
        <SkeletonGroup
          label="Memuat saldo 5 skema simpanan…"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          {Array.from({ length: 5 }, (_, idx) => (
            <Card key={idx}>
              <CardBody className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-7 w-32" />
                <Skeleton className="h-5 w-20" />
              </CardBody>
            </Card>
          ))}
        </SkeletonGroup>
      ) : dataRingkasan ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {dataRingkasan.rincian_saldo.map((item) => (
              <Card key={item.kode}>
                <CardBody className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-ink-muted">
                      {item.kode}
                    </span>
                    <StatusKunciSimpananBadge dapatDitarik={item.dapat_ditarik} />
                  </div>
                  <p className="text-sm font-medium text-ink-secondary">{item.nama_singkat}</p>
                  <p className="uang-tabular text-lg font-bold text-ink">
                    {formatRupiah(item.saldo)}
                  </p>
                </CardBody>
              </Card>
            ))}
          </div>

          <Card className="border-status-info-border bg-status-info-bg">
            <CardBody className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-status-info" aria-hidden="true" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-ink">
                  Simpanan Terkunci:{' '}
                  <span className="uang-tabular">{formatRupiah(dataRingkasan.total_terkunci)}</span>{' '}
                  · Simpanan Sukarela (Dapat Ditarik):{' '}
                  <span className="uang-tabular text-brand">
                    {formatRupiah(dataRingkasan.total_sukarela)}
                  </span>
                </p>
                <p className="text-xs text-ink-secondary">
                  Sesuai aturan koperasi (BR-08), Simpanan Pokok, Wajib, dan Khusus bersifat
                  terkunci selama berstatus anggota aktif. Penarikan hanya berlaku untuk Simpanan
                  Hari Raya dan Simpanan Berencana melalui Bendahara.
                </p>
              </div>
            </CardBody>
          </Card>
        </>
      ) : null}

      <SimpananFilterBar
        tampilkanPencarian={false}
        jenisSimpanan={draftJenis}
        jenisTransaksi={draftTransaksi}
        adaFilterAktif={adaFilterAktif}
        daftarJenisSimpanan={dataRingkasan?.daftar_jenis_simpanan}
        onChangeJenisSimpanan={setDraftJenis}
        onChangeJenisTransaksi={setDraftTransaksi}
        onSubmit={handleTerapkanFilter}
        onReset={handleResetFilter}
      />

      <SimpananTableCard
        items={daftarSimpanan}
        totalCount={totalCount}
        hasData={Boolean(listQuery.data)}
        isPending={listQuery.isPending}
        isError={listQuery.isError}
        errorMessage={listQuery.error?.pesan}
        isFetching={listQuery.isFetching}
        hasNextPage={Boolean(listQuery.hasNextPage)}
        isFetchingNextPage={listQuery.isFetchingNextPage}
        adaFilterAktif={adaFilterAktif}
        modeAnggota
        onRetry={() => void listQuery.refetch()}
        onResetFilter={handleResetFilter}
        onDetail={setDetailTransaksiId}
        onCetakKuitansi={setCetakKuitansiNo}
        onLoadMore={() => void listQuery.fetchNextPage()}
      />

      <DetailTransaksiDialog
        transaksiId={detailTransaksiId}
        onClose={() => setDetailTransaksiId(null)}
      />

      <CetakKuitansiDialog
        noKuitansi={cetakKuitansiNo}
        onClose={() => setCetakKuitansiNo(null)}
      />
    </section>
  );
}
