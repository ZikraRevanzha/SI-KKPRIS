import { useQuery } from '@tanstack/react-query';
import { apiClient, ApiError, downloadFile, normalizeApiError } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import type { components } from '@/api/schema';

export type KuitansiDetailResponseData = components['schemas']['KuitansiDetailResponse'];
export type KuitansiSimpananDetailData = components['schemas']['KuitansiSimpananDetail'];
export type KuitansiAngsuranDetailData = components['schemas']['KuitansiAngsuranDetail'];

export function useKuitansiDetail(noKuitansi: string | null) {
  return useQuery<KuitansiDetailResponseData, ApiError>({
    queryKey: queryKeys.kuitansi.detail(noKuitansi ?? ''),
    enabled: Boolean(noKuitansi),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/kuitansi/{no_kuitansi}/', {
        params: {
          path: { no_kuitansi: noKuitansi ?? '' },
        },
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export async function unduhKuitansiPdf(noKuitansi: string): Promise<void> {
  const aman = encodeURIComponent(noKuitansi);
  await downloadFile(`/api/v1/kuitansi/${aman}/pdf/`, `Kuitansi_${noKuitansi}.pdf`);
}
