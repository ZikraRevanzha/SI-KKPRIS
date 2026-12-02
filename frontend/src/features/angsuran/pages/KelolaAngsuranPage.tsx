import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '@/app/authContext';
import { ErrorState, PageHeader, TopProgress, useDelayedLoading, useToast } from '@/components/ui';
import { AngsuranFilterCard } from '../components/AngsuranFilterCard';
import { AngsuranStatsSection } from '../components/AngsuranStatsSection';
import { AngsuranTableCard } from '../components/AngsuranTableCard';
import {
  BuktiPembayaranDetailDialog,
  type BuktiPembayaranInfo,
} from '../components/BuktiPembayaranDetailDialog';
import { CatatPembayaranDialog } from '../components/CatatPembayaranDialog';
import {
  useAngsuranJadwalList,
  useAngsuranRingkasan,
  type BayarAngsuranOutputData,
  type BuktiPembayaranAngsuranItem,
  type JadwalAngsuranKelolaItem,
} from '../hooks/useAngsuran';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';

function dariBuktiJadwal(
  anggotaNama: string,
  anggotaNo: string,
  noPembiayaan: string,
  akadLabel: string,
  angsuranKe: number,
  bukti: BuktiPembayaranAngsuranItem,
): BuktiPembayaranInfo {
  return {
    noKuitansi: bukti.no_kuitansi,
    tanggalBayar: bukti.tanggal_bayar,
    anggotaLabel: `${anggotaNama} (${anggotaNo})`,
    kontrakLabel: `${noPembiayaan} — ${akadLabel}`,
    angsuranLabel: `Angsuran ke-${angsuranKe}`,
    metodeLabel: bukti.metode_bayar_label,
    nominalBayar: bukti.nominal_bayar,
    potonganMargin: bukti.potongan_margin,
    nomorReferensi: bukti.nomor_referensi,
  };
}

export function KelolaAngsuranPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const bolehCatatBayar = user?.peran === 'BENDAHARA';

  const [anggotaId, setAnggotaId] = useState('');
  const [akad, setAkad] = useState('');
  const [pembiayaanId, setPembiayaanId] = useState('');

  const [jadwalBayar, setJadwalBayar] = useState<JadwalAngsuranKelolaItem | null>(null);
  const [buktiInfo, setBuktiInfo] = useState<BuktiPembayaranInfo | null>(null);

  const filterParams = {
    anggota_id: anggotaId ? parseInt(anggotaId, 10) : undefined,
    akad: akad || undefined,
    pembiayaan_id: pembiayaanId ? parseInt(pembiayaanId, 10) : undefined,
  };

  const ringkasanQuery = useAngsuranRingkasan(filterParams);
  const jadwalQuery = useAngsuranJadwalList({
    ...filterParams,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });

  const showTopProgress = useDelayedLoading(
    (ringkasanQuery.isFetching && !ringkasanQuery.isPending) ||
      (jadwalQuery.isFetching && !jadwalQuery.isPending && !jadwalQuery.isFetchingNextPage),
  );

  const handleAnggotaChange = (val: string) => {
    setAnggotaId(val);
    setPembiayaanId('');
  };

  const handleAkadChange = (val: string) => {
    setAkad(val);
    setPembiayaanId('');
  };

  const handlePembiayaanChange = (val: string) => {
    setPembiayaanId(val);
  };

  const handleBayarSuccess = (hasil: BayarAngsuranOutputData) => {
    setJadwalBayar(null);
    showToast({
      variant: 'success',
      title: 'Pembayaran angsuran tercatat',
      description: `Angsuran ke-${hasil.angsuran_ke} (${hasil.no_pembiayaan}) dicatat dengan No. Kuitansi ${hasil.pembayaran.no_kuitansi}.`,
    });
    setBuktiInfo(
      dariBuktiJadwal(
        hasil.anggota_nama,
        hasil.anggota_no,
        hasil.no_pembiayaan,
        hasil.jenis_akad_label,
        hasil.angsuran_ke,
        hasil.pembayaran,
      ),
    );
  };

  const errorObj = ringkasanQuery.error ?? jadwalQuery.error;
  const { items: daftarJadwal, totalCount } = gabungkanHalamanInfinite(jadwalQuery.data?.pages);

  return (
    <div className="space-y-6">
      <TopProgress active={showTopProgress} />

      <PageHeader
        title="Kelola Angsuran"
        description="Pencatatan pembayaran cicilan angsuran pembiayaan syariah dan pemantauan jadwal angsuran."
        actions={
          <Link
            to="/rekap-gaji"
            className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-lg border border-border-input bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle"
          >
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
            <span>Rekap Potong Gaji (Tgl 24)</span>
          </Link>
        }
      />

      {errorObj ? (
        <ErrorState
          title="Gagal memuat data angsuran"
          message={errorObj.pesan}
          onRetry={() => {
            void ringkasanQuery.refetch();
            void jadwalQuery.refetch();
          }}
        />
      ) : (
        <>
          <AngsuranFilterCard
            anggotaId={anggotaId}
            akad={akad}
            pembiayaanId={pembiayaanId}
            ringkasan={ringkasanQuery.data}
            onAnggotaChange={handleAnggotaChange}
            onAkadChange={handleAkadChange}
            onPembiayaanChange={handlePembiayaanChange}
          />

          <AngsuranStatsSection ringkasan={ringkasanQuery.data} isLoading={ringkasanQuery.isPending} />

          <AngsuranTableCard
            rows={daftarJadwal}
            count={totalCount}
            hasNextPage={Boolean(jadwalQuery.hasNextPage)}
            isFetchingNextPage={jadwalQuery.isFetchingNextPage}
            isLoading={jadwalQuery.isPending && !jadwalQuery.data}
            bolehCatatBayar={bolehCatatBayar}
            onLoadMore={() => void jadwalQuery.fetchNextPage()}
            onCatatPembayaran={setJadwalBayar}
            onLihatBukti={(jdw, bukti) =>
              setBuktiInfo(
                dariBuktiJadwal(
                  jdw.anggota_nama,
                  jdw.anggota_no,
                  jdw.no_pembiayaan,
                  jdw.jenis_akad_label,
                  jdw.angsuran_ke,
                  bukti,
                ),
              )
            }
          />
        </>
      )}

      <CatatPembayaranDialog
        jadwal={jadwalBayar}
        onClose={() => setJadwalBayar(null)}
        onSuccess={handleBayarSuccess}
      />

      <BuktiPembayaranDetailDialog info={buktiInfo} onClose={() => setBuktiInfo(null)} />
    </div>
  );
}
