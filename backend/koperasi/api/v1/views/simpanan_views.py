"""
View REST API v1 tipis untuk Modul Simpanan (Tahap 11).
Seluruh logika bisnis berada pada koperasi.services.simpanan_service.
"""

from django.http import FileResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiExample, OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from koperasi.api.v1.pagination import StandarPagination
from koperasi.api.v1.permissions import IsAnggota, IsBendahara, IsBendaharaAtauKetua
from koperasi.api.v1.serializers.auth_serializers import GalatSeragamSerializer
from koperasi.api.v1.serializers.simpanan_serializers import (
    SaldoAnggotaSimpananSerializer,
    SimpananRingkasanSerializer,
    SimpananSayaRingkasanSerializer,
    TransaksiSimpananCreateInputSerializer,
    TransaksiSimpananItemSerializer,
    TransaksiSimpananPaginatedSerializer,
)
from koperasi.models import Pengguna, TransaksiSimpanan
from koperasi.services import simpanan_service
from koperasi.services.auth_service import ambil_ip_klien


def _serialisasi_transaksi_simpanan(ts: TransaksiSimpanan) -> dict:
    return {
        'id': ts.id,
        'no_kuitansi': ts.no_kuitansi,
        'tanggal_transaksi': ts.tanggal_transaksi,
        'anggota_id': ts.anggota_id,
        'anggota_no': ts.anggota.no_anggota,
        'anggota_nama': ts.anggota.nama,
        'jenis_simpanan_id': ts.jenis_simpanan_id,
        'jenis_simpanan_kode': ts.jenis_simpanan.kode,
        'jenis_simpanan_nama': ts.jenis_simpanan.nama,
        'jenis_simpanan_dapat_ditarik': bool(ts.jenis_simpanan.dapat_ditarik),
        'jenis_transaksi': ts.jenis_transaksi,
        'jenis_transaksi_label': ts.get_jenis_transaksi_display(),
        'metode_bayar': ts.metode_bayar,
        'metode_bayar_label': ts.get_metode_bayar_display(),
        'nominal': ts.nominal,
        'saldo_sebelum': simpanan_service.hitung_saldo_sebelum(ts),
        'saldo_sesudah': ts.saldo_sesudah,
        'keterangan': ts.keterangan,
        'bendahara_id': ts.bendahara_id,
        'bendahara_nama': ts.bendahara.nama_lengkap,
    }


