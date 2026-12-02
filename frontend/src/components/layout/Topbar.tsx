import {
  Bell,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  FilePlus2,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { Link } from 'react-router';
import type { PenggunaMe, Peran } from '@/app/authContext';

function ambilInisialNama(nama: string): string {
  const bagian = nama.trim().split(/\s+/).filter(Boolean);
  if (bagian.length === 0) {
    return 'KK';
  }
  if (bagian.length === 1) {
    return bagian[0].slice(0, 2).toUpperCase();
  }
  return `${bagian[0][0]}${bagian[1][0]}`.toUpperCase();
}

function ambilPintasanPeran(peran: Peran) {
  switch (peran) {
    case 'BENDAHARA':
      return {
        to: '/notifikasi',
        label: 'Buka Notifikasi Tagihan',
        Icon: Bell,
      };
    case 'KETUA':
      return {
        to: '/persetujuan-kas',
        label: 'Buka Persetujuan Kas',
        Icon: CheckSquare,
      };
    case 'ANGGOTA':
      return {
        to: '/pembiayaan/ajukan',
        label: 'Ajukan Pembiayaan Baru',
        Icon: FilePlus2,
      };
  }
}

export interface TopbarProps {
  judulHalaman: string;
  tanggalHariIni: string;
  user: PenggunaMe | null;
  drawerId: string;
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

export function Topbar({
  judulHalaman,
  tanggalHariIni,
  user,
  drawerId,
  drawerOpen,
  onOpenDrawer,
  sidebarCollapsed,
  onToggleSidebar,
}: TopbarProps) {
  const pintasan = user ? ambilPintasanPeran(user.peran) : null;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Buka menu navigasi"
          aria-expanded={drawerOpen}
          aria-controls={drawerId}
          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink transition-colors hover:bg-brand-tint hover:text-brand lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? 'Perluas sidebar navigasi' : 'Ciutkan sidebar navigasi'}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? 'Perluas sidebar navigasi' : 'Ciutkan sidebar navigasi'}
          className="hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink-secondary transition-colors hover:bg-brand-tint hover:text-brand lg:inline-flex"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <nav aria-label="Konteks modul" className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm">
          <span className="hidden font-medium text-ink-muted sm:inline">SI-KKPRIS</span>
          <ChevronRight
            className="hidden h-3.5 w-3.5 shrink-0 text-ink-muted sm:inline"
            aria-hidden="true"
          />
          <span className="truncate font-semibold text-ink">{judulHalaman}</span>
        </nav>
      </div>

      {user && (
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <span className="hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-surface-subtle px-3 text-xs font-medium text-ink-secondary md:inline-flex">
            <CalendarDays className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>{tanggalHariIni}</span>
          </span>

          {pintasan && (
            <Link
              to={pintasan.to}
              aria-label={pintasan.label}
              title={pintasan.label}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink-secondary transition-colors hover:bg-brand-tint hover:text-brand md:h-9 md:w-9"
            >
              <pintasan.Icon className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}

          <div className="flex items-center gap-2.5 border-l border-border pl-2.5 sm:pl-3">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-xs font-bold text-brand-ink"
            >
              {ambilInisialNama(user.nama_lengkap)}
            </div>
            <div className="hidden min-w-0 text-left sm:block">
              <p className="truncate text-sm font-semibold leading-tight text-ink">
                {user.nama_lengkap}
              </p>
              <p className="truncate text-xs text-ink-muted">
                {user.peran_label}
                {user.anggota ? ` · ${user.anggota.no_anggota}` : ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
