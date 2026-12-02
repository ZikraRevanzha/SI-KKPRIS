import {
  CheckCircle2,
  Clock,
  FileCheck2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui';
import type { JadwalAngsuranItem, StatusPembiayaan } from '../hooks/usePembiayaan';

export function StatusPembiayaanBadge({
  status,
  label,
}: {
  status: StatusPembiayaan;
  label: string;
}) {
  let variant: BadgeVariant = 'neutral';
  let ikon = <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;

  switch (status) {
    case 'MENUNGGU_VERIFIKASI':
      variant = 'warning';
      ikon = <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      break;
    case 'MENUNGGU_PERSETUJUAN_KETUA':
      variant = 'info';
      ikon = <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      break;
    case 'DISETUJUI_KETUA':
      variant = 'info';
      ikon = <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      break;
    case 'AKTIF':
      variant = 'success';
      ikon = <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      break;
    case 'LUNAS':
      variant = 'brand';
      ikon = <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      break;
    case 'DITOLAK':
      variant = 'danger';
      ikon = <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
      break;
  }

  return (
    <Badge variant={variant} icon={ikon}>
      {label}
    </Badge>
  );
}

export function StatusJadwalBadge({
  status,
  label,
}: {
  status: JadwalAngsuranItem['status_bayar'];
  label: string;
}) {
  if (status === 'LUNAS') {
    return <Badge variant="success">{label}</Badge>;
  }
  if (status === 'TERLAMBAT') {
    return <Badge variant="danger">{label}</Badge>;
  }
  if (status === 'PRATINJAU') {
    return <Badge variant="info">{label}</Badge>;
  }
  return <Badge variant="warning">{label}</Badge>;
}

/**
 * Progress cicilan berbasis elemen native <progress> (modern-web-guidance/progress).
 */
export function ProgressCicilan({
  lunasCount,
  tenorBulan,
  persen,
}: {
  lunasCount: number;
  tenorBulan: number;
  persen: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(persen)));
  return (
    <div className="min-w-24 space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="uang-tabular font-medium text-ink">
          {lunasCount}/{tenorBulan} bln
        </span>
        <span className="uang-tabular text-ink-muted">{clamped}%</span>
      </div>
      <progress
        className="kkpris-progress"
        value={clamped}
        max={100}
        aria-label={`Progres cicilan ${lunasCount} dari ${tenorBulan} bulan (${clamped}%)`}
      />
    </div>
  );
}
