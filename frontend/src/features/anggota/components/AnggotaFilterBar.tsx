import { useId, type FormEvent } from 'react';
import { CheckCircle2, RotateCcw, Search, UserMinus, Users } from 'lucide-react';
import { Button, Card, CardBody, ErrorState, Input, Select, Skeleton } from '@/components/ui';
import { StatCard } from '@/features/dashboard/components/StatCard';
import type { AnggotaRingkasan } from '../hooks/useAnggota';
import { STATUS_ANGGOTA_OPTIONS } from '../schemas/anggotaSchemas';

export interface AnggotaStatsSectionProps {
  data?: AnggotaRingkasan;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
  isFetching: boolean;
  onRetry: () => void;
}

export function AnggotaStatsSection({
  data,
  isPending,
  isError,
  errorMessage,
  isFetching,
  onRetry,
}: AnggotaStatsSectionProps) {
  if (isPending) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-busy="true">
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-28 w-full rounded-lg" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Gagal memuat statistik anggota"
        message={errorMessage ?? 'Terjadi kesalahan saat memuat statistik.'}
        onRetry={onRetry}
        isRetrying={isFetching}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <StatCard
        label="Total Anggota"
        value={`${data.total_anggota} Anggota`}
        meta="Terdaftar pada master koperasi"
        icon={<Users className="h-5 w-5" />}
      />
      <StatCard
        label="Anggota Aktif"
        value={`${data.anggota_aktif} Anggota`}
        meta="Aktif layanan simpanan & potong gaji"
        icon={<CheckCircle2 className="h-5 w-5" />}
        highlight
      />
      <StatCard
        label="Anggota Nonaktif"
        value={`${data.anggota_nonaktif} Anggota`}
        meta={`Proses resign (${data.resign_menunggu_count}) / keluar`}
        icon={<UserMinus className="h-5 w-5" />}
      />
    </div>
  );
}

export interface AnggotaFilterBarProps {
  q: string;
  status: string;
  jenisSimpanan: string;
  adaFilterAktif: boolean;
  daftarJenisSimpanan?: AnggotaRingkasan['daftar_jenis_simpanan'];
  onChangeQ: (value: string) => void;
  onChangeStatus: (value: string) => void;
  onChangeJenis: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onReset: () => void;
}

export function AnggotaFilterBar({
  q,
  status,
  jenisSimpanan,
  adaFilterAktif,
  daftarJenisSimpanan,
  onChangeQ,
  onChangeStatus,
  onChangeJenis,
  onSubmit,
  onReset,
}: AnggotaFilterBarProps) {
  const filterId = useId();

  return (
    <Card>
      <CardBody>
        <search>
          <form
            onSubmit={onSubmit}
            aria-label="Filter dan pencarian data anggota"
            className="grid grid-cols-1 gap-3 md:grid-cols-12"
          >
            <div className="md:col-span-5">
              <label htmlFor={`${filterId}-q`} className="sr-only">
                Cari anggota
              </label>
              <Input
                id={`${filterId}-q`}
                type="search"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={q}
                onChange={(e) => onChangeQ(e.target.value)}
                placeholder="Cari nama, No. Anggota, NIK, atau No. HP..."
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor={`${filterId}-status`} className="sr-only">
                Filter status anggota
              </label>
              <Select
                id={`${filterId}-status`}
                value={status}
                onChange={(e) => onChangeStatus(e.target.value)}
              >
                <option value="">Status (Semua)</option>
                {STATUS_ANGGOTA_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor={`${filterId}-jenis`} className="sr-only">
                Filter jenis simpanan
              </label>
              <Select
                id={`${filterId}-jenis`}
                value={jenisSimpanan}
                onChange={(e) => onChangeJenis(e.target.value)}
              >
                <option value="">Jenis Simpanan (Semua)</option>
                {daftarJenisSimpanan?.map((js) => (
                  <option key={js.kode} value={js.kode}>
                    {js.nama} ({js.kode})
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-center gap-2 md:col-span-2">
              <Button type="submit" className="flex-1">
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Cari</span>
              </Button>
              {adaFilterAktif && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onReset}
                  aria-label="Reset filter"
                  title="Reset filter"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </form>
        </search>
      </CardBody>
    </Card>
  );
}
