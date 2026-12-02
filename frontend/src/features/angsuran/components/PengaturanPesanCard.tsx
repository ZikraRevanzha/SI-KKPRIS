import type { UseFormRegister } from 'react-hook-form';
import { Card, CardBody, CardHeader, CardTitle, Field, Select, Textarea } from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import type { NotifikasiPenerimaItem } from '../hooks/useAngsuran';
import {
  JADWAL_KIRIM_OPTIONS,
  KANAL_NOTIFIKASI_OPTIONS,
  type KirimNotifikasiFormValues,
} from '../schemas/angsuranSchemas';

export interface PengaturanPesanCardProps {
  selectedKanal: readonly ('WHATSAPP' | 'EMAIL')[];
  isiPesan: string;
  contohPenerima: NotifikasiPenerimaItem | null;
  kanalError?: string;
  jadwalError?: string;
  isiPesanError?: string;
  disabled: boolean;
  register: UseFormRegister<KirimNotifikasiFormValues>;
  onToggleKanal: (kanal: 'WHATSAPP' | 'EMAIL') => void;
}

function susunPratinjauPesan(template: string, contoh: NotifikasiPenerimaItem | null): string {
  const sumber = template.trim();
  if (!sumber || !contoh) {
    return sumber;
  }
  return sumber
    .replaceAll('{nama}', contoh.anggota_nama)
    .replaceAll('{no_anggota}', contoh.anggota_no)
    .replaceAll('{no_pembiayaan}', contoh.no_pembiayaan)
    .replaceAll('{angsuran_ke}', String(contoh.angsuran_ke))
    .replaceAll('{nominal}', formatRupiah(contoh.jumlah_angsuran))
    .replaceAll('{jatuh_tempo}', formatTanggal(contoh.jatuh_tempo));
}

export function PengaturanPesanCard({
  selectedKanal,
  isiPesan,
  contohPenerima,
  kanalError,
  jadwalError,
  isiPesanError,
  disabled,
  register,
  onToggleKanal,
}: PengaturanPesanCardProps) {
  const hasilPratinjau = susunPratinjauPesan(isiPesan, contohPenerima);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pengaturan Pesan</CardTitle>
      </CardHeader>
      <CardBody className="space-y-4">
        <div>
          <p className="text-sm font-medium text-ink">
            Kanal <span className="text-status-danger">*</span>
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-6">
            {KANAL_NOTIFIKASI_OPTIONS.map((opt) => (
              <label key={opt.value} className="kkpris-checkbox-label text-sm text-ink">
                <input
                  type="checkbox"
                  className="kkpris-checkbox"
                  checked={selectedKanal.includes(opt.value)}
                  disabled={disabled}
                  onChange={() => onToggleKanal(opt.value)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
          {kanalError ? (
            <p role="alert" className="mt-1 text-xs font-medium text-status-danger">
              {kanalError}
            </p>
          ) : null}
        </div>

        <Field label="Jadwal" id="notif-jadwal" error={jadwalError} required>
          <Select
            id="notif-jadwal"
            hasError={Boolean(jadwalError)}
            disabled={disabled}
            {...register('jadwal_pengiriman')}
          >
            {JADWAL_KIRIM_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Template Pesan"
          id="notif-isi-pesan"
          error={isiPesanError}
          hint="Variabel otomatis: {nama}, {no_anggota}, {no_pembiayaan}, {angsuran_ke}, {nominal}, {jatuh_tempo}."
        >
          <Textarea
            id="notif-isi-pesan"
            rows={7}
            hasError={Boolean(isiPesanError)}
            disabled={disabled}
            {...register('isi_pesan')}
          />
        </Field>

        {contohPenerima ? (
          <div className="rounded-md border border-border bg-surface-subtle p-3.5">
            <p className="text-xs font-semibold text-ink-secondary">
              Pratinjau Pesan ({contohPenerima.anggota_nama})
            </p>
            <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-ink">
              {hasilPratinjau}
            </p>
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
