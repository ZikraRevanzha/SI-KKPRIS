"""
View REST API v1 tipis untuk Modul Angsuran, Rekap Potong Gaji (Tgl 24),
dan Notifikasi Tagihan (Tgl 10) — Tahap 13.
Seluruh logika bisnis berada pada koperasi.services.rekap_notifikasi_service.
"""

from decimal import Decimal
from django.db.models import Sum
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiExample, OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from koperasi.api.v1.exceptions import buat_respons_galat
from koperasi.api.v1.pagination import StandarPagination
from koperasi.api.v1.permissions import IsBendahara, IsBendaharaAtauKetua
from koperasi.api.v1.serializers.auth_serializers import GalatSeragamSerializer
from koperasi.api.v1.serializers.rekap_notifikasi_serializers import (
    AngsuranRingkasanSerializer,
    BayarAngsuranInputSerializer,
    BayarAngsuranOutputSerializer,
    DetailRekapGajiItemSerializer,
    DetailRekapGajiPaginatedSerializer,
    GenerateRekapGajiInputSerializer,
    JadwalAngsuranKelolaItemSerializer,
    JadwalAngsuranKelolaPaginatedSerializer,
    KirimNotifikasiInputSerializer,
    KirimNotifikasiOutputSerializer,
    KonfirmasiLunasRekapInputSerializer,
    NotifikasiPenerimaResponseSerializer,
    NotifikasiRiwayatItemSerializer,
    NotifikasiRiwayatPaginatedSerializer,
    RekapGajiRingkasanSerializer,
    RekapPotongGajiHeaderSerializer,
    UpdatePotonganTokoInputSerializer,
    UpdatePotonganTokoOutputSerializer,
)
from koperasi.models import (
    DetailRekapPotongGaji,
    JadwalAngsuran,
    KanalNotifikasiChoices,
    NotifikasiTagihan,
    PembayaranAngsuran,
    Pengguna,
    RekapPotongGaji,
)
from koperasi.services import rekap_notifikasi_service
from koperasi.services.auth_service import ambil_ip_klien


def _parse_optional_int(raw_val: str | None, nama_param: str) -> int | None:
    bersih = (raw_val or '').strip()
    if not bersih:
        return None
    if not bersih.isdigit():
        raise ValueError(f'Parameter {nama_param} harus berupa bilangan bulat positif.')
    return int(bersih)


def _serialisasi_bukti_pembayaran(bukti: PembayaranAngsuran | None) -> dict | None:
    if not bukti:
        return None
    return {
        'id': bukti.id,
        'no_kuitansi': bukti.no_kuitansi,
        'tanggal_bayar': bukti.tanggal_bayar,
        'nominal_bayar': bukti.nominal_bayar,
        'potongan_margin': bukti.potongan_margin,
        'metode_bayar': bukti.metode_bayar,
        'metode_bayar_label': bukti.get_metode_bayar_display(),
        'nomor_referensi': bukti.nomor_referensi,
        'bendahara_nama': bukti.bendahara.nama_lengkap,
    }


def _serialisasi_jadwal_angsuran_item(jdw: JadwalAngsuran) -> dict:
    bukti = jdw.pembayaran_list.first()
    return {
        'id': jdw.id,
        'pembiayaan_id': jdw.pembiayaan_id,
        'no_pembiayaan': jdw.pembiayaan.no_pembiayaan,
        'anggota_id': jdw.pembiayaan.anggota_id,
        'anggota_no': jdw.pembiayaan.anggota.no_anggota,
        'anggota_nama': jdw.pembiayaan.anggota.nama,
        'jenis_akad_nama': jdw.pembiayaan.jenis_akad.nama,
        'jenis_akad_label': jdw.pembiayaan.jenis_akad.get_nama_display(),
        'angsuran_ke': jdw.angsuran_ke,
        'jatuh_tempo': jdw.jatuh_tempo,
        'porsi_pokok': jdw.porsi_pokok,
        'porsi_margin': jdw.porsi_margin,
        'jumlah_angsuran': jdw.jumlah_angsuran,
        'status_bayar': jdw.status_bayar,
        'status_bayar_label': jdw.get_status_bayar_display(),
        'tanggal_bayar': jdw.tanggal_bayar,
        'cara_bayar': jdw.cara_bayar,
        'cara_bayar_label': jdw.get_cara_bayar_display() if jdw.cara_bayar else None,
        'bukti': _serialisasi_bukti_pembayaran(bukti),
    }


