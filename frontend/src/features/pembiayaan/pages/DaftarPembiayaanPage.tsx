import { useState, type FormEvent } from 'react';
import { Download, Info } from 'lucide-react';
import { ApiError } from '@/api/client';
import { useAuth } from '@/app/authContext';
import { Button, PageHeader, useToast } from '@/components/ui';
import { DaftarPembiayaanFilterBar } from '../components/DaftarPembiayaanFilterBar';
import { DaftarPembiayaanStats } from '../components/DaftarPembiayaanStats';
import { DaftarPembiayaanTableCard } from '../components/DaftarPembiayaanTableCard';
import {
  eksporPembiayaanExcel,
  usePembiayaanList,
  usePembiayaanRingkasan,
} from '../hooks/usePembiayaan';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';

export function DaftarPembiayaanPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const adalahBendahara = user?.peran === 'BENDAHARA';
  const adalahKetua = user?.peran === 'KETUA';

  const [draftQ, setDraftQ] = useState('');
  const [draftAkad, setDraftAkad] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [appliedAkad, setAppliedAkad] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [sedangEkspor, setSedangEkspor] = useState(false);

  const ringkasanQuery = usePembiayaanRingkasan();
  const listQuery = usePembiayaanList({
    q: appliedQ,
    akad: appliedAkad,
    status: appliedStatus,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });

  const handleSubmitFilter = (event: FormEvent) => {
    event.preventDefault();
    setAppliedQ(draftQ.trim());
    setAppliedAkad(draftAkad);
    setAppliedStatus(draftStatus);
  };

  const handleResetFilter = () => {
    setDraftQ('');
    setDraftAkad('');
    setDraftStatus('');
    setAppliedQ('');
    setAppliedAkad('');
    setAppliedStatus('');
  };

  const handleEkspor = async () => {
    if (sedangEkspor) {
      return;
    }
    setSedangEkspor(true);
    try {
      await eksporPembiayaanExcel({
        q: appliedQ,
        akad: appliedAkad,
        status: appliedStatus,
      });
      showToast({
        variant: 'success',
        title: 'Ekspor Excel selesai',
        description: 'Daftar pembiayaan syariah (.xlsx) berhasil diunduh.',
      });
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal mengekspor data pembiayaan.';
      showToast({ variant: 'danger', title: 'Gagal mengekspor', description: pesan });
    } finally {
      setSedangEkspor(false);
    }
  };

  const adaFilterAktif = Boolean(appliedQ || appliedAkad || appliedStatus);
  const { items: daftarPembiayaan, totalCount } = gabungkanHalamanInfinite(listQuery.data?.pages);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Daftar Pembiayaan"
        description="Pantau pengajuan, antrean, otorisasi pengeluaran kas (Two-Man Rule), realisasi pencairan, dan progres cicilan anggota."
        actions={
          <Button
            type="button"
            variant="secondary"
            loading={sedangEkspor}
            loadingText="Mengunduh…"
            onClick={() => void handleEkspor()}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Ekspor</span>
          </Button>
        }
      />

      <DaftarPembiayaanStats
        data={ringkasanQuery.data}
        isPending={ringkasanQuery.isPending}
        isError={ringkasanQuery.isError}
        errorMessage={ringkasanQuery.error?.pesan}
        onRetry={() => void ringkasanQuery.refetch()}
      />

      <DaftarPembiayaanFilterBar
        q={draftQ}
        akad={draftAkad}
        status={draftStatus}
        adaFilterAktif={adaFilterAktif}
        onChangeQ={setDraftQ}
        onChangeAkad={setDraftAkad}
        onChangeStatus={setDraftStatus}
        onSubmit={handleSubmitFilter}
        onReset={handleResetFilter}
      />

      <div
        role="note"
        className="flex items-start gap-3 rounded-lg border border-dashed border-border-strong bg-surface-subtle px-4 py-3 text-xs leading-relaxed text-ink-secondary"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        <p>
          Pengajuan dibuka tanggal 1–20 setiap bulan, tenor maksimal 72 bulan (margin flat, tanpa
          denda), agunan wajib untuk pokok di atas Rp 70.000.000, dan realisasi pencairan hanya
          dapat dicatat Bendahara setelah disetujui Ketua (Two-Man Rule).
        </p>
      </div>

      <DaftarPembiayaanTableCard
        items={daftarPembiayaan}
        totalCount={totalCount}
        hasData={Boolean(listQuery.data)}
        isPending={listQuery.isPending}
        isError={listQuery.isError}
        errorMessage={listQuery.error?.pesan}
        hasNextPage={Boolean(listQuery.hasNextPage)}
        isFetchingNextPage={listQuery.isFetchingNextPage}
        adaFilterAktif={adaFilterAktif}
        adalahBendahara={adalahBendahara}
        adalahKetua={adalahKetua}
        onRetry={() => void listQuery.refetch()}
        onResetFilter={handleResetFilter}
        onLoadMore={() => void listQuery.fetchNextPage()}
      />
    </section>
  );
}
