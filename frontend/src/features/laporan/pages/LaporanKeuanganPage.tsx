import { useState, type FormEvent } from 'react';
import { Download, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { ApiError } from '@/api/client';
import { useAuth } from '@/app/authContext';
import { Button, ErrorState, PageHeader, TopProgress, useDelayedLoading, useToast } from '@/components/ui';
import { CetakKuitansiDialog } from '../components/CetakKuitansiDialog';
import { LaporanFilterBar } from '../components/LaporanFilterBar';
import { LaporanJurnalTableCard } from '../components/LaporanJurnalTableCard';
import { LaporanStatsSection } from '../components/LaporanStatsSection';
import { LaporanTabsBar } from '../components/LaporanTabsBar';
import { LaporanVisualRatCard } from '../components/LaporanVisualRatCard';
import {
  eksporLaporanKeuangan,
  useLaporanKeuanganJurnal,
  useLaporanKeuanganRingkasan,
  type PeriodeLaporan,
  type TabLaporan,
} from '../hooks/useLaporanKeuangan';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';

export function LaporanKeuanganPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const adalahKetua = user?.peran === 'KETUA';
  const tahunSekarang = new Date().getFullYear();

  const [tabAktif, setTabAktif] = useState<TabLaporan>('SIMPANAN');
  const [draftPeriode, setDraftPeriode] = useState<PeriodeLaporan>('TAHUNAN');
  const [draftTahun, setDraftTahun] = useState<number>(tahunSekarang);
  const [appliedPeriode, setAppliedPeriode] = useState<PeriodeLaporan>('TAHUNAN');
  const [appliedTahun, setAppliedTahun] = useState<number>(tahunSekarang);

  const [sedangEkspor, setSedangEkspor] = useState<'pdf' | 'xlsx' | null>(null);
  const [kuitansiNo, setKuitansiNo] = useState<string | null>(null);

  const filterParams = {
    tab: tabAktif,
    periode: appliedPeriode,
    tahun: appliedTahun,
  };

  const ringkasanQuery = useLaporanKeuanganRingkasan(filterParams);
  const jurnalQuery = useLaporanKeuanganJurnal({
    ...filterParams,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });

  const showTopProgress = useDelayedLoading(
    (ringkasanQuery.isFetching && !ringkasanQuery.isPending) ||
      (jurnalQuery.isFetching && !jurnalQuery.isPending && !jurnalQuery.isFetchingNextPage),
  );

  const handleSelectTab = (tabBaru: TabLaporan) => {
    setTabAktif(tabBaru);
  };

  const handleTerapkanFilter = (event: FormEvent) => {
    event.preventDefault();
    setAppliedPeriode(draftPeriode);
    setAppliedTahun(draftTahun);
  };

  const handleEkspor = async (formatFile: 'pdf' | 'xlsx') => {
    if (sedangEkspor) {
      return;
    }
    setSedangEkspor(formatFile);
    try {
      await eksporLaporanKeuangan(filterParams, formatFile);
      showToast({
        variant: 'success',
        title: `Ekspor ${formatFile.toUpperCase()} selesai`,
        description: `Laporan keuangan (${tabAktif} • ${appliedPeriode} ${appliedTahun}) berhasil diunduh.`,
      });
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengekspor laporan keuangan.';
      showToast({ variant: 'danger', title: 'Gagal mengekspor', description: pesan });
    } finally {
      setSedangEkspor(null);
    }
  };

  const pilihanPeriode = ringkasanQuery.data?.pilihan_periode ?? [
    { value: 'TAHUNAN' as const, label: 'Tahunan (RAT — Januari s.d. Desember)' },
    { value: 'TW1' as const, label: 'Triwulan I (Januari – Maret)' },
    { value: 'TW2' as const, label: 'Triwulan II (April – Juni)' },
    { value: 'TW3' as const, label: 'Triwulan III (Juli – September)' },
    { value: 'TW4' as const, label: 'Triwulan IV (Oktober – Desember)' },
  ];
  const pilihanTahun = ringkasanQuery.data?.pilihan_tahun ?? [
    tahunSekarang,
    tahunSekarang - 1,
    tahunSekarang - 2,
  ];

  const { items: daftarJurnal, totalCount } = gabungkanHalamanInfinite(jurnalQuery.data?.pages);

  return (
    <section className="space-y-6">
      <TopProgress active={showTopProgress} />

      <PageHeader
        title="Laporan Keuangan"
        description="Kompilasi laporan keuangan Triwulanan (Arus Kas & Realisasi) serta Laporan Tahunan RAT (Neraca & Sisa Hasil Usaha)."
        actions={
          <>
            {adalahKetua && (
              <Link
                to="/audit-trail"
                className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-lg border border-border-input bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Audit Trail Log</span>
              </Link>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={sedangEkspor !== null}
              loading={sedangEkspor === 'xlsx'}
              loadingText="Mengunduh…"
              onClick={() => void handleEkspor('xlsx')}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>Ekspor Excel</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={sedangEkspor !== null}
              loading={sedangEkspor === 'pdf'}
              loadingText="Mengunduh…"
              onClick={() => void handleEkspor('pdf')}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Ekspor PDF</span>
            </Button>
          </>
        }
      />

      <LaporanTabsBar tabAktif={tabAktif} onSelectTab={handleSelectTab} />

      <LaporanFilterBar
        periode={draftPeriode}
        tahun={draftTahun}
        pilihanPeriode={pilihanPeriode}
        pilihanTahun={pilihanTahun}
        onChangePeriode={setDraftPeriode}
        onChangeTahun={setDraftTahun}
        onSubmit={handleTerapkanFilter}
      />

      {ringkasanQuery.isError && !ringkasanQuery.data ? (
        <ErrorState
          title="Gagal memuat ringkasan laporan keuangan"
          message={ringkasanQuery.error.pesan}
          onRetry={() => void ringkasanQuery.refetch()}
          isRetrying={ringkasanQuery.isFetching}
        />
      ) : (
        <>
          <LaporanStatsSection
            data={ringkasanQuery.data}
            isPending={ringkasanQuery.isPending}
          />
          <LaporanVisualRatCard
            data={ringkasanQuery.data}
            isPending={ringkasanQuery.isPending}
          />
        </>
      )}

      <LaporanJurnalTableCard
        items={daftarJurnal}
        totalCount={totalCount}
        hasData={Boolean(jurnalQuery.data)}
        isPending={jurnalQuery.isPending}
        isError={jurnalQuery.isError}
        errorMessage={jurnalQuery.error?.pesan}
        isFetching={jurnalQuery.isFetching}
        hasNextPage={Boolean(jurnalQuery.hasNextPage)}
        isFetchingNextPage={jurnalQuery.isFetchingNextPage}
        labelPeriode={ringkasanQuery.data?.label_periode}
        onRetry={() => void jurnalQuery.refetch()}
        onLoadMore={() => void jurnalQuery.fetchNextPage()}
        onCetakKuitansi={setKuitansiNo}
      />

      <CetakKuitansiDialog
        noKuitansi={kuitansiNo}
        onClose={() => setKuitansiNo(null)}
      />
    </section>
  );
}