def _serialisasi_rekap_header(rekap: RekapPotongGaji) -> dict:
    agg = rekap.detail_list.aggregate(total=Sum('nominal_simpanan_sukarela'))
    total_toko = (agg['total'] or Decimal('0.00')).quantize(Decimal('0.01'))
    return {
        'id': rekap.id,
        'kode_rekap': rekap.kode_rekap,
        'periode_bulan': rekap.periode_bulan,
        'label_periode': rekap_notifikasi_service.format_label_periode(rekap.periode_bulan),
        'tanggal_cut_off': rekap.tanggal_cut_off,
        'total_simpanan_wajib': rekap.total_simpanan_wajib,
        'total_angsuran': rekap.total_angsuran,
        'total_belanja_toko': total_toko,
        'total_tagihan': rekap.total_tagihan,
        'jumlah_anggota': rekap.detail_list.count(),
        'status_rekap': rekap.status_rekap,
        'status_rekap_label': rekap.get_status_rekap_display(),
        'tanggal_lunas_kolektif': rekap.tanggal_lunas_kolektif,
        'nomor_referensi_transfer': rekap.nomor_referensi_transfer,
        'bendahara_nama': rekap.bendahara.nama_lengkap,
    }


def _serialisasi_detail_rekap(det: DetailRekapPotongGaji) -> dict:
    return {
        'id': det.id,
        'rekap_id': det.rekap_potong_gaji_id,
        'anggota_id': det.anggota_id,
        'anggota_no': det.anggota.no_anggota,
        'anggota_nama': det.anggota.nama,
        'jadwal_angsuran_id': det.jadwal_angsuran_id,
        'no_pembiayaan': det.jadwal_angsuran.pembiayaan.no_pembiayaan if det.jadwal_angsuran else None,
        'angsuran_ke': det.jadwal_angsuran.angsuran_ke if det.jadwal_angsuran else None,
        'nominal_simpanan_wajib': det.nominal_simpanan_wajib,
        'nominal_angsuran': det.nominal_angsuran,
        'nominal_simpanan_sukarela': det.nominal_simpanan_sukarela,
        'subtotal_potongan': det.subtotal_potongan,
        'status_potongan': det.status_potongan,
        'status_potongan_label': det.get_status_potongan_display(),
    }


def _serialisasi_notifikasi_riwayat(log: NotifikasiTagihan) -> dict:
    return {
        'id': log.id,
        'waktu_kirim': log.waktu_kirim,
        'anggota_id': log.anggota_id,
        'anggota_no': log.anggota.no_anggota,
        'anggota_nama': log.anggota.nama,
        'jadwal_angsuran_id': log.jadwal_angsuran_id,
        'no_pembiayaan': log.jadwal_angsuran.pembiayaan.no_pembiayaan,
        'angsuran_ke': log.jadwal_angsuran.angsuran_ke,
        'kanal_kirim': log.kanal_kirim,
        'kanal_kirim_label': log.get_kanal_kirim_display(),
        'tujuan_kirim': log.tujuan_kirim,
        'isi_pesan': log.isi_pesan,
        'status_kirim': log.status_kirim,
        'status_kirim_label': log.get_status_kirim_display(),
        'bendahara_nama': log.bendahara.nama_lengkap,
    }


# ============================================================================
# VIEWS: KELOLA ANGSURAN (UC-11)
# ============================================================================

