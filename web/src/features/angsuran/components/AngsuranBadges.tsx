import { CheckCircle2, Clock, Lock, Send } from 'lucide-react';
import { Badge } from '@/components/ui';

export function StatusJadwalBadge({ status }: { status: 'BELUM_LUNAS' | 'LUNAS' }) {
  if (status === 'LUNAS') {
    return (
      <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}>
        Lunas
      </Badge>
    );
  }
  return (
    <Badge variant="warning" icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}>
      Belum Lunas
    </Badge>
  );
}

export function StatusRekapBadge({ status }: { status: 'DRAFT' | 'DIKUNCI' | 'LUNAS_KOLEKTIF' }) {
  if (status === 'LUNAS_KOLEKTIF') {
    return (
      <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}>
        Lunas Kolektif
      </Badge>
    );
  }
  if (status === 'DIKUNCI') {
    return (
      <Badge variant="info" icon={<Lock className="h-3.5 w-3.5" aria-hidden="true" />}>
        Dikunci (Siap Potong Gaji)
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}>
      Draft
    </Badge>
  );
}

export function StatusPotonganBadge({
  status,
}: {
  status: 'TERTAGIH' | 'TERPOTONG_LUNAS' | 'SELISIH_TUNGGAKAN';
}) {
  if (status === 'TERPOTONG_LUNAS') {
    return (
      <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}>
        Terpotong Lunas
      </Badge>
    );
  }
  return (
    <Badge variant="warning" icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}>
      {status === 'SELISIH_TUNGGAKAN' ? 'Selisih / Tunggakan' : 'Tertagih'}
    </Badge>
  );
}

export function StatusNotifPenerimaBadge({ sudahDikirim }: { sudahDikirim: boolean }) {
  if (sudahDikirim) {
    return (
      <Badge variant="success" icon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}>
        Terkirim
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}>
      Siap Kirim
    </Badge>
  );
}
