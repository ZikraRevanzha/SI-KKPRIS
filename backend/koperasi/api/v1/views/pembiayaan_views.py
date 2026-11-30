"""
View REST API v1 tipis untuk Modul Pembiayaan — Tahap 12A & 12B
(Simulasi, Pengajuan, Agunan, Daftar, Detail, Persetujuan Kas Two-Man Rule, Realisasi).
Seluruh logika bisnis berada pada koperasi.services.pembiayaan_service.
"""

import mimetypes
from pathlib import Path
from django.conf import settings
from django.http import FileResponse, Http404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiExample, OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from koperasi.api.v1.pagination import StandarPagination
from koperasi.api.v1.permissions import (
    IsAnggota,
    IsBendahara,
    IsBendaharaAtauKetua,
    IsKetua,
)
from koperasi.api.v1.serializers.auth_serializers import GalatSeragamSerializer
from koperasi.api.v1.serializers.pembiayaan_serializers import (
    AjukanPembiayaanInputSerializer,
    KeputusanOtorisasiInputSerializer,
    PembiayaanDetailOutputSerializer,
    PembiayaanListItemSerializer,
    PembiayaanPaginatedSerializer,
    PembiayaanRingkasanSerializer,
    PembiayaanSayaRingkasanSerializer,
    PengajuanPembiayaanOutputSerializer,
    PersetujuanKasRingkasanSerializer,
    RealisasiPencairanInputSerializer,
    ReferensiPengajuanSerializer,
    SimulasiPembiayaanInputSerializer,
    SimulasiPembiayaanOutputSerializer,
)
from koperasi.models import NamaAkadChoices, Pembiayaan, Pengguna
from koperasi.services import pembiayaan_service
from koperasi.services.auth_service import ambil_ip_klien


def _serialisasi_pengajuan_pembiayaan(pmb: Pembiayaan) -> dict:
    rincian = Pembiayaan.hitungRincianAngsuran(
        harga_pokok=pmb.harga_pokok,
        margin_persen=pmb.margin_persen,
        tenor_bulan=pmb.tenor_bulan,
    )
    angsuran_terakhir = rincian[-1][2]
    daftar_agunan = [
        {
            'id': ag.id,
            'jenis_agunan': ag.jenis_agunan,
            'jenis_agunan_label': ag.get_jenis_agunan_display(),
            'no_registrasi': ag.no_registrasi,
            'nilai_taksiran': ag.nilai_taksiran,
            'ada_berkas': bool(ag.berkas_url),
            'berkas_endpoint': (
                f'/api/v1/pembiayaan/agunan/{ag.id}/berkas/' if ag.berkas_url else None
            ),
        }
        for ag in pmb.agunan_list.all()
    ]
    return {
        'id': pmb.id,
        'no_pembiayaan': pmb.no_pembiayaan,
        'no_antrean': pmb.no_antrean,
        'tanggal_pengajuan': pmb.tanggal_pengajuan,
        'anggota_id': pmb.anggota_id,
        'anggota_no': pmb.anggota.no_anggota,
        'anggota_nama': pmb.anggota.nama,
        'jenis_akad_id': pmb.jenis_akad_id,
        'jenis_akad_kode': pmb.jenis_akad.kode,
        'jenis_akad_nama': pmb.jenis_akad.nama,
        'jenis_akad_label': pmb.jenis_akad.get_nama_display(),
        'harga_pokok': pmb.harga_pokok,
        'margin_persen': pmb.margin_persen,
        'margin_bersifat_sementara': True,  # PENDING PND-01
        'kode_pending_margin': 'PND-01',
        'total_margin': pmb.total_margin,
        'total_kewajiban': pmb.total_kewajiban,
        'tenor_bulan': pmb.tenor_bulan,
        'angsuran_bulanan': pmb.angsuran_bulanan,
        'angsuran_terakhir': angsuran_terakhir,
        'tujuan_pembiayaan': pmb.tujuan_pembiayaan,
        'status': pmb.status,
        'status_label': pmb.get_status_display(),
        'wajib_agunan': pmb.harga_pokok > pmb.jenis_akad.plafon_tanpa_agunan,
        'agunan': daftar_agunan,
    }


