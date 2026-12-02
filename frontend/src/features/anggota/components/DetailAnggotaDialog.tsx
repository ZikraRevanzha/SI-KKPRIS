import { Button, Dialog, ErrorState, Skeleton } from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import { useAnggotaDetail } from '../hooks/useAnggota';
import { StatusAnggotaBadge } from './AnggotaStatusBadge';

export interface DetailAnggotaDialogProps {
  anggotaId: number | null;
  onClose: () => void;
}

export function DetailAnggotaDialog({ anggotaId, onClose }: DetailAnggotaDialogProps) {
  const open = anggotaId !== null;
  const { data, isPending, isError, error, refetch, isFetching } = useAnggotaDetail(anggotaId);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Detail Profil Anggota"
      description={data ? `${data.no_anggota} · ${data.nama}` : undefined}
      className="max-w-xl"
      footer={
        <Button type="button" variant="primary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      {isPending && (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-5/6" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}

      {isError && (
        <ErrorState
          title="Gagal memuat detail anggota"
          message={error.pesan}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      )}

      {data && (
        <div className="space-y-5">
          <dl className="divide-y divide-border rounded-md border border-border bg-surface">
            <BarisDetail label="No. Anggota" nilai={data.no_anggota} />
            <BarisDetail label="Nama Lengkap" nilai={data.nama} />
            <BarisDetail label="No. KTP (NIK)" nilai={data.nik} />
            <BarisDetail label="Username Login" nilai={data.username} />
            <BarisDetail
              label="Status Kepegawaian"
              nilai={`${data.status_kepegawaian_label} (${data.masa_dinas_tahun} tahun)`}
            />
            <BarisDetail label="No. HP / WhatsApp" nilai={data.no_hp} />
            <BarisDetail
              label="Tanggal Bergabung"
              nilai={formatTanggal(data.tanggal_masuk, { gaya: 'pendek' })}
            />
            {data.tanggal_keluar && (
              <BarisDetail
                label="Tanggal Keluar"
                nilai={formatTanggal(data.tanggal_keluar, { gaya: 'pendek' })}
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <dt className="text-xs font-medium text-ink-muted">Status Keanggotaan</dt>
              <dd>
                <StatusAnggotaBadge status={data.status} label={data.status_label} />
              </dd>
            </div>
            <BarisDetail
              label="Total Saldo Simpanan"
              nilai={formatRupiah(data.total_simpanan)}
              angka
            />
            <BarisDetail
              label="Sisa Kewajiban Pembiayaan"
              nilai={formatRupiah(data.sisa_pembiayaan)}
              angka
            />
          </dl>

          <div className="rounded-md border border-border bg-surface-subtle p-4">
            <h3 className="text-xs font-semibold tracking-wide text-ink uppercase">
              Rincian Saldo 5 Skema Simpanan
            </h3>
            <dl className="mt-2.5 divide-y divide-border text-sm">
              {data.rincian_simpanan.map((item) => (
                <div key={item.kode} className="flex items-center justify-between gap-3 py-1.5">
                  <dt className="text-ink-secondary">
                    {item.nama}{' '}
                    <span className="text-xs text-ink-muted">
                      ({item.dapat_ditarik ? 'Sukarela' : 'Terkunci'})
                    </span>
                  </dt>
                  <dd className="uang-tabular font-semibold text-ink">
                    {formatRupiah(item.saldo)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function BarisDetail({
  label,
  nilai,
  angka = false,
}: {
  label: string;
  nilai: string;
  angka?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5">
      <dt className="text-xs font-medium text-ink-muted">{label}</dt>
      <dd className={angka ? 'uang-tabular text-sm font-semibold text-ink' : 'text-sm font-medium text-ink'}>
        {nilai}
      </dd>
    </div>
  );
}
