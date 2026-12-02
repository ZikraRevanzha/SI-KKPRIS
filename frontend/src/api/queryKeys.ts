export interface AnggotaListParams {
  q?: string;
  status?: string;
  jenis_simpanan?: string;
  page?: number;
  page_size?: number;
}

export interface PengunduranDiriListParams {
  status_pengajuan?: string;
  page?: number;
  page_size?: number;
}

export interface SimpananListParams {
  q?: string;
  jenis_simpanan?: string;
  jenis_transaksi?: string;
  anggota_id?: number;
  page?: number;
  page_size?: number;
}

export interface SimpananSayaListParams {
  jenis_simpanan?: string;
  jenis_transaksi?: string;
  page?: number;
  page_size?: number;
}

export interface PembiayaanSimulasiParams {
  jenis_akad_id: number | null;
  harga_pokok: string;
  tenor_bulan: number;
}

export interface PembiayaanListParams {
  q?: string;
  akad?: string;
  status?: string;
  page?: number;
  page_size?: number;
}

export interface PembiayaanSayaListParams {
  status?: string;
  page?: number;
  page_size?: number;
}

export interface PersetujuanKasListParams {
  q?: string;
  status?: string;
  page?: number;
  page_size?: number;
}

export interface AngsuranFilterParams {
  anggota_id?: number;
  akad?: string;
  pembiayaan_id?: number;
}

export interface AngsuranJadwalListParams extends AngsuranFilterParams {
  page?: number;
  page_size?: number;
}

export interface RekapGajiRincianParams {
  rekap_id: number;
  page?: number;
  page_size?: number;
}

export interface NotifikasiRiwayatParams {
  page?: number;
  page_size?: number;
}

export interface LaporanKeuanganParams {
  tab?: 'SIMPANAN' | 'PEMBIAYAAN' | 'KAS_MASUK_KELUAR';
  periode?: 'TAHUNAN' | 'TW1' | 'TW2' | 'TW3' | 'TW4';
  tahun?: number;
}

export interface LaporanKeuanganJurnalParams extends LaporanKeuanganParams {
  page?: number;
  page_size?: number;
}

export interface AuditTrailListParams {
  q?: string;
  peran?: string;
  pengguna_id?: number;
  aksi?: string;
  tanggal_mulai?: string;
  tanggal_selesai?: string;
  page?: number;
  page_size?: number;
}

export const queryKeys = {
  auth: {
    all: ['auth'] as const,
    me: () => ['auth', 'me'] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    ringkasan: () => ['dashboard', 'ringkasan'] as const,
    berandaAnggota: () => ['dashboard', 'beranda-anggota'] as const,
  },
  anggota: {
    all: ['anggota'] as const,
    ringkasan: () => ['anggota', 'ringkasan'] as const,
    list: (params: AnggotaListParams) => ['anggota', 'list', params] as const,
    detail: (anggotaId: number) => ['anggota', 'detail', anggotaId] as const,
    saya: () => ['anggota', 'saya'] as const,
  },
  pengunduranDiri: {
    all: ['pengunduran-diri'] as const,
    saya: () => ['pengunduran-diri', 'saya'] as const,
    list: (params: PengunduranDiriListParams) => ['pengunduran-diri', 'list', params] as const,
    detail: (pengunduranId: number) => ['pengunduran-diri', 'detail', pengunduranId] as const,
  },
  simpanan: {
    all: ['simpanan'] as const,
    ringkasan: () => ['simpanan', 'ringkasan'] as const,
    list: (params: SimpananListParams) => ['simpanan', 'list', params] as const,
    detail: (transaksiId: number) => ['simpanan', 'detail', transaksiId] as const,
    saldoAnggota: (anggotaId: number) => ['simpanan', 'anggota-saldo', anggotaId] as const,
    sayaRingkasan: () => ['simpanan', 'saya', 'ringkasan'] as const,
    sayaList: (params: SimpananSayaListParams) => ['simpanan', 'saya', 'list', params] as const,
  },
  pembiayaan: {
    all: ['pembiayaan'] as const,
    referensiPengajuan: () => ['pembiayaan', 'referensi-pengajuan'] as const,
    simulasi: (params: PembiayaanSimulasiParams) => ['pembiayaan', 'simulasi', params] as const,
    ringkasan: () => ['pembiayaan', 'ringkasan'] as const,
    list: (params: PembiayaanListParams) => ['pembiayaan', 'list', params] as const,
    sayaRingkasan: () => ['pembiayaan', 'saya', 'ringkasan'] as const,
    sayaList: (params: PembiayaanSayaListParams) => ['pembiayaan', 'saya', 'list', params] as const,
    persetujuanKasRingkasan: () => ['pembiayaan', 'persetujuan-kas', 'ringkasan'] as const,
    persetujuanKasList: (params: PersetujuanKasListParams) =>
      ['pembiayaan', 'persetujuan-kas', 'list', params] as const,
    detail: (pembiayaanId: number) => ['pembiayaan', 'detail', pembiayaanId] as const,
  },
  angsuran: {
    all: ['angsuran'] as const,
    ringkasan: (params: AngsuranFilterParams) => ['angsuran', 'ringkasan', params] as const,
    jadwalList: (params: AngsuranJadwalListParams) => ['angsuran', 'jadwal', params] as const,
  },
  rekapGaji: {
    all: ['rekap-gaji'] as const,
    ringkasan: (periode?: string) => ['rekap-gaji', 'ringkasan', periode ?? ''] as const,
    rincian: (params: RekapGajiRincianParams) => ['rekap-gaji', 'rincian', params] as const,
  },
  notifikasiTagihan: {
    all: ['notifikasi-tagihan'] as const,
    penerima: (q?: string) => ['notifikasi-tagihan', 'penerima', q ?? ''] as const,
    riwayat: (params: NotifikasiRiwayatParams) => ['notifikasi-tagihan', 'riwayat', params] as const,
  },
  kuitansi: {
    all: ['kuitansi'] as const,
    detail: (noKuitansi: string) => ['kuitansi', 'detail', noKuitansi] as const,
  },
  laporanKeuangan: {
    all: ['laporan-keuangan'] as const,
    ringkasan: (params: LaporanKeuanganParams) => ['laporan-keuangan', 'ringkasan', params] as const,
    jurnal: (params: LaporanKeuanganJurnalParams) => ['laporan-keuangan', 'jurnal', params] as const,
  },
  auditTrail: {
    all: ['audit-trail'] as const,
    referensi: () => ['audit-trail', 'referensi'] as const,
    list: (params: AuditTrailListParams) => ['audit-trail', 'list', params] as const,
  },
} as const;
