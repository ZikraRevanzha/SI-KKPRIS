import { ArrowDownLeft, ArrowUpRight, Lock, Unlock } from 'lucide-react';
import { Badge } from '@/components/ui';

export function JenisTransaksiBadge({ jenis }: { jenis: 'SETOR' | 'TARIK' }) {
  if (jenis === 'SETOR') {
    return (
      <Badge
        variant="success"
        icon={<ArrowDownLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      >
        Setor
      </Badge>
    );
  }
  return (
    <Badge
      variant="warning"
      icon={<ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
    >
      Tarik
    </Badge>
  );
}

export function StatusKunciSimpananBadge({ dapatDitarik }: { dapatDitarik: boolean }) {
  if (dapatDitarik) {
    return (
      <Badge
        variant="info"
        icon={<Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      >
        Sukarela
      </Badge>
    );
  }
  return (
    <Badge
      variant="neutral"
      icon={<Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
    >
      Terkunci
    </Badge>
  );
}
