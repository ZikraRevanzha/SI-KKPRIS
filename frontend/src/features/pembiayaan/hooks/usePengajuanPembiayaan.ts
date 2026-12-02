import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiError, normalizeApiError, uploadFormData } from '@/api/client';
import { queryKeys, type PembiayaanSimulasiParams } from '@/api/queryKeys';
import type { components } from '@/api/schema';
import { apakahNominalPositif } from '@/lib/format';
import type { AjukanPembiayaanFormValues } from '../schemas/pembiayaanSchemas';

export type ReferensiPengajuanResponse = components['schemas']['ReferensiPengajuan'];
export type JenisAkadKartuItem = components['schemas']['JenisAkadKartu'];
export type JenisAgunanOpsiItem = components['schemas']['JenisAgunanOpsi'];
export type SimulasiPembiayaanResponse = components['schemas']['SimulasiPembiayaanOutput'];
export type PengajuanPembiayaanResponse = components['schemas']['PengajuanPembiayaanOutput'];

export function useReferensiPengajuan() {
  return useQuery<ReferensiPengajuanResponse, ApiError>({
    queryKey: queryKeys.pembiayaan.referensiPengajuan(),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        '/api/v1/pembiayaan/referensi-pengajuan/',
      );
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export function useSimulasiPembiayaan(params: PembiayaanSimulasiParams, aktif: boolean) {
  const inputLayak =
    aktif &&
    apakahNominalPositif(params.harga_pokok) &&
    Number.isInteger(params.tenor_bulan) &&
    params.tenor_bulan >= 1 &&
    params.tenor_bulan <= 72;

  return useQuery<SimulasiPembiayaanResponse, ApiError>({
    queryKey: queryKeys.pembiayaan.simulasi(params),
    enabled: inputLayak,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error, response } = await apiClient.POST('/api/v1/pembiayaan/simulasi/', {
        body: {
          jenis_akad_id: params.jenis_akad_id,
          harga_pokok: params.harga_pokok,
          tenor_bulan: params.tenor_bulan,
        },
      });
      if (error || !data) {
        throw new ApiError(normalizeApiError(error, response.status));
      }
      return data;
    },
  });
}

export interface AjukanPembiayaanPayload {
  values: AjukanPembiayaanFormValues;
  berkasAgunan: File | null;
  idempotencyKey: string;
  onProgress?: (persen: number) => void;
}

export function useAjukanPembiayaanMutation() {
  const queryClient = useQueryClient();

  return useMutation<PengajuanPembiayaanResponse, ApiError, AjukanPembiayaanPayload>({
    mutationFn: async ({ values, berkasAgunan, idempotencyKey, onProgress }) => {
      const formData = new FormData();
      formData.append('jenis_akad_id', String(values.jenis_akad_id));
      formData.append('harga_pokok', values.harga_pokok);
      formData.append('tenor_bulan', String(values.tenor_bulan));
      if (values.tujuan_pembiayaan) {
        formData.append('tujuan_pembiayaan', values.tujuan_pembiayaan);
      }
      if (values.jenis_agunan) {
        formData.append('jenis_agunan', values.jenis_agunan);
      }
      if (values.no_registrasi) {
        formData.append('no_registrasi', values.no_registrasi);
      }
      if (values.nilai_taksiran) {
        formData.append('nilai_taksiran', values.nilai_taksiran);
      }
      if (berkasAgunan) {
        formData.append('berkas_agunan', berkasAgunan);
      }
      formData.append('idempotency_key', idempotencyKey);

      return uploadFormData<PengajuanPembiayaanResponse>(
        '/api/v1/pembiayaan/ajukan/',
        formData,
        onProgress,
      );
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.pembiayaan.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.berandaAnggota() }),
      ]);
    },
  });
}