class PembiayaanReferensiPengajuanAPIView(APIView):
    """Mengembalikan data referensi untuk Wizard 3 Langkah Ajukan Pembiayaan (Anggota)."""

    permission_classes = [IsAnggota]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_referensi_pengajuan',
        summary='Ambil data referensi pengajuan pembiayaan syariah',
        description=(
            'Hanya Anggota. Mengembalikan daftar 3 skema akad syariah (Murabahah, Ijarah, Hawalah), '
            'status periode pengajuan tanggal 1–20, estimasi nomor antrean berikutnya, nilai margin sementara '
            'dari konfigurasi (PND-01), batas agunan Rp70.000.000, pilihan tenor (maks 72 bulan), '
            'dan daftar pilihan jenis agunan.'
        ),
        responses={
            200: ReferensiPengajuanSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Profil anggota tidak ditemukan.'),
        },
    )
    def get(self, request):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        data = pembiayaan_service.ambil_referensi_pengajuan(pengguna)
        serializer = ReferensiPengajuanSerializer(data)
        return Response(serializer.data, status=status.HTTP_200_OK)


class PembiayaanSimulasiAPIView(APIView):
    """Menghitung simulasi pembiayaan syariah metode margin flat di server."""

    permission_classes = [IsAnggota]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_simulasi',
        summary='Hitung simulasi angsuran pembiayaan syariah (margin flat)',
        description=(
            'Hanya Anggota. Menghitung simulasi angsuran di server menggunakan Decimal(15,2) ROUND_HALF_UP '
            '(angsuran terakhir menyerap sisa pembulatan) dengan margin sementara dari konfigurasi (PND-01). '
            'Tenor maksimal 72 bulan. Menandakan wajib_agunan=true jika harga_pokok > Rp70.000.000.'
        ),
        request=SimulasiPembiayaanInputSerializer,
        examples=[
            OpenApiExample(
                'Simulasi Murabahah Rp12 Juta Tenor 12 Bulan',
                value={
                    'jenis_akad_id': 1,
                    'harga_pokok': '12000000.00',
                    'tenor_bulan': 12,
                },
                request_only=True,
            ),
        ],
        responses={
            200: SimulasiPembiayaanOutputSerializer,
            400: OpenApiResponse(
                response=GalatSeragamSerializer,
                description='Validasi gagal (nominal <= 0, format bukan string, tenor > 72, atau akad tidak ditemukan).',
            ),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
        },
    )
    def post(self, request):
        input_ser = SimulasiPembiayaanInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)

        hasil = pembiayaan_service.simulasi_pembiayaan(
            harga_pokok=input_ser.validated_data['harga_pokok'],
            tenor_bulan=input_ser.validated_data['tenor_bulan'],
            jenis_akad_id=input_ser.validated_data.get('jenis_akad_id'),
        )
        output_ser = SimulasiPembiayaanOutputSerializer(hasil)
        return Response(output_ser.data, status=status.HTTP_200_OK)


class PembiayaanAjukanAPIView(APIView):
    """Menerima pengajuan pembiayaan syariah baru (multipart/form-data atau JSON) oleh Anggota."""

    permission_classes = [IsAnggota]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_ajukan',
        summary='Ajukan pembiayaan syariah baru beserta agunan (jika > Rp70 juta)',
        description=(
            'Hanya Anggota berstatus AKTIF pada tanggal 1 s.d. 20 setiap bulan (tanggal ditentukan server). '
            'Nominal pokok tepat Rp70.000.000 lolos tanpa agunan; di atas Rp70.000.000 wajib melampirkan '
            'jenis_agunan, no_registrasi, dan berkas_agunan (PDF/JPG/JPEG/PNG maks. 5 MB) melalui multipart/form-data. '
            'Mendukung idempotency_key (body atau header Idempotency-Key) untuk mencegah pengiriman ganda.'
        ),
        request={
            'multipart/form-data': AjukanPembiayaanInputSerializer,
            'application/json': AjukanPembiayaanInputSerializer,
        },
        responses={
            201: PengajuanPembiayaanOutputSerializer,
            400: OpenApiResponse(
                response=GalatSeragamSerializer,
                description=(
                    'Validasi gagal: di luar tanggal 1–20, tenor > 72, agunan wajib tidak lengkap, '
                    'format/ukuran berkas ditolak, anggota non-aktif, atau pengiriman ganda.'
                ),
            ),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Profil anggota tidak ditemukan.'),
        },
    )
    def post(self, request):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        anggota = getattr(pengguna, 'profil_anggota', None)
        if anggota is None:
            raise Http404('Profil keanggotaan tidak ditemukan pada akun ini.')

        input_ser = AjukanPembiayaanInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)
        validated = input_ser.validated_data

        header_idem = (request.headers.get('Idempotency-Key') or '').strip()
        body_idem = (validated.get('idempotency_key') or '').strip()
        kunci_idem = body_idem or header_idem or None

        # Tanggal pengajuan dan margin sementara selalu dikontrol server pada REST API
        data_pengajuan = {
            'jenis_akad_id': validated['jenis_akad_id'],
            'harga_pokok': validated['harga_pokok'],
            'tenor_bulan': validated['tenor_bulan'],
            'tujuan_pembiayaan': validated.get('tujuan_pembiayaan', ''),
            'jenis_agunan': validated.get('jenis_agunan', ''),
            'no_registrasi': validated.get('no_registrasi', ''),
            'nilai_taksiran': validated.get('nilai_taksiran', ''),
            'tanggal_pengajuan': pembiayaan_service.ambil_tanggal_hari_ini(),
        }

        pembiayaan = pembiayaan_service.ajukan_pembiayaan(
            anggota=anggota,
            data_pengajuan=data_pengajuan,
            berkas_agunan=validated.get('berkas_agunan'),
            ip_address=ambil_ip_klien(request),
            wajib_berkas_fisik=True,
            validasi_ketat_agunan=True,
            idempotency_key=kunci_idem,
        )
        pembiayaan = (
            Pembiayaan.objects.select_related('anggota', 'jenis_akad')
            .prefetch_related('agunan_list')
            .get(pk=pembiayaan.id)
        )
        output_ser = PengajuanPembiayaanOutputSerializer(
            _serialisasi_pengajuan_pembiayaan(pembiayaan)
        )
        return Response(output_ser.data, status=status.HTTP_201_CREATED)


