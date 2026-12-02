import type { LucideIcon } from 'lucide-react';
import { matchPath } from 'react-router';
import {
  Bell,
  CalendarClock,
  CheckSquare,
  FileBarChart2,
  FilePlus2,
  HandCoins,
  Home,
  LayoutDashboard,
  ReceiptText,
  ShieldCheck,
  UserMinus,
  Users,
  Wallet,
} from 'lucide-react';
import type { Peran } from '@/app/authContext';

export interface NavigationItem {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  allowedRoles: readonly Peran[];
}

const MENU_BENDAHARA: readonly NavigationItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'data-anggota',
    label: 'Data Anggota',
    to: '/anggota',
    icon: Users,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'simpanan',
    label: 'Simpanan',
    to: '/simpanan',
    icon: Wallet,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'pembiayaan',
    label: 'Pembiayaan',
    to: '/pembiayaan',
    icon: HandCoins,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'angsuran',
    label: 'Angsuran',
    to: '/angsuran',
    icon: ReceiptText,
    allowedRoles: ['BENDAHARA'],
  },
  {
    id: 'rekap-gaji',
    label: 'Rekap Potong Gaji',
    to: '/rekap-gaji',
    icon: CalendarClock,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'notifikasi',
    label: 'Notifikasi Tagihan',
    to: '/notifikasi',
    icon: Bell,
    allowedRoles: ['BENDAHARA'],
  },
  {
    id: 'laporan',
    label: 'Laporan Keuangan',
    to: '/laporan',
    icon: FileBarChart2,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
];

const MENU_KETUA: readonly NavigationItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'persetujuan-kas',
    label: 'Persetujuan Kas',
    to: '/persetujuan-kas',
    icon: CheckSquare,
    allowedRoles: ['KETUA'],
  },
  {
    id: 'data-anggota',
    label: 'Data Anggota',
    to: '/anggota',
    icon: Users,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'simpanan',
    label: 'Simpanan',
    to: '/simpanan',
    icon: Wallet,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'pembiayaan',
    label: 'Pembiayaan',
    to: '/pembiayaan',
    icon: HandCoins,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'rekap-gaji',
    label: 'Rekap Potong Gaji',
    to: '/rekap-gaji',
    icon: CalendarClock,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'laporan',
    label: 'Laporan Keuangan',
    to: '/laporan',
    icon: FileBarChart2,
    allowedRoles: ['BENDAHARA', 'KETUA'],
  },
  {
    id: 'audit-trail',
    label: 'Audit Trail Log',
    to: '/audit-trail',
    icon: ShieldCheck,
    allowedRoles: ['KETUA'],
  },
];

const MENU_ANGGOTA: readonly NavigationItem[] = [
  {
    id: 'beranda',
    label: 'Beranda',
    to: '/beranda',
    icon: Home,
    allowedRoles: ['ANGGOTA'],
  },
  {
    id: 'simpanan-saya',
    label: 'Simpanan Saya',
    to: '/simpanan-saya',
    icon: Wallet,
    allowedRoles: ['ANGGOTA'],
  },
  {
    id: 'pembiayaan-saya',
    label: 'Pembiayaan Saya',
    to: '/pembiayaan-saya',
    icon: HandCoins,
    allowedRoles: ['ANGGOTA'],
  },
  {
    id: 'ajukan-pembiayaan',
    label: 'Ajukan Pembiayaan',
    to: '/pembiayaan/ajukan',
    icon: FilePlus2,
    allowedRoles: ['ANGGOTA'],
  },
  {
    id: 'pengunduran-diri',
    label: 'Ajukan Pengunduran Diri',
    to: '/pengunduran-diri',
    icon: UserMinus,
    allowedRoles: ['ANGGOTA'],
  },
];

export function getNavigationByRole(peran: Peran): readonly NavigationItem[] {
  switch (peran) {
    case 'BENDAHARA':
      return MENU_BENDAHARA;
    case 'KETUA':
      return MENU_KETUA;
    case 'ANGGOTA':
      return MENU_ANGGOTA;
  }
}

export function getHomePathByRole(peran: Peran): string {
  return peran === 'ANGGOTA' ? '/beranda' : '/dashboard';
}

interface AturanAksesRute {
  pola: string;
  allowedRoles: readonly Peran[];
}

