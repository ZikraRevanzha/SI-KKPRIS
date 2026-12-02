import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, type InitialEntry } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiClient, clearAccessToken, setAccessToken } from '@/api/client';
import { AuthProvider } from '@/app/AuthProvider';
import { AuthContext, type AuthContextValue, type PenggunaMe } from '@/app/authContext';
import { ProtectedRoute, RoleRoute } from '@/app/guards';
import { AppShell } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { ForbiddenPage } from '@/features/system/pages/ForbiddenPage';

function buatAuthCtx(override?: Partial<AuthContextValue>): AuthContextValue {
  return {
    user: null,
    isAuthenticated: false,
    isInitializing: false,
    login: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    ...override,
  };
}

function renderLogin(ctx: AuthContextValue, initialEntry: InitialEntry = '/login') {
  return render(
    <AuthContext.Provider value={ctx}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<p>Halaman Dashboard Pengurus</p>} />
          <Route path="/anggota" element={<p>Halaman Data Anggota</p>} />
          <Route path="/beranda" element={<p>Halaman Beranda Anggota</p>} />
          <Route path="/403" element={<ForbiddenPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('LoginPage', () => {
  afterEach(() => {
    cleanup();
    clearAccessToken();
    vi.restoreAllMocks();
  });

  it('menampilkan validasi Bahasa Indonesia saat username dan kata sandi kosong, tanpa checkbox Ingat saya', async () => {
    const loginMock = vi.fn();
    renderLogin(buatAuthCtx({ login: loginMock }));

    expect(screen.queryByLabelText(/ingat saya/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Username atau Nomor Anggota wajib diisi.')).toBeInTheDocument();
    expect(await screen.findByText('Kata sandi wajib diisi.')).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('menampilkan tombol loading "Masuk…" lalu mengarahkan ke /dashboard saat Bendahara berhasil masuk', async () => {
    let selesaikanLogin!: (pengguna: PenggunaMe) => void;
    const loginMock = vi.fn(
      () =>
        new Promise<PenggunaMe>((resolve) => {
          selesaikanLogin = resolve;
        }),
    );

    renderLogin(buatAuthCtx({ login: loginMock }));

    fireEvent.change(screen.getByLabelText(/Username \/ No\. Anggota/i, { selector: 'input' }), {
      target: { value: 'bendahara01' },
    });
    fireEvent.change(screen.getByLabelText(/Kata Sandi/i, { selector: 'input' }), {
      target: { value: 'Rahasia123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    await waitFor(() => {
      const tombol = screen.getByRole('button', { name: /Masuk…/i });
      expect(tombol).toBeDisabled();
      expect(tombol).toHaveAttribute('aria-busy', 'true');
    });

    selesaikanLogin({
      id: 2,
      username: 'bendahara01',
      nama_lengkap: 'Bendahara Dummy',
      peran: 'BENDAHARA',
      peran_label: 'Bendahara Koperasi',
      is_aktif: true,
      anggota: null,
    });

    expect(await screen.findByText('Halaman Dashboard Pengurus')).toBeInTheDocument();
  });

  it('menampilkan galat server pada role="alert" ketika kredensial ditolak', async () => {
    const loginMock = vi.fn().mockRejectedValue(
      new ApiError({
        kode: 'KREDENSIAL_TIDAK_VALID',
        pesan: 'Username / Nomor Anggota atau Password tidak valid.',
        detail: {},
      }),
    );

    renderLogin(buatAuthCtx({ login: loginMock }));

    fireEvent.change(screen.getByLabelText(/Username \/ No\. Anggota/i, { selector: 'input' }), {
      target: { value: 'bendahara01' },
    });
    fireEvent.change(screen.getByLabelText(/Kata Sandi/i, { selector: 'input' }), {
      target: { value: 'SalahPassword' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(
      await screen.findByText('Username / Nomor Anggota atau Password tidak valid.'),
    ).toBeInTheDocument();
  });

  it('mengarahkan Anggota ke /beranda meski location.state.from menunjuk /dashboard', async () => {
    const loginMock = vi.fn().mockResolvedValue({
      id: 3,
      username: 'anggota01',
      nama_lengkap: 'Anggota Dummy',
      peran: 'ANGGOTA',
      peran_label: 'Anggota Koperasi',
      is_aktif: true,
      anggota: {
        id: 1,
        no_anggota: 'KKP-2026-001',
        nama: 'Anggota Dummy',
        status: 'AKTIF',
        status_kepegawaian: 'PNS',
      },
    } satisfies PenggunaMe);

    renderLogin(buatAuthCtx({ login: loginMock }), {
      pathname: '/login',
      state: { from: { pathname: '/dashboard' } },
    });

    fireEvent.change(screen.getByLabelText(/Username \/ No\. Anggota/i, { selector: 'input' }), {
      target: { value: 'anggota01' },
    });
    fireEvent.change(screen.getByLabelText(/Kata Sandi/i, { selector: 'input' }), {
      target: { value: 'Rahasia123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Halaman Beranda Anggota')).toBeInTheDocument();
    expect(screen.queryByText('403 — Akses Ditolak')).not.toBeInTheDocument();
  });

  it('mengarahkan Ketua ke /dashboard meski location.state.from menunjuk /angsuran', async () => {
    const loginMock = vi.fn().mockResolvedValue({
      id: 4,
      username: 'ketua01',
      nama_lengkap: 'Ketua Dummy',
      peran: 'KETUA',
      peran_label: 'Ketua Koperasi',
      is_aktif: true,
      anggota: null,
    } satisfies PenggunaMe);

    renderLogin(buatAuthCtx({ login: loginMock }), {
      pathname: '/login',
      state: { from: { pathname: '/angsuran' } },
    });

    fireEvent.change(screen.getByLabelText(/Username \/ No\. Anggota/i, { selector: 'input' }), {
      target: { value: 'ketua01' },
    });
    fireEvent.change(screen.getByLabelText(/Kata Sandi/i, { selector: 'input' }), {
      target: { value: 'Rahasia123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Halaman Dashboard Pengurus')).toBeInTheDocument();
  });

  it('meneruskan Bendahara ke /anggota ketika location.state.from menunjuk rute yang diizinkan', async () => {
    const loginMock = vi.fn().mockResolvedValue({
      id: 2,
      username: 'bendahara01',
      nama_lengkap: 'Bendahara Dummy',
      peran: 'BENDAHARA',
      peran_label: 'Bendahara Koperasi',
      is_aktif: true,
      anggota: null,
    } satisfies PenggunaMe);

    renderLogin(buatAuthCtx({ login: loginMock }), {
      pathname: '/login',
      state: { from: { pathname: '/anggota' } },
    });

    fireEvent.change(screen.getByLabelText(/Username \/ No\. Anggota/i, { selector: 'input' }), {
      target: { value: 'bendahara01' },
    });
    fireEvent.change(screen.getByLabelText(/Kata Sandi/i, { selector: 'input' }), {
      target: { value: 'Rahasia123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Halaman Data Anggota')).toBeInTheDocument();
  });

  it('tidak menampilkan 403 saat Bendahara keluar dari /angsuran lalu login ulang sebagai Anggota', async () => {
    const bendahara: PenggunaMe = {
      id: 2,
      username: 'bendahara01',
      nama_lengkap: 'Bendahara Dummy',
      peran: 'BENDAHARA',
      peran_label: 'Bendahara Koperasi',
      is_aktif: true,
      anggota: null,
    };
    const anggota: PenggunaMe = {
      id: 3,
      username: 'anggota01',
      nama_lengkap: 'Anggota Dummy',
      peran: 'ANGGOTA',
      peran_label: 'Anggota Koperasi',
      is_aktif: true,
      anggota: {
        id: 1,
        no_anggota: 'KKP-2026-001',
        nama: 'Anggota Dummy',
        status: 'AKTIF',
        status_kepegawaian: 'PNS',
      },
    };

    setAccessToken('token-bendahara');
    vi.spyOn(apiClient, 'GET').mockResolvedValue({
      data: bendahara,
      error: undefined,
      response: new Response(null, { status: 200 }),
    } as never);
    vi.spyOn(apiClient, 'POST').mockImplementation((async (url: string) => {
      if (url === '/api/v1/auth/logout/') {
        return {
          data: { detail: 'Berhasil logout.' },
          error: undefined,
          response: new Response(null, { status: 200 }),
        };
      }
      if (url === '/api/v1/auth/login/') {
        return {
          data: { access: 'token-anggota', pengguna: anggota },
          error: undefined,
          response: new Response(null, { status: 200 }),
        };
      }
      return {
        data: undefined,
        error: { kode: 'TIDAK_DITEMUKAN', pesan: 'Not found', detail: {} },
        response: new Response(null, { status: 404 }),
      };
    }) as never);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/angsuran']}>
          <ToastProvider>
            <AuthProvider>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route element={<ProtectedRoute />}>
                  <Route element={<AppShell />}>
                    <Route element={<RoleRoute allowedRoles={['BENDAHARA']} />}>
                      <Route path="/angsuran" element={<p>Halaman Kelola Angsuran</p>} />
                    </Route>
                    <Route element={<RoleRoute allowedRoles={['ANGGOTA']} />}>
                      <Route path="/beranda" element={<p>Halaman Beranda Anggota</p>} />
                    </Route>
                  </Route>
                </Route>
                <Route path="/403" element={<ForbiddenPage />} />
              </Routes>
            </AuthProvider>
          </ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Halaman Kelola Angsuran')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Keluar dari sistem' }));

    expect(await screen.findByRole('heading', { name: 'Masuk ke Akun' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Username \/ No\. Anggota/i, { selector: 'input' }), {
      target: { value: 'anggota01' },
    });
    fireEvent.change(screen.getByLabelText(/Kata Sandi/i, { selector: 'input' }), {
      target: { value: 'Rahasia123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }));

    expect(await screen.findByText('Halaman Beranda Anggota')).toBeInTheDocument();
    expect(screen.queryByText('403 — Akses Ditolak')).not.toBeInTheDocument();
  });

  it('merender panel identitas dan form login dalam satu Unified Split Card tanpa teks pengantar ganda', () => {
    renderLogin(buatAuthCtx());

    const judulForm = screen.getByRole('heading', { name: 'Masuk ke Akun' });
    const panelIdentitas = screen.getByLabelText('Informasi Koperasi KKPRIS');
    expect(judulForm.closest('div.grid')).toContainElement(panelIdentitas);
    expect(screen.getAllByText(/5 Skema Simpanan/i)).toHaveLength(1);
    expect(screen.queryByText(/Koperasi Syariah SMKN 1 Kota Solok/i)).not.toBeInTheDocument();
  });
});
