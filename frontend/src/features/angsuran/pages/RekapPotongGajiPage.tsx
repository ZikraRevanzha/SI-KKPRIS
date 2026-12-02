import { useState } from 'react';
import { FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import { useAuth } from '@/app/authContext';
import { ApiError } from '@/api/client';
import {
  Button,
  ConfirmDialog,
  ErrorState,
  PageHeader,
  TopProgress,
  useDelayedLoading,
  useToast,
} from '@/components/ui';
import { KonfirmasiLunasKolektifDialog } from '../components/KonfirmasiLunasKolektifDialog';
import { PotonganTokoDialog } from '../components/PotonganTokoDialog';
import { RekapGajiTableCard } from '../components/RekapGajiTableCard';
import { RekapGajiToolbar } from '../components/RekapGajiToolbar';
import {
  eksporRekapGajiFile,
  useGenerateRekapGajiMutation,
  useRekapGajiRingkasan,
  useRekapGajiRincianList,
  type DetailRekapGajiItem,
} from '../hooks/useAngsuran';

export function RekapPotongGajiPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const bolehKelola = user?.peran === 'BENDAHARA';

  const [periodeDipilih, setPeriodeDipilih] = useState<string>('');
  const [page, setPage] = useState(1);
  const [detailEdit, setDetailEdit] = useState<DetailRekapGajiItem | null>(null);
  const [bukaLunasDialog, setBukaLunasDialog] = useState(false);
  const [bukaConfirmRegenerate, setBukaConfirmRegenerate] = useState(false);
  const [eksporStatus, setEksporStatus] = useState<'xlsx' | 'pdf' | null>(null);

  const ringkasanQuery = useRekapGajiRingkasan(periodeDipilih || undefined);
  const rekapAktif = ringkasanQuery.data?.rekap_aktif ?? null;
  const periodeAktif = ringkasanQuery.data?.periode_terpilih ?? periodeDipilih;
  const labelPeriode = ringkasanQuery.data?.label_periode_terpilih ?? periodeAktif;

  const rincianQuery = useRekapGajiRincianList(
    rekapAktif ? { rekap_id: rekapAktif.id, page, page_size: 20 } : null,
  );

  const generateMutation = useGenerateRekapGajiMutation();

  const showTopProgress = useDelayedLoading(
    (ringkasanQuery.isFetching && !ringkasanQuery.isPending) ||
      (rincianQuery.isFetching && !rincianQuery.isPending),
  );

  const handlePeriodeChange = (periodeBaru: string) => {
    setPeriodeDipilih(periodeBaru);
    setPage(1);
  };

  const jalankanGenerate = async () => {
    setBukaConfirmRegenerate(false);
    try {
      const hasil = await generateMutation.mutateAsync({
        periode_bulan: periodeAktif,
      });
      setPeriodeDipilih(hasil.periode_bulan);
      setPage(1);
      showToast({
        variant: 'success',
        title: 'Rekap potong gaji dibuat',
        description: `Rekap ${hasil.kode_rekap} (${hasil.label_periode}) berhasil di-generate untuk ${hasil.jumlah_anggota} anggota.`,
      });
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal men-generate rekap potong gaji.';
      showToast({
        variant: 'danger',
        title: 'Generate rekap gagal',
        description: pesan,
      });
    }
  };

  const handleKlikGenerate = () => {
    if (rekapAktif) {
      setBukaConfirmRegenerate(true);
      return;
    }
    void jalankanGenerate();
  };

  const handleEkspor = async (formatFile: 'xlsx' | 'pdf') => {
    if (!rekapAktif) return;
    setEksporStatus(formatFile);
    try {
      await eksporRekapGajiFile(rekapAktif.id, rekapAktif.kode_rekap, formatFile);
      showToast({
        variant: 'success',
        title: `Unduhan ${formatFile.toUpperCase()} siap`,
        description: `Berkas rekap ${rekapAktif.kode_rekap} berhasil diunduh.`,
      });
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengunduh berkas rekap.';
      showToast({
        variant: 'danger',
        title: 'Ekspor rekap gagal',
        description: pesan,
      });
    } finally {
      setEksporStatus(null);
    }
  };

  const errorObj = ringkasanQuery.error ?? (rekapAktif ? rincianQuery.error : null);

  return (
    <div className="space-y-6">
      <TopProgress active={showTopProgress} />

      <PageHeader
        title="Rekap Potong Gaji"
        description="Kompilasi potongan gaji bulanan (Simpanan Wajib, Angsuran, dan Belanja Toko) setiap tanggal 24."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              leftIcon={<FileSpreadsheet className="h-4 w-4" aria-hidden="true" />}
              disabled={!rekapAktif || eksporStatus !== null}
              loading={eksporStatus === 'xlsx'}
              loadingText="Mengunduh…"
              onClick={() => void handleEkspor('xlsx')}
            >
              Ekspor Excel
            </Button>
            <Button
              variant="secondary"
              leftIcon={<FileText className="h-4 w-4" aria-hidden="true" />}
              disabled={!rekapAktif || eksporStatus !== null}
              loading={eksporStatus === 'pdf'}
              loadingText="Mengunduh…"
              onClick={() => void handleEkspor('pdf')}
            >
              Ekspor PDF
            </Button>
            {bolehKelola ? (
              <Button
                leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                disabled={
                  generateMutation.isPending || rekapAktif?.status_rekap === 'LUNAS_KOLEKTIF'
                }
                loading={generateMutation.isPending}
                loadingText="Menyusun…"
                onClick={handleKlikGenerate}
              >
                Generate Rekap
              </Button>
            ) : null}
          </div>
        }
      />

      {errorObj ? (
        <ErrorState
          title="Gagal memuat rekap potong gaji"
          message={errorObj.pesan}
          onRetry={() => {
            void ringkasanQuery.refetch();
            if (rekapAktif) void rincianQuery.refetch();
          }}
        />
      ) : (
        <>
          <RekapGajiToolbar
            periodeTerpilih={periodeAktif}
            labelPeriodeTerpilih={labelPeriode}
            pilihanPeriode={ringkasanQuery.data?.pilihan_periode ?? []}
            rekapAktif={rekapAktif}
            bolehKelola={bolehKelola}
            onPeriodeChange={handlePeriodeChange}
            onBukaKonfirmasiLunas={() => setBukaLunasDialog(true)}
          />

          <RekapGajiTableCard
            rekapAktif={rekapAktif}
            rows={rincianQuery.data?.results ?? []}
            count={rincianQuery.data?.count ?? 0}
            page={page}
            hasNext={Boolean(rincianQuery.data?.next)}
            hasPrevious={Boolean(rincianQuery.data?.previous)}
            isLoading={
              ringkasanQuery.isPending || (Boolean(rekapAktif) && rincianQuery.isPending)
            }
            bolehEditToko={bolehKelola}
            labelPeriode={labelPeriode}
            onPageChange={setPage}
            onEditBelanjaToko={setDetailEdit}
            onGenerateRekap={handleKlikGenerate}
          />
        </>
      )}

      <PotonganTokoDialog
        detail={detailEdit}
        onClose={() => setDetailEdit(null)}
        onSuccess={(namaAnggota) => {
          setDetailEdit(null);
          showToast({
            variant: 'success',
            title: 'Belanja toko diperbarui',
            description: `Potongan belanja toko ${namaAnggota} berhasil diperbarui.`,
          });
        }}
      />

      <KonfirmasiLunasKolektifDialog
        rekap={rekapAktif}
        open={bukaLunasDialog}
        onClose={() => setBukaLunasDialog(false)}
        onSuccess={(hasil) => {
          setBukaLunasDialog(false);
          showToast({
            variant: 'success',
            title: 'Pelunasan kolektif dikonfirmasi',
            description: `Rekap ${hasil.kode_rekap} ditandai Lunas Kolektif (Ref: ${hasil.nomor_referensi_transfer}).`,
          });
        }}
      />

      <ConfirmDialog
        open={bukaConfirmRegenerate}
        onClose={() => setBukaConfirmRegenerate(false)}
        onConfirm={() => void jalankanGenerate()}
        title="Generate Ulang Rekap Potong Gaji"
        description={`Rekap periode ${labelPeriode} sudah ada. Nilai belanja toko sebelumnya tetap dipertahankan.`}
        confirmLabel="Ya, Generate Ulang"
        variant="primary"
        loading={generateMutation.isPending}
        loadingText="Menyusun…"
      />
    </div>
  );
}