// Urutan wajib mempertahankan rute spesifik (/pembiayaan/ajukan) sebelum rute berparameter (/pembiayaan/:pembiayaanId)
const ATURAN_AKSES_RUTE: readonly AturanAksesRute[] = [
  { pola: '/dashboard', allowedRoles: ['BENDAHARA', 'KETUA'] },
  { pola: '/anggota', allowedRoles: ['BENDAHARA', 'KETUA'] },
  { pola: '/anggota/verifikasi-resign', allowedRoles: ['BENDAHARA', 'KETUA'] },
  { pola: '/simpanan', allowedRoles: ['BENDAHARA', 'KETUA'] },
  { pola: '/pembiayaan', allowedRoles: ['BENDAHARA', 'KETUA'] },
  { pola: '/rekap-gaji', allowedRoles: ['BENDAHARA', 'KETUA'] },
  { pola: '/laporan', allowedRoles: ['BENDAHARA', 'KETUA'] },
  { pola: '/angsuran', allowedRoles: ['BENDAHARA'] },
  { pola: '/notifikasi', allowedRoles: ['BENDAHARA'] },
  { pola: '/persetujuan-kas', allowedRoles: ['KETUA'] },
  { pola: '/audit-trail', allowedRoles: ['KETUA'] },
  { pola: '/beranda', allowedRoles: ['ANGGOTA'] },
  { pola: '/simpanan-saya', allowedRoles: ['ANGGOTA'] },
  { pola: '/pembiayaan-saya', allowedRoles: ['ANGGOTA'] },
  { pola: '/pembiayaan/ajukan', allowedRoles: ['ANGGOTA'] },
  { pola: '/pengunduran-diri', allowedRoles: ['ANGGOTA'] },
  { pola: '/pembiayaan/:pembiayaanId', allowedRoles: ['BENDAHARA', 'KETUA', 'ANGGOTA'] },
];

export function apakahRuteDiizinkanUntukPeran(pathname: string, peran: Peran): boolean {
  const normal = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  for (const aturan of ATURAN_AKSES_RUTE) {
    if (matchPath({ path: aturan.pola, end: true }, normal)) {
      return aturan.allowedRoles.includes(peran);
    }
  }
  return false;
}

export function tentukanTujuanSetelahLogin(peran: Peran, fromPathname?: string | null): string {
  if (
    fromPathname &&
    fromPathname !== '/' &&
    fromPathname !== '/login' &&
    fromPathname !== '/403' &&
    apakahRuteDiizinkanUntukPeran(fromPathname, peran)
  ) {
    return fromPathname;
  }
  return getHomePathByRole(peran);
}

const JUDUL_HALAMAN_RUTE: readonly { pola: string; judul: string }[] = [
  { pola: '/dashboard', judul: 'Dashboard' },
  { pola: '/anggota', judul: 'Data Anggota' },
  { pola: '/anggota/verifikasi-resign', judul: 'Verifikasi Pengunduran Diri' },
  { pola: '/simpanan', judul: 'Simpanan' },
  { pola: '/pembiayaan', judul: 'Pembiayaan' },
  { pola: '/rekap-gaji', judul: 'Rekap Potong Gaji' },
  { pola: '/laporan', judul: 'Laporan Keuangan' },
  { pola: '/angsuran', judul: 'Angsuran' },
  { pola: '/notifikasi', judul: 'Notifikasi Tagihan' },
  { pola: '/persetujuan-kas', judul: 'Persetujuan Kas' },
  { pola: '/audit-trail', judul: 'Audit Trail Log' },
  { pola: '/beranda', judul: 'Beranda' },
  { pola: '/simpanan-saya', judul: 'Simpanan Saya' },
  { pola: '/pembiayaan-saya', judul: 'Pembiayaan Saya' },
  { pola: '/pembiayaan/ajukan', judul: 'Ajukan Pembiayaan' },
  { pola: '/pengunduran-diri', judul: 'Pengunduran Diri' },
  { pola: '/pembiayaan/:pembiayaanId', judul: 'Detail Pembiayaan' },
];

export function getPageTitleByPath(pathname: string): string {
  const normal = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  for (const item of JUDUL_HALAMAN_RUTE) {
    if (matchPath({ path: item.pola, end: true }, normal)) {
      return item.judul;
    }
  }
  return 'SI-KKPRIS';
}
