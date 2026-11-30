import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue, type Peran } from '@/app/authContext';
import { RoleRoute } from '@/app/guards';
import { ToastProvider } from '@/components/ui';
import { KelolaAngsuranPage } from '@/features/angsuran/pages/KelolaAngsuranPage';
import { NotifikasiTagihanPage } from '@/features/angsuran/pages/NotifikasiTagihanPage';
import { RekapPotongGajiPage } from '@/features/angsuran/pages/RekapPotongGajiPage';
import { ForbiddenPage } from '@/features/system/pages/ForbiddenPage';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDownloadFile = vi.fn();

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client');
  return {
    ...actual,
    apiClient: {
      GET: (...args: unknown[]) => mockGet(...args),
      POST: (...args: unknown[]) => mockPost(...args),
      PATCH: (...args: unknown[]) => mockPatch(...args),
    },
    downloadFile: (...args: unknown[]) => mockDownloadFile(...args),
  };
});

const ANGSURAN_RINGKASAN_MOCK = {
  total_pembiayaan: '10200000.00',
  terbayar_nominal: '5100000.00',
  sisa_nominal: '5100000.00',
  lunas_count: 1,
  belum_count: 1,
  pembiayaan_terpilih: {
    id: 11,
    no_pembiayaan: 'PMB-2026-901',
    anggota_id: 1,
    anggota_no: 'KKP-2026-001',
    anggota_nama: 'Anggota Uji Satu',
    jenis_akad_nama: 'MURABAHAH',
    jenis_akad_label: 'Murabahah (Jual Beli)',
    status: 'AKTIF',
    total_kewajiban: '10200000.00',
  },
  daftar_anggota_pembiayaan: [
    { id: 1, no_anggota: 'KKP-2026-001', nama: 'Anggota Uji Satu' },
  ],
  daftar_pembiayaan_opsi: [
    {
      id: 11,
      no_pembiayaan: 'PMB-2026-901',
      anggota_id: 1,
      anggota_no: 'KKP-2026-001',
      anggota_nama: 'Anggota Uji Satu',
      jenis_akad_nama: 'MURABAHAH',
      jenis_akad_label: 'Murabahah (Jual Beli)',
      status: 'AKTIF',
      total_kewajiban: '10200000.00',
    },
  ],
  daftar_akad_opsi: [
    { value: 'MURABAHAH', label: 'Murabahah (Jual Beli)' },
    { value: 'IJARAH', label: 'Ijarah (Sewa Jasa)' },
  ],
  metode_bayar_opsi: [
    { value: 'TUNAI', label: 'Tunai' },
    { value: 'TRANSFER', label: 'Transfer Bank' },
    { value: 'POTONG_GAJI', label: 'Potong Gaji' },
  ],
  pnd_08_kode: 'PND-08',
  pnd_08_catatan: 'Aturan pelunasan dipercepat dan potongan margin (muqashah) belum dikonfirmasi.',
};

