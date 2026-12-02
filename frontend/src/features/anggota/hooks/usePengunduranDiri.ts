import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient, normalizeApiError, uploadFormData } from '@/api/client';
import { queryKeys, type PengunduranDiriListParams } from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { DEFAULT_INFINITE_PAGE_SIZE, hitungHalamanBerikutnya } from '@/lib/pagination';
import type { AjukanResignFormValues } from '../schemas/anggotaSchemas';

export type PengunduranDiriSayaStatus = components['schemas']['PengunduranDiriSayaStatus'];
export type PengunduranDiriItem = components['schemas']['PengunduranDiriItem'];
export type PengunduranDiriDetail = components['schemas']['PengunduranDiriDetail'];
export type PengunduranDiriPaginated = components['schemas']['PengunduranDiriPaginated'];
export type KeputusanResign = components['schemas']['KeputusanEnum'];

export function usePengunduranDiriSaya() {
  return useQuery<PengunduranDiriSayaStatus, ApiError>({
    queryKey: queryKeys.pengunduranDiri.saya(),
    queryFn: async () => {
      let hasil;
      try {
        hasil = await apiClient.GET('/api/v1/pengunduran-diri/saya/');
      } catch (err) {
        throw new ApiError(normalizeApiError(null), { cause: err });
      }
      if (hasil.error || !hasil.data) {
        throw new ApiError(normalizeApiError(hasil.error, hasil.response.status));
      }
      return hasil.data;
    },
  });
}

export interface AjukanResignPayload {
  values: AjukanResignFormValues;
  berkasSurat?: File | null;
  onProgress?: (persen: number) => void;
}

export function useAjukanResignMutation() {
  const queryClient = useQueryClient();

  return useMutation<PengunduranDiriItem, ApiError, AjukanResignPayload>({
    mutationFn: async ({ values, berkasSurat, onProgress }) => {
      const formData = new FormData();
      formData.append('alasan', values.alasan);
      formData.append('keterangan', values.keterangan);
      if (berkasSurat) {
        formData.append('surat_pengunduran_diri', berkasSurat);
      }
      return uploadFormData<PengunduranDiriItem>(
        '/api/v1/pengunduran-diri/saya/',
        formData,
        onProgress,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pengunduranDiri.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export function usePengunduranDiriList(params: Omit<PengunduranDiriListParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<PengunduranDiriPaginated, ApiError>({
    queryKey: queryKeys.pengunduranDiri.list({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      let hasil;
      try {
        hasil = await apiClient.GET('/api/v1/pengunduran-diri/', {
          params: {
            query: {
              status_pengajuan: params.status_pengajuan || undefined,
              page: pageParam as number,
              page_size: pageSize,
            },
          },
        });
      } catch (err) {
        throw new ApiError(normalizeApiError(null), { cause: err });
      }
      if (hasil.error || !hasil.data) {
        throw new ApiError(normalizeApiError(hasil.error, hasil.response.status));
      }
      return hasil.data;
    },
  });
}

export function usePengunduranDiriDetail(pengunduranId: number | null) {
  return useQuery<PengunduranDiriDetail, ApiError>({
    queryKey: queryKeys.pengunduranDiri.detail(pengunduranId ?? 0),
    enabled: pengunduranId !== null && pengunduranId > 0,
    queryFn: async () => {
      let hasil;
      try {
        hasil = await apiClient.GET('/api/v1/pengunduran-diri/{pengunduran_id}/', {
          params: { path: { pengunduran_id: pengunduranId as number } },
        });
      } catch (err) {
        throw new ApiError(normalizeApiError(null), { cause: err });
      }
      if (hasil.error || !hasil.data) {
        throw new ApiError(normalizeApiError(hasil.error, hasil.response.status));
      }
      return hasil.data;
    },
  });
}

export interface ProsesResignPayload {
  pengunduranId: number;
  keputusan: KeputusanResign;
  catatan?: string;
  beritaAcara?: File | null;
  onProgress?: (persen: number) => void;
}

export function useProsesResignMutation() {
  const queryClient = useQueryClient();

  return useMutation<PengunduranDiriDetail, ApiError, ProsesResignPayload>({
    mutationFn: async ({ pengunduranId, keputusan, catatan = '', beritaAcara, onProgress }) => {
      if (beritaAcara) {
        const formData = new FormData();
        formData.append('keputusan', keputusan);
        formData.append('catatan', catatan);
        formData.append('berita_acara', beritaAcara);
        return uploadFormData<PengunduranDiriDetail>(
          `/api/v1/pengunduran-diri/${pengunduranId}/proses/`,
          formData,
          onProgress,
        );
      }

      let hasil;
      try {
        hasil = await apiClient.POST('/api/v1/pengunduran-diri/{pengunduran_id}/proses/', {
          params: { path: { pengunduran_id: pengunduranId } },
          body: {
            keputusan,
            catatan,
          },
        });
      } catch (err) {
        throw new ApiError(normalizeApiError(null), { cause: err });
      }
      if (hasil.error || !hasil.data) {
        throw new ApiError(normalizeApiError(hasil.error, hasil.response.status));
      }
      return hasil.data;
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pengunduranDiri.all });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.pengunduranDiri.detail(variables.pengunduranId),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.anggota.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}
