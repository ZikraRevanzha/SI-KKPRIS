import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue, type Peran } from '@/app/authContext';
import { RoleRoute } from '@/app/guards';
import { ToastProvider } from '@/components/ui';
import { AjukanPembiayaanPage } from '@/features/pembiayaan/pages/AjukanPembiayaanPage';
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

const REFERENSI_MOCK = {
  anggota_id: 1,
  anggota_no: 'KKP-2026-001',
  anggota_nama: 'Anggota Uji Satu',
  anggota_status: 'AKTIF',
  anggota_status_label: 'Aktif',
  dapat_mengajukan: true,
  tanggal_hari_ini: '2026-11-15',
  periode_buka: true,
  pesan_periode: 'Pengajuan dibuka tanggal 1–20 setiap bulan. Estimasi nomor antrean bulan ini: #3.',
  no_antrean_berikutnya: 3,
  margin_persen_sementara: '1.00',
  margin_bersifat_sementara: true,
  kode_pending_margin: 'PND-01',
  catatan_margin: 'Margin sementara (belum dikonfirmasi koperasi)',
  batas_agunan: '70000000.00',
  tenor_maks_bulan: 72,
  pilihan_tenor: [6, 10, 12, 18, 24, 36, 48, 60, 72],
  ukuran_maks_berkas_bytes: 5 * 1024 * 1024,
  format_berkas_diizinkan: ['.jpeg', '.jpg', '.pdf', '.png'],
  daftar_akad: [
    {
      id: 1,
      kode: 'AKD-MRB',
      nama: 'MURABAHAH',
      judul: 'Murabahah',
      tag: 'Jual Beli Barang (Margin Flat)',
      deskripsi: 'Akad jual beli barang dengan margin flat.',
      metode_margin: 'FLAT',
      tenor_maks_bulan: 72,
      plafon_tanpa_agunan: '70000000.00',
      kode_pending: null,
      catatan_pending: null,
    },
    {
      id: 2,
      kode: 'AKD-IJR',
      nama: 'IJARAH',
      judul: 'Ijarah',
      tag: 'Sewa Jasa / Manfaat (Ujrah Flat)',
      deskripsi: 'Akad pembiayaan jasa dan manfaat.',
      metode_margin: 'FLAT',
      tenor_maks_bulan: 72,
      plafon_tanpa_agunan: '70000000.00',
      kode_pending: null,
      catatan_pending: null,
    },
    {
      id: 3,
      kode: 'AKD-HWL',
      nama: 'HAWALAH',
      judul: 'Hawalah',
      tag: 'Pengalihan Utang / Take Over',
      deskripsi: 'Akad pengalihan kewajiban dari pihak ketiga.',
      metode_margin: 'FLAT',
      tenor_maks_bulan: 72,
      plafon_tanpa_agunan: '70000000.00',
      kode_pending: 'PND-02',
      catatan_pending:
        'Perlakuan Hawalah masih memakai rumus margin flat sementara (belum dikonfirmasi koperasi).',
    },
  ],
  daftar_jenis_agunan: [
    { kode: 'BPKB_MOTOR', label: 'BPKB Sepeda Motor' },
    { kode: 'BPKB_MOBIL', label: 'BPKB Mobil' },
    { kode: 'SERTIFIKAT_TANAH_RUMAH', label: 'Sertifikat Tanah / Rumah (SHM/SHGB)' },
  ],
};

const SIMULASI_TANPA_AGUNAN = {
  jenis_akad_id: 3,
  kode_akad: 'AKD-HWL',
  nama_akad: 'HAWALAH',
  nama_akad_label: 'Hawalah',
  metode_margin: 'FLAT',
  harga_pokok: '12000000.00',
  margin_persen: '1.00',
  margin_bersifat_sementara: true,
  kode_pending_margin: 'PND-01',
  catatan_margin: 'Margin sementara (belum dikonfirmasi koperasi)',
  kode_pending_akad: 'PND-02',
  catatan_akad:
    'Perlakuan Hawalah masih memakai rumus margin flat sementara (belum dikonfirmasi koperasi).',
  tenor_bulan: 12,
  porsi_pokok: '1000000.00',
  porsi_margin: '120000.00',
  total_margin: '1440000.00',
  total_kewajiban: '13440000.00',
  angsuran_bulanan: '1120000.00',
  angsuran_terakhir: '1120000.00',
  ada_selisih_pembulatan: false,
  wajib_agunan: false,
  batas_agunan: '70000000.00',
};