const JADWAL_LIST_MOCK = {
  count: 2,
  next: null,
  previous: null,
  results: [
    {
      id: 201,
      pembiayaan_id: 11,
      no_pembiayaan: 'PMB-2026-901',
      anggota_id: 1,
      anggota_no: 'KKP-2026-001',
      anggota_nama: 'Anggota Uji Satu',
      jenis_akad_nama: 'MURABAHAH',
      jenis_akad_label: 'Murabahah (Jual Beli)',
      angsuran_ke: 1,
      jatuh_tempo: '2026-11-24',
      porsi_pokok: '5000000.00',
      porsi_margin: '100000.00',
      jumlah_angsuran: '5100000.00',
      status_bayar: 'LUNAS',
      status_bayar_label: 'Lunas',
      tanggal_bayar: '2026-11-24',
      cara_bayar: 'TUNAI',
      cara_bayar_label: 'Tunai',
      bukti: {
        id: 501,
        no_kuitansi: 'KUI-ANG-11-01-090000',
        tanggal_bayar: '2026-11-24T09:00:00',
        nominal_bayar: '5100000.00',
        potongan_margin: '0.00',
        metode_bayar: 'TUNAI',
        metode_bayar_label: 'Tunai',
        nomor_referensi: 'TUNAI-01',
        bendahara_nama: 'Bendahara Uji',
      },
    },
    {
      id: 202,
      pembiayaan_id: 11,
      no_pembiayaan: 'PMB-2026-901',
      anggota_id: 1,
      anggota_no: 'KKP-2026-001',
      anggota_nama: 'Anggota Uji Satu',
      jenis_akad_nama: 'MURABAHAH',
      jenis_akad_label: 'Murabahah (Jual Beli)',
      angsuran_ke: 2,
      jatuh_tempo: '2026-12-24',
      porsi_pokok: '5000000.00',
      porsi_margin: '100000.00',
      jumlah_angsuran: '5100000.00',
      status_bayar: 'BELUM_LUNAS',
      status_bayar_label: 'Belum Lunas',
      tanggal_bayar: null,
      cara_bayar: null,
      cara_bayar_label: null,
      bukti: null,
    },
  ],
};

const REKAP_HEADER_MOCK = {
  id: 301,
  kode_rekap: 'RKP-202612',
  periode_bulan: '2026-12',
  label_periode: 'Desember 2026',
  tanggal_cut_off: '2026-12-24',
  total_simpanan_wajib: '150000.00',
  total_angsuran: '5100000.00',
  total_belanja_toko: '50000.00',
  total_tagihan: '5300000.00',
  jumlah_anggota: 1,
  status_rekap: 'DIKUNCI',
  status_rekap_label: 'Dikunci (Siap Potong Gaji)',
  tanggal_lunas_kolektif: null,
  nomor_referensi_transfer: null,
  bendahara_nama: 'Bendahara Uji',
};

const REKAP_RINGKASAN_MOCK = {
  periode_terpilih: '2026-12',
  label_periode_terpilih: 'Desember 2026',
  pilihan_periode: [
    { kode: '2026-12', label: 'Desember 2026 (2026-12)' },
    { kode: '2026-11', label: 'November 2026 (2026-11)' },
  ],
  rekap_aktif: REKAP_HEADER_MOCK,
  daftar_rekap: [REKAP_HEADER_MOCK],
};

const REKAP_RINCIAN_MOCK = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      id: 401,
      rekap_id: 301,
      anggota_id: 1,
      anggota_no: 'KKP-2026-001',
      anggota_nama: 'Anggota Uji Satu',
      jadwal_angsuran_id: 202,
      no_pembiayaan: 'PMB-2026-901',
      angsuran_ke: 2,
      nominal_simpanan_wajib: '150000.00',
      nominal_angsuran: '5100000.00',
      nominal_simpanan_sukarela: '50000.00',
      subtotal_potongan: '5300000.00',
      status_potongan: 'TERTAGIH',
      status_potongan_label: 'Tertagih',
    },
  ],
};

