"""
View REST API v1 tipis untuk Modul Anggota & Kliring Pengunduran Diri (Tahap 10).
Seluruh logika bisnis berada pada koperasi.services.anggota_service.
"""

from django.http import FileResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from koperasi.api.v1.pagination import StandarPagination
from koperasi.api.v1.permissions import IsAnggota, IsBendahara, IsBendaharaAtauKetua
from koperasi.api.v1.serializers.anggota_serializers import (
    AnggotaCreateInputSerializer,
    AnggotaDetailSerializer,
    AnggotaItemSerializer,
    AnggotaNonaktifkanInputSerializer,
    AnggotaPaginatedSerializer,
    AnggotaRingkasanSerializer,
    AnggotaUpdateInputSerializer,
    PengunduranDiriAjukanInputSerializer,
    PengunduranDiriDetailSerializer,
    PengunduranDiriItemSerializer,
    PengunduranDiriPaginatedSerializer,
    PengunduranDiriProsesInputSerializer,
    PengunduranDiriSayaStatusSerializer,
)
from koperasi.api.v1.serializers.auth_serializers import GalatSeragamSerializer
from koperasi.models import Anggota, Pengguna, PengunduranDiri
from koperasi.services import anggota_service
from koperasi.services.auth_service import ambil_ip_klien


def _serialisasi_anggota_baris(anggota: Anggota, total_simpanan, sisa_pembiayaan) -> dict:
    return {
        'id': anggota.id,
        'pengguna_id': anggota.pengguna_id,
        'username': anggota.pengguna.username,
        'is_akun_aktif': bool(anggota.pengguna.is_aktif),
        'no_anggota': anggota.no_anggota,
        'nik': anggota.nik,
        'nama': anggota.nama,
        'status_kepegawaian': anggota.status_kepegawaian,
        'status_kepegawaian_label': anggota.get_status_kepegawaian_display(),
        'masa_dinas_tahun': anggota.masa_dinas_tahun,
        'no_hp': anggota.no_hp,
        'tanggal_masuk': anggota.tanggal_masuk,
        'tanggal_keluar': anggota.tanggal_keluar,
        'status': anggota.status,
        'status_label': anggota.get_status_display(),
        'total_simpanan': total_simpanan,
        'sisa_pembiayaan': sisa_pembiayaan,
    }


def _serialisasi_anggota_detail(detail: dict) -> dict:
    payload = _serialisasi_anggota_baris(
        detail['anggota'],
        detail['total_simpanan'],
        detail['sisa_pembiayaan'],
    )
    payload['rincian_simpanan'] = detail['rincian_simpanan']
    return payload


def _serialisasi_resign_item(resign: PengunduranDiri) -> dict:
    return {
        'id': resign.id,
        'anggota_id': resign.anggota_id,
        'anggota_no': resign.anggota.no_anggota,
        'anggota_nama': resign.anggota.nama,
        'anggota_status_kepegawaian': resign.anggota.status_kepegawaian,
        'anggota_status_kepegawaian_label': resign.anggota.get_status_kepegawaian_display(),
        'bendahara_id': resign.bendahara_id,
        'bendahara_nama': resign.bendahara.nama_lengkap if resign.bendahara else None,
        'tanggal_pengajuan': resign.tanggal_pengajuan,
        'alasan_keluar': resign.alasan_keluar,
        'surat_permohonan_url': resign.surat_permohonan_url,
        'surat_tersedia': anggota_service._berkas_fisik_tersedia(resign.surat_permohonan_url),
        'total_hak_simpanan': resign.total_hak_simpanan,
        'total_kewajiban_pembiayaan': resign.total_kewajiban_pembiayaan,
        'selisih_akhir': resign.selisih_akhir,
        'status_kliring': resign.status_kliring,
        'status_kliring_label': resign.get_status_kliring_display(),
        'status_pengajuan': resign.status_pengajuan,
        'status_pengajuan_label': resign.get_status_pengajuan_display(),
        'berita_acara_url': resign.berita_acara_url,
        'berita_acara_tersedia': anggota_service._berkas_fisik_tersedia(resign.berita_acara_url),
        'tanggal_keputusan': resign.tanggal_keputusan,
    }