class AngsuranRingkasanAPIView(APIView):
    """Ringkasan statistik dan opsi filter halaman Kelola Angsuran (Bendahara & Ketua)."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='angsuran_ringkasan',
        summary='Ambil ringkasan statistik dan opsi filter kelola angsuran',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan total pembiayaan, nominal terbayar, '
            'nominal sisa sebagai string desimal, serta opsi anggota, akad, pembiayaan, '
            'dan metode pembayaran.'
        ),
        parameters=[
            OpenApiParameter('anggota_id', OpenApiTypes.INT, description='Filter opsional ID anggota.'),
            OpenApiParameter('akad', OpenApiTypes.STR, description='Filter akad: MURABAHAH, IJARAH, atau HAWALAH.'),
            OpenApiParameter('pembiayaan_id', OpenApiTypes.INT, description='Filter opsional ID pembiayaan.'),
        ],
        responses={
            200: AngsuranRingkasanSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Parameter filter tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        try:
            anggota_id = _parse_optional_int(request.query_params.get('anggota_id'), 'anggota_id')
            pembiayaan_id = _parse_optional_int(request.query_params.get('pembiayaan_id'), 'pembiayaan_id')
        except ValueError as exc:
            return buat_respons_galat(
                kode='VALIDASI_GAGAL',
                pesan=str(exc),
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        akad = request.query_params.get('akad', '')
        ringkasan = rekap_notifikasi_service.ambil_ringkasan_kelola_angsuran(
            anggota_id=anggota_id,
            akad=akad,
            pembiayaan_id=pembiayaan_id,
        )
        return Response(AngsuranRingkasanSerializer(ringkasan).data, status=status.HTTP_200_OK)


class AngsuranJadwalListAPIView(APIView):
    """Daftar berpaginasi kartu jadwal angsuran beserta bukti pembayaran terakhir."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='angsuran_jadwal_list',
        summary='Daftar jadwal angsuran pembiayaan (berpaginasi)',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan daftar jadwal angsuran berpaginasi '
            '(20 per halaman) dengan filter opsional anggota_id, akad, dan pembiayaan_id.'
        ),
        parameters=[
            OpenApiParameter('anggota_id', OpenApiTypes.INT, description='Filter opsional ID anggota.'),
            OpenApiParameter('akad', OpenApiTypes.STR, description='Filter akad: MURABAHAH, IJARAH, atau HAWALAH.'),
            OpenApiParameter('pembiayaan_id', OpenApiTypes.INT, description='Filter opsional ID pembiayaan.'),
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman.'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Ukuran halaman (maks 100).'),
        ],
        responses={
            200: JadwalAngsuranKelolaPaginatedSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Parameter filter tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        try:
            anggota_id = _parse_optional_int(request.query_params.get('anggota_id'), 'anggota_id')
            pembiayaan_id = _parse_optional_int(request.query_params.get('pembiayaan_id'), 'pembiayaan_id')
        except ValueError as exc:
            return buat_respons_galat(
                kode='VALIDASI_GAGAL',
                pesan=str(exc),
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        qs = rekap_notifikasi_service.ambil_queryset_jadwal_angsuran(
            anggota_id=anggota_id,
            akad=request.query_params.get('akad', ''),
            pembiayaan_id=pembiayaan_id,
        )
        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs, request, view=self)
        data = [_serialisasi_jadwal_angsuran_item(jdw) for jdw in halaman]
        return paginator.get_paginated_response(JadwalAngsuranKelolaItemSerializer(data, many=True).data)


class AngsuranBayarAPIView(APIView):
    """Pencatatan pembayaran cicilan angsuran oleh Bendahara dengan select_for_update."""

    permission_classes = [IsBendahara]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='angsuran_jadwal_bayar',
        summary='Catat pembayaran satu jadwal angsuran',
        description=(
            'Hanya Bendahara. Mengunci baris JadwalAngsuran (select_for_update), '
            'menolak pembayaran ulang jadwal LUNAS, dan menandai Pembiayaan menjadi LUNAS '
            'bila seluruh jadwal telah terbayar. Field potongan_margin berstatus PND-08.'
        ),
        request=BayarAngsuranInputSerializer,
        examples=[
            OpenApiExample(
                'Catat pembayaran cicilan tunai',
                value={
                    'nominal_bayar': '1528571.43',
                    'potongan_margin': '0.00',
                    'metode_bayar': 'TUNAI',
                    'nomor_referensi': 'TUNAI-KASIR-01',
                },
                request_only=True,
            ),
        ],
        responses={
            201: BayarAngsuranOutputSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Input tidak valid atau sudah lunas.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Jadwal angsuran tidak ditemukan.'),
        },
    )
    def post(self, request, jadwal_id: int):
        serializer = BayarAngsuranInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        bendahara = Pengguna.objects.get(pk=request.user.pk)
        pembayaran = rekap_notifikasi_service.catat_pembayaran_angsuran(
            jadwal_id=jadwal_id,
            bendahara=bendahara,
            data_bayar={
                'nominal_bayar': validated['nominal_bayar'],
                'potongan_margin': validated.get('potongan_margin', '0.00'),
                'metode_bayar': validated.get('metode_bayar'),
                'nomor_referensi': validated.get('nomor_referensi', ''),
            },
            ip_address=ambil_ip_klien(request),
        )
        pembayaran = (
            PembayaranAngsuran.objects.select_related(
                'bendahara',
                'jadwal_angsuran',
                'jadwal_angsuran__pembiayaan',
                'jadwal_angsuran__pembiayaan__anggota',
                'jadwal_angsuran__pembiayaan__jenis_akad',
            )
            .get(pk=pembayaran.id)
        )
        jdw = pembayaran.jadwal_angsuran
        pmb = jdw.pembiayaan
        payload = {
            'pembayaran': _serialisasi_bukti_pembayaran(pembayaran),
            'jadwal_id': jdw.id,
            'angsuran_ke': jdw.angsuran_ke,
            'pembiayaan_id': pmb.id,
            'no_pembiayaan': pmb.no_pembiayaan,
            'pembiayaan_status': pmb.status,
            'anggota_id': pmb.anggota_id,
            'anggota_no': pmb.anggota.no_anggota,
            'anggota_nama': pmb.anggota.nama,
            'jenis_akad_label': pmb.jenis_akad.get_nama_display(),
            'pnd_08_kode': 'PND-08',
            'pnd_08_catatan': rekap_notifikasi_service.CATATAN_PND_08,
        }
        return Response(BayarAngsuranOutputSerializer(payload).data, status=status.HTTP_201_CREATED)