class PembiayaanAgunanBerkasAPIView(APIView):
    """Mengunduh berkas dokumen agunan secara terotorisasi."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_agunan_berkas',
        summary='Unduh berkas dokumen agunan',
        description=(
            'Bendahara dan Ketua dapat mengunduh seluruh berkas agunan; '
            'Anggota hanya dapat mengunduh berkas agunan milik pembiayaannya sendiri.'
        ),
        responses={
            200: OpenApiTypes.BINARY,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Bukan pemilik berkas agunan.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Berkas agunan tidak ditemukan.'),
        },
    )
    def get(self, request, agunan_id: int):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        path_berkas, nama_berkas = pembiayaan_service.ambil_berkas_agunan(pengguna, agunan_id)
        mime_type, _ = mimetypes.guess_type(nama_berkas)
        return FileResponse(
            open(path_berkas, 'rb'),
            as_attachment=True,
            filename=nama_berkas,
            content_type=mime_type or 'application/octet-stream',
        )



# ============================================================================
# HELPER SERIALISASI TAHAP 12B
# ============================================================================

def _serialisasi_log_persetujuan(log) -> dict | None:
    if log is None:
        return None
    return {
        'id': log.id,
        'level_persetujuan': log.level_persetujuan,
        'keputusan': log.keputusan,
        'keputusan_label': log.get_keputusan_display(),
        'catatan': log.catatan,
        'pejabat_id': log.pejabat_id,
        'pejabat_nama': log.pejabat.nama_lengkap,
        'waktu_keputusan': log.waktu_keputusan,
    }


def _cek_berkas_fisik_media(berkas_url: str | None) -> bool:
    url = (berkas_url or '').strip()
    if not url:
        return False
    rel = url[6:] if url.startswith('media/') else url.lstrip('/')
    media_root = Path(settings.MEDIA_ROOT).resolve()
    target_path = (media_root / rel).resolve()
    try:
        target_path.relative_to(media_root)
    except ValueError:
        return False
    return target_path.is_file()


def _serialisasi_realisasi(realisasi, pembiayaan_id: int) -> dict | None:
    if realisasi is None:
        return None
    ada_fisik = _cek_berkas_fisik_media(realisasi.bukti_transfer_url)
    return {
        'id': realisasi.id,
        'tanggal_realisasi': realisasi.tanggal_realisasi,
        'metode_pencairan': realisasi.metode_pencairan,
        'metode_pencairan_label': realisasi.get_metode_pencairan_display(),
        'nomor_referensi_bank': realisasi.nomor_referensi_bank,
        'nominal_cair': realisasi.nominal_cair,
        'bendahara_id': realisasi.bendahara_id,
        'bendahara_nama': realisasi.bendahara.nama_lengkap,
        'ada_bukti_fisik': ada_fisik,
        'bukti_endpoint': (
            f'/api/v1/pembiayaan/{pembiayaan_id}/realisasi/bukti/' if ada_fisik else None
        ),
        'created_at': realisasi.created_at,
    }


def _serialisasi_baris_pembiayaan(baris: dict) -> dict:
    pmb = baris['obj']
    return {
        'id': pmb.id,
        'no_pembiayaan': pmb.no_pembiayaan,
        'no_antrean': pmb.no_antrean,
        'tanggal_pengajuan': pmb.tanggal_pengajuan,
        'tanggal_cair': pmb.tanggal_cair,
        'anggota_id': pmb.anggota_id,
        'anggota_no': pmb.anggota.no_anggota,
        'anggota_nama': pmb.anggota.nama,
        'jenis_akad_id': pmb.jenis_akad_id,
        'jenis_akad_kode': pmb.jenis_akad.kode,
        'jenis_akad_nama': pmb.jenis_akad.nama,
        'jenis_akad_label': pmb.jenis_akad.get_nama_display(),
        'harga_pokok': pmb.harga_pokok,
        'margin_persen': pmb.margin_persen,
        'porsi_margin_bulanan': baris['porsi_margin_bulanan'],
        'total_margin': pmb.total_margin,
        'total_kewajiban': pmb.total_kewajiban,
        'tenor_bulan': pmb.tenor_bulan,
        'angsuran_bulanan': pmb.angsuran_bulanan,
        'angsuran_terakhir': baris['angsuran_terakhir'],
        'tujuan_pembiayaan': pmb.tujuan_pembiayaan,
        'status': pmb.status,
        'status_label': pmb.get_status_display(),
        'lunas_count': baris['lunas_count'],
        'persen_progress': baris['persen_progress'],
        'sisa_kewajiban': baris['sisa_kewajiban'],
        'wajib_agunan': baris['wajib_agunan'],
        'ada_agunan': baris['agunan'] is not None,
        'verifikasi_bendahara': _serialisasi_log_persetujuan(baris['verifikasi_bendahara']),
        'persetujuan_ketua': _serialisasi_log_persetujuan(baris['persetujuan_ketua']),
    }


def _serialisasi_detail_pembiayaan(detail: dict) -> dict:
    pmb = detail['pembiayaan']
    simulasi = detail['simulasi']
    daftar_agunan = [
        {
            'id': ag.id,
            'jenis_agunan': ag.jenis_agunan,
            'jenis_agunan_label': ag.get_jenis_agunan_display(),
            'no_registrasi': ag.no_registrasi,
            'nilai_taksiran': ag.nilai_taksiran,
            'ada_berkas': _cek_berkas_fisik_media(ag.berkas_url),
            'berkas_endpoint': (
                f'/api/v1/pembiayaan/agunan/{ag.id}/berkas/'
                if _cek_berkas_fisik_media(ag.berkas_url)
                else None
            ),
        }
        for ag in detail['daftar_agunan']
    ]
    is_hawalah = pmb.jenis_akad.nama == NamaAkadChoices.HAWALAH
    return {
        'id': pmb.id,
        'no_pembiayaan': pmb.no_pembiayaan,
        'no_antrean': pmb.no_antrean,
        'tanggal_pengajuan': pmb.tanggal_pengajuan,
        'tanggal_cair': pmb.tanggal_cair,
        'anggota_id': pmb.anggota_id,
        'anggota_no': pmb.anggota.no_anggota,
        'anggota_nama': pmb.anggota.nama,
        'jenis_akad_id': pmb.jenis_akad_id,
        'jenis_akad_kode': pmb.jenis_akad.kode,
        'jenis_akad_nama': pmb.jenis_akad.nama,
        'jenis_akad_label': pmb.jenis_akad.get_nama_display(),
        'metode_margin': pmb.jenis_akad.metode_margin,
        'harga_pokok': pmb.harga_pokok,
        'margin_persen': pmb.margin_persen,
        'margin_bersifat_sementara': True,  # PENDING PND-01
        'kode_pending_margin': 'PND-01',
        'catatan_margin': pembiayaan_service.CATATAN_MARGIN_SEMENTARA,
        'kode_pending_akad': 'PND-02' if is_hawalah else None,
        'catatan_akad': pembiayaan_service.CATATAN_HAWALAH_SEMENTARA if is_hawalah else None,
        'porsi_pokok': simulasi['porsi_pokok'],
        'porsi_margin': simulasi['porsi_margin'],
        'total_margin': pmb.total_margin,
        'total_kewajiban': pmb.total_kewajiban,
        'tenor_bulan': pmb.tenor_bulan,
        'angsuran_bulanan': pmb.angsuran_bulanan,
        'angsuran_terakhir': simulasi['angsuran_terakhir'],
        'ada_selisih_pembulatan': simulasi['angsuran_terakhir'] != pmb.angsuran_bulanan,
        'tujuan_pembiayaan': pmb.tujuan_pembiayaan,
        'status': pmb.status,
        'status_label': pmb.get_status_display(),
        'wajib_agunan': pmb.harga_pokok > pmb.jenis_akad.plafon_tanpa_agunan,
        'lunas_count': detail['lunas_count'],
        'persen_progress': detail['persen_progress'],
        'sisa_kewajiban': detail['sisa_kewajiban'],
        'step_diajukan_selesai': detail['step_diajukan_selesai'],
        'step_ketua_selesai': detail['step_ketua_selesai'],
        'step_realisasi_selesai': detail['step_realisasi_selesai'],
        'agunan': daftar_agunan,
        'verifikasi_bendahara': _serialisasi_log_persetujuan(detail['log_verifikasi_bendahara']),
        'persetujuan_ketua': _serialisasi_log_persetujuan(detail['log_persetujuan_ketua']),
        'realisasi': _serialisasi_realisasi(detail['realisasi_obj'], pmb.id),
        'jadwal_sudah_terbit': detail['jadwal_sudah_terbit'],
        'kode_pending_jadwal': detail['kode_pending_jadwal'],
        'catatan_jadwal': detail['catatan_jadwal'],
        'total_pokok_jadwal': detail['total_pokok_jadwal'],
        'total_margin_jadwal': detail['total_margin_jadwal'],
        'total_angsuran_jadwal': detail['total_angsuran_jadwal'],
        'jadwal_angsuran': detail['jadwal_items'],
    }


# ============================================================================
# VIEWS TAHAP 12B: DAFTAR, EKSPOR, PEMBIAYAAN SAYA, DETAIL, VERIFIKASI,
#                  PERSETUJUAN KAS & REALISASI PENCAIRAN
# ============================================================================

class PembiayaanRingkasanAPIView(APIView):
    """Ringkasan 4 kartu statistik Daftar Pembiayaan untuk Bendahara & Ketua."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_ringkasan',
        summary='Ambil ringkasan statistik daftar pembiayaan',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan 4 metrik statistik halaman Daftar Pembiayaan '
            '(Total Pembiayaan, Pembiayaan Aktif, Total Angsuran Masuk, Sisa Pembiayaan) dalam string desimal.'
        ),
        responses={
            200: PembiayaanRingkasanSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        data = pembiayaan_service.ambil_ringkasan_daftar_pembiayaan()
        return Response(PembiayaanRingkasanSerializer(data).data, status=status.HTTP_200_OK)


class PembiayaanListAPIView(APIView):
    """Daftar berpaginasi seluruh pembiayaan untuk Bendahara & Ketua."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_list',
        summary='Daftar seluruh kontrak pembiayaan syariah (berpaginasi)',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan daftar kontrak pembiayaan berpaginasi '
            'dengan filter pencarian (q), nama akad (MURABAHAH/IJARAH/HAWALAH), dan status.'
        ),
        parameters=[
            OpenApiParameter('q', OpenApiTypes.STR, description='Cari no pembiayaan, nama/no anggota, atau tujuan.'),
            OpenApiParameter('akad', OpenApiTypes.STR, description='Filter akad: MURABAHAH, IJARAH, atau HAWALAH.'),
            OpenApiParameter('status', OpenApiTypes.STR, description='Filter status siklus hidup pembiayaan.'),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman (mulai dari 1).'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Jumlah data per halaman (maks 100).'),
        ],
        responses={
            200: PembiayaanPaginatedSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        qs = pembiayaan_service.ambil_queryset_pembiayaan(
            q=request.query_params.get('q', ''),
            akad=request.query_params.get('akad', ''),
            status_filter=request.query_params.get('status', ''),
        )
        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs, request, view=self)
        baris_list = pembiayaan_service.rakit_baris_pembiayaan(halaman)
        data = [_serialisasi_baris_pembiayaan(b) for b in baris_list]
        return paginator.get_paginated_response(PembiayaanListItemSerializer(data, many=True).data)


class PembiayaanEksporExcelAPIView(APIView):
    """Ekspor daftar pembiayaan syariah ke Excel (.xlsx) dengan presisi Decimal."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_ekspor',
        summary='Ekspor daftar pembiayaan ke Excel (.xlsx)',
        description=(
            'Hanya Bendahara atau Ketua. Mengunduh rekapitulasi daftar pembiayaan berformat .xlsx '
            'dengan presisi Decimal tanpa float(). Mendukung filter q, akad, dan status.'
        ),
        parameters=[
            OpenApiParameter('q', OpenApiTypes.STR, description='Filter kata kunci pencarian.'),
            OpenApiParameter('akad', OpenApiTypes.STR, description='Filter akad: MURABAHAH, IJARAH, atau HAWALAH.'),
            OpenApiParameter('status', OpenApiTypes.STR, description='Filter status pembiayaan.'),
        ],
        responses={
            200: OpenApiTypes.BINARY,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        output, filename = pembiayaan_service.buat_excel_daftar_pembiayaan(
            q=request.query_params.get('q', ''),
            akad=request.query_params.get('akad', ''),
            status_filter=request.query_params.get('status', ''),
        )
        return FileResponse(
            output,
            as_attachment=True,
            filename=filename,
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )


class PembiayaanSayaRingkasanAPIView(APIView):
    """Ringkasan kontrak pembiayaan pribadi untuk portal mandiri Anggota."""

    permission_classes = [IsAnggota]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_saya_ringkasan',
        summary='Ambil ringkasan pembiayaan pribadi anggota',
        description=(
            'Hanya Anggota. Mengembalikan total pokok pembiayaan, total terbayar, sisa kewajiban, '
            'jumlah kontrak aktif/menunggu, dan status periode pengajuan tanggal 1–20.'
        ),
        responses={
            200: PembiayaanSayaRingkasanSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Profil anggota tidak ditemukan.'),
        },
    )
    def get(self, request):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        data = pembiayaan_service.ambil_ringkasan_pembiayaan_saya(pengguna)
        return Response(PembiayaanSayaRingkasanSerializer(data).data, status=status.HTTP_200_OK)


class PembiayaanSayaListAPIView(APIView):
    """Daftar berpaginasi kontrak pembiayaan pribadi milik Anggota."""

    permission_classes = [IsAnggota]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_saya_list',
        summary='Daftar pembiayaan pribadi anggota (berpaginasi)',
        description='Hanya Anggota. Mengembalikan kontrak pembiayaan milik anggota yang sedang login.',
        parameters=[
            OpenApiParameter('status', OpenApiTypes.STR, description='Filter opsional status pembiayaan.'),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman (mulai dari 1).'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Jumlah data per halaman (maks 100).'),
        ],
        responses={
            200: PembiayaanPaginatedSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Profil anggota tidak ditemukan.'),
        },
    )
    def get(self, request):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        qs = pembiayaan_service.ambil_queryset_pembiayaan_saya(
            pengguna,
            status_filter=request.query_params.get('status', ''),
        )
        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs, request, view=self)
        baris_list = pembiayaan_service.rakit_baris_pembiayaan(halaman)
        data = [_serialisasi_baris_pembiayaan(b) for b in baris_list]
        return paginator.get_paginated_response(PembiayaanListItemSerializer(data, many=True).data)


