import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue, type Peran } from '@/app/authContext';
import { RoleRoute } from '@/app/guards';
import { ToastProvider } from '@/components/ui';
import { BuktiPembayaranDetailDialog } from '@/features/angsuran/components/BuktiPembayaranDetailDialog';
import { AuditTrailPage } from '@/features/laporan/pages/AuditTrailPage';
import { LaporanKeuanganPage } from '@/features/laporan/pages/LaporanKeuanganPage';
import { DetailTransaksiDialog } from '@/features/simpanan/components/DetailTransaksiDialog';
import { ForbiddenPage } from '@/features/system/pages/ForbiddenPage';

const mockGet = vi.fn();
const mockDownloadFile = vi.fn();

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client');
  return {
    ...actual,
    apiClient: {
      GET: (...args: unknown[]) => mockGet(...args),
    },
    downloadFile: (...args: unknown[]) => mockDownloadFile(...args),
  };
});

const LAPORAN_RINGKASAN_MOCK = {
  tab_aktif: 'SIMPANAN',
  kode_periode: 'TAHUNAN',
  label_periode: 'Laporan Tahunan RAT (2026)',
  tahun_buku: 2026,
  periode_mulai: '2026-01-01',
  periode_selesai: '2026-12-31',
  total_debit: '3500000.00',
  total_kredit: '500000.00',
  saldo_akhir: '3000000.00',
  pilihan_periode: [
    { value: 'TAHUNAN', label: 'Tahunan (RAT — Januari s.d. Desember)' },
    { value: 'TW1', label: 'Triwulan I (Januari – Maret)' },
    { value: 'TW2', label: 'Triwulan II (April – Juni)' },
    { value: 'TW3', label: 'Triwulan III (Juli – September)' },
    { value: 'TW4', label: 'Triwulan IV (Oktober – Desember)' },
  ],
  pilihan_tahun: [2026, 2025, 2024],
  neraca_shu: {
    tahun_buku: 2026,
    simpanan_terkunci: '2500000.00',
    simpanan_sukarela: '500000.00',
    total_modal_simpanan: '3000000.00',
    piutang_pokok: '4000000.00',
    piutang_margin: '400000.00',
    total_piutang_pembiayaan: '4400000.00',
    pendapatan_margin_shu: '600000.00',
    total_muqashah: '0.00',
    shu_bersih: '600000.00',
    alokasi_shu: [
      { komponen: 'Jasa Simpanan Anggota (Modal)', persen: 40, nominal: '240000.00' },
      { komponen: 'Jasa Transaksi Pembiayaan Anggota', persen: 25, nominal: '150000.00' },
    ],
    ringkasan_triwulan: [
      { kode: 'TW1', label: 'Triwulan I', debit: '1000000.00', kredit: '0.00', saldo: '1000000.00', tinggi_debit: 50, tinggi_kredit: 8 },
      { kode: 'TW2', label: 'Triwulan II', debit: '1000000.00', kredit: '200000.00', saldo: '800000.00', tinggi_debit: 50, tinggi_kredit: 15 },
      { kode: 'TW3', label: 'Triwulan III', debit: '500000.00', kredit: '100000.00', saldo: '400000.00', tinggi_debit: 25, tinggi_kredit: 12 },
      { kode: 'TW4', label: 'Triwulan IV', debit: '1000000.00', kredit: '200000.00', saldo: '800000.00', tinggi_debit: 50, tinggi_kredit: 15 },
    ],
  },
  pnd_09_kode: 'PND-09',
  pnd_09_catatan: 'Format sementara (PND-09): Rumus pembagian SHU belum dikonfirmasi.',
};

const LAPORAN_JURNAL_MOCK = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      tanggal: '2026-11-16',
      no_referensi: 'KUI-DEMO-001',
      tipe_kuitansi: 'SIMPANAN',
      kategori: 'Simpanan Hari Raya',
      keterangan: 'Setor Simpanan Hari Raya — Anggota Satu (KKP-2026-001) [KUI-DEMO-001]',
      debit: '1500000.00',
      kredit: '0.00',
      saldo: '1500000.00',
    },
  ],
};

