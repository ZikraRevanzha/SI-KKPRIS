import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  apiClient,
  ApiError,
  downloadFile,
  normalizeApiError,
  uploadFormData,
} from '@/api/client';
import {
  queryKeys,
  type PembiayaanListParams,
  type PembiayaanSayaListParams,
  type PersetujuanKasListParams,
} from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { DEFAULT_INFINITE_PAGE_SIZE, hitungHalamanBerikutnya } from '@/lib/pagination';
import type {
  KeputusanOtorisasiFormValues,
  RealisasiPencairanFormValues,
} from '../schemas/pembiayaanSchemas';

export type PembiayaanRingkasanResponse = components['schemas']['PembiayaanRingkasan'];
export type PembiayaanSayaRingkasanResponse = components['schemas']['PembiayaanSayaRingkasan'];
export type PersetujuanKasRingkasanResponse = components['schemas']['PersetujuanKasRingkasan'];
export type PembiayaanListItem = components['schemas']['PembiayaanListItem'];
export type PembiayaanPaginatedResponse = components['schemas']['PembiayaanPaginated'];
export type PembiayaanDetailResponse = components['schemas']['PembiayaanDetailOutput'];
export type JadwalAngsuranItem = components['schemas']['JadwalAngsuranItem'];
export type StatusPembiayaan = components['schemas']['StatusPembiayaanEnum'];
export type NamaAkad = components['schemas']['NamaAkadEnum'];

export function usePembiayaanRingkasan() {
  return useQuery<PembiayaanRingkasanResponse, ApiError>({
    queryKey: queryKeys.pembiayaan.ringkasan(),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/pembiayaan/ringkasan/');
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function usePembiayaanList(params: Omit<PembiayaanListParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<PembiayaanPaginatedResponse, ApiError>({
    queryKey: queryKeys.pembiayaan.list({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await apiClient.GET('/api/v1/pembiayaan/', {
        params: {
          query: {
            q: params.q || undefined,
            akad: params.akad || undefined,
            status: params.status || undefined,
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

export function usePembiayaanSayaRingkasan() {
  return useQuery<PembiayaanSayaRingkasanResponse, ApiError>({
    queryKey: queryKeys.pembiayaan.sayaRingkasan(),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/pembiayaan/saya/ringkasan/');
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function usePembiayaanSayaList(params: Omit<PembiayaanSayaListParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<PembiayaanPaginatedResponse, ApiError>({
    queryKey: queryKeys.pembiayaan.sayaList({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await apiClient.GET('/api/v1/pembiayaan/saya/', {
        params: {
          query: {
            status: params.status || undefined,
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

export function usePersetujuanKasRingkasan() {
  return useQuery<PersetujuanKasRingkasanResponse, ApiError>({
    queryKey: queryKeys.pembiayaan.persetujuanKasRingkasan(),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        '/api/v1/pembiayaan/persetujuan-kas/ringkasan/',
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function usePersetujuanKasList(params: Omit<PersetujuanKasListParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<PembiayaanPaginatedResponse, ApiError>({
    queryKey: queryKeys.pembiayaan.persetujuanKasList({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await apiClient.GET('/api/v1/pembiayaan/persetujuan-kas/', {
        params: {
          query: {
            q: params.q || undefined,
            status: params.status || undefined,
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

export function usePembiayaanDetail(pembiayaanId: number | null) {
  return useQuery<PembiayaanDetailResponse, ApiError>({
    queryKey: queryKeys.pembiayaan.detail(pembiayaanId ?? 0),
    enabled: pembiayaanId !== null && Number.isInteger(pembiayaanId) && pembiayaanId > 0,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/pembiayaan/{pembiayaan_id}/', {
        params: {
          path: { pembiayaan_id: pembiayaanId as number },
        },
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export interface ProsesOtorisasiPayload {
  pembiayaanId: number;
  values: KeputusanOtorisasiFormValues;
}

export function useVerifikasiBendaharaMutation() {
  const queryClient = useQueryClient();

  return useMutation<PembiayaanDetailResponse, ApiError, ProsesOtorisasiPayload>({
    mutationFn: async ({ pembiayaanId, values }) => {
      const { data, error, response } = await apiClient.POST(
        '/api/v1/pembiayaan/{pembiayaan_id}/verifikasi/',
        {
          params: { path: { pembiayaan_id: pembiayaanId } },
          body: {
            keputusan: values.keputusan,
            catatan: values.catatan,
          },
        },
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.pembiayaan.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
      ]);
    },
  });
}

export function usePersetujuanKasMutation() {
  const queryClient = useQueryClient();

  return useMutation<PembiayaanDetailResponse, ApiError, ProsesOtorisasiPayload>({
    mutationFn: async ({ pembiayaanId, values }) => {
      const { data, error, response } = await apiClient.POST(
        '/api/v1/pembiayaan/{pembiayaan_id}/persetujuan-kas/',
        {
          params: { path: { pembiayaan_id: pembiayaanId } },
          body: {
            keputusan: values.keputusan,
            catatan: values.catatan,
          },
        },
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.pembiayaan.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
      ]);
    },
  });
}

export interface RealisasiPencairanPayload {
  pembiayaanId: number;
  values: RealisasiPencairanFormValues;
  buktiTransfer: File | null;
  onProgress?: (persen: number) => void;
}

export function useRealisasiPencairanMutation() {
  const queryClient = useQueryClient();

  return useMutation<PembiayaanDetailResponse, ApiError, RealisasiPencairanPayload>({
    mutationFn: async ({ pembiayaanId, values, buktiTransfer, onProgress }) => {
      const formData = new FormData();
      formData.append('tanggal_realisasi', values.tanggal_realisasi);
      formData.append('metode_pencairan', values.metode_pencairan);
      if (values.nomor_referensi_bank) {
        formData.append('nomor_referensi_bank', values.nomor_referensi_bank);
      }
      if (values.nominal_cair) {
        formData.append('nominal_cair', values.nominal_cair);
      }
      if (buktiTransfer) {
        formData.append('bukti_transfer', buktiTransfer);
      }

      return uploadFormData<PembiayaanDetailResponse>(
        `/api/v1/pembiayaan/${pembiayaanId}/realisasi/`,
        formData,
        onProgress,
      );
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.pembiayaan.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
      ]);
    },
  });
}

export async function eksporPembiayaanExcel(params: {
  q?: string;
  akad?: string;
  status?: string;
}): Promise<void> {
  const search = new URLSearchParams();
  if (params.q) {
    search.set('q', params.q);
  }
  if (params.akad) {
    search.set('akad', params.akad);
  }
  if (params.status) {
    search.set('status', params.status);
  }
  const queryStr = search.toString();
  const path = queryStr ? `/api/v1/pembiayaan/ekspor/?${queryStr}` : '/api/v1/pembiayaan/ekspor/';
  await downloadFile(path, 'Daftar_Pembiayaan_SI-KKPRIS.xlsx');
}

export async function unduhBuktiRealisasi(
  pembiayaanId: number,
  noPembiayaan: string,
): Promise<void> {
  await downloadFile(
    `/api/v1/pembiayaan/${pembiayaanId}/realisasi/bukti/`,
    `Bukti_Realisasi_${noPembiayaan}.pdf`,
  );
}

export async function unduhBerkasAgunan(
  agunanId: number,
  noRegistrasi: string,
): Promise<void> {
  await downloadFile(
    `/api/v1/pembiayaan/agunan/${agunanId}/berkas/`,
    `Agunan_${noRegistrasi}.pdf`,
  );
}