# ============================================================================
# VIEWS: REKAP POTONG GAJI TANGGAL 24 (UC-12)
# ============================================================================

class RekapGajiListAPIView(APIView):
    """Daftar header rekap potong gaji tanggal 24, pilihan periode, dan rekap aktif."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='rekap_gaji_list',
        summary='Ambil ringkasan rekap potong gaji dan pilihan periode',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan periode terpilih, pilihan periode, '
            'header rekap aktif (jika ada), serta seluruh daftar header rekap potong gaji.'
        ),
        parameters=[
            OpenApiParameter('periode', OpenApiTypes.STR, description='Periode YYYY-MM (opsional).'),
        ],
        responses={
            200: RekapGajiRingkasanSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
        },
    )
    def get(self, request):
        data_rekap = rekap_notifikasi_service.ambil_data_rekap_potong_gaji(
            periode_terpilih=request.query_params.get('periode', '')
        )
        rekap_aktif = data_rekap['rekap_aktif']
        payload = {
            'periode_terpilih': data_rekap['periode_terpilih'],
            'label_periode_terpilih': data_rekap['label_periode_terpilih'],
            'pilihan_periode': data_rekap['pilihan_periode'],
            'rekap_aktif': _serialisasi_rekap_header(rekap_aktif) if rekap_aktif else None,
            'daftar_rekap': [_serialisasi_rekap_header(r) for r in data_rekap['daftar_rekap']],
        }
        return Response(RekapGajiRingkasanSerializer(payload).data, status=status.HTTP_200_OK)


class RekapGajiRincianListAPIView(APIView):
    """Daftar rincian potongan gaji per anggota untuk suatu RekapPotongGaji."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='rekap_gaji_rincian_list',
        summary='Daftar rincian potong gaji per anggota (berpaginasi)',
        description='Hanya Bendahara atau Ketua. Mengembalikan rincian potongan per anggota pada satu rekap.',
        parameters=[
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman.'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Ukuran halaman (maks 100).'),
        ],
        responses={
            200: DetailRekapGajiPaginatedSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Rekap potong gaji tidak ditemukan.'),
        },
    )
    def get(self, request, rekap_id: int):
        rekap = get_object_or_404(RekapPotongGaji, pk=rekap_id)
        qs = rekap_notifikasi_service.ambil_queryset_detail_rekap(rekap)
        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs, request, view=self)
        data = [_serialisasi_detail_rekap(det) for det in halaman]
        return paginator.get_paginated_response(DetailRekapGajiItemSerializer(data, many=True).data)


