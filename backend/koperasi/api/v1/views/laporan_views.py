"""
View REST API v1 tipis untuk Modul Kuitansi Digital PDF, Laporan Keuangan RAT,
dan Jejak Audit Sistem (Tahap 14A).
Seluruh logika bisnis berada pada koperasi.services.laporan_service.
"""

from datetime import date
from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import FileResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiExample, OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from koperasi.api.v1.pagination import StandarPagination
from koperasi.api.v1.permissions import IsBendaharaAtauKetua, IsKetua
from koperasi.api.v1.serializers.auth_serializers import GalatSeragamSerializer
from koperasi.api.v1.serializers.laporan_serializers import (
    AuditTrailItemSerializer,
    AuditTrailPaginatedSerializer,
    AuditTrailReferensiSerializer,
    BarisJurnalLaporanPaginatedSerializer,
    BarisJurnalLaporanSerializer,
    KuitansiDetailResponseSerializer,
    LaporanKeuanganRingkasanSerializer,
)
from koperasi.models import AuditTrailLog, Pengguna
from koperasi.services import laporan_service
from koperasi.services.auth_service import ambil_ip_klien


def _parse_iso_date_param(raw_val: str | None, nama_param: str) -> date | None:
    bersih = (raw_val or '').strip()
    if not bersih:
        return None
    try:
        return date.fromisoformat(bersih)
    except ValueError as exc:
        raise DjangoValidationError(
            {nama_param: [f'Parameter {nama_param} harus berformat YYYY-MM-DD yang valid.']}
        ) from exc


def _parse_optional_int_param(raw_val: str | None, nama_param: str) -> int | None:
    bersih = (raw_val or '').strip()
    if not bersih:
        return None
    if not bersih.isdigit():
        raise DjangoValidationError(
            {nama_param: [f'Parameter {nama_param} harus berupa bilangan bulat positif.']}
        )
    return int(bersih)


def _serialisasi_audit_item(log: AuditTrailLog) -> dict:
    return {
        'id': log.id,
        'created_at': log.created_at,
        'pengguna_id': log.pengguna_id,
        'pengguna_username': log.pengguna.username,
        'pengguna_nama': log.pengguna.nama_lengkap,
        'pengguna_peran': log.pengguna.peran,
        'aksi': log.aksi,
        'nama_tabel': log.nama_tabel,
        'record_id': log.record_id,
        'detail_perubahan': log.detail_perubahan,
        'ip_address': log.ip_address,
    }


# ============================================================================
# VIEWS: KUITANSI DIGITAL PDF (UC-13)
# ============================================================================