const NOTIF_PENERIMA_MOCK = {
  jumlah_penerima: 2,
  daftar_penerima: [
    {
      jadwal_id: 202,
      anggota_id: 1,
      anggota_no: 'KKP-2026-001',
      anggota_nama: 'Anggota Uji Satu',
      no_hp: '081200000001',
      email_tujuan: 'kkp-2026-001@smkn1solok.sch.id',
      pembiayaan_id: 11,
      no_pembiayaan: 'PMB-2026-901',
      jenis_akad_label: 'Murabahah (Jual Beli)',
      angsuran_ke: 2,
      jatuh_tempo: '2026-12-24',
      jumlah_angsuran: '5100000.00',
      sudah_dikirim: false,
      waktu_kirim_terakhir: null,
      kanal_terakhir: null,
    },
    {
      jadwal_id: 203,
      anggota_id: 2,
      anggota_no: 'KKP-2026-002',
      anggota_nama: 'Anggota Uji Dua',
      no_hp: '081200000002',
      email_tujuan: 'kkp-2026-002@smkn1solok.sch.id',
      pembiayaan_id: 12,
      no_pembiayaan: 'PMB-2026-902',
      jenis_akad_label: 'Ijarah (Sewa Jasa)',
      angsuran_ke: 1,
      jatuh_tempo: '2026-12-24',
      jumlah_angsuran: '1200000.00',
      sudah_dikirim: true,
      waktu_kirim_terakhir: '2026-12-10T08:00:00',
      kanal_terakhir: 'WHATSAPP',
    },
  ],
  kanal_opsi: [
    { value: 'WHATSAPP', label: 'WhatsApp' },
    { value: 'EMAIL', label: 'Email' },
  ],
  pilihan_jadwal: [
    'Setiap tanggal 10',
    'H-3 Sebelum Cut-off Tanggal 24',
    'Kirim Sekarang (Manual)',
  ],
  template_default: 'Assalamu alaikum {nama} ({no_pembiayaan}) tagihan ke-{angsuran_ke}: {nominal}',
  pnd_10_kode: 'PND-10',
  pnd_10_catatan: 'Kanal dan jadwal pengiriman pengingat tanggal 10 menunggu konfirmasi mitra (PND-10).',
};

const NOTIF_RIWAYAT_MOCK = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

