import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue, type Peran } from '@/app/authContext';
import { RoleRoute } from '@/app/guards';
import { ToastProvider } from '@/components/ui';
import { DaftarPembiayaanPage } from '@/features/pembiayaan/pages/DaftarPembiayaanPage';
import { DetailPembiayaanPage } from '@/features/pembiayaan/pages/DetailPembiayaanPage';
import { PembiayaanSayaPage } from '@/features/pembiayaan/pages/PembiayaanSayaPage';
import { PersetujuanKasPage } from '@/features/pembiayaan/pages/PersetujuanKasPage';
import { ForbiddenPage } from '@/features/system/pages/ForbiddenPage';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockUploadFormData = vi.fn();
const mockDownloadFile = vi.fn();

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client');
  return {
    ...actual,
    apiClient: {
      GET: (...args: unknown[]) => mockGet(...args),
      POST: (...args: unknown[]) => mockPost(...args),
    },
    uploadFormData: (...args: unknown[]) => mockUploadFormData(...args),
    downloadFile: (...args: unknown[]) => mockDownloadFile(...args),
  };
});

const RINGKASAN_DAFTAR_MOCK = {
  total_pembiayaan: '22000000.00',
  jumlah_kontrak_total: 2,
  jumlah_pembiayaan_aktif: 1,
  nominal_pembiayaan_aktif: '12000000.00',
  total_angsuran_masuk: '1120000.00',
  jumlah_cicilan_masuk: 1,
  sisa_pembiayaan: '12320000.00',
  menunggu_tindakan_count: 1,
  tanggal_hari_ini: '2026-11-15',
  periode_buka: true,
};

const ITEM_LIST_MOCK = {
  id: 101,
  no_pembiayaan: 'PMB-2026-701',
  no_antrean: 1,
  tanggal_pengajuan: '2026-11-10',
  tanggal_cair: null,
  anggota_id: 1,
  anggota_no: 'KKP-2026-001',
  anggota_nama: 'Anggota Uji Satu',
  jenis_akad_id: 1,
  jenis_akad_kode: 'AKD-MRB',
  jenis_akad_nama: 'MURABAHAH',
  jenis_akad_label: 'Murabahah',
  harga_pokok: '10000000.00',
  margin_persen: '1.00',
  porsi_margin_bulanan: '100000.00',
  total_margin: '700000.00',
  total_kewajiban: '10700000.00',
  tenor_bulan: 7,
  angsuran_bulanan: '1528571.43',
  angsuran_terakhir: '1528571.42',
  tujuan_pembiayaan: 'Pengadaan Laptop Kerja Guru',
  status: 'MENUNGGU_PERSETUJUAN_KETUA',
  status_label: 'Menunggu Persetujuan Ketua',
  lunas_count: 0,
  persen_progress: 0,
  sisa_kewajiban: '10700000.00',
  wajib_agunan: false,
  ada_agunan: false,
  verifikasi_bendahara: {
    id: 11,
    level_persetujuan: 1,
    keputusan: 'DISETUJUI',
    keputusan_label: 'Disetujui',
    catatan: 'Dokumen lengkap.',
    pejabat_id: 2,
    pejabat_nama: 'Bendahara Uji',
    waktu_keputusan: '2026-11-11T09:00:00',
  },
  persetujuan_ketua: null,
};

