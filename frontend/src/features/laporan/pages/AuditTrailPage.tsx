import { useState, type FormEvent } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, PageHeader, TopProgress, useDelayedLoading } from '@/components/ui';
import { AuditTrailFilterBar } from '../components/AuditTrailFilterBar';
import { AuditTrailTableCard } from '../components/AuditTrailTableCard';
import { useAuditTrailList, useAuditTrailReferensi } from '../hooks/useAuditTrail';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';

export function AuditTrailPage() {
  const [draftQ, setDraftQ] = useState('');
  const [draftPeran, setDraftPeran] = useState('');
  const [draftPenggunaId, setDraftPenggunaId] = useState('');
  const [draftAksi, setDraftAksi] = useState('');
  const [draftTanggalMulai, setDraftTanggalMulai] = useState('');
  const [draftTanggalSelesai, setDraftTanggalSelesai] = useState('');
  const [galatRentang, setGalatRentang] = useState<string | null>(null);

  const [appliedQ, setAppliedQ] = useState('');
  const [appliedPeran, setAppliedPeran] = useState('');
  const [appliedPenggunaId, setAppliedPenggunaId] = useState('');
  const [appliedAksi, setAppliedAksi] = useState('');
  const [appliedTanggalMulai, setAppliedTanggalMulai] = useState('');
  const [appliedTanggalSelesai, setAppliedTanggalSelesai] = useState('');

  const refQuery = useAuditTrailReferensi();
  const listQuery = useAuditTrailList({
    q: appliedQ || undefined,
    peran: appliedPeran || undefined,
    pengguna_id: appliedPenggunaId ? parseInt(appliedPenggunaId, 10) : undefined,
    aksi: appliedAksi || undefined,
    tanggal_mulai: appliedTanggalMulai || undefined,
    tanggal_selesai: appliedTanggalSelesai || undefined,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });

  const showTopProgress = useDelayedLoading(
    listQuery.isFetching && !listQuery.isPending && !listQuery.isFetchingNextPage,
  );

  const handleTerapkanFilter = (event: FormEvent) => {
    event.preventDefault();
    if (draftTanggalMulai && draftTanggalSelesai && draftTanggalMulai > draftTanggalSelesai) {
      setGalatRentang('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    setGalatRentang(null);
    setAppliedQ(draftQ.trim());
    setAppliedPeran(draftPeran);
    setAppliedPenggunaId(draftPenggunaId);
    setAppliedAksi(draftAksi);
    setAppliedTanggalMulai(draftTanggalMulai);
    setAppliedTanggalSelesai(draftTanggalSelesai);
  };

  const handleResetFilter = () => {
    setDraftQ('');
    setDraftPeran('');
    setDraftPenggunaId('');
    setDraftAksi('');
    setDraftTanggalMulai('');
    setDraftTanggalSelesai('');
    setGalatRentang(null);
    setAppliedQ('');
    setAppliedPeran('');
    setAppliedPenggunaId('');
    setAppliedAksi('');
    setAppliedTanggalMulai('');
    setAppliedTanggalSelesai('');
  };

  const adaFilterAktif = Boolean(
    appliedQ ||
      appliedPeran ||
      appliedPenggunaId ||
      appliedAksi ||
      appliedTanggalMulai ||
      appliedTanggalSelesai,
  );

  const { items: daftarAudit, totalCount } = gabungkanHalamanInfinite(listQuery.data?.pages);

  return (
    <section className="space-y-6">
      <TopProgress active={showTopProgress} />

      <PageHeader
        title="Audit Trail Log"
        description="Rekaman aktivitas sensitif sistem bersifat Append-Only (tidak dapat diubah atau dihapus — NFR-SEC-03) khusus pengawasan Ketua Koperasi."
        actions={
          <>
            <Badge
              variant="info"
              icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Total {refQuery.data?.total_logs ?? totalCount} log tercatat
            </Badge>
            <Link
              to="/laporan"
              className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-lg border border-border-input bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Laporan Keuangan</span>
            </Link>
          </>
        }
      />

      <AuditTrailFilterBar
        q={draftQ}
        peran={draftPeran}
        penggunaId={draftPenggunaId}
        aksi={draftAksi}
        tanggalMulai={draftTanggalMulai}
        tanggalSelesai={draftTanggalSelesai}
        adaFilterAktif={adaFilterAktif}
        galatRentang={galatRentang}
        referensi={refQuery.data}
        onChangeQ={setDraftQ}
        onChangePeran={setDraftPeran}
        onChangePenggunaId={setDraftPenggunaId}
        onChangeAksi={setDraftAksi}
        onChangeTanggalMulai={setDraftTanggalMulai}
        onChangeTanggalSelesai={setDraftTanggalSelesai}
        onSubmit={handleTerapkanFilter}
        onReset={handleResetFilter}
      />

      <AuditTrailTableCard
        items={daftarAudit}
        totalCount={totalCount}
        hasData={Boolean(listQuery.data)}
        isPending={listQuery.isPending}
        isError={listQuery.isError}
        errorMessage={listQuery.error?.pesan}
        isFetching={listQuery.isFetching}
        hasNextPage={Boolean(listQuery.hasNextPage)}
        isFetchingNextPage={listQuery.isFetchingNextPage}
        adaFilterAktif={adaFilterAktif}
        onRetry={() => void listQuery.refetch()}
        onResetFilter={handleResetFilter}
        onLoadMore={() => void listQuery.fetchNextPage()}
      />
    </section>
  );
}
