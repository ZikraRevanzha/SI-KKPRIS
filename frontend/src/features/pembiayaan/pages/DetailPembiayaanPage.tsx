import { useState } from 'react';
import { ArrowLeft, CheckCircle2, FileCheck2, ShieldCheck, WalletCards } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/app/authContext';
import { Button, Card, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { JadwalAngsuranCard } from '../components/JadwalAngsuranCard';
import {
  KonfirmasiPersetujuanDialog,
  type TargetPersetujuanKas,
} from '../components/KonfirmasiPersetujuanDialog';
import { RealisasiPencairanDialog } from '../components/RealisasiPencairanDialog';
import { RingkasanAkadCard } from '../components/RingkasanAkadCard';
import { StatusPersetujuanStepper } from '../components/StatusPersetujuanStepper';
import { VerifikasiBendaharaDialog } from '../components/VerifikasiBendaharaDialog';
import { usePembiayaanDetail } from '../hooks/usePembiayaan';

export function DetailPembiayaanPage() {
  const { pembiayaanId } = useParams();
  const { user } = useAuth();

  const parsedId = pembiayaanId && /^\d+$/.test(pembiayaanId) ? Number(pembiayaanId) : null;
  const detailQuery = usePembiayaanDetail(parsedId);

  const [modalVerifikasi, setModalVerifikasi] = useState(false);
  const [modalRealisasi, setModalRealisasi] = useState(false);
  const [keputusanKetua, setKeputusanKetua] = useState<'DISETUJUI' | 'DITOLAK'>('DISETUJUI');
  const [modalKetuaTerbuka, setModalKetuaTerbuka] = useState(false);

  const kembaliKe = user?.peran === 'ANGGOTA' ? '/pembiayaan-saya' : '/pembiayaan';
  const adalahBendahara = user?.peran === 'BENDAHARA';
  const adalahKetua = user?.peran === 'KETUA';

  if (parsedId === null) {
    return (
      <section className="space-y-6">
        <PageHeader title="Detail Pembiayaan" />
        <ErrorState
          title="Nomor pembiayaan tidak valid"
          message="Tautan detail pembiayaan tidak dikenali. Kembali ke daftar pembiayaan."
        />
      </section>
    );
  }

  if (detailQuery.isPending) {
    return (
      <section className="space-y-6" aria-busy="true" aria-label="Memuat detail pembiayaan">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <Card className="space-y-3 p-4 sm:p-5">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-28 w-full" />
            </Card>
            <Card className="space-y-3 p-4 sm:p-5">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-48 w-full" />
            </Card>
          </div>
          <div className="lg:col-span-4">
            <Card className="space-y-4 p-4 sm:p-5">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-36 w-full" />
            </Card>
          </div>
        </div>
      </section>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <section className="space-y-6">
        <PageHeader
          title="Detail Pembiayaan"
          actions={
            <Link
              to={kembaliKe}
              className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-lg border border-border-input bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali</span>
            </Link>
          }
        />
        <ErrorState
          title="Gagal memuat detail pembiayaan"
          message={
            detailQuery.error?.pesan ??
            'Data pembiayaan tidak ditemukan atau Anda tidak memiliki izin untuk melihatnya.'
          }
          onRetry={() => void detailQuery.refetch()}
        />
      </section>
    );
  }

  const detail = detailQuery.data;
  const bisaVerifikasiBendahara =
    adalahBendahara && detail.status === 'MENUNGGU_VERIFIKASI';
  const bisaSetujuiKetua =
    adalahKetua &&
    (detail.status === 'MENUNGGU_VERIFIKASI' ||
      detail.status === 'MENUNGGU_PERSETUJUAN_KETUA');
  const bisaRealisasiBendahara =
    adalahBendahara && detail.status === 'DISETUJUI_KETUA' && !detail.realisasi;

  const targetKetua: TargetPersetujuanKas | null = modalKetuaTerbuka
    ? {
        id: detail.id,
        noPembiayaan: detail.no_pembiayaan,
        noAntrean: detail.no_antrean,
        anggotaNama: detail.anggota_nama,
        jenisAkadLabel: detail.jenis_akad_label,
        hargaPokok: detail.harga_pokok,
        tenorBulan: detail.tenor_bulan,
        tujuanPembiayaan: detail.tujuan_pembiayaan,
        sudahDiverifikasiBendahara: detail.verifikasi_bendahara?.keputusan === 'DISETUJUI',
      }
    : null;

  return (
    <section className="space-y-6">
      <PageHeader
        title="Detail Pembiayaan"
        description={`Kontrak ${detail.no_pembiayaan} atas nama ${detail.anggota_nama} (Antrean #${detail.no_antrean}).`}
        actions={
          <>
            <Link
              to={kembaliKe}
              className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-lg border border-border-input bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali</span>
            </Link>

            {bisaVerifikasiBendahara && (
              <Button type="button" onClick={() => setModalVerifikasi(true)}>
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>Verifikasi Bendahara</span>
              </Button>
            )}

            {bisaSetujuiKetua && (
              <>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => {
                    setKeputusanKetua('DITOLAK');
                    setModalKetuaTerbuka(true);
                  }}
                >
                  <span>Tolak</span>
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setKeputusanKetua('DISETUJUI');
                    setModalKetuaTerbuka(true);
                  }}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Setujui Kas</span>
                </Button>
              </>
            )}

            {bisaRealisasiBendahara && (
              <Button type="button" onClick={() => setModalRealisasi(true)}>
                <WalletCards className="h-4 w-4" aria-hidden="true" />
                <span>Catat Realisasi Pencairan</span>
              </Button>
            )}

            {adalahBendahara &&
              (detail.status === 'MENUNGGU_VERIFIKASI' ||
                detail.status === 'MENUNGGU_PERSETUJUAN_KETUA') && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled
                  title="Realisasi baru dapat dicatat setelah disetujui Ketua (Two-Man Rule)."
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Menunggu Persetujuan Ketua</span>
                </Button>
              )}
          </>
        }
      />

      {/* Tata letak 2 kolom sesuai wireframe 14 Detail Pembiayaan.png */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <RingkasanAkadCard detail={detail} />
          <JadwalAngsuranCard detail={detail} />
        </div>

        <div className="lg:col-span-4">
          <StatusPersetujuanStepper detail={detail} />
        </div>
      </div>

      {bisaVerifikasiBendahara && (
        <VerifikasiBendaharaDialog
          open={modalVerifikasi}
          detail={detail}
          onClose={() => setModalVerifikasi(false)}
        />
      )}

      {bisaRealisasiBendahara && (
        <RealisasiPencairanDialog
          open={modalRealisasi}
          detail={detail}
          onClose={() => setModalRealisasi(false)}
        />
      )}

      <KonfirmasiPersetujuanDialog
        target={targetKetua}
        keputusan={keputusanKetua}
        onClose={() => setModalKetuaTerbuka(false)}
      />
    </section>
  );
}
