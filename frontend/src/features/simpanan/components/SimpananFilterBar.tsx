import type { FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button, Card, CardBody, Input, Select } from '@/components/ui';
import type { JenisSimpananDetailItem } from '../hooks/useSimpanan';
import { JENIS_TRANSAKSI_OPTIONS } from '../schemas/simpananSchemas';

export interface SimpananFilterBarProps {
  q?: string;
  tampilkanPencarian?: boolean;
  jenisSimpanan: string;
  jenisTransaksi: string;
  adaFilterAktif: boolean;
  daftarJenisSimpanan?: JenisSimpananDetailItem[];
  onChangeQ?: (value: string) => void;
  onChangeJenisSimpanan: (value: string) => void;
  onChangeJenisTransaksi: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onReset: () => void;
}

export function SimpananFilterBar({
  q = '',
  tampilkanPencarian = true,
  jenisSimpanan,
  jenisTransaksi,
  adaFilterAktif,
  daftarJenisSimpanan,
  onChangeQ,
  onChangeJenisSimpanan,
  onChangeJenisTransaksi,
  onSubmit,
  onReset,
}: SimpananFilterBarProps) {
  return (
    <Card>
      <CardBody>
        <search>
          <form
            method="GET"
            onSubmit={onSubmit}
            aria-label="Filter riwayat mutasi simpanan"
            className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
          >
            {tampilkanPencarian && onChangeQ && (
              <div className="md:col-span-5">
                <label htmlFor="simpanan-cari" className="mb-1.5 block text-sm font-medium text-ink">
                  Cari
                </label>
                <Input
                  id="simpanan-cari"
                  name="q"
                  type="search"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  placeholder="Nama anggota, No. Anggota, No. Kuitansi, atau keterangan"
                  value={q}
                  onChange={(e) => onChangeQ(e.target.value)}
                />
              </div>
            )}

            <div className={tampilkanPencarian ? 'md:col-span-3' : 'md:col-span-5'}>
              <label
                htmlFor="simpanan-filter-jenis"
                className="mb-1.5 block text-sm font-medium text-ink"
              >
                Jenis Simpanan
              </label>
              <Select
                id="simpanan-filter-jenis"
                name="jenis_simpanan"
                value={jenisSimpanan}
                onChange={(e) => onChangeJenisSimpanan(e.target.value)}
              >
                <option value="">Semua Jenis Simpanan</option>
                {(daftarJenisSimpanan ?? []).map((js) => (
                  <option key={js.kode} value={js.kode}>
                    {js.nama} ({js.kode})
                  </option>
                ))}
              </Select>
            </div>

            <div className={tampilkanPencarian ? 'md:col-span-2' : 'md:col-span-4'}>
              <label
                htmlFor="simpanan-filter-transaksi"
                className="mb-1.5 block text-sm font-medium text-ink"
              >
                Jenis Transaksi
              </label>
              <Select
                id="simpanan-filter-transaksi"
                name="jenis_transaksi"
                value={jenisTransaksi}
                onChange={(e) => onChangeJenisTransaksi(e.target.value)}
              >
                <option value="">Semua Transaksi</option>
                {JENIS_TRANSAKSI_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            <div
              className={
                tampilkanPencarian
                  ? 'flex flex-wrap gap-2 md:col-span-2 md:justify-end'
                  : 'flex flex-wrap gap-2 md:col-span-3 md:justify-end'
              }
            >
              <Button type="submit" className="flex-1 md:flex-none">
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Terapkan</span>
              </Button>
              {adaFilterAktif && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onReset}
                  aria-label="Reset filter simpanan"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span className="md:sr-only">Reset</span>
                </Button>
              )}
            </div>
          </form>
        </search>
      </CardBody>
    </Card>
  );
}
