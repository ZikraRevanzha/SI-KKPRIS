import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient, ApiError, normalizeApiError } from '@/api/client';
import { queryKeys, type AuditTrailListParams } from '@/api/queryKeys';
import type { components } from '@/api/schema';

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

export function useAuditTrailList(params: AuditTrailListParams) {
  return useQuery<AuditTrailPaginatedData, ApiError>({
    queryKey: queryKeys.auditTrail.list(params),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/audit-trail/', {
        params: {
          query: {
            q: params.q || undefined,
            peran: params.peran || undefined,
            pengguna_id: params.pengguna_id || undefined,
            aksi: params.aksi || undefined,
            tanggal_mulai: params.tanggal_mulai || undefined,
            tanggal_selesai: params.tanggal_selesai || undefined,
            page: params.page,
            page_size: params.page_size,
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
