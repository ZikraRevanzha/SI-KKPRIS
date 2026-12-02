import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { AuthContext, type AuthContextValue, type PenggunaMe } from '@/app/authContext';
import { RoleRoute } from '@/app/guards';
import { ToastProvider } from '@/components/ui';
import { FormAnggotaBaruDialog } from '@/features/anggota/components/FormAnggotaBaruDialog';
import { AjukanPengunduranDiriPage } from '@/features/anggota/pages/AjukanPengunduranDiriPage';
import { DataAnggotaPage } from '@/features/anggota/pages/DataAnggotaPage';

const mockGet = vi.fn();
const mockPatch = vi.fn();
const mockPost = vi.fn();
const mockUploadFormData = vi.fn();
const mockDownloadFile = vi.fn();

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client');
  return {
    ...actual,
    apiClient: {
      GET: (...args: unknown[]) => mockGet(...args),
      PATCH: (...args: unknown[]) => mockPatch(...args),
      POST: (...args: unknown[]) => mockPost(...args),
    },
    uploadFormData: (...args: unknown[]) => mockUploadFormData(...args),
    downloadFile: (...args: unknown[]) => mockDownloadFile(...args),
  };
});

const USER_BENDAHARA: PenggunaMe = {
  id: 2,
  username: 'bendahara01',
  nama_lengkap: 'Bendahara Dummy',
  peran: 'BENDAHARA',
  peran_label: 'Bendahara Koperasi',
  is_aktif: true,
  anggota: null,
};

const USER_KETUA: PenggunaMe = {
  id: 1,
  username: 'ketua01',
  nama_lengkap: 'Ketua Dummy',
  peran: 'KETUA',
  peran_label: 'Ketua Koperasi',
  is_aktif: true,
  anggota: null,
};

const USER_ANGGOTA: PenggunaMe = {
  id: 3,
  username: 'anggota01',
  nama_lengkap: 'Anggota Dummy Satu',
  peran: 'ANGGOTA',
  peran_label: 'Anggota',
  is_aktif: true,
  anggota: {
    id: 1,
    no_anggota: 'KKP-2026-001',
    nama: 'Anggota Dummy Satu',
    status: 'AKTIF',
    status_kepegawaian: 'PNS',
  },
};

function renderWithApp(ui: React.ReactNode, user: PenggunaMe = USER_BENDAHARA, route = '/anggota') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  const authValue: AuthContextValue = {
    user,
    isAuthenticated: true,
    isInitializing: false,
    login: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue}>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

const SAMPLE_RINGKASAN = {
  total_anggota: 3,
  anggota_aktif: 2,
  anggota_nonaktif: 1,
  resign_menunggu_count: 1,
  no_anggota_berikutnya: 'KKP-2026-004',
  daftar_jenis_simpanan: [
    { id: 1, kode: 'SPK', nama: 'Simpanan Pokok', nominal_default: '350000.00', dapat_ditarik: false },
    { id: 2, kode: 'SWJ', nama: 'Simpanan Wajib', nominal_default: '150000.00', dapat_ditarik: false },
  ],
};

const SAMPLE_LIST = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      id: 1,
      pengguna_id: 3,
      username: 'anggota01',
      is_akun_aktif: true,
      no_anggota: 'KKP-2026-001',
      nik: '0000000000000001',
      nama: 'Anggota Dummy Satu',
      status_kepegawaian: 'PNS',
      status_kepegawaian_label: 'PNS',
      masa_dinas_tahun: 10,
      no_hp: '080000000001',
      tanggal_masuk: '2026-01-10',
      tanggal_keluar: null,
      status: 'AKTIF',
      status_label: 'Aktif',
      total_simpanan: '1250000.00',
      sisa_pembiayaan: '0.00',
    },
  ],
};