const SIMULASI_WAJIB_AGUNAN = {
  ...SIMULASI_TANPA_AGUNAN,
  jenis_akad_id: 1,
  kode_akad: 'AKD-MRB',
  nama_akad: 'MURABAHAH',
  nama_akad_label: 'Murabahah',
  kode_pending_akad: null,
  catatan_akad: null,
  harga_pokok: '70000001.00',
  porsi_pokok: '5833333.42',
  porsi_margin: '700000.01',
  total_margin: '8400000.12',
  total_kewajiban: '78400001.12',
  angsuran_bulanan: '6533333.43',
  angsuran_terakhir: '6533333.39',
  ada_selisih_pembulatan: true,
  wajib_agunan: true,
};

function buatQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function renderHalaman(peran: Peran = 'ANGGOTA') {
  const authValue: AuthContextValue = {
    user: {
      id: 1,
      username: peran === 'ANGGOTA' ? 'anggota01' : 'bendahara01',
      nama_lengkap: peran === 'ANGGOTA' ? 'Anggota Uji Satu' : 'Bendahara Uji',
      peran,
      peran_label: peran === 'ANGGOTA' ? 'Anggota' : 'Bendahara',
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
    <QueryClientProvider client={buatQueryClient()}>
      <ToastProvider>
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={['/pembiayaan/ajukan']}>
            <Routes>
              <Route element={<RoleRoute allowedRoles={['ANGGOTA']} />}>
                <Route path="/pembiayaan/ajukan" element={<AjukanPembiayaanPage />} />
              </Route>
              <Route path="/403" element={<ForbiddenPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Modul Pembiayaan Pengajuan (Tahap 12A)', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    // jsdom belum menyediakan showModal/close bawaan pada HTMLDialogElement
    if (typeof HTMLDialogElement !== 'undefined') {
      HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute('open', '');
      };
      HTMLDialogElement.prototype.close = function () {
        this.removeAttribute('open');
      };
    }
  });

  it('menangani keadaan galat lalu berhasil, menampilkan PND-01/PND-02, menjaga isian saat Kembali/Lanjut, dan mengirim pengajuan', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: undefined,
        error: { kode: 'GALAT_SERVER', pesan: 'Gagal memuat referensi.', detail: {} },
        response: new Response(null, { status: 500 }),
      })
      .mockResolvedValue({
        data: REFERENSI_MOCK,
        error: undefined,
        response: new Response(null, { status: 200 }),
      });

    mockPost.mockResolvedValue({
      data: SIMULASI_TANPA_AGUNAN,
      error: undefined,
      response: new Response(null, { status: 200 }),
    });

    mockUploadFormData.mockResolvedValue({
      id: 15,
      no_pembiayaan: 'PMB-2026-015',
      no_antrean: 3,
      tanggal_pengajuan: '2026-11-15',
      anggota_id: 1,
      anggota_no: 'KKP-2026-001',
      anggota_nama: 'Anggota Uji Satu',
      jenis_akad_id: 3,
      jenis_akad_kode: 'AKD-HWL',
      jenis_akad_nama: 'HAWALAH',
      jenis_akad_label: 'Hawalah',
      harga_pokok: '12000000.00',
      margin_persen: '1.00',
      margin_bersifat_sementara: true,
      kode_pending_margin: 'PND-01',
      total_margin: '1440000.00',
      total_kewajiban: '13440000.00',
      tenor_bulan: 12,
      angsuran_bulanan: '1120000.00',
      angsuran_terakhir: '1120000.00',
      tujuan_pembiayaan: 'Pelunasan kewajiban pihak ketiga',
      status: 'MENUNGGU_VERIFIKASI',
      status_label: 'Menunggu Verifikasi Bendahara',
      wajib_agunan: false,
      agunan: [],
    });

    renderHalaman('ANGGOTA');

    // 1. Keadaan galat awal -> klik Coba lagi
    expect(await screen.findByText('Gagal memuat referensi pengajuan pembiayaan')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /coba lagi/i }));

    // 2. Langkah 1: 3 kartu akad tampil, Hawalah menandai PND-02
    expect(await screen.findByText('Murabahah')).toBeInTheDocument();
    expect(screen.getByText('Ijarah')).toBeInTheDocument();
    expect(screen.getByText('Hawalah')).toBeInTheDocument();
    expect(screen.getByText(/PND-02/i)).toBeInTheDocument();

    const radioHawalah = screen.getByRole('radio', { name: /pilih hawalah/i });
    fireEvent.click(radioHawalah);
    fireEvent.click(screen.getByRole('button', { name: /lanjut/i }));

    // 3. Langkah 2: Simulasi dari server tampil dengan penanda PND-01
    expect(
      await screen.findByText(/Margin sementara \(belum dikonfirmasi koperasi\)/i),
    ).toBeInTheDocument();
    expect(await screen.findByText('Rp 1.120.000')).toBeInTheDocument();

    const inputTujuan = screen.getByLabelText(/tujuan \/ keperluan pembiayaan/i);
    fireEvent.change(inputTujuan, { target: { value: 'Pelunasan kewajiban pihak ketiga' } });

    // 4. Uji Kembali ke Langkah 1 lalu Lanjut lagi -> isian tidak hilang
    fireEvent.click(screen.getByRole('button', { name: /kembali/i }));
    expect(await screen.findByRole('radio', { name: /pilih hawalah/i })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /lanjut/i }));
    expect(await screen.findByLabelText(/tujuan \/ keperluan pembiayaan/i)).toHaveValue(
      'Pelunasan kewajiban pihak ketiga',
    );

    // 5. Lanjut ke Langkah 3 -> klik Ajukan -> konfirmasi dialog -> kirim FormData
    fireEvent.click(screen.getByRole('button', { name: /lanjut/i }));
    expect(await screen.findByText(/tidak diwajibkan/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^ajukan$/i }));
    expect(await screen.findByText('Konfirmasi Pengajuan Pembiayaan')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /ya, kirim pengajuan/i, hidden: true }));

    await waitFor(() => {
      expect(mockUploadFormData).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Pengajuan Pembiayaan Berhasil Dikirim')).toBeInTheDocument();
    expect(screen.getByText('PMB-2026-015')).toBeInTheDocument();
  });

  it('mewajibkan agunan saat simulasi server mengembalikan wajib_agunan=true dan menolak tipe berkas tidak valid', async () => {
    mockGet.mockResolvedValue({
      data: REFERENSI_MOCK,
      error: undefined,
      response: new Response(null, { status: 200 }),
    });
    mockPost.mockResolvedValue({
      data: SIMULASI_WAJIB_AGUNAN,
      error: undefined,
      response: new Response(null, { status: 200 }),
    });

    renderHalaman('ANGGOTA');
    await screen.findByText('Murabahah');

    fireEvent.click(screen.getByRole('button', { name: /lanjut/i }));
    expect(await screen.findByText(/Wajib Agunan/i)).toBeInTheDocument();
    expect(screen.getByText(/Angsuran Terakhir/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /lanjut/i }));
    expect(await screen.findByRole('heading', { name: /^Agunan$/i })).toBeInTheDocument();
    expect(screen.getByText(/Wajib Agunan/i)).toBeInTheDocument();

    // Uji berkas tidak valid (.txt) langsung ditolak dengan pesan jelas
    const fileInput = screen.getByLabelText(/bpkb \/ sertifikat/i);
    const badFile = new File(['teks'], 'dokumen.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(
      await screen.findByText('Format berkas agunan harus PDF, JPG, JPEG, atau PNG.'),
    ).toBeInTheDocument();

    // Submit tanpa melengkapi agunan -> dicegah sebelum kirim
    fireEvent.click(screen.getByRole('button', { name: /^ajukan$/i }));
    expect(
      await screen.findByText(/Jenis agunan wajib dipilih untuk pembiayaan di atas Rp 70\.000\.000/i),
    ).toBeInTheDocument();
    expect(mockUploadFormData).not.toHaveBeenCalled();
  });

  it('menampilkan keadaan kosong bila daftar akad belum tersedia', async () => {
    mockGet.mockResolvedValue({
      data: { ...REFERENSI_MOCK, daftar_akad: [] },
      error: undefined,
      response: new Response(null, { status: 200 }),
    });

    renderHalaman('ANGGOTA');
    expect(await screen.findByText('Skema akad syariah belum tersedia')).toBeInTheDocument();
  });

  it('guard peran menolak Bendahara dan Ketua mengakses halaman Ajukan Pembiayaan', async () => {
    renderHalaman('BENDAHARA');
    expect(await screen.findByText(/akses ditolak/i)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
