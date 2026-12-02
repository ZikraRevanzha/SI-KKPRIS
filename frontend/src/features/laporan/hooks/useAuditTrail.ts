import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient, ApiError, normalizeApiError } from '@/api/client';
import { queryKeys, type AuditTrailListParams } from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { DEFAULT_INFINITE_PAGE_SIZE, hitungHalamanBerikutnya } from '@/lib/pagination';

export type AuditTrailReferensiData = components['schemas']['AuditTrailReferensi'];
export type AuditTrailPaginatedData = components['schemas']['AuditTrailPaginated'];
export type AuditTrailItem = components['schemas']['AuditTrailItem'];

export function useAuditTrailReferensi() {
  return useQuery<AuditTrailReferensiData, ApiError>({
    queryKey: queryKeys.auditTrail.referensi(),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/audit-trail/referensi/');
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useAuditTrailList(params: Omit<AuditTrailListParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<AuditTrailPaginatedData, ApiError>({
    queryKey: queryKeys.auditTrail.list({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await apiClient.GET('/api/v1/audit-trail/', {
        params: {
          query: {
            q: params.q || undefined,
            peran: params.peran || undefined,
            pengguna_id: params.pengguna_id || undefined,
            aksi: params.aksi || undefined,
            tanggal_mulai: params.tanggal_mulai || undefined,
            tanggal_selesai: params.tanggal_selesai || undefined,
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
