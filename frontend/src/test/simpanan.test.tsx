import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue, type PenggunaMe } from '@/app/authContext';
import { RoleRoute } from '@/app/guards';
import { ToastProvider } from '@/components/ui';
import { FormTransaksiSimpananDialog } from '@/features/simpanan/components/FormTransaksiSimpananDialog';
import { KelolaSimpananPage } from '@/features/simpanan/pages/KelolaSimpananPage';
import { SimpananSayaPage } from '@/features/simpanan/pages/SimpananSayaPage';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockDownloadFile = vi.fn();

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client');
  return {
    ...actual,
    apiClient: {
      GET: (...args: unknown[]) => mockGet(...args),
      POST: (...args: unknown[]) => mockPost(...args),
    },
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

function renderWithApp(ui: React.ReactNode, user: PenggunaMe = USER_BENDAHARA, route = '/simpanan') {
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

const SAMPLE_JENIS_SIMPANAN = [
  {
    id: 1,
    kode: 'SPK',
    nama: 'Simpanan Pokok',
    nama_singkat: 'Pokok',
    nominal_default: '350000.00',
    dapat_ditarik: false,
    is_wajib: true,
    is_periodik: false,
  },
  {
    id: 2,
    kode: 'SWJ',
    nama: 'Simpanan Wajib',
    nama_singkat: 'Wajib',
    nominal_default: '150000.00',
    dapat_ditarik: false,
    is_wajib: true,
    is_periodik: true,
  },
  {
    id: 3,
    kode: 'SKH',
    nama: 'Simpanan Khusus',
    nama_singkat: 'Khusus',
    nominal_default: '500000.00',
    dapat_ditarik: false,
    is_wajib: true,
    is_periodik: false,
  },
  {
    id: 4,
    kode: 'SHR',
    nama: 'Simpanan Hari Raya',
    nama_singkat: 'Hari Raya',
    nominal_default: '0.00',
    dapat_ditarik: true,
    is_wajib: false,
    is_periodik: false,
  },
  {
    id: 5,
    kode: 'SBR',
    nama: 'Simpanan Berencana',
    nama_singkat: 'Berencana',
    nominal_default: '0.00',
    dapat_ditarik: true,
    is_wajib: false,
    is_periodik: false,
  },
];

const SAMPLE_ANGGOTA_AKTIF = [
  {
    id: 1,
    no_anggota: 'KKP-2026-001',
    nama: 'Anggota Dummy Satu',
    status: 'AKTIF' as const,
    status_label: 'Aktif',
  },
];

const SAMPLE_RINGKASAN = {
  total_simpanan: '1850000.00',
  saldo_pokok: '350000.00',
  saldo_wajib: '450000.00',
  saldo_khusus: '500000.00',
  saldo_hari_raya: '350000.00',
  saldo_berencana: '200000.00',
  daftar_jenis_simpanan: SAMPLE_JENIS_SIMPANAN,
  daftar_anggota_aktif: SAMPLE_ANGGOTA_AKTIF,
};

const SAMPLE_LIST = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      id: 10,
      no_kuitansi: 'KUI-SHR-20261124-001',
      tanggal_transaksi: '2026-11-24T10:15:00',
      anggota_id: 1,
      anggota_no: 'KKP-2026-001',
      anggota_nama: 'Anggota Dummy Satu',
      jenis_simpanan_id: 4,
      jenis_simpanan_kode: 'SHR',
      jenis_simpanan_nama: 'Simpanan Hari Raya',
      jenis_simpanan_dapat_ditarik: true,
      jenis_transaksi: 'SETOR' as const,
      jenis_transaksi_label: 'Setor Simpanan',
      metode_bayar: 'TUNAI' as const,
      metode_bayar_label: 'Tunai',
      nominal: '350000.00',
      saldo_sebelum: '0.00',
      saldo_sesudah: '350000.00',
      keterangan: 'Setoran Hari Raya',
      bendahara_id: 2,
      bendahara_nama: 'Bendahara Dummy',
    },
  ],
};

