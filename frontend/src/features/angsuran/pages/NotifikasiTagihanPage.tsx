import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info, Send } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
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
import { DaftarPenerimaCard } from '../components/DaftarPenerimaCard';
import { PengaturanPesanCard } from '../components/PengaturanPesanCard';
import { RiwayatNotifikasiCard } from '../components/RiwayatNotifikasiCard';
import {
  useKirimNotifikasiMutation,
  useNotifikasiPenerima,
  useNotifikasiRiwayat,
} from '../hooks/useAngsuran';
import { DEFAULT_INFINITE_PAGE_SIZE, gabungkanHalamanInfinite } from '@/lib/pagination';
import {
  kirimNotifikasiSchema,
  type KirimNotifikasiFormValues,
} from '../schemas/angsuranSchemas';

export function NotifikasiTagihanPage() {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<KirimNotifikasiFormValues | null>(null);
  const sudahInisialisasiPenerima = useRef(false);

  const penerimaQuery = useNotifikasiPenerima(searchQuery.trim() || undefined);
  const riwayatQuery = useNotifikasiRiwayat({ page_size: DEFAULT_INFINITE_PAGE_SIZE });
  const kirimMutation = useKirimNotifikasiMutation();

  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<KirimNotifikasiFormValues>({
    resolver: zodResolver(kirimNotifikasiSchema),
    defaultValues: {
      jadwal_ids: [],
      kanal: ['WHATSAPP'],
      jadwal_pengiriman: 'Setiap tanggal 10',
      isi_pesan: '',
    },
  });

  const selectedIds = useWatch({ control, name: 'jadwal_ids' });
  const selectedKanal = useWatch({ control, name: 'kanal' });
  const isiPesan = useWatch({ control, name: 'isi_pesan' });

  useEffect(() => {
    const data = penerimaQuery.data;
    if (!data) return;
    if (!sudahInisialisasiPenerima.current) {
      sudahInisialisasiPenerima.current = true;
      setValue(
        'jadwal_ids',
        data.daftar_penerima.map((item) => item.jadwal_id),
      );
      if (data.template_default) {
        setValue('isi_pesan', data.template_default);
      }
    }
  }, [penerimaQuery.data, setValue]);

  const showTopProgress = useDelayedLoading(
    (penerimaQuery.isFetching && !penerimaQuery.isPending) ||
      (riwayatQuery.isFetching && !riwayatQuery.isPending && !riwayatQuery.isFetchingNextPage),
  );

  const daftarPenerima = penerimaQuery.data?.daftar_penerima ?? [];
  const contohPenerima =
    daftarPenerima.find((item) => selectedIds.includes(item.jadwal_id)) ??
    daftarPenerima[0] ??
    null;

  const toggleItem = (jadwalId: number) => {
    const next = selectedIds.includes(jadwalId)
      ? selectedIds.filter((id) => id !== jadwalId)
      : [...selectedIds, jadwalId];
    setValue('jadwal_ids', next, { shouldValidate: true });
  };

  const toggleAllVisible = (visibleIds: number[], shouldSelect: boolean) => {
    const visibleSet = new Set(visibleIds);
    const next = shouldSelect
      ? Array.from(new Set([...selectedIds, ...visibleIds]))
      : selectedIds.filter((id) => !visibleSet.has(id));
    setValue('jadwal_ids', next, { shouldValidate: true });
  };

  const toggleKanal = (kanal: 'WHATSAPP' | 'EMAIL') => {
    const next = selectedKanal.includes(kanal)
      ? selectedKanal.filter((k) => k !== kanal)
      : [...selectedKanal, kanal];
    setValue('kanal', next, { shouldValidate: true });
  };

  const ajukanKonfirmasi = (values: KirimNotifikasiFormValues) => {
    setPendingConfirm(values);
  };

  const jalankanKirim = async () => {
    if (!pendingConfirm) return;
    try {
      const hasil = await kirimMutation.mutateAsync(pendingConfirm);
      setPendingConfirm(null);
      showToast({
        variant: 'success',
        title: 'Notifikasi tagihan tercatat',
        description: hasil.pesan,
      });
    } catch (err) {
      setPendingConfirm(null);
      if (err instanceof ApiError) {
        showToast({
          variant: 'danger',
          title: 'Pengiriman notifikasi gagal',
          description: err.pesan,
        });
        for (const [field, pesanList] of Object.entries(err.detail)) {
          if (
            field === 'jadwal_ids' ||
            field === 'kanal' ||
            field === 'jadwal_pengiriman' ||
            field === 'isi_pesan'
          ) {
            setError(field, { message: pesanList[0] ?? err.pesan });
          }
        }
      } else {
        showToast({
          variant: 'danger',
          title: 'Pengiriman notifikasi gagal',
          description: 'Terjadi kesalahan saat mencatat pengiriman notifikasi.',
        });
      }
    }
  };

  const errorObj = penerimaQuery.error ?? riwayatQuery.error;
  const { items: daftarRiwayat, totalCount: totalRiwayat } = gabungkanHalamanInfinite(
    riwayatQuery.data?.pages,
  );

  return (
    <div className="space-y-6">
      <TopProgress active={showTopProgress} />

      <PageHeader
        title="Notifikasi Tagihan"
        description="Pengingat tagihan angsuran pembiayaan dan simpanan wajib setiap tanggal 10."
        actions={
          <Button
            type="button"
            onClick={() => void handleSubmit(ajukanKonfirmasi)()}
            leftIcon={<Send className="h-4 w-4" aria-hidden="true" />}
            loading={kirimMutation.isPending}
            loadingText="Mengirim…"
            disabled={penerimaQuery.isPending || Boolean(errorObj)}
          >
            Kirim Notifikasi
          </Button>
        }
      />

      {/* PENDING PND-10: kanal dan alur pengiriman tanggal 10 belum dikonfirmasi mitra */}
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-md border border-status-info-border bg-status-info-bg p-3.5 text-xs text-status-info"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          <strong>Catatan PND-10:</strong>{' '}
          {penerimaQuery.data?.pnd_10_catatan ??
            'Kanal (WhatsApp/Email) dan jadwal pengiriman pengingat tanggal 10 masih menunggu konfirmasi mitra; pengiriman saat ini mencatat log notifikasi internal.'}
        </p>
      </div>

      {errorObj ? (
        <ErrorState
          title="Gagal memuat data notifikasi tagihan"
          message={errorObj.pesan}
          onRetry={() => {
            void penerimaQuery.refetch();
            void riwayatQuery.refetch();
          }}
        />
      ) : (
        <>
          <form
            id="form-kirim-notifikasi"
            onSubmit={handleSubmit(ajukanKonfirmasi)}
            className="grid grid-cols-1 gap-6 lg:grid-cols-2"
            noValidate
          >
            <DaftarPenerimaCard
              daftarPenerima={daftarPenerima}
              selectedIds={selectedIds}
              searchQuery={searchQuery}
              isLoading={penerimaQuery.isPending}
              errorMessage={errors.jadwal_ids?.message}
              onSearchChange={setSearchQuery}
              onToggleItem={toggleItem}
              onToggleAllVisible={toggleAllVisible}
            />

            <PengaturanPesanCard
              selectedKanal={selectedKanal}
              isiPesan={isiPesan}
              contohPenerima={contohPenerima}
              kanalError={errors.kanal?.message}
              jadwalError={errors.jadwal_pengiriman?.message}
              isiPesanError={errors.isi_pesan?.message}
              disabled={kirimMutation.isPending}
              register={register}
              onToggleKanal={toggleKanal}
            />
          </form>

          <RiwayatNotifikasiCard
            rows={daftarRiwayat}
            count={totalRiwayat}
            hasNextPage={Boolean(riwayatQuery.hasNextPage)}
            isFetchingNextPage={riwayatQuery.isFetchingNextPage}
            isLoading={riwayatQuery.isPending && !riwayatQuery.data}
            onLoadMore={() => void riwayatQuery.fetchNextPage()}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        onConfirm={() => void jalankanKirim()}
        title="Konfirmasi Pengiriman Notifikasi"
        description="Sistem akan mencatat log pengiriman pengingat tagihan untuk penerima yang dipilih."
        confirmLabel="Ya, Kirim Notifikasi"
        variant="primary"
        loading={kirimMutation.isPending}
        loadingText="Mengirim…"
      >
        {pendingConfirm ? (
          <p className="text-sm text-ink-secondary">
            Kirim pengingat kepada <strong>{pendingConfirm.jadwal_ids.length} penerima</strong>{' '}
            melalui kanal <strong>{pendingConfirm.kanal.join(' & ')}</strong> (
            {pendingConfirm.jadwal_pengiriman})?
          </p>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
