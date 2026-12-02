import type { FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button, Card, Input, Select } from '@/components/ui';
import { OPSI_AKAD_FILTER, OPSI_STATUS_FILTER } from '../schemas/pembiayaanSchemas';

export interface DaftarPembiayaanFilterBarProps {
  q: string;
  akad: string;
  status: string;
  adaFilterAktif: boolean;
  onChangeQ: (nilai: string) => void;
  onChangeAkad: (nilai: string) => void;
  onChangeStatus: (nilai: string) => void;
  onSubmit: (event: FormEvent) => void;
  onReset: () => void;
}

export function DaftarPembiayaanFilterBar({
  q,
  akad,
  status,
  adaFilterAktif,
  onChangeQ,
  onChangeAkad,
  onChangeStatus,
  onSubmit,
  onReset,
}: DaftarPembiayaanFilterBarProps) {
  return (
    <Card className="p-4 sm:p-5">
      <search>
        <form
          onSubmit={onSubmit}
          aria-label="Filter daftar pembiayaan"
          className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-5">
            <label
              htmlFor="filter-pembiayaan-q"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Cari
            </label>
            <Input
              id="filter-pembiayaan-q"
              type="search"
              placeholder="No. pembiayaan, nama anggota, atau tujuan…"
              value={q}
              onChange={(e) => onChangeQ(e.target.value)}
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="filter-pembiayaan-akad"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Akad
            </label>
            <Select
              id="filter-pembiayaan-akad"
              value={akad}
              onChange={(e) => onChangeAkad(e.target.value)}
            >
              {OPSI_AKAD_FILTER.map((opsi) => (
                <option key={opsi.value || 'semua'} value={opsi.value}>
                  {opsi.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="filter-pembiayaan-status"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Status
            </label>
            <Select
              id="filter-pembiayaan-status"
              value={status}
              onChange={(e) => onChangeStatus(e.target.value)}
            >
              {OPSI_STATUS_FILTER.map((opsi) => (
                <option key={opsi.value || 'semua'} value={opsi.value}>
                  {opsi.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-2 md:justify-end">
            <Button type="submit" className="flex-1 md:flex-none">
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Filter</span>
            </Button>
            {adaFilterAktif && (
              <Button
                type="button"
                variant="secondary"
                onClick={onReset}
                aria-label="Reset filter"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </form>
      </search>
    </Card>
  );
}
