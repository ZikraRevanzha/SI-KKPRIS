import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiError, downloadFile, normalizeApiError } from '@/api/client';
import {
  queryKeys,
  type AngsuranFilterParams,
  type AngsuranJadwalListParams,
  type NotifikasiRiwayatParams,
  type RekapGajiRincianParams,
} from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { DEFAULT_INFINITE_PAGE_SIZE, hitungHalamanBerikutnya } from '@/lib/pagination';

export type AngsuranRingkasanData = components['schemas']['AngsuranRingkasan'];
export type JadwalAngsuranKelolaItem = components['schemas']['JadwalAngsuranKelolaItem'];
export type JadwalAngsuranKelolaPaginatedData =
  components['schemas']['JadwalAngsuranKelolaPaginated'];
export type BuktiPembayaranAngsuranItem = components['schemas']['BuktiPembayaranAngsuran'];
export type BayarAngsuranOutputData = components['schemas']['BayarAngsuranOutput'];

export type RekapGajiRingkasanData = components['schemas']['RekapGajiRingkasan'];
export type PilihanPeriodeRekap = components['schemas']['PilihanPeriodeRekap'];
export type RekapPotongGajiHeaderItem = components['schemas']['RekapPotongGajiHeader'];
export type DetailRekapGajiItem = components['schemas']['DetailRekapGajiItem'];
export type DetailRekapGajiPaginatedData = components['schemas']['DetailRekapGajiPaginated'];
export type UpdatePotonganTokoOutputData = components['schemas']['UpdatePotonganTokoOutput'];

export type NotifikasiPenerimaResponseData = components['schemas']['NotifikasiPenerimaResponse'];
export type NotifikasiPenerimaItem = components['schemas']['NotifikasiPenerimaItem'];
export type NotifikasiRiwayatItem = components['schemas']['NotifikasiRiwayatItem'];
export type NotifikasiRiwayatPaginatedData = components['schemas']['NotifikasiRiwayatPaginated'];
export type KirimNotifikasiOutputData = components['schemas']['KirimNotifikasiOutput'];

export interface BayarAngsuranPayload {
  jadwalId: number;
  nominal_bayar: string;
  potongan_margin: string;
  metode_bayar: 'TUNAI' | 'TRANSFER' | 'POTONG_GAJI';
  nomor_referensi: string;
}

export interface UpdatePotonganTokoPayload {
  detailId: number;
  nominal_simpanan_sukarela: string;
}

export interface KonfirmasiLunasRekapPayload {
  rekapId: number;
  nomor_referensi_transfer: string;
}

export interface KirimNotifikasiPayload {
  jadwal_ids: number[];
  kanal: ('WHATSAPP' | 'EMAIL')[];
  jadwal_pengiriman: string;
  isi_pesan: string;
}

function invalidasiModulAngsuranRekap(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.angsuran.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.rekapGaji.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.notifikasiTagihan.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.pembiayaan.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.simpanan.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
}