class RekapGajiGenerateAPIView(APIView):
    """One-Click Generator Rekap Potong Gaji Tanggal 24 oleh Bendahara."""

    permission_classes = [IsBendahara]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='rekap_gaji_generate',
        summary='Generate rekap potong gaji tanggal 24',
        description=(
            'Hanya Bendahara. Menyusun rincian potongan Simpanan Wajib (Rp150.000), angsuran '
            'jatuh tempo/aktif, dan mempertahankan potongan belanja toko pada periode YYYY-MM. '
            'Menolak bila rekap periode tersebut sudah berstatus LUNAS_KOLEKTIF.'
        ),
        request=GenerateRekapGajiInputSerializer,
        examples=[
            OpenApiExample(
                'Generate Rekap Periode November 2026',
                value={'periode_bulan': '2026-11'},
                request_only=True,
            ),
        ],
        responses={
            201: RekapPotongGajiHeaderSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Periode tidak valid atau sudah lunas kolektif.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
        },
    )
    def post(self, request):
        serializer = GenerateRekapGajiInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        periode_bulan = serializer.validated_data.get('periode_bulan', '')

        bendahara = Pengguna.objects.get(pk=request.user.pk)
        rekap = rekap_notifikasi_service.generate_rekap_potong_gaji(
            periode_bulan=periode_bulan,
            bendahara=bendahara,
            ip_address=ambil_ip_klien(request),
            validasi_ketat_periode=True,
        )
        rekap = RekapPotongGaji.objects.select_related('bendahara').get(pk=rekap.id)
        return Response(
            RekapPotongGajiHeaderSerializer(_serialisasi_rekap_header(rekap)).data,
            status=status.HTTP_201_CREATED,
        )


class RekapGajiDetailUpdateTokoAPIView(APIView):
    """Memperbarui potongan belanja toko / sukarela satu anggota pada rekap potong gaji."""

    permission_classes = [IsBendahara]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='rekap_gaji_detail_update_toko',
        summary='Perbarui potongan belanja toko anggota pada rekap gaji',
        description=(
            'Hanya Bendahara. Mengunci baris rincian dan header rekap, menolak perubahan bila '
            'status rekap sudah LUNAS_KOLEKTIF, dan menyegarkan total tagihan rekap.'
        ),
        request=UpdatePotonganTokoInputSerializer,
        examples=[
            OpenApiExample(
                'Update Belanja Toko Anggota',
                value={'nominal_simpanan_sukarela': '85000.00'},
                request_only=True,
            ),
        ],
        responses={
            200: UpdatePotonganTokoOutputSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Nominal tidak valid atau rekap terkunci lunas.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Rincian rekap tidak ditemukan.'),
        },
    )
    def patch(self, request, detail_id: int):
        serializer = UpdatePotonganTokoInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        bendahara = Pengguna.objects.get(pk=request.user.pk)
        detail = rekap_notifikasi_service.perbarui_potongan_tambahan_anggota(
            detail_id=detail_id,
            nominal_belanja_toko=serializer.validated_data['nominal_simpanan_sukarela'],
            bendahara=bendahara,
            ip_address=ambil_ip_klien(request),
        )
        detail = (
            DetailRekapPotongGaji.objects.select_related(
                'anggota',
                'jadwal_angsuran',
                'jadwal_angsuran__pembiayaan',
                'rekap_potong_gaji',
                'rekap_potong_gaji__bendahara',
            )
            .get(pk=detail.id)
        )
        payload = {
            'detail': _serialisasi_detail_rekap(detail),
            'rekap': _serialisasi_rekap_header(detail.rekap_potong_gaji),
        }
        return Response(UpdatePotonganTokoOutputSerializer(payload).data, status=status.HTTP_200_OK)