const DETAIL_DISETUJUI_KETUA_MOCK = {
  id: 101,
  no_pembiayaan: 'PMB-2026-701',
  no_antrean: 1,
  tanggal_pengajuan: '2026-11-10',
  tanggal_cair: null,
  anggota_id: 1,
  anggota_no: 'KKP-2026-001',
  anggota_nama: 'Anggota Uji Satu',
  jenis_akad_id: 1,
  jenis_akad_kode: 'AKD-MRB',
  jenis_akad_nama: 'MURABAHAH',
  jenis_akad_label: 'Murabahah',
  metode_margin: 'FLAT',
  harga_pokok: '10000000.00',
  margin_persen: '1.00',
  margin_bersifat_sementara: true,
  kode_pending_margin: 'PND-01',
  catatan_margin: 'Margin sementara (belum dikonfirmasi koperasi)',
  kode_pending_akad: null,
  catatan_akad: null,
  porsi_pokok: '1428571.43',
  porsi_margin: '100000.00',
  total_margin: '700000.00',
  total_kewajiban: '10700000.00',
  tenor_bulan: 7,
  angsuran_bulanan: '1528571.43',
  angsuran_terakhir: '1528571.42',
  ada_selisih_pembulatan: true,
  tujuan_pembiayaan: 'Pengadaan Laptop Kerja Guru',
  status: 'DISETUJUI_KETUA',
  status_label: 'Disetujui Ketua (Siap Cair)',
  wajib_agunan: false,
  lunas_count: 0,
  persen_progress: 0,
  sisa_kewajiban: '10700000.00',
  step_diajukan_selesai: true,
  step_ketua_selesai: true,
  step_realisasi_selesai: false,
  agunan: [],
  verifikasi_bendahara: ITEM_LIST_MOCK.verifikasi_bendahara,
  persetujuan_ketua: {
    id: 12,
    level_persetujuan: 2,
    keputusan: 'DISETUJUI',
    keputusan_label: 'Disetujui',
    catatan: 'Disetujui Ketua Koperasi.',
    pejabat_id: 1,
    pejabat_nama: 'Ketua Uji',
    waktu_keputusan: '2026-11-12T10:00:00',
  },
  realisasi: null,
  jadwal_sudah_terbit: false,
  kode_pending_jadwal: 'PND-07',
  catatan_jadwal:
    'Pratinjau jadwal memakai tanggal 24 bulan berikutnya sebagai aturan sementara (belum dikonfirmasi koperasi).',
  total_pokok_jadwal: '10000000.00',
  total_margin_jadwal: '700000.00',
  total_angsuran_jadwal: '10700000.00',
  jadwal_angsuran: [
    {
      id: null,
      angsuran_ke: 1,
      jatuh_tempo: '2026-12-24',
      porsi_pokok: '1428571.43',
      porsi_margin: '100000.00',
      jumlah_angsuran: '1528571.43',
      status_bayar: 'PRATINJAU',
      status_bayar_label: 'Pratinjau (Menunggu Cair)',
    },
    {
      id: null,
      angsuran_ke: 7,
      jatuh_tempo: '2027-06-24',
      porsi_pokok: '1428571.42',
      porsi_margin: '100000.00',
      jumlah_angsuran: '1528571.42',
      status_bayar: 'PRATINJAU',
      status_bayar_label: 'Pratinjau (Menunggu Cair)',
    },
  ],
};

