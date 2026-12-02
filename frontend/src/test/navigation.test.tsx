import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue, type PenggunaMe, type Peran } from '@/app/authContext';
import { AppShell } from '@/components/layout/AppShell';
import {
  apakahRuteDiizinkanUntukPeran,
  getNavigationByRole,
  tentukanTujuanSetelahLogin,
} from '@/components/layout/navigation';
import { ToastProvider } from '@/components/ui';

function buatPengguna(peran: Peran): PenggunaMe {
  return {
    id: 1,
    username: peran.toLowerCase(),
    nama_lengkap: `Pengguna ${peran}`,
    peran,
    peran_label: peran,
    is_aktif: true,
    anggota:
      peran === 'ANGGOTA'
        ? {
            id: 10,
            no_anggota: 'KKP-2026-001',
            nama: 'Anggota Dummy',
            status: 'AKTIF',
            status_kepegawaian: 'PNS',
          }
        : null,
  };
}

function renderAppShellDenganPeran(peran: Peran, path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const ctx: AuthContextValue = {
    user: buatPengguna(peran),
    isAuthenticated: true,
    isInitializing: false,
    login: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
    refreshUser: vi.fn(),
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthContext.Provider value={ctx}>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route element={<AppShell />}>
                <Route path={path} element={<p>Konten Uji</p>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Navigasi sesuai peran', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('menghasilkan 8 menu untuk BENDAHARA termasuk Angsuran & Notifikasi, tanpa Persetujuan Kas', () => {
    const labels = getNavigationByRole('BENDAHARA').map((item) => item.label);
    expect(labels).toEqual([
      'Dashboard',
      'Data Anggota',
      'Simpanan',
      'Pembiayaan',
      'Angsuran',
      'Rekap Potong Gaji',
      'Notifikasi Tagihan',
      'Laporan Keuangan',
    ]);
    expect(labels).not.toContain('Persetujuan Kas');
    expect(labels).not.toContain('Audit Trail Log');
  });

  it('menghasilkan 8 menu untuk KETUA termasuk Persetujuan Kas & Audit Trail Log, tanpa Angsuran & Notifikasi', () => {
    const labels = getNavigationByRole('KETUA').map((item) => item.label);
    expect(labels).toEqual([
      'Dashboard',
      'Persetujuan Kas',
      'Data Anggota',
      'Simpanan',
      'Pembiayaan',
      'Rekap Potong Gaji',
      'Laporan Keuangan',
      'Audit Trail Log',
    ]);
    expect(labels).not.toContain('Notifikasi Tagihan');
  });

  it('menghasilkan 5 menu khusus portal ANGGOTA', () => {
    const labels = getNavigationByRole('ANGGOTA').map((item) => item.label);
    expect(labels).toEqual([
      'Beranda',
      'Simpanan Saya',
      'Pembiayaan Saya',
      'Ajukan Pembiayaan',
      'Ajukan Pengunduran Diri',
    ]);
  });

  it('merender menu sidebar sesuai peran KETUA pada AppShell beserta tautan lompat ke konten', () => {
    renderAppShellDenganPeran('KETUA', '/dashboard');

    expect(screen.getByRole('link', { name: 'Lompat ke konten utama' })).toBeInTheDocument();
    const navDesktop = screen.getAllByRole('navigation', { name: 'Navigasi utama' })[0];
    expect(within(navDesktop).getByRole('link', { name: 'Persetujuan Kas' })).toBeInTheDocument();
    expect(within(navDesktop).queryByRole('link', { name: 'Simpanan Saya' })).not.toBeInTheDocument();
  });

  it('merender menu sidebar khusus ANGGOTA pada AppShell', () => {
    renderAppShellDenganPeran('ANGGOTA', '/beranda');

    const navDesktop = screen.getAllByRole('navigation', { name: 'Navigasi utama' })[0];
    expect(within(navDesktop).getByRole('link', { name: 'Beranda' })).toBeInTheDocument();
    expect(within(navDesktop).getByRole('link', { name: 'Ajukan Pembiayaan' })).toBeInTheDocument();
    expect(within(navDesktop).queryByRole('link', { name: 'Data Anggota' })).not.toBeInTheDocument();
  });

  it('memvalidasi rute yang diizinkan per peran dan mengabaikan rute tidak berizin setelah login', () => {
    expect(apakahRuteDiizinkanUntukPeran('/pembiayaan/ajukan', 'ANGGOTA')).toBe(true);
    expect(apakahRuteDiizinkanUntukPeran('/pembiayaan/ajukan', 'BENDAHARA')).toBe(false);
    expect(apakahRuteDiizinkanUntukPeran('/pembiayaan/42', 'KETUA')).toBe(true);

    expect(tentukanTujuanSetelahLogin('ANGGOTA', '/dashboard')).toBe('/beranda');
    expect(tentukanTujuanSetelahLogin('KETUA', '/angsuran')).toBe('/dashboard');
    expect(tentukanTujuanSetelahLogin('BENDAHARA', '/persetujuan-kas')).toBe('/dashboard');
    expect(tentukanTujuanSetelahLogin('BENDAHARA', '/pembiayaan/ajukan')).toBe('/dashboard');
    expect(tentukanTujuanSetelahLogin('KETUA', '/pembiayaan/42')).toBe('/pembiayaan/42');
    expect(tentukanTujuanSetelahLogin('BENDAHARA', '/anggota')).toBe('/anggota');
    expect(tentukanTujuanSetelahLogin('ANGGOTA', '/403')).toBe('/beranda');
    expect(tentukanTujuanSetelahLogin('BENDAHARA', '/login')).toBe('/dashboard');
    expect(tentukanTujuanSetelahLogin('KETUA', '/')).toBe('/dashboard');
    expect(tentukanTujuanSetelahLogin('ANGGOTA', undefined)).toBe('/beranda');
  });

  it('mendukung collapse/expand sidebar di desktop, menyimpan status ke localStorage, dan menjaga tombol keluar tunggal', () => {
    renderAppShellDenganPeran('BENDAHARA', '/simpanan');

    const tombolCollapse = screen.getByRole('button', { name: 'Ciutkan sidebar navigasi' });
    expect(tombolCollapse).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('button', { name: 'Keluar dari sistem' })).toHaveLength(1);

    fireEvent.click(tombolCollapse);

    const tombolExpand = screen.getByRole('button', { name: 'Perluas sidebar navigasi' });
    expect(tombolExpand).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem('kkpris.sidebar.collapsed')).toBe('true');

    const navDesktop = screen.getAllByRole('navigation', { name: 'Navigasi utama' })[0];
    expect(within(navDesktop).getByRole('link', { name: 'Simpanan' })).toBeInTheDocument();
  });

  it('menjalankan transisi lintas rute di AppShell melalui AnimatePresence dan outlet yang terpisah dari sidebar drawer', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const ctx: AuthContextValue = {
      user: buatPengguna('BENDAHARA'),
      isAuthenticated: true,
      isInitializing: false,
      login: vi.fn(),
      logout: vi.fn().mockResolvedValue(undefined),
      refreshUser: vi.fn(),
    };

    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthContext.Provider value={ctx}>
            <MemoryRouter initialEntries={['/dashboard']}>
              <Routes>
                <Route element={<AppShell />}>
                  <Route path="/dashboard" element={<p>Konten Halaman Dashboard</p>} />
                  <Route path="/anggota" element={<p>Konten Halaman Anggota</p>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AuthContext.Provider>
        </ToastProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Konten Halaman Dashboard')).toBeInTheDocument();

    const navDesktop = screen.getAllByRole('navigation', { name: 'Navigasi utama' })[0];
    fireEvent.click(within(navDesktop).getByRole('link', { name: 'Data Anggota' }));

    expect(await screen.findByText('Konten Halaman Anggota')).toBeInTheDocument();
  });
});
