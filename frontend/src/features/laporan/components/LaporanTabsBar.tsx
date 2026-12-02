import { useRef, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { indicatorTransition } from '@/lib/motion';
import type { TabLaporan } from '../hooks/useLaporanKeuangan';

const DAFTAR_TAB: readonly { id: TabLaporan; label: string }[] = [
  { id: 'SIMPANAN', label: 'Simpanan' },
  { id: 'PEMBIAYAAN', label: 'Pembiayaan' },
  { id: 'KAS_MASUK_KELUAR', label: 'Kas Masuk/Keluar' },
];

export interface LaporanTabsBarProps {
  tabAktif: TabLaporan;
  onSelectTab: (tab: TabLaporan) => void;
}

export function LaporanTabsBar({ tabAktif, onSelectTab }: LaporanTabsBarProps) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let targetIdx: number | null = null;
    if (event.key === 'ArrowRight') {
      targetIdx = (idx + 1) % DAFTAR_TAB.length;
    } else if (event.key === 'ArrowLeft') {
      targetIdx = (idx - 1 + DAFTAR_TAB.length) % DAFTAR_TAB.length;
    } else if (event.key === 'Home') {
      targetIdx = 0;
    } else if (event.key === 'End') {
      targetIdx = DAFTAR_TAB.length - 1;
    }

    if (targetIdx !== null) {
      event.preventDefault();
      const tombol = tabRefs.current[targetIdx];
      tombol?.focus();
      tombol?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  return (
    <div
      role="tablist"
      aria-label="Kategori laporan keuangan"
      className="kkpris-tablist"
    >
      {DAFTAR_TAB.map((tab, idx) => {
        const terpilih = tab.id === tabAktif;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`tab-laporan-${tab.id.toLowerCase()}`}
            type="button"
            role="tab"
            aria-selected={terpilih}
            tabIndex={terpilih ? 0 : -1}
            className="kkpris-tab"
            onClick={() => onSelectTab(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, idx)}
          >
            <span>{tab.label}</span>
            {terpilih && (
              <motion.span
                layoutId="laporan-tab-indicator"
                transition={indicatorTransition}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-accent"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