describe('Modul Anggota & Kliring Pengunduran Diri (Tahap 10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('DataAnggotaPage menampilkan keadaan memuat lalu data tabel dan membedakan tombol Bendahara vs Ketua', async () => {
    let resolveList!: (val: unknown) => void;
    const listPromise = new Promise((resolve) => {
      resolveList = resolve;
    });

    mockGet.mockImplementation((path: string) => {
      if (path === '/api/v1/anggota/ringkasan/') {
        return Promise.resolve({ data: SAMPLE_RINGKASAN, response: { status: 200 } });
      }
      if (path === '/api/v1/anggota/') {
        return listPromise;
      }
      return Promise.resolve({ data: null, error: { pesan: 'Tidak dikenal' }, response: { status: 404 } });
    });

    const { unmount } = renderWithApp(<DataAnggotaPage />, USER_BENDAHARA);

    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    resolveList({ data: SAMPLE_LIST, response: { status: 200 } });
    expect(await screen.findByText('KKP-2026-001')).toBeInTheDocument();
    expect(screen.getByText('Rp 1.250.000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /anggota baru/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /nonaktifkan anggota dummy satu/i })).toBeInTheDocument();

    unmount();

    mockGet.mockImplementation((path: string) => {
      if (path === '/api/v1/anggota/ringkasan/') {
        return Promise.resolve({ data: SAMPLE_RINGKASAN, response: { status: 200 } });
      }
      return Promise.resolve({ data: SAMPLE_LIST, response: { status: 200 } });
    });

    renderWithApp(<DataAnggotaPage />, USER_KETUA);
    expect(await screen.findByText('KKP-2026-001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /anggota baru/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nonaktifkan/i })).not.toBeInTheDocument();
  });

  it('DataAnggotaPage menampilkan EmptyState saat daftar kosong', async () => {
    mockGet.mockImplementation((path: string) => {
      if (path === '/api/v1/anggota/ringkasan/') {
        return Promise.resolve({
          data: { ...SAMPLE_RINGKASAN, total_anggota: 0, anggota_aktif: 0, anggota_nonaktif: 0 },
          response: { status: 200 },
        });
      }
      return Promise.resolve({
        data: { count: 0, next: null, previous: null, results: [] },
        response: { status: 200 },
      });
    });

    renderWithApp(<DataAnggotaPage />, USER_BENDAHARA);
    expect(await screen.findByText(/belum ada data anggota/i)).toBeInTheDocument();
  });

  it('DataAnggotaPage mendukung infinite scroll dan tombol Muat lainnya tanpa Sebelumnya/Berikutnya', async () => {
    mockGet.mockImplementation((path: string, options?: { params?: { query?: { page?: number } } }) => {
      if (path === '/api/v1/anggota/ringkasan/') {
        return Promise.resolve({ data: SAMPLE_RINGKASAN, response: { status: 200 } });
      }
      if (path === '/api/v1/anggota/') {
        const halaman = options?.params?.query?.page ?? 1;
        if (halaman === 1) {
          return Promise.resolve({
            data: {
              ...SAMPLE_LIST,
              count: 2,
              next: 'http://localhost/api/v1/anggota/?page=2',
            },
            response: { status: 200 },
          });
        }
        return Promise.resolve({
          data: {
            count: 2,
            next: null,
            previous: 'http://localhost/api/v1/anggota/?page=1',
            results: [
              {
                ...SAMPLE_LIST.results[0],
                id: 2,
                no_anggota: 'KKP-2026-002',
                nama: 'Anggota Dummy Dua',
              },
            ],
          },
          response: { status: 200 },
        });
      }
      return Promise.resolve({ data: null, error: { pesan: 'Tidak dikenal' }, response: { status: 404 } });
    });

    renderWithApp(<DataAnggotaPage />, USER_BENDAHARA);

    expect(await screen.findByText('KKP-2026-001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /sebelumnya/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /berikutnya/i })).not.toBeInTheDocument();

    const tombolMuat = screen.getByRole('button', { name: /muat lainnya/i });
    fireEvent.click(tombolMuat);

    expect(await screen.findByText('KKP-2026-002')).toBeInTheDocument();
    expect(screen.getByText('KKP-2026-001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /muat lainnya/i })).not.toBeInTheDocument();
  });

  it('FormAnggotaBaruDialog memvalidasi input, memetakan galat server ke field, dan mengirim FormData', async () => {
    const onClose = vi.fn();

    renderWithApp(
      <FormAnggotaBaruDialog open onClose={onClose} noAnggotaBerikutnya="KKP-2026-004" />,
      USER_BENDAHARA,
    );

    const form = document.querySelector('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);

    expect(await screen.findByText(/nama lengkap minimal 2 karakter/i)).toBeInTheDocument();
    expect(screen.getByText(/nomor ktp \(nik\) minimal 8 digit/i)).toBeInTheDocument();
    expect(mockUploadFormData).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^nama/i), { target: { value: 'Anggota Baru Uji' } });
    fireEvent.change(screen.getByLabelText(/no\. ktp/i), { target: { value: '0000000000001234' } });
    fireEvent.change(screen.getByLabelText(/no\. hp/i), { target: { value: '080000001234' } });

    mockUploadFormData.mockRejectedValueOnce(
      new ApiError({
        kode: 'VALIDASI_GAGAL',
        pesan: 'Data tidak valid.',
        detail: { nik: ['NIK 0000000000001234 sudah terdaftar pada data anggota lain.'] },
        status: 400,
      }),
    );

    fireEvent.submit(form!);
    expect(
      await screen.findByText(/nik 0000000000001234 sudah terdaftar pada data anggota lain/i),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    mockUploadFormData.mockResolvedValueOnce({
      ...SAMPLE_LIST.results[0],
      id: 99,
      no_anggota: 'KKP-2026-004',
      nama: 'Anggota Baru Uji',
      rincian_simpanan: [],
    });

    fireEvent.submit(form!);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(mockUploadFormData).toHaveBeenCalledWith(
      '/api/v1/anggota/',
      expect.any(FormData),
      undefined,
    );
  });

  it('AjukanPengunduranDiriPage menampilkan estimasi kliring dari server dan memvalidasi alasan', async () => {
    mockGet.mockResolvedValue({
      data: {
        anggota_id: 1,
        anggota_no: 'KKP-2026-001',
        anggota_nama: 'Anggota Dummy Satu',
        anggota_status: 'AKTIF',
        anggota_status_label: 'Aktif',
        pilihan_alasan: ['Pensiun / Purna Tugas', 'Pindah Tugas / Mutasi Sekolah'],
        estimasi_simpanan: '1000000.00',
        estimasi_kewajiban: '250000.00',
        estimasi_selisih: '750000.00',
        estimasi_status_kliring: 'HAK_PENGEMBALIAN',
        estimasi_status_kliring_label: 'Hak Pengembalian ke Anggota',
        pengajuan_aktif: null,
        riwayat_resign: [],
      },
      response: { status: 200 },
    });

    renderWithApp(<AjukanPengunduranDiriPage />, USER_ANGGOTA, '/pengunduran-diri');

    expect(
      await screen.findByText(/total simpanan dikurangi sisa pembiayaan akan dihitung oleh bendahara/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Rp 750\.000 \(Hak Pengembalian ke Anggota\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^ajukan$/i }));
    expect(await screen.findByText(/alasan pengunduran diri wajib dipilih/i)).toBeInTheDocument();
  });

  it('RoleRoute menolak Anggota pada /anggota dan menolak Bendahara pada /pengunduran-diri', () => {
    const { unmount } = renderWithApp(
      <Routes>
        <Route element={<RoleRoute allowedRoles={['BENDAHARA', 'KETUA']} />}>
          <Route path="/anggota" element={<div>Halaman Data Anggota</div>} />
        </Route>
        <Route path="/403" element={<div>Akses Ditolak 403</div>} />
      </Routes>,
      USER_ANGGOTA,
      '/anggota',
    );
    expect(screen.getByText('Akses Ditolak 403')).toBeInTheDocument();
    unmount();

    renderWithApp(
      <Routes>
        <Route element={<RoleRoute allowedRoles={['ANGGOTA']} />}>
          <Route path="/pengunduran-diri" element={<div>Halaman Ajukan Resign</div>} />
        </Route>
        <Route path="/403" element={<div>Akses Ditolak 403</div>} />
      </Routes>,
      USER_BENDAHARA,
      '/pengunduran-diri',
    );
    expect(screen.getByText('Akses Ditolak 403')).toBeInTheDocument();
  });
});