class SimpananRingkasanAPIView(APIView):
    """Mengembalikan 4 kartu statistik + saldo 5 skema simpanan serta referensi form Transaksi Baru."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Simpanan'],
        operation_id='simpanan_ringkasan',
        summary='Ambil ringkasan saldo simpanan koperasi dan opsi referensi',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan total simpanan, saldo per 5 skema '
            '(Pokok, Wajib, Khusus, Hari Raya, Berencana) sebagai string desimal, '
            'daftar 5 jenis simpanan, dan daftar anggota aktif.'
        ),
        responses={
            200: SimpananRingkasanSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        ringkasan = simpanan_service.ambil_ringkasan_simpanan()
        serializer = SimpananRingkasanSerializer(ringkasan)
        return Response(serializer.data, status=status.HTTP_200_OK)


class SimpananListCreateAPIView(APIView):
    """Daftar berpaginasi mutasi simpanan (Bendahara/Ketua) dan pencatatan setor/tarik (Bendahara)."""

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsBendahara()]
        return [IsBendaharaAtauKetua()]

    @extend_schema(
        tags=['Simpanan'],
        operation_id='simpanan_list',
        summary='Daftar riwayat mutasi simpanan (berpaginasi)',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan daftar mutasi simpanan berpaginasi '
            '(20 per halaman) dengan filter pencarian, kode jenis simpanan, jenis transaksi, '
            'dan opsional anggota_id. Seluruh nominal dikirim sebagai string desimal.'
        ),
        parameters=[
            OpenApiParameter('q', OpenApiTypes.STR, description='Cari nama anggota, no anggota, no kuitansi, atau keterangan.'),
            OpenApiParameter('jenis_simpanan', OpenApiTypes.STR, description='Kode jenis simpanan: SPK, SWJ, SKH, SHR, atau SBR.'),
            OpenApiParameter('jenis_transaksi', OpenApiTypes.STR, description='Jenis transaksi: SETOR atau TARIK.'),
            OpenApiParameter('anggota_id', OpenApiTypes.INT, description='Filter opsional ID anggota tertentu.'),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman (mulai dari 1).'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Jumlah data per halaman (maks 100).'),
        ],
        responses={
            200: TransaksiSimpananPaginatedSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Parameter filter tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        q = request.query_params.get('q', '')
        filter_jenis = request.query_params.get('jenis_simpanan', '')
        filter_transaksi = request.query_params.get('jenis_transaksi', '')
        anggota_id_raw = (request.query_params.get('anggota_id') or '').strip()

        anggota_id = None
        if anggota_id_raw:
            try:
                anggota_id = int(anggota_id_raw)
            except ValueError:
                return Response(
                    {
                        'kode': 'VALIDASI_GAGAL',
                        'pesan': 'Parameter anggota_id harus berupa bilangan bulat.',
                        'detail': {'anggota_id': ['Parameter anggota_id harus berupa bilangan bulat.']},
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        qs = simpanan_service.ambil_queryset_transaksi_simpanan(
            q=q,
            filter_jenis_simpanan=filter_jenis,
            filter_jenis_transaksi=filter_transaksi,
            anggota_id=anggota_id,
        )

        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs, request, view=self)
        data_items = [_serialisasi_transaksi_simpanan(ts) for ts in halaman]
        serializer = TransaksiSimpananItemSerializer(data_items, many=True)
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        tags=['Simpanan'],
        operation_id='simpanan_create',
        summary='Catat transaksi setor atau tarik simpanan',
        description=(
            'Hanya Bendahara. Mencatat transaksi SETOR atau TARIK dengan proteksi BR-08 '
            '(Simpanan Pokok, Wajib, Khusus terkunci; penarikan sukarela tidak boleh melebihi saldo), '
            'kunci baris select_for_update, parser rupiah Decimal, dan dukungan idempotency_key '
            '(body atau header Idempotency-Key) untuk mencegah transaksi ganda.'
        ),
        request=TransaksiSimpananCreateInputSerializer,
        examples=[
            OpenApiExample(
                'Setor Simpanan Hari Raya',
                value={
                    'anggota_id': 1,
                    'jenis_simpanan_id': 4,
                    'jenis_transaksi': 'SETOR',
                    'metode_bayar': 'TUNAI',
                    'nominal': '250000.00',
                    'keterangan': 'Setoran Simpanan Hari Raya bulan berjalan',
                    'idempotency_key': 'trx-20261124-0001',
                },
                request_only=True,
            ),
        ],
        responses={
            201: TransaksiSimpananItemSerializer,
            400: OpenApiResponse(
                response=GalatSeragamSerializer,
                description='Validasi gagal (simpanan terkunci, saldo tidak cukup, format nominal salah, atau pengiriman ganda).',
            ),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
        },
    )
    def post(self, request):
        input_ser = TransaksiSimpananCreateInputSerializer(data=request.data)
        input_ser.is_valid(raise_exception=True)

        header_idem = (request.headers.get('Idempotency-Key') or '').strip()
        body_idem = (input_ser.validated_data.get('idempotency_key') or '').strip()
        kunci_idem = body_idem or header_idem or None

        mutasi = simpanan_service.catat_setor_tarik_simpanan(
            bendahara=request.user,
            data_input=input_ser.validated_data,
            ip_address=ambil_ip_klien(request),
            idempotency_key=kunci_idem,
        )
        mutasi = TransaksiSimpanan.objects.select_related(
            'anggota', 'jenis_simpanan', 'bendahara'
        ).get(pk=mutasi.id)
        output_ser = TransaksiSimpananItemSerializer(_serialisasi_transaksi_simpanan(mutasi))
        return Response(output_ser.data, status=status.HTTP_201_CREATED)


class SimpananDetailAPIView(APIView):
    """Detail satu mutasi simpanan (Pengurus melihat semua; Anggota hanya milik sendiri)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Simpanan'],
        operation_id='simpanan_detail',
        summary='Ambil detail satu transaksi simpanan',
        description=(
            'Bendahara dan Ketua dapat melihat seluruh transaksi simpanan; '
            'Anggota hanya dapat melihat transaksi miliknya sendiri.'
        ),
        responses={
            200: TransaksiSimpananItemSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Bukan pemilik transaksi.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Transaksi tidak ditemukan.'),
        },
    )
    def get(self, request, transaksi_id: int):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        mutasi = simpanan_service.ambil_detail_transaksi_simpanan(pengguna, transaksi_id)
        serializer = TransaksiSimpananItemSerializer(_serialisasi_transaksi_simpanan(mutasi))
        return Response(serializer.data, status=status.HTTP_200_OK)