class RekapGajiKonfirmasiLunasAPIView(APIView):
    """Konfirmasi pelunasan kolektif (batch) rekap potong gaji tanggal 24 oleh Bendahara."""

    permission_classes = [IsBendahara]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='rekap_gaji_konfirmasi_lunas',
        summary='Konfirmasi pelunasan kolektif rekap potong gaji',
        description=(
            'Hanya Bendahara. Membukukan setoran Simpanan Wajib dan melunasi JadwalAngsuran '
            'seluruh anggota pada rekap secara atomik dengan kunci baris, serta menolak '
            'konfirmasi ulang pada rekap LUNAS_KOLEKTIF.'
        ),
        request=KonfirmasiLunasRekapInputSerializer,
        examples=[
            OpenApiExample(
                'Konfirmasi Lunas Kolektif',
                value={'nomor_referensi_transfer': 'TRF-GAJI-202611-01'},
                request_only=True,
            ),
        ],
        responses={
            200: RekapPotongGajiHeaderSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Rekap sudah berstatus Lunas Kolektif.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Rekap potong gaji tidak ditemukan.'),
        },
    )
    def post(self, request, rekap_id: int):
        serializer = KonfirmasiLunasRekapInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        bendahara = Pengguna.objects.get(pk=request.user.pk)
        rekap = rekap_notifikasi_service.konfirmasi_pelunasan_kolektif(
            rekap_id=rekap_id,
            bendahara=bendahara,
            no_ref_bank=serializer.validated_data.get('nomor_referensi_transfer', ''),
            ip_address=ambil_ip_klien(request),
        )
        rekap = RekapPotongGaji.objects.select_related('bendahara').get(pk=rekap.id)
        return Response(
            RekapPotongGajiHeaderSerializer(_serialisasi_rekap_header(rekap)).data,
            status=status.HTTP_200_OK,
        )


class RekapGajiEksporAPIView(APIView):
    """Ekspor rekap potong gaji tanggal 24 ke Excel (.xlsx) atau PDF (.pdf)."""

    permission_classes = [IsBendaharaAtauKetua]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='rekap_gaji_ekspor',
        summary='Unduh ekspor rekap potong gaji (Excel atau PDF)',
        description=(
            'Hanya Bendahara atau Ketua. Mengembalikan FileResponse berformat .xlsx '
            '(presisi Decimal tanpa float) atau .pdf sesuai template resmi.'
        ),
        parameters=[
            OpenApiParameter('format_file', OpenApiTypes.STR, description="Format berkas: 'xlsx' (bawaan) atau 'pdf'."),
        ],
        responses={
            200: OpenApiTypes.BINARY,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Format ekspor tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara atau Ketua.'),
            404: OpenApiResponse(response=GalatSeragamSerializer, description='Rekap potong gaji tidak ditemukan.'),
        },
    )
    def get(self, request, rekap_id: int):
        fmt = request.query_params.get('format_file', 'xlsx')
        buffer, filename, content_type = rekap_notifikasi_service.buat_dokumen_rekap_gaji(
            rekap_id=rekap_id,
            format_file=fmt,
            ketat_format=True,
        )
        return FileResponse(
            buffer,
            as_attachment=True,
            filename=filename,
            content_type=content_type,
        )