class AnggotaRingkasanAPIView(APIView):
    """Mengembalikan 3 kartu statistik Data Anggota, antrean resign, dan opsi filter."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Anggota'],
        operation_id='anggota_ringkasan',
        summary='Ambil ringkasan statistik master anggota',
        description=(
            'Mengembalikan jumlah total anggota, anggota aktif, anggota nonaktif, '
            'jumlah pengajuan pengunduran diri menunggu verifikasi, pratinjau nomor anggota '
            'berikutnya, dan daftar jenis simpanan untuk filter.'
        ),
        responses={
            200: AnggotaRingkasanSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        ringkasan = anggota_service.ambil_ringkasan_anggota()
        serializer = AnggotaRingkasanSerializer(ringkasan)
        return Response(serializer.data, status=status.HTTP_200_OK)


class AnggotaListCreateAPIView(APIView):
    """Daftar paginasi anggota (Bendahara/Ketua) dan registrasi anggota baru (Bendahara)."""

    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsBendahara()]
        return [IsBendaharaAtauKetua()]

    @extend_schema(
        tags=['Anggota'],
        operation_id='anggota_list',
        summary='Daftar anggota koperasi (berpaginasi)',
        description=(
            'Mengembalikan daftar anggota berpaginasi (20 per halaman) dengan filter pencarian '
            '(nama, nomor anggota, NIK, nomor HP), status keanggotaan, dan kode jenis simpanan. '
            'Nominal simpanan dan sisa pembiayaan dikirim sebagai string desimal.'
        ),
        parameters=[
            OpenApiParameter('q', OpenApiTypes.STR, description='Cari nama, no anggota, NIK, atau no HP.'),
            OpenApiParameter(
                'status',
                OpenApiTypes.STR,
                description='Filter status anggota: AKTIF, PROSES_RESIGN, atau NON_AKTIF_KELUAR.',
            ),
            OpenApiParameter(
                'jenis_simpanan',
                OpenApiTypes.STR,
                description='Filter kode jenis simpanan (SPK, SWJ, SKH, SHR, SBR).',
            ),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman (mulai dari 1).'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Jumlah data per halaman (maks 100).'),
        ],
        responses={
            200: AnggotaPaginatedSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        q = request.query_params.get('q', '')
        filter_status = request.query_params.get('status', '')
        filter_jenis = request.query_params.get('jenis_simpanan', '')

        qs_anggota, jenis_terpilih = anggota_service.ambil_queryset_anggota(
            q=q,
            filter_status=filter_status,
            filter_jenis_simpanan=filter_jenis,
        )

        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs_anggota, request, view=self)
        baris_list = anggota_service.susun_baris_anggota(halaman, jenis_simpanan_terpilih=jenis_terpilih)
        data_items = [
            _serialisasi_anggota_baris(item['obj'], item['total_simpanan'], item['sisa_pembiayaan'])
            for item in baris_list
        ]
        serializer = AnggotaItemSerializer(data_items, many=True)
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        tags=['Anggota'],
        operation_id='anggota_create',
        summary='Daftarkan anggota koperasi baru',
        description=(
            'Hanya Bendahara. Nomor anggota dibuat otomatis di server (format KKP-YYYY-NNN). '
            'Otomatis membuat akun login anggota dan mencatat setoran awal Simpanan Pokok / Khusus '
            'sesuai skema cicilan yang dipilih. Mendukung JSON maupun multipart/form-data untuk berkas KTP.'
        ),
        request={
            'multipart/form-data': AnggotaCreateInputSerializer,
            'application/json': AnggotaCreateInputSerializer,
        },
        responses={
            201: AnggotaDetailSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Validasi gagal atau NIK duplikat.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
        },
    )
    def post(self, request):
        input_ser = AnggotaCreateInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)

        data_valid = dict(input_ser.validated_data)
        berkas_ktp = data_valid.pop('berkas_ktp', None)

        anggota_baru = anggota_service.buat_anggota_baru(
            bendahara=request.user,
            data_input=data_valid,
            berkas_ktp=berkas_ktp,
            ip_address=ambil_ip_klien(request),
        )
        detail = anggota_service.ambil_detail_anggota(anggota_baru.id)
        output_ser = AnggotaDetailSerializer(_serialisasi_anggota_detail(detail))
        return Response(output_ser.data, status=status.HTTP_201_CREATED)


class AnggotaDetailUpdateAPIView(APIView):
    """Detail profil anggota (Bendahara/Ketua) dan pembaruan profil (Bendahara)."""

    def get_permissions(self):
        if self.request.method == 'PATCH':
            return [IsBendahara()]
        return [IsBendaharaAtauKetua()]

    @extend_schema(
        tags=['Anggota'],
        operation_id='anggota_detail',
        summary='Ambil detail profil anggota',
        description=(
            'Mengembalikan profil lengkap anggota, total simpanan, rincian 5 skema simpanan, '
            'dan sisa kewajiban pembiayaan. Anggota tidak dapat mengakses endpoint ini.'
        ),
        responses={
            200: AnggotaDetailSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Anggota tidak ditemukan.'),
        },
    )
    def get(self, request, anggota_id: int):
        detail = anggota_service.ambil_detail_anggota(anggota_id)
        serializer = AnggotaDetailSerializer(_serialisasi_anggota_detail(detail))
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=['Anggota'],
        operation_id='anggota_update',
        summary='Perbarui data profil anggota',
        description='Hanya Bendahara. Memperbarui nama, NIK, status kepegawaian, masa dinas, atau nomor HP.',
        request=AnggotaUpdateInputSerializer,
        responses={
            200: AnggotaDetailSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Validasi gagal atau NIK duplikat.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Anggota tidak ditemukan.'),
        },
    )
    def patch(self, request, anggota_id: int):
        input_ser = AnggotaUpdateInputSerializer(data=request.data, partial=True)
        input_ser.is_valid(raise_exception=True)

        anggota = anggota_service.perbarui_data_anggota(
            bendahara=request.user,
            anggota_id=anggota_id,
            data_update=input_ser.validated_data,
            ip_address=ambil_ip_klien(request),
        )
        detail = anggota_service.ambil_detail_anggota(anggota.id)
        output_ser = AnggotaDetailSerializer(_serialisasi_anggota_detail(detail))
        return Response(output_ser.data, status=status.HTTP_200_OK)


class AnggotaNonaktifkanAPIView(APIView):
    """Menonaktifkan keanggotaan dan akun login anggota (khusus Bendahara)."""

    permission_classes = [IsBendahara]

    @extend_schema(
        tags=['Anggota'],
        operation_id='anggota_nonaktifkan',
        summary='Nonaktifkan keanggotaan anggota',
        description=(
            'Hanya Bendahara. Mengubah status anggota menjadi NON_AKTIF_KELUAR, '
            'mencatat tanggal keluar, dan menonaktifkan akun login pengguna. '
            'Menolak penonaktifan ganda dengan 400.'
        ),
        request=AnggotaNonaktifkanInputSerializer,
        responses={
            200: AnggotaDetailSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Anggota sudah non-aktif.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Anggota tidak ditemukan.'),
        },
    )
    def post(self, request, anggota_id: int):
        input_ser = AnggotaNonaktifkanInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)

        anggota = anggota_service.nonaktifkan_anggota(
            bendahara=request.user,
            anggota_id=anggota_id,
            alasan=input_ser.validated_data.get('alasan', ''),
            ip_address=ambil_ip_klien(request),
        )
        detail = anggota_service.ambil_detail_anggota(anggota.id)
        output_ser = AnggotaDetailSerializer(_serialisasi_anggota_detail(detail))
        return Response(output_ser.data, status=status.HTTP_200_OK)


class AnggotaSayaDetailAPIView(APIView):
    """Mengembalikan profil lengkap milik Anggota yang sedang login."""

    permission_classes = [IsAnggota]

    @extend_schema(
        tags=['Anggota'],
        operation_id='anggota_saya_detail',
        summary='Ambil profil keanggotaan sendiri',
        description='Hanya Anggota. Mengembalikan profil pribadi beserta rincian 5 simpanan dan sisa pembiayaan.',
        responses={
            200: AnggotaDetailSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Profil anggota tidak ditemukan.'),
        },
    )
    def get(self, request):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        detail = anggota_service.ambil_profil_anggota_saya(pengguna)
        serializer = AnggotaDetailSerializer(_serialisasi_anggota_detail(detail))
        return Response(serializer.data, status=status.HTTP_200_OK)


class PengunduranDiriSayaAPIView(APIView):
    """Status estimasi kliring & riwayat resign milik Anggota, serta pengajuan resign baru."""

    permission_classes = [IsAnggota]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @extend_schema(
        tags=['Anggota'],
        operation_id='pengunduran_diri_saya_list',
        summary='Ambil estimasi kliring dan riwayat pengunduran diri sendiri',
        description=(
            'Hanya Anggota. Mengembalikan estimasi total simpanan, sisa kewajiban pembiayaan, '
            'selisih bersih (string uang), pilihan alasan, pengajuan aktif, dan riwayat pengunduran diri.'
        ),
        responses={
            200: PengunduranDiriSayaStatusSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Profil anggota tidak ditemukan.'),
        },
    )
    def get(self, request):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        data = anggota_service.ambil_status_resign_anggota(pengguna)
        anggota = data['anggota']
        payload = {
            'anggota_id': anggota.id,
            'anggota_no': anggota.no_anggota,
            'anggota_nama': anggota.nama,
            'anggota_status': anggota.status,
            'anggota_status_label': anggota.get_status_display(),
            'pilihan_alasan': data['pilihan_alasan'],
            'estimasi_simpanan': data['estimasi_simpanan'],
            'estimasi_kewajiban': data['estimasi_kewajiban'],
            'estimasi_selisih': data['estimasi_selisih'],
            'estimasi_status_kliring': data['estimasi_status_kliring'],
            'estimasi_status_kliring_label': data['estimasi_status_kliring_label'],
            'pengajuan_aktif': (
                _serialisasi_resign_item(data['pengajuan_aktif'])
                if data['pengajuan_aktif'] is not None
                else None
            ),
            'riwayat_resign': [_serialisasi_resign_item(item) for item in data['riwayat_resign']],
        }
        serializer = PengunduranDiriSayaStatusSerializer(payload)
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=['Anggota'],
        operation_id='pengunduran_diri_saya_create',
        summary='Ajukan permohonan pengunduran diri',
        description=(
            'Hanya Anggota. Mengunci status anggota ke PROSES_RESIGN dan menghitung neraca kliring awal '
            'di server. Mendukung JSON maupun multipart/form-data untuk unggahan surat pengunduran diri.'
        ),
        request={
            'multipart/form-data': PengunduranDiriAjukanInputSerializer,
            'application/json': PengunduranDiriAjukanInputSerializer,
        },
        responses={
            201: PengunduranDiriItemSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Validasi gagal atau sudah ada pengajuan aktif.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
        },
    )
    def post(self, request):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        anggota = getattr(pengguna, 'profil_anggota', None)
        if anggota is None:
            return Response(
                {
                    'kode': 'TIDAK_DITEMUKAN',
                    'pesan': 'Profil keanggotaan tidak ditemukan pada akun ini.',
                    'detail': {},
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        input_ser = PengunduranDiriAjukanInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)

        resign = anggota_service.ajukan_pengunduran_diri(
            anggota=anggota,
            alasan_kategori=input_ser.validated_data['alasan'],
            keterangan=input_ser.validated_data.get('keterangan', ''),
            berkas_surat=input_ser.validated_data.get('surat_pengunduran_diri'),
            ip_address=ambil_ip_klien(request),
        )
        resign = PengunduranDiri.objects.select_related('anggota', 'bendahara').get(pk=resign.id)
        output_ser = PengunduranDiriItemSerializer(_serialisasi_resign_item(resign))
        return Response(output_ser.data, status=status.HTTP_201_CREATED)


class PengunduranDiriListAPIView(APIView):
    """Daftar berpaginasi pengajuan pengunduran diri untuk Bendahara & Ketua."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Anggota'],
        operation_id='pengunduran_diri_list',
        summary='Daftar pengajuan pengunduran diri (berpaginasi)',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan daftar pengajuan pengunduran diri beserta '
            'jumlah antrean menunggu verifikasi (total_menunggu).'
        ),
        parameters=[
            OpenApiParameter(
                'status_pengajuan',
                OpenApiTypes.STR,
                description='Filter: MENUNGGU_VERIFIKASI, DISETUJUI_KELUAR, atau DITOLAK.',
            ),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman (mulai dari 1).'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Jumlah data per halaman (maks 100).'),
        ],
        responses={
            200: PengunduranDiriPaginatedSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        filter_status = request.query_params.get('status_pengajuan', '')
        qs_resign = anggota_service.ambil_queryset_pengunduran_diri(status_pengajuan=filter_status)

        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs_resign, request, view=self)
        data_items = [_serialisasi_resign_item(item) for item in halaman]
        serializer = PengunduranDiriItemSerializer(data_items, many=True)
        resp = paginator.get_paginated_response(serializer.data)
        resp.data['total_menunggu'] = anggota_service.hitung_resign_menunggu()
        return resp


