import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiError, downloadFile, normalizeApiError } from '@/api/client';
import {
  queryKeys,
  type SimpananListParams,
  type SimpananSayaListParams,
} from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { DEFAULT_INFINITE_PAGE_SIZE, hitungHalamanBerikutnya } from '@/lib/pagination';

export type SimpananRingkasanData = components['schemas']['SimpananRingkasan'];
export type JenisSimpananDetailItem = components['schemas']['JenisSimpananDetail'];
export type RincianSaldoSimpananItem = components['schemas']['RincianSaldoSimpanan'];
export type AnggotaOpsiRingkasItem = components['schemas']['AnggotaOpsiRingkas'];
export type SaldoAnggotaSimpananData = components['schemas']['SaldoAnggotaSimpanan'];
export type SimpananSayaRingkasanData = components['schemas']['SimpananSayaRingkasan'];
export type TransaksiSimpananItem = components['schemas']['TransaksiSimpananItem'];
export type TransaksiSimpananPaginatedData = components['schemas']['TransaksiSimpananPaginated'];

export interface CatatSimpananPayload {
  anggota_id: number;
  jenis_simpanan_id: number;
  jenis_transaksi: 'SETOR' | 'TARIK';
  metode_bayar: 'TUNAI' | 'TRANSFER' | 'POTONG_GAJI';
  nominal: string;
  keterangan: string;
  idempotency_key: string;
}

export function useSimpananRingkasan() {
  return useQuery<SimpananRingkasanData, ApiError>({
    queryKey: queryKeys.simpanan.ringkasan(),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/simpanan/ringkasan/');
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useSimpananList(params: Omit<SimpananListParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<TransaksiSimpananPaginatedData, ApiError>({
    queryKey: queryKeys.simpanan.list({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await apiClient.GET('/api/v1/simpanan/', {
        params: {
          query: {
            q: params.q || undefined,
            jenis_simpanan: params.jenis_simpanan || undefined,
            jenis_transaksi: params.jenis_transaksi || undefined,
            anggota_id: params.anggota_id || undefined,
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

export function useSimpananDetail(transaksiId: number | null) {
  return useQuery<TransaksiSimpananItem, ApiError>({
    queryKey: queryKeys.simpanan.detail(transaksiId ?? 0),
    enabled: transaksiId !== null,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/simpanan/{transaksi_id}/', {
        params: { path: { transaksi_id: transaksiId as number } },
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useSimpananSaldoAnggota(anggotaId: number | null) {
  return useQuery<SaldoAnggotaSimpananData, ApiError>({
    queryKey: queryKeys.simpanan.saldoAnggota(anggotaId ?? 0),
    enabled: anggotaId !== null && anggotaId > 0,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        '/api/v1/simpanan/anggota/{anggota_id}/saldo/',
        {
          params: { path: { anggota_id: anggotaId as number } },
        },
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useSimpananSayaRingkasan() {
  return useQuery<SimpananSayaRingkasanData, ApiError>({
    queryKey: queryKeys.simpanan.sayaRingkasan(),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/simpanan/saya/ringkasan/');
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useSimpananSayaList(params: Omit<SimpananSayaListParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<TransaksiSimpananPaginatedData, ApiError>({
    queryKey: queryKeys.simpanan.sayaList({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await apiClient.GET('/api/v1/simpanan/saya/', {
        params: {
          query: {
            jenis_simpanan: params.jenis_simpanan || undefined,
            jenis_transaksi: params.jenis_transaksi || undefined,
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

export function useCatatSimpananMutation() {
  const queryClient = useQueryClient();

  return useMutation<TransaksiSimpananItem, ApiError, CatatSimpananPayload>({
    mutationFn: async (payload) => {
      const { data, error, response } = await apiClient.POST('/api/v1/simpanan/', {
        body: payload,
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.simpanan.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.anggota.all });
    },
  });
}

export async function eksporSimpananExcel(params: {
  q?: string;
  jenis_simpanan?: string;
  jenis_transaksi?: string;
}): Promise<void> {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.jenis_simpanan) search.set('jenis_simpanan', params.jenis_simpanan);
  if (params.jenis_transaksi) search.set('jenis_transaksi', params.jenis_transaksi);
  const qs = search.toString();
  const path = qs ? `/api/v1/simpanan/ekspor/?${qs}` : '/api/v1/simpanan/ekspor/';
  await downloadFile(path, 'Mutasi_Simpanan_SI-KKPRIS.xlsx');
}
