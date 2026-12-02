import { Card, CardBody, CardHeader, CardTitle, Field, Select } from '@/components/ui';
import type { AngsuranRingkasanData } from '../hooks/useAngsuran';

export interface AngsuranFilterCardProps {
  anggotaId: string;
  akad: string;
  pembiayaanId: string;
  ringkasan?: AngsuranRingkasanData;
  onAnggotaChange: (value: string) => void;
  onAkadChange: (value: string) => void;
  onPembiayaanChange: (value: string) => void;
}

export function AngsuranFilterCard({
  anggotaId,
  akad,
  pembiayaanId,
  ringkasan,
  onAnggotaChange,
  onAkadChange,
  onPembiayaanChange,
}: AngsuranFilterCardProps) {
  const daftarAnggota = ringkasan?.daftar_anggota_pembiayaan ?? [];
  const daftarAkad = ringkasan?.daftar_akad_opsi ?? [];
  const daftarPembiayaan = ringkasan?.daftar_pembiayaan_opsi ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pilih Pembiayaan</CardTitle>
      </CardHeader>
      <CardBody>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Anggota" id="filter-angsuran-anggota">
            <Select
              id="filter-angsuran-anggota"
              value={anggotaId}
              onChange={(e) => onAnggotaChange(e.target.value)}
            >
              <option value="">Semua Anggota (Kontrak Aktif &amp; Lunas)</option>
              {daftarAnggota.map((ag) => (
                <option key={ag.id} value={String(ag.id)}>
                  {ag.no_anggota} — {ag.nama}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Akad" id="filter-angsuran-akad">
            <Select
              id="filter-angsuran-akad"
              value={akad}
              onChange={(e) => onAkadChange(e.target.value)}
            >
              <option value="">Semua Skema Akad Syariah</option>
              {daftarAkad.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Kontrak Pembiayaan" id="filter-angsuran-kontrak">
            <Select
              id="filter-angsuran-kontrak"
              value={pembiayaanId}
              onChange={(e) => onPembiayaanChange(e.target.value)}
            >
              <option value="">Otomatis / Semua Kontrak Terfilter</option>
              {daftarPembiayaan.map((pmb) => (
                <option key={pmb.id} value={String(pmb.id)}>
                  {pmb.no_pembiayaan} — {pmb.anggota_nama} ({pmb.jenis_akad_label})
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </CardBody>
    </Card>
  );
}