class KuitansiDetailAPIView(APIView):
    """Pratinjau data kuitansi transaksi simpanan atau pembayaran angsuran."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Laporan & Audit'],
        operation_id='kuitansi_detail',
        summary='Ambil rincian kuitansi simpanan atau angsuran',
        description=(
            'Mengembalikan detail resmi kuitansi Simpanan atau Angsuran untuk pratinjau cetak. '
            'Bendahara dan Ketua dapat melihat seluruh kuitansi; Anggota hanya kuitansi miliknya sendiri.'
        ),
        parameters=[
            OpenApiParameter('tipe', OpenApiTypes.STR, description="Opsional: 'AUTO' (bawaan), 'SIMPANAN', atau 'ANGSURAN'."),
        ],
        responses={
            200: KuitansiDetailResponseSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Parameter tipe tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Kuitansi bukan milik anggota ini.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Nomor kuitansi tidak ditemukan.'),
        },
    )
    def get(self, request, no_kuitansi: str):
        pengguna = Pengguna.objects.get(pk=request.user.pk)
        tipe = request.query_params.get('tipe', 'AUTO')
        detail = laporan_service.ambil_detail_kuitansi(
            no_kuitansi=no_kuitansi,
            pengguna=pengguna,
            tipe_transaksi=tipe,
        )
        return Response(KuitansiDetailResponseSerializer(detail).data, status=status.HTTP_200_OK)


class KuitansiPdfAPIView(APIView):
    """Unduh berkas PDF Kuitansi Digital resmi tanpa tombol/emoji (Tahap 8B)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=['Laporan & Audit'],
        operation_id='kuitansi_pdf',
        summary='Unduh kuitansi transaksi simpanan atau angsuran dalam format PDF',
        description=(
            'Mengembalikan FileResponse berformat PDF dari template kuitansi terpisah (Tahap 8B). '
            'Anggota hanya dapat mengunduh kuitansi miliknya sendiri.'
        ),
        parameters=[
            OpenApiParameter('tipe', OpenApiTypes.STR, description="Opsional: 'AUTO' (bawaan), 'SIMPANAN', atau 'ANGSURAN'."),
        ],
        responses={
            200: OpenApiTypes.BINARY,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Parameter tipe tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Kuitansi bukan milik anggota ini.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Nomor kuitansi tidak ditemukan.'),
        },
    )
    def get(self, request, no_kuitansi: str):
        pengguna = Pengguna.objects.get(pk=request.user.pk)
        tipe = request.query_params.get('tipe', 'AUTO')
        buffer, filename, content_type = laporan_service.buat_pdf_kuitansi(
            no_kuitansi=no_kuitansi,
            pengguna=pengguna,
            tipe_transaksi=tipe,
            cek_otorisasi=True,
            ketat=True,
        )
        return FileResponse(
            buffer,
            as_attachment=True,
            filename=filename,
            content_type=content_type,
        )


# ============================================================================
# VIEWS: LAPORAN KEUANGAN TRIWULANAN & TAHUNAN RAT (FR-RPT-01 s.d. FR-RPT-04)
# ============================================================================

