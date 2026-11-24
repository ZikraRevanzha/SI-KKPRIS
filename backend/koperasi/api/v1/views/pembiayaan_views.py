"""
View REST API v1 tipis untuk Modul Pembiayaan — Tahap 12A (Simulasi, Pengajuan, Agunan).
Seluruh logika bisnis berada pada koperasi.services.pembiayaan_service.
"""

import mimetypes
from django.http import FileResponse, Http404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiExample, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from koperasi.api.v1.permissions import IsAnggota
from koperasi.api.v1.serializers.auth_serializers import GalatSeragamSerializer
from koperasi.api.v1.serializers.pembiayaan_serializers import (
    AjukanPembiayaanInputSerializer,
    PengajuanPembiayaanOutputSerializer,
    ReferensiPengajuanSerializer,
    SimulasiPembiayaanInputSerializer,
    SimulasiPembiayaanOutputSerializer,
)
from koperasi.models import Pembiayaan, Pengguna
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