# ============================================================================
# VIEWS: NOTIFIKASI TAGIHAN TANGGAL 10 (UC-14 — PENDING PND-10)
# ============================================================================

class NotifikasiTagihanPenerimaAPIView(APIView):
    """Daftar penerima tagihan angsuran aktif beserta pengaturan pesan notifikasi."""

    permission_classes = [IsBendahara]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='notifikasi_tagihan_penerima',
        summary='Ambil daftar penerima dan pengaturan notifikasi tagihan',
        description=(
            'Hanya Bendahara. Mengembalikan satu jadwal angsuran belum lunas paling awal '
            'per pembiayaan aktif, opsi kanal (WhatsApp/Email), jadwal, dan template pesan '
            '(kanal dan jadwal berstatus PND-10).'
        ),
        parameters=[
            OpenApiParameter('q', OpenApiTypes.STR, description='Cari nama, no anggota, no pembiayaan, atau no HP.'),
        ],
        responses={
            200: NotifikasiPenerimaResponseSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
        },
    )
    def get(self, request):
        q = request.query_params.get('q', '')
        daftar_raw = rekap_notifikasi_service.ambil_daftar_penerima_notifikasi(q=q)
        daftar_penerima = []
        for item in daftar_raw:
            jdw = item['jadwal']
            ag = item['anggota']
            pmb = item['pembiayaan']
            notif_terakhir = item['notif_terakhir']
            daftar_penerima.append({
                'jadwal_id': jdw.id,
                'anggota_id': ag.id,
                'anggota_no': ag.no_anggota,
                'anggota_nama': ag.nama,
                'no_hp': ag.no_hp,
                'email_tujuan': f"{ag.no_anggota.lower()}@smkn1solok.sch.id",
                'pembiayaan_id': pmb.id,
                'no_pembiayaan': pmb.no_pembiayaan,
                'jenis_akad_label': pmb.jenis_akad.get_nama_display(),
                'angsuran_ke': jdw.angsuran_ke,
                'jatuh_tempo': jdw.jatuh_tempo,
                'jumlah_angsuran': jdw.jumlah_angsuran,
                'sudah_dikirim': notif_terakhir is not None,
                'waktu_kirim_terakhir': notif_terakhir.waktu_kirim if notif_terakhir else None,
                'kanal_terakhir': notif_terakhir.kanal_kirim if notif_terakhir else None,
            })

        payload = {
            'jumlah_penerima': len(daftar_penerima),
            'daftar_penerima': daftar_penerima,
            'kanal_opsi': [
                {'value': val, 'label': label} for val, label in KanalNotifikasiChoices.choices
            ],
            'pilihan_jadwal': list(rekap_notifikasi_service.PILIHAN_JADWAL_NOTIFIKASI),
            'template_default': rekap_notifikasi_service.TEMPLATE_NOTIFIKASI_DEFAULT,
            'pnd_10_kode': 'PND-10',
            'pnd_10_catatan': rekap_notifikasi_service.CATATAN_PND_10,
        }
        return Response(NotifikasiPenerimaResponseSerializer(payload).data, status=status.HTTP_200_OK)


class NotifikasiTagihanRiwayatAPIView(APIView):
    """Riwayat log pengiriman notifikasi tagihan (berpaginasi)."""

    permission_classes = [IsBendahara]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='notifikasi_tagihan_riwayat',
        summary='Daftar riwayat log pengiriman notifikasi tagihan',
        description='Hanya Bendahara. Mengembalikan riwayat log notifikasi berpaginasi (20 per halaman).',
        parameters=[
            OpenApiParameter('page', OpenApiTypes.INT, description='Nomor halaman.'),
            OpenApiParameter('page_size', OpenApiTypes.INT, description='Ukuran halaman (maks 100).'),
        ],
        responses={
            200: NotifikasiRiwayatPaginatedSerializer,
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
        },
    )
    def get(self, request):
        qs = rekap_notifikasi_service.ambil_queryset_riwayat_notifikasi()
        paginator = StandarPagination()
        halaman = paginator.paginate_queryset(qs, request, view=self)
        data = [_serialisasi_notifikasi_riwayat(log) for log in halaman]
        return paginator.get_paginated_response(NotifikasiRiwayatItemSerializer(data, many=True).data)