function renderRute(peran: Peran, initialPath: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  const authValue: AuthContextValue = {
    user: {
      id: 1,
      username: peran.toLowerCase(),
      nama_lengkap: `Pengguna ${peran}`,
      peran,
      peran_label: peran,
      is_aktif: true,
      anggota:
        peran === 'ANGGOTA'
          ? {
              id: 1,
              no_anggota: 'KKP-2026-001',
              nama: 'Anggota Uji Satu',
              status: 'AKTIF',
              status_kepegawaian: 'PNS',
            }
          : null,
    },
    isAuthenticated: true,
    isInitializing: false,
    login: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
              <Route element={<RoleRoute allowedRoles={['BENDAHARA', 'KETUA']} />}>
                <Route path="/pembiayaan" element={<DaftarPembiayaanPage />} />
              </Route>
              <Route element={<RoleRoute allowedRoles={['KETUA']} />}>
                <Route path="/persetujuan-kas" element={<PersetujuanKasPage />} />
              </Route>
              <Route element={<RoleRoute allowedRoles={['ANGGOTA']} />}>
                <Route path="/pembiayaan-saya" element={<PembiayaanSayaPage />} />
              </Route>
              <Route path="/pembiayaan/:pembiayaanId" element={<DetailPembiayaanPage />} />
              <Route path="/403" element={<ForbiddenPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Modul Pembiayaan Persetujuan & Realisasi (Tahap 12B)', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    if (typeof HTMLDialogElement !== 'undefined') {
      HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
      };
      HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
      };
    }
  });

  it('halaman Daftar Pembiayaan menampilkan keadaan memuat, data, dan kosong setelah filter', async () => {
    mockGet.mockImplementation(async (path: string, opts?: { params?: { query?: { q?: string } } }) => {
      if (path === '/api/v1/pembiayaan/ringkasan/') {
        return {
          data: RINGKASAN_DAFTAR_MOCK,
          error: undefined,
          response: new Response(null, { status: 200 }),
        };
      }
      if (path === '/api/v1/pembiayaan/') {
        const q = opts?.params?.query?.q;
        if (q === 'TIDAK_ADA') {
          return {
            data: { count: 0, next: null, previous: null, results: [] },
            error: undefined,
            response: new Response(null, { status: 200 }),
          };
        }
        return {
          data: { count: 1, next: null, previous: null, results: [ITEM_LIST_MOCK] },
          error: undefined,
          response: new Response(null, { status: 200 }),
        };
      }
      return { data: undefined, error: { pesan: 'Not mocked' }, response: new Response(null, { status: 404 }) };
    });

    renderRute('BENDAHARA', '/pembiayaan');

    // Keadaan memuat awal
    expect(screen.getByLabelText('Memuat daftar pembiayaan')).toBeInTheDocument();

    // Keadaan berhasil (4 kartu + baris + nomor antrean)
    expect(await screen.findByText('Rp 22.000.000')).toBeInTheDocument();
    expect(await screen.findByText('Anggota Uji Satu')).toBeInTheDocument();
    expect(screen.getByText(/PMB-2026-701 · Antrean #1/i)).toBeInTheDocument();

    // Saring -> keadaan kosong
    fireEvent.change(screen.getByLabelText(/^cari$/i), { target: { value: 'TIDAK_ADA' } });
    fireEvent.click(screen.getByRole('button', { name: /filter/i }));
    expect(await screen.findByText('Tidak ada pembiayaan yang cocok')).toBeInTheDocument();
  });

  it('Ketua dapat menyetujui pengeluaran kas melalui modal Konfirmasi Persetujuan (Two-Man Rule)', async () => {
    mockGet.mockImplementation(async (path: string) => {
      if (path === '/api/v1/pembiayaan/persetujuan-kas/ringkasan/') {
        return {
          data: {
            total_pengajuan_count: 1,
            total_pengajuan_nominal: '10000000.00',
            menunggu_count: 1,
            menunggu_nominal: '10000000.00',
            disetujui_count: 0,
            disetujui_nominal: '0.00',
          },
          error: undefined,
          response: new Response(null, { status: 200 }),
        };
      }
      if (path === '/api/v1/pembiayaan/persetujuan-kas/') {
        return {
          data: { count: 1, next: null, previous: null, results: [ITEM_LIST_MOCK] },
          error: undefined,
          response: new Response(null, { status: 200 }),
        };
      }
      return { data: undefined, error: { pesan: 'Not mocked' }, response: new Response(null, { status: 404 }) };
    });

    mockPost.mockResolvedValue({
      data: DETAIL_DISETUJUI_KETUA_MOCK,
      error: undefined,
      response: new Response(null, { status: 200 }),
    });

    renderRute('KETUA', '/persetujuan-kas');

    expect(await screen.findByText('Pengadaan Laptop Kerja Guru')).toBeInTheDocument();

    // Klik tombol Setujui pada tabel -> membuka modal Konfirmasi Persetujuan (Bendahara - Ketua)
    fireEvent.click(screen.getByRole('button', { name: /^setujui$/i }));
    expect(await screen.findByText('Konfirmasi Persetujuan')).toBeInTheDocument();
    expect(screen.getByLabelText('Alur otorisasi Two-Man Rule')).toBeInTheDocument();

    const textarea = screen.getByLabelText(/catatan ketua/i, { selector: 'textarea' });
    fireEvent.change(textarea, { target: { value: 'Disetujui Ketua untuk segera dicairkan.' } });

    const tombolSetujuiDialog = screen.getAllByRole('button', { name: /^setujui$/i, hidden: true }).at(-1);
    expect(tombolSetujuiDialog).toBeDefined();
    fireEvent.click(tombolSetujuiDialog!);

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        '/api/v1/pembiayaan/{pembiayaan_id}/persetujuan-kas/',
        expect.objectContaining({
          params: { path: { pembiayaan_id: 101 } },
          body: {
            keputusan: 'DISETUJUI',
            catatan: 'Disetujui Ketua untuk segera dicairkan.',
          },
        }),
      );
    });
  });

  it('Bendahara dapat mencatat realisasi pencairan dengan validasi & ConfirmDialog pada Detail Pembiayaan', async () => {
    mockGet.mockResolvedValue({
      data: DETAIL_DISETUJUI_KETUA_MOCK,
      error: undefined,
      response: new Response(null, { status: 200 }),
    });
    mockUploadFormData.mockResolvedValue({
      ...DETAIL_DISETUJUI_KETUA_MOCK,
      status: 'AKTIF',
      status_label: 'Aktif Berjalan',
      step_realisasi_selesai: true,
      jadwal_sudah_terbit: true,
    });

    renderRute('BENDAHARA', '/pembiayaan/101');

    // Detail, catatan off-system, dan jadwal angsuran tampil
    expect(
      await screen.findByText(
        'Pencairan fisik dana dilakukan di luar sistem; sistem hanya mencatat konfirmasi.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Rp 1.528.571,42')).toBeInTheDocument();

    // Buka dialog Catat Realisasi Pencairan
    fireEvent.click(screen.getByRole('button', { name: /catat realisasi pencairan/i }));
    expect(await screen.findByLabelText(/no\. referensi bank/i)).toBeInTheDocument();

    // Uji validasi berkas bukti salah (.txt)
    const inputBerkas = screen.getByLabelText(/unggah bukti transfer/i);
    const badFile = new File(['abc'], 'bukti.txt', { type: 'text/plain' });
    fireEvent.change(inputBerkas, { target: { files: [badFile] } });
    expect(
      await screen.findByText('Format bukti pencairan harus PDF, JPG, JPEG, atau PNG.'),
    ).toBeInTheDocument();

    // Ganti dengan PDF valid & isi referensi bank
    const pdfFile = new File(['%PDF-1.4'], 'bukti_transfer.pdf', { type: 'application/pdf' });
    fireEvent.change(inputBerkas, { target: { files: [pdfFile] } });
    fireEvent.change(screen.getByLabelText(/no\. referensi bank/i), {
      target: { value: 'BNI-SOLOK-701' },
    });

    fireEvent.click(screen.getByRole('button', { name: /lanjut konfirmasi/i, hidden: true }));
    expect(await screen.findByText('Konfirmasi Realisasi Pencairan')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /ya, catat realisasi/i, hidden: true }));

    await waitFor(() => {
      expect(mockUploadFormData).toHaveBeenCalledTimes(1);
    });
    expect(mockUploadFormData.mock.calls[0]?.[0]).toBe('/api/v1/pembiayaan/101/realisasi/');
  });

  it('guard peran menolak Bendahara mengakses Persetujuan Kas dan Anggota mengakses Daftar Pembiayaan', async () => {
    renderRute('BENDAHARA', '/persetujuan-kas');
    expect(await screen.findByText(/akses ditolak/i)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();

    cleanup();
    renderRute('ANGGOTA', '/pembiayaan');
    expect(await screen.findByText(/akses ditolak/i)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