const KUITANSI_SIMPANAN_MOCK = {
  tipe_kuitansi: 'SIMPANAN',
  no_kuitansi: 'KUI-DEMO-001',
  simpanan: {
    id: 1,
    no_kuitansi: 'KUI-DEMO-001',
    tanggal_transaksi: '2026-11-16T09:00:00',
    anggota_no: 'KKP-2026-001',
    anggota_nama: 'Anggota Satu',
    jenis_simpanan_kode: 'SHR',
    jenis_simpanan_nama: 'Simpanan Hari Raya',
    jenis_transaksi: 'SETOR',
    jenis_transaksi_label: 'Setor',
    metode_bayar_label: 'Tunai',
    nominal: '1500000.00',
    saldo_sebelum: '0.00',
    saldo_sesudah: '1500000.00',
    keterangan: 'Setoran awal',
    bendahara_nama: 'Bendahara Satu',
  },
  angsuran: null,
};

const AUDIT_REF_MOCK = {
  total_logs: 2,
  daftar_pengguna: [
    { id: 1, username: 'ketua01', nama_lengkap: 'Ketua Koperasi', peran: 'KETUA' },
    { id: 2, username: 'bendahara01', nama_lengkap: 'Bendahara Koperasi', peran: 'BENDAHARA' },
  ],
  daftar_aksi: ['EKSPOR_LAPORAN_KEUANGAN', 'LOGIN_BERHASIL'],
  daftar_peran: [
    { value: 'ANGGOTA', label: 'Anggota' },
    { value: 'BENDAHARA', label: 'Bendahara' },
    { value: 'KETUA', label: 'Ketua' },
  ],
};

const AUDIT_LIST_MOCK = {
  count: 1,
  next: null,
  previous: null,
  results: [
    {
      id: 10,
      created_at: '2026-11-30T10:15:00',
      pengguna_id: 1,
      pengguna_username: 'ketua01',
      pengguna_nama: 'Ketua Koperasi',
      pengguna_peran: 'KETUA',
      aksi: 'EKSPOR_LAPORAN_KEUANGAN',
      nama_tabel: 'transaksi_simpanan',
      record_id: 1,
      detail_perubahan: 'Ekspor Laporan Keuangan (SIMPANAN - Laporan Tahunan RAT) oleh ketua01.',
      ip_address: '127.0.0.1',
    },
  ],
};