export function useAngsuranRingkasan(params: AngsuranFilterParams) {
  return useQuery<AngsuranRingkasanData, ApiError>({
    queryKey: queryKeys.angsuran.ringkasan(params),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/angsuran/ringkasan/', {
        params: {
          query: {
            anggota_id: params.anggota_id || undefined,
            akad: params.akad || undefined,
            pembiayaan_id: params.pembiayaan_id || undefined,
          },
        },
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useAngsuranJadwalList(params: Omit<AngsuranJadwalListParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<JadwalAngsuranKelolaPaginatedData, ApiError>({
    queryKey: queryKeys.angsuran.jadwalList({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await apiClient.GET('/api/v1/angsuran/jadwal/', {
        params: {
          query: {
            anggota_id: params.anggota_id || undefined,
            akad: params.akad || undefined,
            pembiayaan_id: params.pembiayaan_id || undefined,
            page: pageParam as number,
            page_size: pageSize,
          },
        },
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useBayarAngsuranMutation() {
  const queryClient = useQueryClient();
  return useMutation<BayarAngsuranOutputData, ApiError, BayarAngsuranPayload>({
    mutationFn: async ({ jadwalId, ...body }) => {
      const { data, error, response } = await apiClient.POST(
        '/api/v1/angsuran/jadwal/{jadwal_id}/bayar/',
        {
          params: { path: { jadwal_id: jadwalId } },
          body,
        },
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
    onSuccess: () => {
      invalidasiModulAngsuranRekap(queryClient);
    },
  });
}

export function useRekapGajiRingkasan(periode?: string) {
  return useQuery<RekapGajiRingkasanData, ApiError>({
    queryKey: queryKeys.rekapGaji.ringkasan(periode),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/rekap-gaji/', {
        params: {
          query: {
            periode: periode || undefined,
          },
        },
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useRekapGajiRincianList(params: Omit<RekapGajiRincianParams, 'page'> | null) {
  const pageSize = params?.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<DetailRekapGajiPaginatedData, ApiError>({
    queryKey: queryKeys.rekapGaji.rincian(
      params ? { rekap_id: params.rekap_id, page_size: pageSize } : { rekap_id: 0 },
    ),
    enabled: params !== null && params.rekap_id > 0,
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const target = params as Omit<RekapGajiRincianParams, 'page'>;
      const { data, error, response } = await apiClient.GET(
        '/api/v1/rekap-gaji/{rekap_id}/rincian/',
        {
          params: {
            path: { rekap_id: target.rekap_id },
            query: {
              page: pageParam as number,
              page_size: pageSize,
            },
          },
        },
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useGenerateRekapGajiMutation() {
  const queryClient = useQueryClient();
  return useMutation<RekapPotongGajiHeaderItem, ApiError, { periode_bulan: string }>({
    mutationFn: async (body) => {
      const { data, error, response } = await apiClient.POST('/api/v1/rekap-gaji/generate/', {
        body,
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
    onSuccess: () => {
      invalidasiModulAngsuranRekap(queryClient);
    },
  });
}

export function useUpdatePotonganTokoMutation() {
  const queryClient = useQueryClient();
  return useMutation<UpdatePotonganTokoOutputData, ApiError, UpdatePotonganTokoPayload>({
    mutationFn: async ({ detailId, nominal_simpanan_sukarela }) => {
      const { data, error, response } = await apiClient.PATCH(
        '/api/v1/rekap-gaji/detail/{detail_id}/potongan-toko/',
        {
          params: { path: { detail_id: detailId } },
          body: { nominal_simpanan_sukarela },
        },
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
    onSuccess: () => {
      invalidasiModulAngsuranRekap(queryClient);
    },
  });
}

export function useKonfirmasiLunasRekapMutation() {
  const queryClient = useQueryClient();
  return useMutation<RekapPotongGajiHeaderItem, ApiError, KonfirmasiLunasRekapPayload>({
    mutationFn: async ({ rekapId, nomor_referensi_transfer }) => {
      const { data, error, response } = await apiClient.POST(
        '/api/v1/rekap-gaji/{rekap_id}/konfirmasi-lunas/',
        {
          params: { path: { rekap_id: rekapId } },
          body: { nomor_referensi_transfer },
        },
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
    onSuccess: () => {
      invalidasiModulAngsuranRekap(queryClient);
    },
  });
}

export function eksporRekapGajiFile(
  rekapId: number,
  kodeRekap: string,
  formatFile: 'xlsx' | 'pdf',
): Promise<void> {
  const ekstensi = formatFile === 'pdf' ? 'pdf' : 'xlsx';
  const query = new URLSearchParams({ format_file: ekstensi }).toString();
  return downloadFile(
    `/api/v1/rekap-gaji/${rekapId}/ekspor/?${query}`,
    `Rekap_Potong_Gaji_${kodeRekap}.${ekstensi}`,
  );
}

export function useNotifikasiPenerima(q?: string) {
  return useQuery<NotifikasiPenerimaResponseData, ApiError>({
    queryKey: queryKeys.notifikasiTagihan.penerima(q),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        '/api/v1/notifikasi-tagihan/penerima/',
        {
          params: {
            query: {
              q: q || undefined,
            },
          },
        },
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useNotifikasiRiwayat(params: Omit<NotifikasiRiwayatParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<NotifikasiRiwayatPaginatedData, ApiError>({
    queryKey: queryKeys.notifikasiTagihan.riwayat({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await apiClient.GET(
        '/api/v1/notifikasi-tagihan/riwayat/',
        {
          params: {
            query: {
              page: pageParam as number,
              page_size: pageSize,
            },
          },
        },
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useKirimNotifikasiMutation() {
  const queryClient = useQueryClient();
  return useMutation<KirimNotifikasiOutputData, ApiError, KirimNotifikasiPayload>({
    mutationFn: async (body) => {
      const { data, error, response } = await apiClient.POST('/api/v1/notifikasi-tagihan/kirim/', {
        body,
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
    onSuccess: () => {
      invalidasiModulAngsuranRekap(queryClient);
    },
  });
}
