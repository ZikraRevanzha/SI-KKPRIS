import type { FormEvent } from 'react';
import { Button, Card, CardBody, Field, Select } from '@/components/ui';
import type { PeriodeLaporan } from '../hooks/useLaporanKeuangan';

export interface LaporanFilterBarProps {
  periode: PeriodeLaporan;
  tahun: number;
  pilihanPeriode: readonly { value: PeriodeLaporan; label: string }[];
  pilihanTahun: readonly number[];
  onChangePeriode: (periode: PeriodeLaporan) => void;
  onChangeTahun: (tahun: number) => void;
  onSubmit: (event: FormEvent) => void;
}

export function LaporanFilterBar({
  periode,
  tahun,
  pilihanPeriode,
  pilihanTahun,
  onChangePeriode,
  onChangeTahun,
  onSubmit,
}: LaporanFilterBarProps) {
  return (
    <Card>
      <CardBody>
        <form
          onSubmit={onSubmit}
          className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_12rem_auto] md:items-end"
        >
          <Field id="laporan-filter-periode" label="Periode (Triwulan / Tahunan)">
            <Select
              id="laporan-filter-periode"
              value={periode}
              onChange={(event) => onChangePeriode(event.target.value as PeriodeLaporan)}
            >
              {pilihanPeriode.map((opsi) => (
                <option key={opsi.value} value={opsi.value}>
                  {opsi.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field id="laporan-filter-tahun" label="Tahun Buku">
            <Select
              id="laporan-filter-tahun"
              value={String(tahun)}
              onChange={(event) => onChangeTahun(parseInt(event.target.value, 10))}
            >
              {pilihanTahun.map((thn) => (
                <option key={thn} value={String(thn)}>
                  Tahun {thn}
                </option>
              ))}
            </Select>
          </Field>

          <Button type="submit" variant="primary" className="w-full md:w-auto">
            Tampilkan
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
