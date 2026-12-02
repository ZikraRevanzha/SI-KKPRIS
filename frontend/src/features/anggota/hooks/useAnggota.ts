import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient, normalizeApiError, uploadFormData } from '@/api/client';
import { queryKeys, type AnggotaListParams } from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { DEFAULT_INFINITE_PAGE_SIZE, hitungHalamanBerikutnya } from '@/lib/pagination';
import type { AnggotaBaruFormValues, AnggotaEditFormValues } from '../schemas/anggotaSchemas';

export type AnggotaRingkasan = components['schemas']['AnggotaRingkasan'];
export type AnggotaPaginated = components['schemas']['AnggotaPaginated'];
export type AnggotaItem = components['schemas']['AnggotaItem'];
export type AnggotaDetail = components['schemas']['AnggotaDetail'];

export function useAnggotaRingkasan() {
  return useQuery<AnggotaRingkasan, ApiError>({
    queryKey: queryKeys.anggota.ringkasan(),
    queryFn: async () => {
      let hasil;
      try {
        hasil = await apiClient.GET('/api/v1/anggota/ringkasan/');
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

export function useAnggotaList(params: Omit<AnggotaListParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<AnggotaPaginated, ApiError>({
    queryKey: queryKeys.anggota.list({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      let hasil;
      try {
        hasil = await apiClient.GET('/api/v1/anggota/', {
          params: {
            query: {
              q: params.q || undefined,
              status: params.status || undefined,
              jenis_simpanan: params.jenis_simpanan || undefined,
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

export function useAnggotaDetail(anggotaId: number | null) {
  return useQuery<AnggotaDetail, ApiError>({
    queryKey: queryKeys.anggota.detail(anggotaId ?? 0),
    enabled: anggotaId !== null && anggotaId > 0,
    queryFn: async () => {
      let hasil;
      try {
        hasil = await apiClient.GET('/api/v1/anggota/{anggota_id}/', {
          params: { path: { anggota_id: anggotaId as number } },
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

export interface BuatAnggotaPayload {
  values: AnggotaBaruFormValues;
  berkasKtp?: File | null;
  onProgress?: (persen: number) => void;
}

export function useBuatAnggotaMutation() {
  const queryClient = useQueryClient();

  return useMutation<AnggotaDetail, ApiError, BuatAnggotaPayload>({
    mutationFn: async ({ values, berkasKtp, onProgress }) => {
      const formData = new FormData();
      formData.append('nama', values.nama);
      formData.append('nik', values.nik);
      formData.append('status_kepegawaian', values.status_kepegawaian);
      formData.append('masa_dinas_tahun', values.masa_dinas_tahun);
      formData.append('no_hp', values.no_hp);
      formData.append('tanggal_masuk', values.tanggal_masuk);
      formData.append('cicilan_simpanan_pokok', values.cicilan_simpanan_pokok);
      formData.append('cicilan_simpanan_khusus', values.cicilan_simpanan_khusus);
      if (berkasKtp) {
        formData.append('berkas_ktp', berkasKtp);
      }

      return uploadFormData<AnggotaDetail>('/api/v1/anggota/', formData, onProgress);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.anggota.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export interface EditAnggotaPayload {
  anggotaId: number;
  values: AnggotaEditFormValues;
}

export function useEditAnggotaMutation() {
  const queryClient = useQueryClient();

  return useMutation<AnggotaDetail, ApiError, EditAnggotaPayload>({
    mutationFn: async ({ anggotaId, values }) => {
      let hasil;
      try {
        hasil = await apiClient.PATCH('/api/v1/anggota/{anggota_id}/', {
          params: { path: { anggota_id: anggotaId } },
          body: {
            nama: values.nama,
            nik: values.nik,
            status_kepegawaian: values.status_kepegawaian,
            masa_dinas_tahun: parseInt(values.masa_dinas_tahun, 10),
            no_hp: values.no_hp,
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
      void queryClient.invalidateQueries({ queryKey: queryKeys.anggota.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.anggota.detail(variables.anggotaId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}

export interface NonaktifkanAnggotaPayload {
  anggotaId: number;
  alasan?: string;
}

export function useNonaktifkanAnggotaMutation() {
  const queryClient = useQueryClient();

  return useMutation<AnggotaDetail, ApiError, NonaktifkanAnggotaPayload>({
    mutationFn: async ({ anggotaId, alasan = '' }) => {
      let hasil;
      try {
        hasil = await apiClient.POST('/api/v1/anggota/{anggota_id}/nonaktifkan/', {
          params: { path: { anggota_id: anggotaId } },
          body: { alasan },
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
      void queryClient.invalidateQueries({ queryKey: queryKeys.anggota.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.anggota.detail(variables.anggotaId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
    },
  });
}