function renderDenganPeran(
  peran: Peran,
  ui: React.ReactElement,
  initialEntries: string[] = ['/'],
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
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
    logout: vi.fn().mockResolvedValue(undefined),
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

describe('Modul Kuitansi PDF, Laporan Keuangan & Audit Trail (Tahap 14A)', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockDownloadFile.mockReset();
    mockDownloadFile.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
  });

  it('LaporanKeuanganPage memuat data, mengganti tab & periode, menampilkan PND-09, dan mengekspor/cetak kuitansi', async () => {
    mockGet.mockImplementation(async (path: string, opts?: { params?: { query?: Record<string, unknown> } }) => {
      if (path === '/api/v1/laporan-keuangan/') {
        const q = opts?.params?.query;
        return {
          data: {
            ...LAPORAN_RINGKASAN_MOCK,
            tab_aktif: (q?.tab as string) ?? 'SIMPANAN',
            kode_periode: (q?.periode as string) ?? 'TAHUNAN',
          },
          response: { status: 200 },
        };
      }
      if (path === '/api/v1/laporan-keuangan/jurnal/') {
        const q = opts?.params?.query;
        if (q?.periode === 'TW3') {
          return {
            data: { count: 0, next: null, previous: null, results: [] },
            response: { status: 200 },
          };
        }
        return { data: LAPORAN_JURNAL_MOCK, response: { status: 200 } };
      }
      if (path === '/api/v1/kuitansi/{no_kuitansi}/') {
        return { data: KUITANSI_SIMPANAN_MOCK, response: { status: 200 } };
      }
      return { data: undefined, error: { kode: 'TIDAK_DITEMUKAN', pesan: 'Tidak ada', detail: {} }, response: { status: 404 } };
    });

    renderDenganPeran('KETUA', <LaporanKeuanganPage />);

    expect(await screen.findByText('Format sementara (PND-09)')).toBeInTheDocument();
    expect(screen.getAllByText(/Rp\s*3\.500\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Setor Simpanan Hari Raya/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Audit Trail Log' })).toBeInTheDocument();

    // Ekspor Excel & PDF memanggil downloadFile
    fireEvent.click(screen.getByRole('button', { name: 'Ekspor Excel' }));
    await waitFor(() => {
      expect(mockDownloadFile).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/laporan-keuangan/ekspor/?tab=SIMPANAN&periode=TAHUNAN'),
        expect.stringMatching(/\.xlsx$/),
      );
    });

    // Klik Kuitansi PDF di tabel membuka dialog dan unduh PDF
    fireEvent.click(screen.getByRole('button', { name: /Kuitansi PDF/i }));
    expect(await screen.findByText('Anggota Satu (KKP-2026-001)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unduh PDF', hidden: true }));
    await waitFor(() => {
      expect(mockDownloadFile).toHaveBeenCalledWith(
        '/api/v1/kuitansi/KUI-DEMO-001/pdf/',
        'Kuitansi_KUI-DEMO-001.pdf',
      );
    });

    // Ganti ke tab Pembiayaan & filter TW3 -> tampil keadaan kosong jurnal
    fireEvent.click(screen.getByRole('tab', { name: 'Pembiayaan' }));
    fireEvent.change(screen.getByLabelText(/Periode \(Triwulan \/ Tahunan\)/i), {
      target: { value: 'TW3' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
    expect(await screen.findByText('Belum ada mutasi pada periode ini')).toBeInTheDocument();
  });

  it('AuditTrailPage memuat daftar log, menyaring tanggal/aksi/kata kunci, dan menampilkan keadaan kosong', async () => {
    mockGet.mockImplementation(async (path: string, opts?: { params?: { query?: Record<string, unknown> } }) => {
      if (path === '/api/v1/audit-trail/referensi/') {
        return { data: AUDIT_REF_MOCK, response: { status: 200 } };
      }
      if (path === '/api/v1/audit-trail/') {
        const q = opts?.params?.query;
        if (q?.q === 'KOSONG') {
          return {
            data: { count: 0, next: null, previous: null, results: [] },
            response: { status: 200 },
          };
        }
        return { data: AUDIT_LIST_MOCK, response: { status: 200 } };
      }
      return { data: undefined, error: { kode: 'TIDAK_DITEMUKAN', pesan: 'Tidak ada', detail: {} }, response: { status: 404 } };
    });

    renderDenganPeran('KETUA', <AuditTrailPage />);

    expect(
      await screen.findByText(/Ekspor Laporan Keuangan \(SIMPANAN/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Total 2 log tercatat/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Kata Kunci'), { target: { value: 'KOSONG' } });
    fireEvent.click(screen.getByRole('button', { name: 'Saring Log' }));

    expect(
      await screen.findByText('Tidak ada jejak audit yang cocok dengan filter'),
    ).toBeInTheDocument();
  });

  it('RoleRoute menolak ANGGOTA & BENDAHARA pada /audit-trail dan mengizinkan KETUA', async () => {
    const routesUi = (
      <Routes>
        <Route element={<RoleRoute allowedRoles={['BENDAHARA', 'KETUA']} />}>
          <Route path="/laporan" element={<p>Halaman Laporan Keuangan</p>} />
        </Route>
        <Route element={<RoleRoute allowedRoles={['KETUA']} />}>
          <Route path="/audit-trail" element={<p>Halaman Audit Trail</p>} />
        </Route>
        <Route path="/403" element={<ForbiddenPage />} />
      </Routes>
    );

    const a1 = renderDenganPeran('ANGGOTA', routesUi, ['/laporan']);
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
    a1.unmount();

    const a2 = renderDenganPeran('ANGGOTA', routesUi, ['/audit-trail']);
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
    a2.unmount();

    const b1 = renderDenganPeran('BENDAHARA', routesUi, ['/audit-trail']);
    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
    b1.unmount();

    renderDenganPeran('KETUA', routesUi, ['/audit-trail']);
    expect(await screen.findByText('Halaman Audit Trail')).toBeInTheDocument();
  });

  it('DetailTransaksiDialog dan BuktiPembayaranDetailDialog menyediakan tombol Unduh Kuitansi PDF', async () => {
    mockGet.mockImplementation(async (path: string) => {
      if (path === '/api/v1/simpanan/{transaksi_id}/') {
        return {
          data: {
            id: 1,
            no_kuitansi: 'KUI-SMP-001',
            tanggal_transaksi: '2026-11-16T09:00:00',
            anggota_id: 1,
            anggota_no: 'KKP-2026-001',
            anggota_nama: 'Anggota Satu',
            jenis_simpanan_id: 4,
            jenis_simpanan_kode: 'SHR',
            jenis_simpanan_nama: 'Simpanan Hari Raya',
            jenis_simpanan_dapat_ditarik: true,
            jenis_transaksi: 'SETOR',
            jenis_transaksi_label: 'Setor',
            metode_bayar: 'TUNAI',
            metode_bayar_label: 'Tunai',
            nominal: '500000.00',
            saldo_sebelum: '0.00',
            saldo_sesudah: '500000.00',
            keterangan: 'Setor',
            bendahara_id: 2,
            bendahara_nama: 'Bendahara Satu',
          },
          response: { status: 200 },
        };
      }
      return { data: undefined, error: { kode: 'TIDAK_DITEMUKAN', pesan: 'Tidak ada', detail: {} }, response: { status: 404 } };
    });

    const d1 = renderDenganPeran(
      'BENDAHARA',
      <DetailTransaksiDialog transaksiId={1} onClose={vi.fn()} />,
    );
    const btnSmp = await screen.findByRole('button', { name: 'Unduh Kuitansi PDF', hidden: true });
    fireEvent.click(btnSmp);
    await waitFor(() => {
      expect(mockDownloadFile).toHaveBeenCalledWith(
        '/api/v1/kuitansi/KUI-SMP-001/pdf/',
        'Kuitansi_KUI-SMP-001.pdf',
      );
    });
    d1.unmount();

    renderDenganPeran(
      'BENDAHARA',
      <BuktiPembayaranDetailDialog
        info={{
          noKuitansi: 'KUI-ANG-001',
          tanggalBayar: '2026-11-16T10:00:00',
          anggotaLabel: 'Anggota Satu (KKP-2026-001)',
          kontrakLabel: 'PMB-2026-001 — Murabahah',
          angsuranLabel: 'Angsuran ke-1',
          metodeLabel: 'Tunai',
          nominalBayar: '1150000.00',
          potonganMargin: '0.00',
          nomorReferensi: 'KASIR-01',
        }}
        onClose={vi.fn()}
      />,
    );
    const btnAng = screen.getByRole('button', { name: 'Unduh Kuitansi PDF', hidden: true });
    fireEvent.click(btnAng);
    await waitFor(() => {
      expect(mockDownloadFile).toHaveBeenCalledWith(
        '/api/v1/kuitansi/KUI-ANG-001/pdf/',
        'Kuitansi_KUI-ANG-001.pdf',
      );
    });
  });
});
