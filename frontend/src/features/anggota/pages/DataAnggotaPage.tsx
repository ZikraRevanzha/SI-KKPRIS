import { useState, type FormEvent } from 'react';
import { Plus, UserMinus } from 'lucide-react';
import { Link } from 'react-router';
import { ApiError } from '@/api/client';
import { useAuth } from '@/app/authContext';
import { Badge, Button, ConfirmDialog, PageHeader, useToast } from '@/components/ui';
import { AnggotaFilterBar, AnggotaStatsSection } from '../components/AnggotaFilterBar';
import { AnggotaTableCard } from '../components/AnggotaTableCard';
import { DetailAnggotaDialog } from '../components/DetailAnggotaDialog';
import { EditAnggotaDialog } from '../components/EditAnggotaDialog';
import { FormAnggotaBaruDialog } from '../components/FormAnggotaBaruDialog';
import {
  useAnggotaList,
  useAnggotaRingkasan,
  useNonaktifkanAnggotaMutation,
  type AnggotaItem,
} from '../hooks/useAnggota';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';

export function DataAnggotaPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const adalahBendahara = user?.peran === 'BENDAHARA';

  const [draftQ, setDraftQ] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const [draftJenis, setDraftJenis] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('');
  const [appliedJenis, setAppliedJenis] = useState('');

  const [modalBaruTerbuka, setModalBaruTerbuka] = useState(false);
  const [detailAnggotaId, setDetailAnggotaId] = useState<number | null>(null);
  const [editAnggota, setEditAnggota] = useState<AnggotaItem | null>(null);
  const [nonaktifTarget, setNonaktifTarget] = useState<AnggotaItem | null>(null);

  const ringkasanQuery = useAnggotaRingkasan();
  const listQuery = useAnggotaList({
    q: appliedQ,
    status: appliedStatus,
    jenis_simpanan: appliedJenis,
    page_size: DEFAULT_INFINITE_PAGE_SIZE,
  });
  const nonaktifkanMutation = useNonaktifkanAnggotaMutation();

  const handleTerapkanFilter = (event: FormEvent) => {
    event.preventDefault();
    setAppliedQ(draftQ.trim());
    setAppliedStatus(draftStatus);
    setAppliedJenis(draftJenis);
  };

  const handleResetFilter = () => {
    setDraftQ('');
    setDraftStatus('');
    setDraftJenis('');
    setAppliedQ('');
    setAppliedStatus('');
    setAppliedJenis('');
  };

  const handleKonfirmasiNonaktif = async () => {
    if (!nonaktifTarget) {
      return;
    }
    try {
      const hasil = await nonaktifkanMutation.mutateAsync({
        anggotaId: nonaktifTarget.id,
        alasan: 'Dinonaktifkan oleh Bendahara melalui Data Anggota',
      });
      showToast({
        variant: 'success',
        title: 'Anggota dinonaktifkan',
        description: `${hasil.no_anggota} (${hasil.nama}) kini berstatus Non-Aktif Keluar.`,
      });
      setNonaktifTarget(null);
    } catch (err) {
      const pesan = err instanceof ApiError ? err.pesan : 'Gagal menonaktifkan anggota.';
      showToast({ variant: 'danger', title: 'Gagal menonaktifkan', description: pesan });
    }
  };

  const adaFilterAktif = Boolean(appliedQ || appliedStatus || appliedJenis);
  const { items: daftarAnggota, totalCount } = gabungkanHalamanInfinite(listQuery.data?.pages);
  const jenisTerpilihObj = ringkasanQuery.data?.daftar_jenis_simpanan.find(
    (js) => js.kode === appliedJenis,
  );
  const labelKolomSimpanan = jenisTerpilihObj
    ? `Saldo ${jenisTerpilihObj.nama}`
    : 'Total Simpanan';

  return (
    <section className="space-y-6">
      <PageHeader
        title="Data Anggota"
        description="Kelola master keanggotaan guru & pegawai SMKN 1 Kota Solok, rincian total simpanan, serta status kliring pengunduran diri."
        actions={
          <>
            <Link
              to="/anggota/verifikasi-resign"
              className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-lg border border-border-input bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
            >
              <UserMinus className="h-4 w-4" aria-hidden="true" />
              <span>Verifikasi Pengunduran Diri</span>
              {(ringkasanQuery.data?.resign_menunggu_count ?? 0) > 0 && (
                <Badge variant="accent">{ringkasanQuery.data?.resign_menunggu_count}</Badge>
              )}
            </Link>
            {adalahBendahara && (
              <Button type="button" onClick={() => setModalBaruTerbuka(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Anggota Baru</span>
              </Button>
            )}
          </>
        }
      />

      <AnggotaStatsSection
        data={ringkasanQuery.data}
        isPending={ringkasanQuery.isPending}
        isError={ringkasanQuery.isError}
        errorMessage={ringkasanQuery.error?.pesan}
        isFetching={ringkasanQuery.isFetching}
        onRetry={() => void ringkasanQuery.refetch()}
      />

      <AnggotaFilterBar
        q={draftQ}
        status={draftStatus}
        jenisSimpanan={draftJenis}
        adaFilterAktif={adaFilterAktif}
        daftarJenisSimpanan={ringkasanQuery.data?.daftar_jenis_simpanan}
        onChangeQ={setDraftQ}
        onChangeStatus={setDraftStatus}
        onChangeJenis={setDraftJenis}
        onSubmit={handleTerapkanFilter}
        onReset={handleResetFilter}
      />

      <AnggotaTableCard
        items={daftarAnggota}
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
        labelKolomSimpanan={labelKolomSimpanan}
        onRetry={() => void listQuery.refetch()}
        onResetFilter={handleResetFilter}
        onTambahBaru={() => setModalBaruTerbuka(true)}
        onDetail={setDetailAnggotaId}
        onEdit={setEditAnggota}
        onNonaktifkan={setNonaktifTarget}
        onLoadMore={() => void listQuery.fetchNextPage()}
      />

      {adalahBendahara && (
        <FormAnggotaBaruDialog
          open={modalBaruTerbuka}
          onClose={() => setModalBaruTerbuka(false)}
          noAnggotaBerikutnya={ringkasanQuery.data?.no_anggota_berikutnya}
        />
      )}

      <DetailAnggotaDialog
        anggotaId={detailAnggotaId}
        onClose={() => setDetailAnggotaId(null)}
      />

      {adalahBendahara && (
        <EditAnggotaDialog
          key={editAnggota?.id ?? 'edit-closed'}
          anggota={editAnggota}
          onClose={() => setEditAnggota(null)}
        />
      )}

      {adalahBendahara && (
        <ConfirmDialog
          open={nonaktifTarget !== null}
          onClose={() => setNonaktifTarget(null)}
          onConfirm={() => void handleKonfirmasiNonaktif()}
          variant="danger"
          title="Nonaktifkan Keanggotaan?"
          description={
            nonaktifTarget
              ? `Status ${nonaktifTarget.nama} (${nonaktifTarget.no_anggota}) akan diubah menjadi Non-Aktif Keluar dan akun loginnya dinonaktifkan.`
              : ''
          }
          confirmLabel="Ya, Nonaktifkan"
          loading={nonaktifkanMutation.isPending}
          loadingText="Memproses…"
        />
      )}
    </section>
  );
}