class PersetujuanKasRingkasanAPIView(APIView):
    """Ringkasan 3 kartu statistik halaman Persetujuan Kas (Ketua & Bendahara)."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_persetujuan_kas_ringkasan',
        summary='Ambil ringkasan statistik persetujuan kas',
        description=(
            'Bendahara atau Ketua. Mengembalikan 3 kartu statistik halaman Persetujuan Kas: '
            'Pengajuan Kas, Menunggu Persetujuan, dan Disetujui.'
        ),
        responses={
            200: PersetujuanKasRingkasanSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        data = pembiayaan_service.ambil_ringkasan_persetujuan_kas()
        return Response(PersetujuanKasRingkasanSerializer(data).data, status=status.HTTP_200_OK)


class PersetujuanKasListAPIView(APIView):
    """Daftar berpaginasi antrean persetujuan pengeluaran kas (terurut prioritas Ketua)."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_persetujuan_kas_list',
        summary='Daftar antrean persetujuan kas (berpaginasi)',
        description=(
            'Bendahara atau Ketua. Mengembalikan daftar pengajuan pembiayaan terurut prioritas '
            'untuk otorisasi kas Ketua (Two-Man Rule): Menunggu Persetujuan Ketua tampil paling atas.'
        ),
        parameters=[
            OpenApiParameter('q', OpenApiTypes.STR, description='Cari no pembiayaan, nama/no anggota, atau tujuan.'),
            OpenApiParameter('status', OpenApiTypes.STR, description='Filter opsional status pembiayaan.'),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman (mulai dari 1).'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Jumlah data per halaman (maks 100).'),
        ],
        responses={
            200: PembiayaanPaginatedSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        daftar = pembiayaan_service.ambil_daftar_persetujuan_kas(
            q=request.query_params.get('q', ''),
            status_filter=request.query_params.get('status', ''),
        )
        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(daftar, request, view=self)
        baris_list = pembiayaan_service.rakit_baris_pembiayaan(halaman)
        data = [_serialisasi_baris_pembiayaan(b) for b in baris_list]
        return paginator.get_paginated_response(PembiayaanListItemSerializer(data, many=True).data)


class PembiayaanDetailAPIView(APIView):
    """Detail lengkap satu kontrak pembiayaan, status persetujuan, agunan, realisasi, & jadwal angsuran."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_detail',
        summary='Ambil detail pembiayaan dan kartu jadwal angsuran',
        description=(
            'Bendahara dan Ketua dapat melihat seluruh pembiayaan; Anggota hanya dapat melihat '
            'pembiayaan miliknya sendiri (403 untuk milik anggota lain). Mengembalikan ringkasan akad, '
            'status persetujuan 3 langkah, agunan, realisasi pencairan, dan kartu/pratinjau jadwal angsuran '
            'dengan invarian sum(jumlah_angsuran) == total_kewajiban.'
        ),
        responses={
            200: PembiayaanDetailOutputSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Bukan pemilik pembiayaan.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Data pembiayaan tidak ditemukan.'),
        },
    )
    def get(self, request, pembiayaan_id: int):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        detail = pembiayaan_service.ambil_detail_pembiayaan(pengguna, pembiayaan_id)
        return Response(
            PembiayaanDetailOutputSerializer(_serialisasi_detail_pembiayaan(detail)).data,
            status=status.HTTP_200_OK,
        )


class PembiayaanVerifikasiAPIView(APIView):
    """Verifikasi administrasi Level 1 oleh Bendahara (teruskan ke Ketua atau tolak)."""

    permission_classes = [IsBendahara]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_verifikasi',
        summary='Proses verifikasi administrasi pembiayaan (Level 1 Bendahara)',
        description=(
            'Hanya Bendahara. Memverifikasi pengajuan berstatus MENUNGGU_VERIFIKASI '
            '(DISETUJUI -> MENUNGGU_PERSETUJUAN_KETUA; DITOLAK -> DITOLAK) di dalam kunci select_for_update.'
        ),
        request=KeputusanOtorisasiInputSerializer,
        examples=[
            OpenApiExample(
                'Verifikasi Bendahara Disetujui',
                value={
                    'keputusan': 'DISETUJUI',
                    'catatan': 'Berkas pengajuan dan kelengkapan agunan sudah sesuai.',
                },
                request_only=True,
            ),
        ],
        responses={
            200: PembiayaanDetailOutputSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Validasi gagal atau status tidak memenuhi.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Data pembiayaan tidak ditemukan.'),
        },
    )
    def post(self, request, pembiayaan_id: int):
        input_ser = KeputusanOtorisasiInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)

        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        pembiayaan_service.verifikasi_bendahara(
            pembiayaan_id=pembiayaan_id,
            bendahara=pengguna,
            keputusan=input_ser.validated_data['keputusan'],
            catatan=input_ser.validated_data.get('catatan', ''),
            ip_address=ambil_ip_klien(request),
        )
        detail = pembiayaan_service.ambil_detail_pembiayaan(pengguna, pembiayaan_id)
        return Response(
            PembiayaanDetailOutputSerializer(_serialisasi_detail_pembiayaan(detail)).data,
            status=status.HTTP_200_OK,
        )


class PersetujuanKasProsesAPIView(APIView):
    """Otorisasi pengeluaran kas Level 2 oleh Ketua Koperasi (Two-Man Rule)."""

    permission_classes = [IsKetua]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_persetujuan_kas_proses',
        summary='Proses persetujuan pengeluaran kas oleh Ketua (Two-Man Rule)',
        description=(
            'Hanya Ketua Koperasi (Two-Man Rule). Menyetujui atau menolak pengeluaran kas pembiayaan '
            'di dalam kunci select_for_update. Persetujuan/penolakan ulang pada pembiayaan yang sudah '
            'diproses akan ditolak (HTTP 400).'
        ),
        request=KeputusanOtorisasiInputSerializer,
        examples=[
            OpenApiExample(
                'Persetujuan Kas Ketua',
                value={
                    'keputusan': 'DISETUJUI',
                    'catatan': 'Pengeluaran kas disetujui Ketua Koperasi.',
                },
                request_only=True,
            ),
        ],
        responses={
            200: PembiayaanDetailOutputSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Validasi gagal atau sudah diproses ulang.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Ketua Koperasi.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Data pembiayaan tidak ditemukan.'),
        },
    )
    def post(self, request, pembiayaan_id: int):
        input_ser = KeputusanOtorisasiInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)

        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        pembiayaan_service.setujui_pengeluaran_kas(
            pembiayaan_id=pembiayaan_id,
            pejabat=pengguna,
            keputusan=input_ser.validated_data['keputusan'],
            catatan=input_ser.validated_data.get('catatan', ''),
            ip_address=ambil_ip_klien(request),
        )
        detail = pembiayaan_service.ambil_detail_pembiayaan(pengguna, pembiayaan_id)
        return Response(
            PembiayaanDetailOutputSerializer(_serialisasi_detail_pembiayaan(detail)).data,
            status=status.HTTP_200_OK,
        )


class PembiayaanRealisasiAPIView(APIView):
    """Pencatatan realisasi pencairan off-system oleh Bendahara (setelah disetujui Ketua)."""

    permission_classes = [IsBendahara]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_realisasi',
        summary='Catat realisasi pencairan dana off-system (Bendahara)',
        description=(
            'Hanya Bendahara. Mencatat konfirmasi realisasi pencairan dana yang dilakukan di luar sistem '
            'untuk pembiayaan berstatus DISETUJUI_KETUA (Two-Man Rule). Realisasi sebelum persetujuan Ketua '
            'atau realisasi ganda ditolak (HTTP 400). Setelah tercatat, status menjadi AKTIF dan kartu '
            'JadwalAngsuran diterbitkan otomatis memakai fungsi tunggal Tahap 8B.'
        ),
        request={
            'multipart/form-data': RealisasiPencairanInputSerializer,
            'application/json': RealisasiPencairanInputSerializer,
        },
        responses={
            200: PembiayaanDetailOutputSerializer,
            400: OpenApiResponse(
                response=GalatSeragamSerializer,
                description='Belum disetujui Ketua (Two-Man Rule), sudah direalisasikan, atau validasi gagal.',
            ),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Data pembiayaan tidak ditemukan.'),
        },
    )
    def post(self, request, pembiayaan_id: int):
        input_ser = RealisasiPencairanInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)
        validated = input_ser.validated_data

        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        pembiayaan_service.catat_realisasi_pencairan(
            pembiayaan_id=pembiayaan_id,
            bendahara=pengguna,
            data_realisasi={
                'tanggal_realisasi': validated.get('tanggal_realisasi'),
                'metode_pencairan': validated.get('metode_pencairan'),
                'nomor_referensi_bank': validated.get('nomor_referensi_bank', ''),
                'nominal_cair': validated.get('nominal_cair', ''),
            },
            berkas_bukti=validated.get('bukti_transfer'),
            ip_address=ambil_ip_klien(request),
            validasi_ketat=True,
        )
        detail = pembiayaan_service.ambil_detail_pembiayaan(pengguna, pembiayaan_id)
        return Response(
            PembiayaanDetailOutputSerializer(_serialisasi_detail_pembiayaan(detail)).data,
            status=status.HTTP_200_OK,
        )


class PembiayaanRealisasiBuktiAPIView(APIView):
    """Mengunduh berkas bukti transfer realisasi pencairan secara terotorisasi."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Pembiayaan'],
        operation_id='pembiayaan_realisasi_bukti',
        summary='Unduh berkas bukti transfer realisasi pencairan',
        description=(
            'Bendahara dan Ketua dapat mengunduh seluruh bukti pencairan; '
            'Anggota hanya dapat mengunduh bukti pencairan milik pembiayaannya sendiri.'
        ),
        responses={
            200: OpenApiTypes.BINARY,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Bukan pemilik pembiayaan.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Berkas bukti tidak ditemukan.'),
        },
    )
    def get(self, request, pembiayaan_id: int):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        path_berkas, nama_berkas = pembiayaan_service.ambil_berkas_realisasi(pengguna, pembiayaan_id)
        mime_type, _ = mimetypes.guess_type(nama_berkas)
        return FileResponse(
            open(path_berkas, 'rb'),
            as_attachment=True,
            filename=nama_berkas,
            content_type=mime_type or 'application/octet-stream',
        )
