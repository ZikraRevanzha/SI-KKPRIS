import { CalendarClock, CheckCircle2 } from 'lucide-react';
import { Button, Card, CardBody, Field, Select } from '@/components/ui';
import { formatTanggal } from '@/lib/format';
import type {
  PilihanPeriodeRekap,
  RekapPotongGajiHeaderItem,
} from '../hooks/useAngsuran';
import { StatusRekapBadge } from './AngsuranBadges';

export interface RekapGajiToolbarProps {
  periodeTerpilih: string;
  labelPeriodeTerpilih: string;
  pilihanPeriode: readonly PilihanPeriodeRekap[];
  rekapAktif: RekapPotongGajiHeaderItem | null;
  bolehKelola: boolean;
  onPeriodeChange: (periode: string) => void;
  onBukaKonfirmasiLunas: () => void;
}

export function RekapGajiToolbar({
  periodeTerpilih,
  labelPeriodeTerpilih,
  pilihanPeriode,
  rekapAktif,
  bolehKelola,
  onPeriodeChange,
  onBukaKonfirmasiLunas,
}: RekapGajiToolbarProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="lg:col-span-4">
        <CardBody>
          <Field label="Periode Rekap" id="rekap-periode-select">
            <Select
              id="rekap-periode-select"
              value={periodeTerpilih}
              onChange={(e) => onPeriodeChange(e.target.value)}
            >
              {pilihanPeriode.map((item) => (
                <option key={item.kode} value={item.kode}>
                  Periode: {item.label}
                </option>
              ))}
            </Select>
          </Field>
        </CardBody>
      </Card>

      <Card className="lg:col-span-8">
        <CardBody className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand"
            >
              <CalendarClock className="h-5 w-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink">Rekap dibuat tanggal 24</p>
                {rekapAktif ? <StatusRekapBadge status={rekapAktif.status_rekap} /> : null}
              </div>
              {rekapAktif ? (
                <p className="text-xs text-ink-secondary">
                  Kode: <strong className="text-ink">{rekapAktif.kode_rekap}</strong> • Cut-off:{' '}
                  {formatTanggal(rekapAktif.tanggal_cut_off)} • {rekapAktif.jumlah_anggota} anggota
                  {rekapAktif.nomor_referensi_transfer
                    ? ` • Ref: ${rekapAktif.nomor_referensi_transfer}`
                    : ''}
                  {rekapAktif.tanggal_lunas_kolektif
                    ? ` • Lunas: ${formatTanggal(rekapAktif.tanggal_lunas_kolektif)}`
                    : ''}
                </p>
              ) : (
                <p className="text-xs text-ink-secondary">
                  Belum ada dokumen rekap untuk periode <strong>{labelPeriodeTerpilih}</strong>.
                  {bolehKelola ? ' Gunakan tombol Generate Rekap di kanan atas.' : ''}
                </p>
              )}
            </div>
          </div>

          {rekapAktif && rekapAktif.status_rekap !== 'LUNAS_KOLEKTIF' && bolehKelola ? (
            <Button
              size="sm"
              leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              onClick={onBukaKonfirmasiLunas}
            >
              Konfirmasi Lunas Kolektif
            </Button>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}
