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
} as const;