class PengunduranDiriDetailAPIView(APIView):
    """Detail kliring satu pengajuan pengunduran diri beserta rincian 5 simpanan."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Anggota'],
        operation_id='pengunduran_diri_detail',
        summary='Ambil detail kliring pengunduran diri',
        description=(
            'Hanya Bendahara atau Ketua. Menyelaraskan perhitungan kliring terkini bila status masih '
            'MENUNGGU_VERIFIKASI dan menyertakan rincian saldo 5 skema simpanan anggota.'
        ),
        responses={
            200: PengunduranDiriDetailSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Pengajuan tidak ditemukan.'),
        },
    )
    def get(self, request, pengunduran_id: int):
        detail = anggota_service.ambil_detail_pengunduran_diri(pengunduran_id)
        payload = _serialisasi_resign_item(detail['resign'])
        payload['rincian_simpanan'] = detail['rincian_simpanan']
        serializer = PengunduranDiriDetailSerializer(payload)
        return Response(serializer.data, status=status.HTTP_200_OK)


class PengunduranDiriProsesAPIView(APIView):
    """Proses keputusan Bendahara atas pengunduran diri: HITUNG_ULANG, TOLAK, atau VERIFIKASI."""

    permission_classes = [IsBendahara]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @extend_schema(
        tags=['Anggota'],
        operation_id='pengunduran_diri_proses',
        summary='Proses verifikasi kliring pengunduran diri',
        description=(
            'Hanya Bendahara. Menjalankan HITUNG_ULANG, TOLAK, atau VERIFIKASI di dalam kunci baris '
            '(select_for_update). Menolak aksi ganda bila status bukan MENUNGGU_VERIFIKASI.'
        ),
        request={
            'multipart/form-data': PengunduranDiriProsesInputSerializer,
            'application/json': PengunduranDiriProsesInputSerializer,
        },
        responses={
            200: PengunduranDiriDetailSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Validasi gagal atau sudah diproses.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Pengajuan tidak ditemukan.'),
        },
    )
    def post(self, request, pengunduran_id: int):
        input_ser = PengunduranDiriProsesInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)

        resign = anggota_service.verifikasi_pengunduran_diri(
            bendahara=request.user,
            pengunduran_id=pengunduran_id,
            keputusan=input_ser.validated_data['keputusan'],
            catatan=input_ser.validated_data.get('catatan', ''),
            berita_acara_berkas=input_ser.validated_data.get('berita_acara'),
            ip_address=ambil_ip_klien(request),
        )
        detail = anggota_service.ambil_detail_pengunduran_diri(resign.id)
        payload = _serialisasi_resign_item(detail['resign'])
        payload['rincian_simpanan'] = detail['rincian_simpanan']
        output_ser = PengunduranDiriDetailSerializer(payload)
        return Response(output_ser.data, status=status.HTTP_200_OK)


class PengunduranDiriBerkasAPIView(APIView):
    """Mengunduh berkas surat permohonan atau berita acara kliring pengunduran diri."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Anggota'],
        operation_id='pengunduran_diri_berkas_unduh',
        summary='Unduh berkas surat pengunduran diri atau berita acara',
        description=(
            'Bendahara dan Ketua dapat mengunduh seluruh berkas pengunduran diri; Anggota hanya '
            'dapat mengunduh berkas milik pengajuannya sendiri.'
        ),
        parameters=[
            OpenApiParameter(
                'jenis',
                OpenApiTypes.STR,
                description='Jenis berkas: "surat" (default) atau "berita_acara".',
            ),
        ],
        responses={
            200: OpenApiTypes.BINARY,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Parameter jenis tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Bukan pemilik berkas.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Berkas tidak ditemukan.'),
        },
    )
    def get(self, request, pengunduran_id: int):
        jenis = request.query_params.get('jenis', 'surat')
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        path_absolut, nama_berkas = anggota_service.ambil_berkas_pengunduran_diri(
            pengguna=pengguna,
            pengunduran_id=pengunduran_id,
            jenis=jenis,
        )
        return FileResponse(
            open(path_absolut, 'rb'),
            as_attachment=True,
            filename=nama_berkas,
        )
