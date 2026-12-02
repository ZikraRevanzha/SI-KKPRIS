import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient, ApiError, downloadFile, normalizeApiError } from '@/api/client';
import {
  queryKeys,
  type LaporanKeuanganJurnalParams,
  type LaporanKeuanganParams,
} from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { DEFAULT_INFINITE_PAGE_SIZE, hitungHalamanBerikutnya } from '@/lib/pagination';

export type LaporanKeuanganRingkasanData = components['schemas']['LaporanKeuanganRingkasan'];
export type BarisJurnalLaporanPaginatedData =
  components['schemas']['BarisJurnalLaporanPaginated'];
export type BarisJurnalLaporanItem = components['schemas']['BarisJurnalLaporan'];
export type TabLaporan = 'SIMPANAN' | 'PEMBIAYAAN' | 'KAS_MASUK_KELUAR';
export type PeriodeLaporan = 'TAHUNAN' | 'TW1' | 'TW2' | 'TW3' | 'TW4';

export function useLaporanKeuanganRingkasan(params: LaporanKeuanganParams) {
  return useQuery<LaporanKeuanganRingkasanData, ApiError>({
    queryKey: queryKeys.laporanKeuangan.ringkasan(params),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET('/api/v1/laporan-keuangan/', {
        params: {
          query: {
            tab: params.tab,
            periode: params.periode,
            tahun: params.tahun,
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

export function useLaporanKeuanganJurnal(params: Omit<LaporanKeuanganJurnalParams, 'page'>) {
  const pageSize = params.page_size ?? DEFAULT_INFINITE_PAGE_SIZE;
  return useInfiniteQuery<BarisJurnalLaporanPaginatedData, ApiError>({
    queryKey: queryKeys.laporanKeuangan.jurnal({ ...params, page_size: pageSize }),
    initialPageParam: 1,
    getNextPageParam: hitungHalamanBerikutnya,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await apiClient.GET('/api/v1/laporan-keuangan/jurnal/', {
        params: {
          query: {
            tab: params.tab,
            periode: params.periode,
            tahun: params.tahun,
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

export async function eksporLaporanKeuangan(
  params: LaporanKeuanganParams,
  formatFile: 'pdf' | 'xlsx',
): Promise<void> {
  const search = new URLSearchParams();
  const tab = params.tab ?? 'SIMPANAN';
  const periode = params.periode ?? 'TAHUNAN';
  const tahun = params.tahun ?? new Date().getFullYear();

  search.set('tab', tab);
  search.set('periode', periode);
  search.set('tahun', String(tahun));
  search.set('format_file', formatFile);

  const ext = formatFile === 'xlsx' ? 'xlsx' : 'pdf';
  const namaFile = `Laporan_Keuangan_SI-KKPRIS_${tab}_${periode}_${tahun}.${ext}`;
  await downloadFile(`/api/v1/laporan-keuangan/ekspor/?${search.toString()}`, namaFile);
}