class NotifikasiTagihanKirimAPIView(APIView):
    """Mengirim dan mencatat log pengingat tagihan angsuran ke NotifikasiTagihan."""

    permission_classes = [IsBendahara]

    @extend_schema(
        tags=['Angsuran & Rekap'],
        operation_id='notifikasi_tagihan_kirim',
        summary='Kirim dan catat log notifikasi tagihan',
        description=(
            'Hanya Bendahara. Mencatat log pengiriman pengingat tagihan ke NotifikasiTagihan '
            'dan AuditTrailLog sesuai kanal yang sudah ada di backend (PND-10).'
        ),
        request=KirimNotifikasiInputSerializer,
        examples=[
            OpenApiExample(
                'Kirim Pengingat Tanggal 10 (WhatsApp & Email)',
                value={
                    'jadwal_ids': [1, 2],
                    'kanal': ['WHATSAPP', 'EMAIL'],
                    'jadwal_pengiriman': 'Setiap tanggal 10',
                    'isi_pesan': 'Assalamu\'alaikum {nama}, pengingat angsuran ke-{angsuran_ke} sebesar {nominal}.',
                },
                request_only=True,
            ),
        ],
        responses={
            201: KirimNotifikasiOutputSerializer,
            400: OpenApiResponse(response=GalatSeragamSerializer, description='Penerima atau kanal tidak valid.'),
            401: OpenApiResponse(response=GalatSeragamSerializer, description='Autentikasi diperlukan.'),
            403: OpenApiResponse(response=GalatSeragamSerializer, description='Hanya Bendahara.'),
        },
    )
    def post(self, request):
        serializer = KirimNotifikasiInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        bendahara = Pengguna.objects.get(pk=request.user.pk)
        log_terkirim = rekap_notifikasi_service.kirim_notifikasi_tagihan(
            bendahara=bendahara,
            jadwal_ids=validated['jadwal_ids'],
            kanal_list=validated['kanal'],
            template_pesan=validated.get('isi_pesan', ''),
            jadwal_kirim_label=validated.get('jadwal_pengiriman', 'Setiap tanggal 10'),
            ip_address=ambil_ip_klien(request),
            ketat_validasi=True,
        )
        log_ids = [item.id for item in log_terkirim]
        log_lengkap = list(
            NotifikasiTagihan.objects.select_related(
                'anggota', 'jadwal_angsuran', 'jadwal_angsuran__pembiayaan', 'bendahara'
            )
            .filter(id__in=log_ids)
            .order_by('-id')
        )
        jadwal_label = validated.get('jadwal_pengiriman', 'Setiap tanggal 10') or 'Setiap tanggal 10'
        kanal_dipilih = list(dict.fromkeys(validated['kanal']))
        payload = {
            'jumlah_terkirim': len(log_lengkap),
            'kanal': kanal_dipilih,
            'jadwal_pengiriman': jadwal_label,
            'pesan': (
                f"Berhasil mencatat {len(log_lengkap)} notifikasi pengingat tagihan "
                f"({', '.join(kanal_dipilih)}) dengan jadwal '{jadwal_label}'."
            ),
            'pnd_10_kode': 'PND-10',
            'pnd_10_catatan': rekap_notifikasi_service.CATATAN_PND_10,
            'riwayat': [_serialisasi_notifikasi_riwayat(log) for log in log_lengkap],
        }
        return Response(KirimNotifikasiOutputSerializer(payload).data, status=status.HTTP_201_CREATED)
