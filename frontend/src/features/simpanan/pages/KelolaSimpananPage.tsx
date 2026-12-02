import { useState, type FormEvent } from 'react';
import { Download, Plus } from 'lucide-react';
import { ApiError } from '@/api/client';
import { useAuth } from '@/app/authContext';
import { Button, PageHeader, useToast } from '@/components/ui';
import { CetakKuitansiDialog } from '@/features/laporan/components/CetakKuitansiDialog';
import { DetailTransaksiDialog } from '../components/DetailTransaksiDialog';
import { FormTransaksiSimpananDialog } from '../components/FormTransaksiSimpananDialog';
import { SimpananFilterBar } from '../components/SimpananFilterBar';
import { SimpananStatsSection } from '../components/SimpananStatsSection';
import { SimpananTableCard } from '../components/SimpananTableCard';
import {
  eksporSimpananExcel,
  useSimpananList,
  useSimpananRingkasan,
} from '../hooks/useSimpanan';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';

export function KelolaSimpananPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const adalahBendahara = user?.peran === 'BENDAHARA';

  const [draftQ, setDraftQ] = useState('');
  const [draftJenis, setDraftJenis] = useState('');
  const [draftTransaksi, setDraftTransaksi] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [appliedJenis, setAppliedJenis] = useState('');
  const [appliedTransaksi, setAppliedTransaksi] = useState('');

  const [modalTransaksiTerbuka, setModalTransaksiTerbuka] = useState(false);
  const [detailTransaksiId, setDetailTransaksiId] = useState<number | null>(null);
  const [cetakKuitansiNo, setCetakKuitansiNo] = useState<string | null>(null);
  const [sedangEkspor, setSedangEkspor] = useState(false);

  const ringkasanQuery = useSimpananRingkasan();
  const listQuery = useSimpananList({
    q: appliedQ,
    jenis_simpanan: appliedJenis,
    jenis_transaksi: appliedTransaksi,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });

  const handleTerapkanFilter = (event: FormEvent) => {
    event.preventDefault();
    setAppliedQ(draftQ.trim());
    setAppliedJenis(draftJenis);
    setAppliedTransaksi(draftTransaksi);
  };

  const handleResetFilter = () => {
    setDraftQ('');
    setDraftJenis('');
    setDraftTransaksi('');
    setAppliedQ('');
    setAppliedJenis('');
    setAppliedTransaksi('');
  };

  const handleSaringAnggota = (noAnggota: string) => {
    setDraftQ(noAnggota);
    setAppliedQ(noAnggota);
  };

  const handleEksporExcel = async () => {
    if (sedangEkspor) {
      return;
    }
    setSedangEkspor(true);
    try {
      await eksporSimpananExcel({
        q: appliedQ,
        jenis_simpanan: appliedJenis,
        jenis_transaksi: appliedTransaksi,
      });
      showToast({
        variant: 'success',
        title: 'Ekspor Excel selesai',
        description: 'Berkas mutasi simpanan (.xlsx) berhasil diunduh.',
      });
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengekspor data simpanan.';
      showToast({ variant: 'danger', title: 'Gagal mengekspor', description: pesan });
    } finally {
      setSedangEkspor(false);
    }
  };

  const adaFilterAktif = Boolean(appliedQ || appliedJenis || appliedTransaksi);
  const { items: daftarSimpanan, totalCount } = gabungkanHalamanInfinite(listQuery.data?.pages);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Kelola Simpanan"
        description="Kelola mutasi setoran dan penarikan 5 skema simpanan anggota dengan proteksi simpanan terkunci (Pokok, Wajib, Khusus)."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              loading={sedangEkspor}
              loadingText="Mengunduh…"
              onClick={() => void handleEksporExcel()}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Ekspor</span>
            </Button>
            {adalahBendahara && (
              <Button type="button" onClick={() => setModalTransaksiTerbuka(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Transaksi Baru</span>
              </Button>
            )}
          </>
        }
      />

      <SimpananStatsSection
        data={ringkasanQuery.data}
        isPending={ringkasanQuery.isPending}
        isError={ringkasanQuery.isError}
        errorMessage={ringkasanQuery.error?.pesan}
        isFetching={ringkasanQuery.isFetching}
        onRetry={() => void ringkasanQuery.refetch()}
      />

      <SimpananFilterBar
        q={draftQ}
        jenisSimpanan={draftJenis}
        jenisTransaksi={draftTransaksi}
        adaFilterAktif={adaFilterAktif}
        daftarJenisSimpanan={ringkasanQuery.data?.daftar_jenis_simpanan}
        onChangeQ={setDraftQ}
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
        adalahBendahara={adalahBendahara}
        onRetry={() => void listQuery.refetch()}
        onResetFilter={handleResetFilter}
        onTambahBaru={() => setModalTransaksiTerbuka(true)}
        onDetail={setDetailTransaksiId}
        onCetakKuitansi={setCetakKuitansiNo}
        onSaringAnggota={handleSaringAnggota}
        onLoadMore={() => void listQuery.fetchNextPage()}
      />

      {adalahBendahara && (
        <FormTransaksiSimpananDialog
          open={modalTransaksiTerbuka}
          onClose={() => setModalTransaksiTerbuka(false)}
          onBerhasilCatat={(noKuitansi) => setCetakKuitansiNo(noKuitansi)}
          daftarAnggota={ringkasanQuery.data?.daftar_anggota_aktif ?? []}
          daftarJenisSimpanan={ringkasanQuery.data?.daftar_jenis_simpanan ?? []}
        />
      )}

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