class LaporanKeuanganRingkasanAPIView(APIView):
    """Ringkasan arus kas (Debit, Kredit, Saldo), grafik triwulanan, serta Neraca & SHU RAT."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Laporan & Audit'],
        operation_id='laporan_keuangan_ringkasan',
        summary='Ambil ringkasan laporan keuangan triwulanan dan ikhtisar RAT',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan total Debit, Kredit, Saldo, grafik per triwulan, '
            'dan ikhtisar Neraca & SHU RAT (berstatus PND-09 format sementara).'
        ),
        parameters=[
            OpenApiParameter('tab', OpenApiTypes.STR, description="Tab laporan: 'SIMPANAN' (bawaan), 'PEMBIAYAAN', atau 'KAS_MASUK_KELUAR'."),
            OpenApiParameter('periode', OpenApiTypes.STR, description="Periode: 'TAHUNAN' (bawaan), 'TW1', 'TW2', 'TW3', atau 'TW4'."),
            OpenApiParameter('tahun', OpenApiTypes.INT, description='Tahun buku (contoh: 2026).'),
        ],
        examples=[
            OpenApiExample(
                'Contoh ringkasan laporan tahunan',
                value={
                    'tab_aktif': 'SIMPANAN',
                    'kode_periode': 'TAHUNAN',
                    'label_periode': 'Laporan Tahunan RAT (2026)',
                    'tahun_buku': 2026,
                    'total_debit': '5000000.00',
                    'total_kredit': '500000.00',
                    'saldo_akhir': '4500000.00',
                    'pnd_09_kode': 'PND-09',
                },
                response_only=True,
            ),
        ],
        responses={
            200: LaporanKeuanganRingkasanSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Filter tab, periode, atau tahun tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        tab = request.query_params.get('tab', 'SIMPANAN')
        periode = request.query_params.get('periode', 'TAHUNAN')
        tahun = request.query_params.get('tahun')

        data_laporan = laporan_service.lihat_laporan_keuangan(
            jenis_laporan=tab,
            kode_periode=periode,
            tahun_buku=tahun,
            ketat=True,
        )
        kompilasi = data_laporan['kompilasi']
        payload = {
            'tab_aktif': data_laporan['tab_aktif'],
            'kode_periode': data_laporan['kode_periode'],
            'label_periode': data_laporan['label_periode'],
            'tahun_buku': data_laporan['tahun_buku'],
            'periode_mulai': kompilasi['periode_mulai'],
            'periode_selesai': kompilasi['periode_selesai'],
            'total_debit': kompilasi['total_debit'],
            'total_kredit': kompilasi['total_kredit'],
            'saldo_akhir': kompilasi['saldo_akhir'],
            'pilihan_periode': data_laporan['pilihan_periode'],
            'pilihan_tahun': data_laporan['pilihan_tahun'],
            'neraca_shu': data_laporan['neraca_shu'],
            'pnd_09_kode': data_laporan['pnd_09_kode'],
            'pnd_09_catatan': data_laporan['pnd_09_catatan'],
        }
        return Response(LaporanKeuanganRingkasanSerializer(payload).data, status=status.HTTP_200_OK)


class LaporanKeuanganJurnalListAPIView(APIView):
    """Daftar berpaginasi baris jurnal buku besar laporan keuangan."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Laporan & Audit'],
        operation_id='laporan_keuangan_jurnal',
        summary='Ambil daftar jurnal buku besar laporan keuangan (berpaginasi)',
        description='Hanya Bendahara atau Ketua. Mengembalikan baris jurnal dengan saldo berjalan berpresisi Decimal.',
        parameters=[
            OpenApiParameter('tab', OpenApiTypes.STR, description="Tab laporan: 'SIMPANAN', 'PEMBIAYAAN', atau 'KAS_MASUK_KELUAR'."),
            OpenApiParameter('periode', OpenApiTypes.STR, description="Periode: 'TAHUNAN', 'TW1', 'TW2', 'TW3', atau 'TW4'."),
            OpenApiParameter('tahun', OpenApiTypes.INT, description='Tahun buku.'),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman.'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Jumlah data per halaman (maks 100).'),
        ],
        responses={
            200: BarisJurnalLaporanPaginatedSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Filter tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        tab = request.query_params.get('tab', 'SIMPANAN')
        periode = request.query_params.get('periode', 'TAHUNAN')
        tahun = request.query_params.get('tahun')

        data_laporan = laporan_service.lihat_laporan_keuangan(
            jenis_laporan=tab,
            kode_periode=periode,
            tahun_buku=tahun,
            ketat=True,
        )
        baris = data_laporan['kompilasi']['baris_jurnal']
        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(baris, request, view=self)
        return paginator.get_paginated_response(BarisJurnalLaporanSerializer(halaman, many=True).data)


class LaporanKeuanganEksporAPIView(APIView):
    """Ekspor Laporan Keuangan Triwulanan & RAT ke PDF (.pdf) atau Excel (.xlsx)."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Laporan & Audit'],
        operation_id='laporan_keuangan_ekspor',
        summary='Unduh ekspor laporan keuangan (PDF atau Excel)',
        description=(
            'Hanya Bendahara atau Ketua. Mencatat log AuditTrailLog EKSPOR_LAPORAN_KEUANGAN '
            'dan mengembalikan FileResponse PDF atau Excel (.xlsx) berbasis Decimal tanpa float().'
        ),
        parameters=[
            OpenApiParameter('tab', OpenApiTypes.STR, description="Tab laporan: 'SIMPANAN', 'PEMBIAYAAN', atau 'KAS_MASUK_KELUAR'."),
            OpenApiParameter('periode', OpenApiTypes.STR, description="Periode: 'TAHUNAN', 'TW1', 'TW2', 'TW3', atau 'TW4'."),
            OpenApiParameter('tahun', OpenApiTypes.INT, description='Tahun buku.'),
            OpenApiParameter('format_file', OpenApiTypes.STR, description="Format berkas: 'pdf' (bawaan) atau 'xlsx'."),
        ],
        responses={
            200: OpenApiTypes.BINARY,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Filter atau format_file tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        tab = request.query_params.get('tab', 'SIMPANAN')
        periode = request.query_params.get('periode', 'TAHUNAN')
        tahun = request.query_params.get('tahun')
        fmt = request.query_params.get('format_file', 'pdf')

        pengguna = Pengguna.objects.get(pk=request.user.pk)
        buffer, filename, content_type = laporan_service.ekspor_laporan_keuangan(
            jenis_laporan=tab,
            format_file=fmt,
            kode_periode=periode,
            tahun_buku=tahun,
            pengguna=pengguna,
            ip_address=ambil_ip_klien(request),
            ketat=True,
        )
        return FileResponse(
            buffer,
            as_attachment=True,
            filename=filename,
            content_type=content_type,
        )


# ============================================================================
# VIEWS: AUDIT TRAIL LOG (KHUSUS KETUA — NFR-SEC-03)
# ============================================================================

class AuditTrailReferensiAPIView(APIView):
    """Opsi dropdown filter dan total log Audit Trail (khusus Ketua)."""

    permission_classes = [IsKetua]

    @extend_schema(
        tags=['Laporan & Audit'],
        operation_id='audit_trail_referensi',
        summary='Ambil opsi filter dan jumlah total Audit Trail Log',
        description='Hanya Ketua Koperasi. Anggota dan Bendahara ditolak (403).',
        responses={
            200: AuditTrailReferensiSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Ketua Koperasi.'),
        },
    )
    def get(self, request):
        data = laporan_service.ambil_referensi_filter_audit()
        return Response(AuditTrailReferensiSerializer(data).data, status=status.HTTP_200_OK)


class AuditTrailListAPIView(APIView):
    """Daftar berpaginasi dan terfilter Jejak Audit Sistem (khusus Ketua)."""

    permission_classes = [IsKetua]

    @extend_schema(
        tags=['Laporan & Audit'],
        operation_id='audit_trail_list',
        summary='Daftar Jejak Audit Sistem (Audit Trail Log) berpaginasi',
        description=(
            'Hanya Ketua Koperasi. Mendukung filter kata kunci, peran, pengguna, jenis aksi, '
            'serta rentang tanggal (tanggal_mulai s.d. tanggal_selesai). Bersifat Append-Only.'
        ),
        parameters=[
            OpenApiParameter('q', OpenApiTypes.STR, description='Cari aksi, nama tabel, detail, username, nama, atau IP.'),
            OpenApiParameter('peran', OpenApiTypes.STR, description='Filter peran: ANGGOTA, BENDAHARA, atau KETUA.'),
            OpenApiParameter('pengguna_id', OpenApiTypes.INT, description='Filter berdasarkan ID pengguna pelaku.'),
            OpenApiParameter('aksi', OpenApiTypes.STR, description='Filter aksi audit (mis. LOGIN_BERHASIL).'),
            OpenApiParameter('tanggal_mulai', OpenApiTypes.DATE, description='Filter tanggal mulai (YYYY-MM-DD).'),
            OpenApiParameter('tanggal_selesai', OpenApiTypes.DATE, description='Filter tanggal selesai (YYYY-MM-DD).'),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman.'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Jumlah data per halaman (maks 100).'),
        ],
        responses={
            200: AuditTrailPaginatedSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Parameter filter tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Ketua Koperasi.'),
        },
    )
    def get(self, request):
        pengguna_id = _parse_optional_int_param(request.query_params.get('pengguna_id'), 'pengguna_id')
        tanggal_mulai = _parse_iso_date_param(request.query_params.get('tanggal_mulai'), 'tanggal_mulai')
        tanggal_selesai = _parse_iso_date_param(request.query_params.get('tanggal_selesai'), 'tanggal_selesai')

        qs = laporan_service.ambil_queryset_audit_trail(
            q=request.query_params.get('q', ''),
            filter_peran=request.query_params.get('peran', ''),
            pengguna_id=pengguna_id,
            filter_aksi=request.query_params.get('aksi', ''),
            tanggal_mulai=tanggal_mulai,
            tanggal_selesai=tanggal_selesai,
            ketat=True,
        )
        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs, request, view=self)
        data = [_serialisasi_audit_item(log) for log in halaman]
        return paginator.get_paginated_response(AuditTrailItemSerializer(data, many=True).data)