function renderDenganPeran(
  peran: Peran,
  ui: React.ReactNode,
  initialEntries: string[] = ['/'],
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const ctx: AuthContextValue = {
    user: {
      id: 1,
      username: peran.toLowerCase(),
      nama_lengkap: `Pengguna ${peran}`,
      peran,
      peran_label: peran,
      is_aktif: true,
      anggota: null,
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
        <AuthContext.Provider value={ctx}>
          <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('Modul Angsuran, Rekap Potong Gaji & Notifikasi Tagihan (Tahap 13)', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockPatch.mockReset();
    mockDownloadFile.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('KelolaAngsuranPage menampilkan memuat -> data -> kosong, validasi, dan catat pembayaran via ConfirmDialog', async () => {
    let kosong = false;
    mockGet.mockImplementation(async (path: string) => {
      if (path === '/api/v1/angsuran/ringkasan/') {
        return { data: ANGSURAN_RINGKASAN_MOCK, response: new Response(null, { status: 200 }) };
      }
      if (path === '/api/v1/angsuran/jadwal/') {
        return {
          data: kosong ? { count: 0, next: null, previous: null, results: [] } : JADWAL_LIST_MOCK,
          response: new Response(null, { status: 200 }),
        };
      }
      return { data: null, response: new Response(null, { status: 404 }) };
    });

    mockPost.mockResolvedValue({
      data: {
        pembayaran: {
          id: 502,
          no_kuitansi: 'KUI-ANG-11-02-100000',
          tanggal_bayar: '2026-12-24T10:00:00',
          nominal_bayar: '5100000.00',
          potongan_margin: '0.00',
          metode_bayar: 'TUNAI',
          metode_bayar_label: 'Tunai',
          nomor_referensi: 'TUNAI-KASIR',
          bendahara_nama: 'Bendahara Uji',
        },
        jadwal_id: 202,
        angsuran_ke: 2,
        pembiayaan_id: 11,
        no_pembiayaan: 'PMB-2026-901',
        pembiayaan_status: 'LUNAS',
        anggota_id: 1,
        anggota_no: 'KKP-2026-001',
        anggota_nama: 'Anggota Uji Satu',
        jenis_akad_label: 'Murabahah (Jual Beli)',
        pnd_08_kode: 'PND-08',
        pnd_08_catatan: ANGSURAN_RINGKASAN_MOCK.pnd_08_catatan,
      },
      response: new Response(null, { status: 201 }),
    });

    const { container } = renderDenganPeran('BENDAHARA', <KelolaAngsuranPage />);

    // Keadaan memuat
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    // Keadaan data berhasil
    await screen.findByText('Bulan ke-2');
    expect(screen.getByText('Rp 10.200.000')).toBeInTheDocument();

    // Buka modal Catat Pembayaran
    fireEvent.click(screen.getByRole('button', { name: 'Catat Pembayaran' }));
    expect(await screen.findByText('Catat Pembayaran Angsuran')).toBeInTheDocument();
    expect(screen.getByText(/Catatan PND-08:/i)).toBeInTheDocument();

    // Kosongkan nominal -> verifikasi validasi Bahasa Indonesia
    fireEvent.change(screen.getByLabelText(/Nominal Bayar/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Pembayaran' }));
    expect(await screen.findByText('Nominal bayar wajib diisi.')).toBeInTheDocument();

    // Isi nominal valid dan submit -> muncul ConfirmDialog -> konfirmasi
    fireEvent.change(screen.getByLabelText(/Nominal Bayar/i), { target: { value: '5100000' } });
    fireEvent.change(screen.getByLabelText(/No. Referensi/i), { target: { value: 'TUNAI-KASIR' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Pembayaran' }));
    expect(await screen.findByText('Konfirmasi Pencatatan Pembayaran')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ya, Catat Lunas', hidden: true }));
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        '/api/v1/angsuran/jadwal/{jadwal_id}/bayar/',
        expect.objectContaining({
          params: { path: { jadwal_id: 202 } },
          body: expect.objectContaining({
            nominal_bayar: '5100000.00',
            nomor_referensi: 'TUNAI-KASIR',
          }),
        }),
      );
    });
    expect(await screen.findByText('Bukti Pembayaran Angsuran')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

    // Uji keadaan kosong saat filter berubah
    kosong = true;
    fireEvent.change(screen.getByLabelText('Akad'), { target: { value: 'IJARAH' } });
    expect(await screen.findByText('Belum ada jadwal angsuran')).toBeInTheDocument();
  });

  it('RekapPotongGajiPage menangani muat, ekspor Excel/PDF, ubah belanja toko, lunas kolektif, dan mode baca Ketua', async () => {
    let periodeKosong = false;
    mockGet.mockImplementation(async (path: string, opts?: { params?: { query?: { periode?: string } } }) => {
      if (path === '/api/v1/rekap-gaji/') {
        const periodeReq = opts?.params?.query?.periode;
        if (periodeKosong && periodeReq === '2026-11') {
          return {
            data: {
              ...REKAP_RINGKASAN_MOCK,
              periode_terpilih: '2026-11',
              label_periode_terpilih: 'November 2026',
              rekap_aktif: null,
            },
            response: new Response(null, { status: 200 }),
          };
        }
        return { data: REKAP_RINGKASAN_MOCK, response: new Response(null, { status: 200 }) };
      }
      if (path === '/api/v1/rekap-gaji/{rekap_id}/rincian/') {
        return { data: REKAP_RINCIAN_MOCK, response: new Response(null, { status: 200 }) };
      }
      return { data: null, response: new Response(null, { status: 404 }) };
    });

    mockPatch.mockResolvedValue({
      data: {
        detail: {
          ...REKAP_RINCIAN_MOCK.results[0],
          nominal_simpanan_sukarela: '85000.00',
          subtotal_potongan: '5335000.00',
        },
        rekap: {
          ...REKAP_HEADER_MOCK,
          total_belanja_toko: '85000.00',
          total_tagihan: '5335000.00',
        },
      },
      response: new Response(null, { status: 200 }),
    });

    mockPost.mockResolvedValue({
      data: {
        ...REKAP_HEADER_MOCK,
        status_rekap: 'LUNAS_KOLEKTIF',
        status_rekap_label: 'Lunas Kolektif',
        nomor_referensi_transfer: 'TRF-GAJI-RKP-202612',
      },
      response: new Response(null, { status: 200 }),
    });

    mockDownloadFile.mockResolvedValue(undefined);

    // 1. Render sebagai BENDAHARA
    const view = renderDenganPeran('BENDAHARA', <RekapPotongGajiPage />);
    expect(await screen.findByText('Anggota Uji Satu')).toBeInTheDocument();
    expect(screen.getAllByText('Rp 5.300.000').length).toBeGreaterThanOrEqual(1);

    // Ekspor Excel & PDF memakai downloadFile dengan ?format_file=
    fireEvent.click(screen.getByRole('button', { name: 'Ekspor Excel' }));
    await waitFor(() => {
      expect(mockDownloadFile).toHaveBeenCalledWith(
        '/api/v1/rekap-gaji/301/ekspor/?format_file=xlsx',
        'Rekap_Potong_Gaji_RKP-202612.xlsx',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Ekspor PDF' }));
    await waitFor(() => {
      expect(mockDownloadFile).toHaveBeenCalledWith(
        '/api/v1/rekap-gaji/301/ekspor/?format_file=pdf',
        'Rekap_Potong_Gaji_RKP-202612.pdf',
      );
    });

    // Ubah Belanja Toko
    fireEvent.click(screen.getByRole('button', { name: 'Ubah belanja toko Anggota Uji Satu' }));
    expect(await screen.findByText('Atur Potongan Belanja Toko / Sukarela')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Nominal Belanja Toko/i), {
      target: { value: '85000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => {
      expect(mockPatch).toHaveBeenCalledWith(
        '/api/v1/rekap-gaji/detail/{detail_id}/potongan-toko/',
        expect.objectContaining({
          params: { path: { detail_id: 401 } },
          body: { nominal_simpanan_sukarela: '85000.00' },
        }),
      );
    });

    // Konfirmasi Lunas Kolektif
    fireEvent.click(screen.getByRole('button', { name: 'Konfirmasi Lunas Kolektif' }));
    expect(
      await screen.findByText(/Konfirmasi Pelunasan Kolektif \(RKP-202612\)/),
    ).toBeInTheDocument();
    const tombolKirimLunas = screen.getAllByRole('button', { name: 'Konfirmasi Lunas Kolektif' }).at(-1);
    fireEvent.click(tombolKirimLunas as HTMLButtonElement);
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        '/api/v1/rekap-gaji/{rekap_id}/konfirmasi-lunas/',
        expect.objectContaining({
          params: { path: { rekap_id: 301 } },
          body: { nomor_referensi_transfer: 'TRF-GAJI-RKP-202612' },
        }),
      );
    });

    // Pindah ke periode kosong -> EmptyState
    periodeKosong = true;
    fireEvent.change(screen.getByLabelText('Periode Rekap'), { target: { value: '2026-11' } });
    expect(await screen.findByText('Belum ada rekap potong gaji')).toBeInTheDocument();

    view.unmount();

    // 2. Mode baca-saja untuk KETUA
    periodeKosong = false;
    renderDenganPeran('KETUA', <RekapPotongGajiPage />);
    expect(await screen.findByText('Anggota Uji Satu')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ekspor Excel' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Generate Rekap' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Konfirmasi Lunas Kolektif' }),
    ).not.toBeInTheDocument();
  });

  it('NotifikasiTagihanPage mendukung Pilih Semua indeterminate, validasi, dan kirim notifikasi', async () => {
    mockGet.mockImplementation(async (path: string) => {
      if (path === '/api/v1/notifikasi-tagihan/penerima/') {
        return { data: NOTIF_PENERIMA_MOCK, response: new Response(null, { status: 200 }) };
      }
      if (path === '/api/v1/notifikasi-tagihan/riwayat/') {
        return { data: NOTIF_RIWAYAT_MOCK, response: new Response(null, { status: 200 }) };
      }
      return { data: null, response: new Response(null, { status: 404 }) };
    });

    mockPost.mockResolvedValue({
      data: {
        jumlah_terkirim: 2,
        kanal: ['WHATSAPP', 'EMAIL'],
        jadwal_pengiriman: 'Setiap tanggal 10',
        pesan: 'Berhasil mencatat 2 notifikasi pengingat tagihan.',
        pnd_10_kode: 'PND-10',
        pnd_10_catatan: NOTIF_PENERIMA_MOCK.pnd_10_catatan,
        riwayat: [],
      },
      response: new Response(null, { status: 201 }),
    });

    renderDenganPeran('BENDAHARA', <NotifikasiTagihanPage />);

    expect(await screen.findByText(/Anggota Uji Satu \(KKP-2026-001\)/)).toBeInTheDocument();
    expect(screen.getByText(/Catatan PND-10:/i)).toBeInTheDocument();

    // Awalnya semua 2 penerima terpilih -> indeterminate = false
    const chkPilihSemua = screen.getByLabelText(/Pilih Semua/i) as HTMLInputElement;
    expect(chkPilihSemua.checked).toBe(true);
    expect(chkPilihSemua.indeterminate).toBe(false);

    // Hapus centang satu penerima -> Pilih Semua menjadi indeterminate
    const chkPenerima1 = screen.getByLabelText(/Anggota Uji Satu/i) as HTMLInputElement;
    fireEvent.click(chkPenerima1);
    await waitFor(() => {
      expect(chkPilihSemua.indeterminate).toBe(true);
    });

    // Hapus centang penerima kedua -> sekarang 0 penerima terpilih -> submit gagal validasi penerima & kanal
    const chkPenerima2 = screen.getByLabelText(/Anggota Uji Dua/i) as HTMLInputElement;
    fireEvent.click(chkPenerima2);
    expect(chkPenerima1.checked).toBe(false);
    expect(chkPenerima2.checked).toBe(false);
    fireEvent.click(screen.getByLabelText('WhatsApp'));
    fireEvent.click(screen.getByRole('button', { name: 'Kirim Notifikasi' }));
    expect(
      await screen.findByText('Pilih minimal satu penerima tagihan angsuran.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Pilih minimal satu kanal pengiriman (WhatsApp atau Email).'),
    ).toBeInTheDocument();

    // Pilih penerima 1 dan kanal WhatsApp + Email -> konfirmasi kirim
    fireEvent.click(screen.getByLabelText(/Anggota Uji Satu/i));
    fireEvent.click(screen.getByLabelText('WhatsApp'));
    fireEvent.click(screen.getByLabelText('Email'));
    fireEvent.click(screen.getByRole('button', { name: 'Kirim Notifikasi' }));

    expect(await screen.findByText('Konfirmasi Pengiriman Notifikasi')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Kirim Notifikasi', hidden: true }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        '/api/v1/notifikasi-tagihan/kirim/',
        expect.objectContaining({
          body: expect.objectContaining({
            jadwal_ids: [202],
            kanal: ['WHATSAPP', 'EMAIL'],
            jadwal_pengiriman: 'Setiap tanggal 10',
          }),
        }),
      );
    });
  });

  it('RoleRoute menolak ANGGOTA di seluruh rute Tahap 13 dan mengizinkan KETUA hanya di Rekap Gaji', async () => {
    const routesUi = (
      <Routes>
        <Route element={<RoleRoute allowedRoles={['BENDAHARA', 'KETUA']} />}>
          <Route path="/rekap-gaji" element={<p>Halaman Rekap Gaji</p>} />
        </Route>
        <Route element={<RoleRoute allowedRoles={['BENDAHARA']} />}>
          <Route path="/angsuran" element={<p>Halaman Angsuran</p>} />
          <Route path="/notifikasi" element={<p>Halaman Notifikasi</p>} />
        </Route>
        <Route path="/403" element={<ForbiddenPage />} />
      </Routes>
    );

    const a1 = renderDenganPeran('ANGGOTA', routesUi, ['/angsuran']);
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
    a1.unmount();

    const a2 = renderDenganPeran('ANGGOTA', routesUi, ['/rekap-gaji']);
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
    a2.unmount();

    const k1 = renderDenganPeran('KETUA', routesUi, ['/rekap-gaji']);
    expect(await screen.findByText('Halaman Rekap Gaji')).toBeInTheDocument();
    k1.unmount();

    renderDenganPeran('KETUA', routesUi, ['/notifikasi']);
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
  });
});
