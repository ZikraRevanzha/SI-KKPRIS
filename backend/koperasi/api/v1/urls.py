"""
URL routing REST API v1 (/api/v1/) SI-KKPRIS.
"""

from django.urls import path
from koperasi.api.v1.views.anggota_views import (
    AnggotaDetailUpdateAPIView,
    AnggotaListCreateAPIView,
    AnggotaNonaktifkanAPIView,
    AnggotaRingkasanAPIView,
    AnggotaSayaDetailAPIView,
    PengunduranDiriBerkasAPIView,
    PengunduranDiriDetailAPIView,
    PengunduranDiriListAPIView,
    PengunduranDiriProsesAPIView,
    PengunduranDiriSayaAPIView,
)
from koperasi.api.v1.views.auth_views import (
    GantiPasswordAPIView,
    LoginAPIView,
    LogoutAPIView,
    MeAPIView,
    RefreshAPIView,
)
from koperasi.api.v1.views.dashboard_views import (
    BerandaAnggotaRingkasanAPIView,
    DashboardRingkasanAPIView,
)
from koperasi.api.v1.views.pembiayaan_views import (
    PembiayaanAgunanBerkasAPIView,
    PembiayaanAjukanAPIView,
    PembiayaanReferensiPengajuanAPIView,
    PembiayaanSimulasiAPIView,
)
from koperasi.api.v1.views.simpanan_views import (
    SimpananAnggotaSaldoAPIView,
    SimpananDetailAPIView,
    SimpananEksporExcelAPIView,
    SimpananListCreateAPIView,
    SimpananRingkasanAPIView,
    SimpananSayaListAPIView,
    SimpananSayaRingkasanAPIView,
)

urlpatterns = [
    # Modul Autentikasi JWT (Tahap 9A)
    path('auth/login/', LoginAPIView.as_view(), name='api_auth_login'),
    path('auth/refresh/', RefreshAPIView.as_view(), name='api_auth_refresh'),
    path('auth/logout/', LogoutAPIView.as_view(), name='api_auth_logout'),
    path('auth/me/', MeAPIView.as_view(), name='api_auth_me'),
    path('auth/ganti-password/', GantiPasswordAPIView.as_view(), name='api_auth_ganti_password'),

    # Modul Dashboard & Beranda Anggota (Tahap 9C)
    path('dashboard/ringkasan/', DashboardRingkasanAPIView.as_view(), name='api_dashboard_ringkasan'),
    path('anggota/saya/ringkasan/', BerandaAnggotaRingkasanAPIView.as_view(), name='api_anggota_saya_ringkasan'),

    # Modul Anggota & Kliring Pengunduran Diri (Tahap 10)
    path('anggota/ringkasan/', AnggotaRingkasanAPIView.as_view(), name='api_anggota_ringkasan'),
    path('anggota/saya/', AnggotaSayaDetailAPIView.as_view(), name='api_anggota_saya_detail'),
    path('anggota/', AnggotaListCreateAPIView.as_view(), name='api_anggota_list_create'),
    path('anggota/<int:anggota_id>/', AnggotaDetailUpdateAPIView.as_view(), name='api_anggota_detail_update'),
    path(
        'anggota/<int:anggota_id>/nonaktifkan/',
        AnggotaNonaktifkanAPIView.as_view(),
        name='api_anggota_nonaktifkan',
    ),
    path('pengunduran-diri/saya/', PengunduranDiriSayaAPIView.as_view(), name='api_pengunduran_diri_saya'),
    path('pengunduran-diri/', PengunduranDiriListAPIView.as_view(), name='api_pengunduran_diri_list'),
    path(
        'pengunduran-diri/<int:pengunduran_id>/',
        PengunduranDiriDetailAPIView.as_view(),
        name='api_pengunduran_diri_detail',
    ),
    path(
        'pengunduran-diri/<int:pengunduran_id>/proses/',
        PengunduranDiriProsesAPIView.as_view(),
        name='api_pengunduran_diri_proses',
    ),
    path(
        'pengunduran-diri/<int:pengunduran_id>/berkas/',
        PengunduranDiriBerkasAPIView.as_view(),
        name='api_pengunduran_diri_berkas',
    ),

    # Modul Simpanan (Tahap 11)
    path('simpanan/ringkasan/', SimpananRingkasanAPIView.as_view(), name='api_simpanan_ringkasan'),
    path('simpanan/ekspor/', SimpananEksporExcelAPIView.as_view(), name='api_simpanan_ekspor'),
    path('simpanan/saya/ringkasan/', SimpananSayaRingkasanAPIView.as_view(), name='api_simpanan_saya_ringkasan'),
    path('simpanan/saya/', SimpananSayaListAPIView.as_view(), name='api_simpanan_saya_list'),
    path(
        'simpanan/anggota/<int:anggota_id>/saldo/',
        SimpananAnggotaSaldoAPIView.as_view(),
        name='api_simpanan_anggota_saldo',
    ),
    path('simpanan/', SimpananListCreateAPIView.as_view(), name='api_simpanan_list_create'),
    path('simpanan/<int:transaksi_id>/', SimpananDetailAPIView.as_view(), name='api_simpanan_detail'),

    # Modul Pembiayaan — Pengajuan, Simulasi & Agunan (Tahap 12A)
    path(
        'pembiayaan/referensi-pengajuan/',
        PembiayaanReferensiPengajuanAPIView.as_view(),
        name='api_pembiayaan_referensi_pengajuan',
    ),
    path(
        'pembiayaan/simulasi/',
        PembiayaanSimulasiAPIView.as_view(),
        name='api_pembiayaan_simulasi',
    ),
    path(
        'pembiayaan/ajukan/',
        PembiayaanAjukanAPIView.as_view(),
        name='api_pembiayaan_ajukan',
    ),
    path(
        'pembiayaan/agunan/<int:agunan_id>/berkas/',
        PembiayaanAgunanBerkasAPIView.as_view(),
        name='api_pembiayaan_agunan_berkas',
    ),
]