describe('Modul Simpanan (Tahap 11)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('KelolaSimpananPage menampilkan memuat lalu data tabel, serta menyembunyikan tombol Transaksi Baru bagi Ketua', async () => {
    let resolveList!: (val: unknown) => void;
    const listPromise = new Promise((resolve) => {
      resolveList = resolve;
    });

    mockGet.mockImplementation((path: string) => {
      if (path === '/api/v1/simpanan/ringkasan/') {
        return Promise.resolve({ data: SAMPLE_RINGKASAN, response: { status: 200 } });
      }
      if (path === '/api/v1/simpanan/') {
        return listPromise;
      }
      return Promise.resolve({ data: null, error: { pesan: 'Tidak ditemukan' }, response: { status: 404 } });
    });

    const { unmount } = renderWithApp(<KelolaSimpananPage />, USER_BENDAHARA);

    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    resolveList({ data: SAMPLE_LIST, response: { status: 200 } });
    expect(await screen.findByText('KUI-SHR-20261124-001')).toBeInTheDocument();
    expect(screen.getByText('Rp 1.850.000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /transaksi baru/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ekspor/i })).toBeInTheDocument();

    unmount();

    mockGet.mockImplementation((path: string) => {
      if (path === '/api/v1/simpanan/ringkasan/') {
        return Promise.resolve({ data: SAMPLE_RINGKASAN, response: { status: 200 } });
      }
      return Promise.resolve({ data: SAMPLE_LIST, response: { status: 200 } });
    });

    renderWithApp(<KelolaSimpananPage />, USER_KETUA);
    expect(await screen.findByText('KUI-SHR-20261124-001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /transaksi baru/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ekspor/i })).toBeInTheDocument();
  });

  it('KelolaSimpananPage menampilkan EmptyState saat mutasi kosong', async () => {
    mockGet.mockImplementation((path: string) => {
      if (path === '/api/v1/simpanan/ringkasan/') {
        return Promise.resolve({ data: SAMPLE_RINGKASAN, response: { status: 200 } });
      }
      return Promise.resolve({
        data: { count: 0, next: null, previous: null, results: [] },
        response: { status: 200 },
      });
    });

    renderWithApp(<KelolaSimpananPage />, USER_BENDAHARA);
    expect(await screen.findByText(/belum ada riwayat mutasi simpanan/i)).toBeInTheDocument();
  });

  it('FormTransaksiSimpananDialog memvalidasi form, mengirim string desimal via CurrencyInput, memetakan galat server, dan menolak klik ganda', async () => {
    const onClose = vi.fn();
    mockGet.mockResolvedValue({
      data: {
        anggota_id: 1,
        anggota_no: 'KKP-2026-001',
        anggota_nama: 'Anggota Dummy Satu',
        anggota_status: 'AKTIF',
        anggota_status_label: 'Aktif',
        rincian_saldo: SAMPLE_JENIS_SIMPANAN.map((js) => ({ ...js, saldo: '350000.00' })),
        total_terkunci: '1050000.00',
        total_sukarela: '700000.00',
        total_keseluruhan: '1750000.00',
      },
      response: { status: 200 },
    });

    renderWithApp(
      <FormTransaksiSimpananDialog
        open
        onClose={onClose}
        daftarAnggota={SAMPLE_ANGGOTA_AKTIF}
        daftarJenisSimpanan={SAMPLE_JENIS_SIMPANAN}
      />,
      USER_BENDAHARA,
    );

    const form = document.querySelector('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);

    expect(await screen.findByText(/anggota wajib dipilih/i)).toBeInTheDocument();
    expect(screen.getByText(/jenis simpanan wajib dipilih/i)).toBeInTheDocument();
    expect(screen.getByText(/jumlah nominal wajib diisi/i)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();

    // Isi form valid: Anggota #1, SHR (sukarela), SETOR, nominal 250000,50 -> terkirim "250000.50"
    fireEvent.change(screen.getByLabelText(/^anggota/i), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText(/jenis simpanan/i), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText(/^jumlah/i), { target: { value: '250000,50' } });

    // Simulasikan galat server dari backend terlebih dahulu (dipetakan ke field nominal)
    mockPost.mockResolvedValueOnce({
      data: null,
      error: {
        kode: 'VALIDASI_GAGAL',
        pesan: 'Data yang dikirimkan tidak valid.',
        detail: { nominal: ['Nominal penarikan melebihi saldo simpanan yang tersedia.'] },
      },
      response: { status: 400 },
    });

    fireEvent.submit(form!);
    expect(
      await screen.findByText(/nominal penarikan melebihi saldo simpanan yang tersedia/i),
    ).toBeInTheDocument();

    // Uji klik ganda cepat saat submit kedua sedang tertunda (Skenario Uji #5)
    let resolvePost!: (val: unknown) => void;
    mockPost.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        }),
    );

    fireEvent.submit(form!);
    fireEvent.submit(form!);

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    const panggilanKedua = mockPost.mock.calls[1] as [string, { body: Record<string, unknown> }];
    expect(panggilanKedua[0]).toBe('/api/v1/simpanan/');
    expect(panggilanKedua[1].body.nominal).toBe('250000.50');
    expect(typeof panggilanKedua[1].body.idempotency_key).toBe('string');

    resolvePost({ data: SAMPLE_LIST.results[0], response: { status: 201 } });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('SimpananSayaPage menampilkan 5 kartu skema simpanan dan ringkasan terkunci vs sukarela untuk Anggota', async () => {
    mockGet.mockImplementation((path: string) => {
      if (path === '/api/v1/simpanan/saya/ringkasan/') {
        return Promise.resolve({
          data: {
            anggota_id: 1,
            anggota_no: 'KKP-2026-001',
            anggota_nama: 'Anggota Dummy Satu',
            anggota_status: 'AKTIF',
            anggota_status_label: 'Aktif',
            rincian_saldo: SAMPLE_JENIS_SIMPANAN.map((js, idx) => ({
              ...js,
              saldo: idx === 0 ? '350000.00' : '150000.00',
            })),
            total_terkunci: '650000.00',
            total_sukarela: '300000.00',
            total_keseluruhan: '950000.00',
            daftar_jenis_simpanan: SAMPLE_JENIS_SIMPANAN,
          },
          response: { status: 200 },
        });
      }
      return Promise.resolve({ data: SAMPLE_LIST, response: { status: 200 } });
    });

    renderWithApp(<SimpananSayaPage />, USER_ANGGOTA, '/simpanan-saya');

    expect(await screen.findByText(/Total: Rp 950\.000/)).toBeInTheDocument();
    expect(screen.getByText('Simpanan Saya')).toBeInTheDocument();
    expect(screen.getByText('Rp 650.000')).toBeInTheDocument();
    expect(screen.getByText('Rp 300.000')).toBeInTheDocument();
    expect(await screen.findByText('KUI-SHR-20261124-001')).toBeInTheDocument();
  });

  it('RoleRoute menolak Anggota pada /simpanan dan menolak Bendahara pada /simpanan-saya', () => {
    const { unmount } = renderWithApp(
      <Routes>
        <Route element={<RoleRoute allowedRoles={['BENDAHARA', 'KETUA']} />}>
          <Route path="/simpanan" element={<div>Halaman Kelola Simpanan</div>} />
        </Route>
        <Route path="/403" element={<div>Akses Ditolak 403</div>} />
      </Routes>,
      USER_ANGGOTA,
      '/simpanan',
    );
    expect(screen.getByText('Akses Ditolak 403')).toBeInTheDocument();
    unmount();

    renderWithApp(
      <Routes>
        <Route element={<RoleRoute allowedRoles={['ANGGOTA']} />}>
          <Route path="/simpanan-saya" element={<div>Halaman Simpanan Saya</div>} />
        </Route>
        <Route path="/403" element={<div>Akses Ditolak 403</div>} />
      </Routes>,
      USER_BENDAHARA,
      '/simpanan-saya',
    );
    expect(screen.getByText('Akses Ditolak 403')).toBeInTheDocument();
  });
});
