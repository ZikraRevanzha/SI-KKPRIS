import type { FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button, Card, CardBody, Field, Input, Select } from '@/components/ui';
import type { AuditTrailReferensiData } from '../hooks/useAuditTrail';

export interface AuditTrailFilterBarProps {
  q: string;
  peran: string;
  penggunaId: string;
  aksi: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  adaFilterAktif: boolean;
  galatRentang?: string | null;
  referensi?: AuditTrailReferensiData;
  onChangeQ: (val: string) => void;
  onChangePeran: (val: string) => void;
  onChangePenggunaId: (val: string) => void;
  onChangeAksi: (val: string) => void;
  onChangeTanggalMulai: (val: string) => void;
  onChangeTanggalSelesai: (val: string) => void;
  onSubmit: (event: FormEvent) => void;
  onReset: () => void;
}

export function AuditTrailFilterBar({
  q,
  peran,
  penggunaId,
  aksi,
  tanggalMulai,
  tanggalSelesai,
  adaFilterAktif,
  galatRentang,
  referensi,
  onChangeQ,
  onChangePeran,
  onChangePenggunaId,
  onChangeAksi,
  onChangeTanggalMulai,
  onChangeTanggalSelesai,
  onSubmit,
  onReset,
}: AuditTrailFilterBarProps) {
  return (
    <Card>
      <CardBody>
        <search>
          <form onSubmit={onSubmit} className="space-y-4">
            {galatRentang && (
              <div
                role="alert"
                className="rounded-md border border-status-danger-border bg-status-danger-bg px-3.5 py-2.5 text-sm font-medium text-status-danger"
              >
                {galatRentang}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field id="audit-filter-q" label="Kata Kunci">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <Input
                    id="audit-filter-q"
                    type="search"
                    value={q}
                    onChange={(e) => onChangeQ(e.target.value)}
                    placeholder="Cari aksi, tabel, detail, username, atau IP…"
                    className="pl-9"
                  />
                </div>
              </Field>

              <Field id="audit-filter-pengguna" label="Pengguna">
                <Select
                  id="audit-filter-pengguna"
                  value={penggunaId}
                  onChange={(e) => onChangePenggunaId(e.target.value)}
                >
                  <option value="">Semua Pengguna</option>
                  {(referensi?.daftar_pengguna ?? []).map((pgn) => (
                    <option key={pgn.id} value={String(pgn.id)}>
                      {pgn.nama_lengkap} ({pgn.username})
                    </option>
                  ))}
                </Select>
              </Field>

              <Field id="audit-filter-aksi" label="Aksi">
                <Select
                  id="audit-filter-aksi"
                  value={aksi}
                  onChange={(e) => onChangeAksi(e.target.value)}
                >
                  <option value="">Semua Aksi</option>
                  {(referensi?.daftar_aksi ?? []).map((itemAksi) => (
                    <option key={itemAksi} value={itemAksi}>
                      {itemAksi}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
              <Field id="audit-filter-peran" label="Peran">
                <Select
                  id="audit-filter-peran"
                  value={peran}
                  onChange={(e) => onChangePeran(e.target.value)}
                >
                  <option value="">Semua Peran</option>
                  {(referensi?.daftar_peran ?? []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field id="audit-filter-tgl-mulai" label="Tanggal Mulai">
                <Input
                  id="audit-filter-tgl-mulai"
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => onChangeTanggalMulai(e.target.value)}
                />
              </Field>

              <Field id="audit-filter-tgl-selesai" label="Tanggal Selesai">
                <Input
                  id="audit-filter-tgl-selesai"
                  type="date"
                  value={tanggalSelesai}
                  onChange={(e) => onChangeTanggalSelesai(e.target.value)}
                />
              </Field>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant="primary" className="flex-1 md:flex-none">
                  Saring Log
                </Button>
                {adaFilterAktif && (
                  <Button type="button" variant="secondary" onClick={onReset}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Atur Ulang</span>
                  </Button>
                )}
              </div>
            </div>
          </form>
        </search>
      </CardBody>
    </Card>
  );
}