class SimpananAnggotaSaldoAPIView(APIView):
    """Mengembalikan rincian saldo 5 skema simpanan milik satu anggota untuk Bendahara/Ketua."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Simpanan'],
        operation_id='simpanan_anggota_saldo',
        summary='Ambil rincian saldo 5 simpanan anggota tertentu',
        description='Hanya Bendahara atau Ketua. Digunakan untuk mengecek saldo tersedia sebelum pencatatan transaksi.',
        responses={
            200: SaldoAnggotaSimpananSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Anggota tidak ditemukan.'),
        },
    )
    def get(self, request, anggota_id: int):
        data = simpanan_service.ambil_saldo_anggota_untuk_pengurus(anggota_id)
        serializer = SaldoAnggotaSimpananSerializer(data)
        return Response(serializer.data, status=status.HTTP_200_OK)


class SimpananSayaRingkasanAPIView(APIView):
    """Ringkasan 5 skema simpanan pribadi untuk portal mandiri Anggota."""

    permission_classes = [IsAnggota]

    @extend_schema(
        tags=['Simpanan'],
        operation_id='simpanan_saya_ringkasan',
        summary='Ambil ringkasan saldo 5 simpanan sendiri',
        description=(
            'Hanya Anggota. Mengembalikan saldo 5 skema simpanan, total simpanan terkunci, '
            'total simpanan sukarela, total keseluruhan, dan opsi jenis simpanan.'
        ),
        responses={
            200: SimpananSayaRingkasanSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Profil anggota tidak ditemukan.'),
        },
    )
    def get(self, request):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        data = simpanan_service.ambil_ringkasan_simpanan_saya(pengguna)
        serializer = SimpananSayaRingkasanSerializer(data)
        return Response(serializer.data, status=status.HTTP_200_OK)


class SimpananSayaListAPIView(APIView):
    """Daftar berpaginasi riwayat mutasi simpanan pribadi milik Anggota."""

    permission_classes = [IsAnggota]

    @extend_schema(
        tags=['Simpanan'],
        operation_id='simpanan_saya_list',
        summary='Daftar riwayat mutasi simpanan sendiri (berpaginasi)',
        description='Hanya Anggota. Mengembalikan riwayat transaksi simpanan milik anggota yang login.',
        parameters=[
            OpenApiParameter('jenis_simpanan', OpenApiTypes.STR, description='Filter kode jenis simpanan (SPK, SWJ, SKH, SHR, SBR).'),
            OpenApiParameter('jenis_transaksi', OpenApiTypes.STR, description='Filter jenis transaksi (SETOR atau TARIK).'),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman (mulai dari 1).'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Jumlah data per halaman (maks 100).'),
        ],
        responses={
            200: TransaksiSimpananPaginatedSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Anggota.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Profil anggota tidak ditemukan.'),
        },
    )
    def get(self, request):
        pengguna = Pengguna.objects.select_related('profil_anggota').get(pk=request.user.pk)
        filter_jenis = request.query_params.get('jenis_simpanan', '')
        filter_transaksi = request.query_params.get('jenis_transaksi', '')

        qs = simpanan_service.ambil_queryset_transaksi_simpanan_saya(
            pengguna=pengguna,
            filter_jenis_simpanan=filter_jenis,
            filter_jenis_transaksi=filter_transaksi,
        )

        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs, request, view=self)
        data_items = [_serialisasi_transaksi_simpanan(ts) for ts in halaman]
        serializer = TransaksiSimpananItemSerializer(data_items, many=True)
        return paginator.get_paginated_response(serializer.data)


class SimpananEksporExcelAPIView(APIView):
    """Mengekspor daftar mutasi simpanan dalam format Microsoft Excel (.xlsx)."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Simpanan'],
        operation_id='simpanan_ekspor_excel',
        summary='Ekspor mutasi simpanan ke Excel (.xlsx)',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan berkas .xlsx berpresisi Decimal '
            'sesuai filter pencarian, jenis simpanan, dan jenis transaksi.'
        ),
        parameters=[
            OpenApiParameter('q', OpenApiTypes.STR, description='Filter pencarian opsional.'),
            OpenApiParameter('jenis_simpanan', OpenApiTypes.STR, description='Filter kode jenis simpanan.'),
            OpenApiParameter('jenis_transaksi', OpenApiTypes.STR, description='Filter jenis transaksi (SETOR atau TARIK).'),
        ],
        responses={
            200: OpenApiTypes.BINARY,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        q = request.query_params.get('q', '')
        filter_jenis = request.query_params.get('jenis_simpanan', '')
        filter_transaksi = request.query_params.get('jenis_transaksi', '')

        output, filename = simpanan_service.buat_excel_simpanan(
            q=q,
            filter_jenis_simpanan=filter_jenis,
            filter_jenis_transaksi=filter_transaksi,
        )
        return FileResponse(
            output,
            as_attachment=True,
            filename=filename,
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
