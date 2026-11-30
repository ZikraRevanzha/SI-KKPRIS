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
from koperasi.api.v1.views.laporan_views import (
    AuditTrailListAPIView,
    AuditTrailReferensiAPIView,
    KuitansiDetailAPIView,
    KuitansiPdfAPIView,
    LaporanKeuanganEksporAPIView,
    LaporanKeuanganJurnalListAPIView,
    LaporanKeuanganRingkasanAPIView,
)
from koperasi.api.v1.views.pembiayaan_views import (
    PembiayaanAgunanBerkasAPIView,
    PembiayaanAjukanAPIView,
    PembiayaanDetailAPIView,
    PembiayaanEksporExcelAPIView,
    PembiayaanListAPIView,
    PembiayaanRealisasiAPIView,
    PembiayaanRealisasiBuktiAPIView,
    PembiayaanReferensiPengajuanAPIView,
    PembiayaanRingkasanAPIView,
    PembiayaanSayaListAPIView,
    PembiayaanSayaRingkasanAPIView,
    PembiayaanSimulasiAPIView,
    PembiayaanVerifikasiAPIView,
    PersetujuanKasListAPIView,
    PersetujuanKasProsesAPIView,
    PersetujuanKasRingkasanAPIView,
)
from koperasi.api.v1.views.rekap_notifikasi_views import (
    AngsuranBayarAPIView,
    AngsuranJadwalListAPIView,
    AngsuranRingkasanAPIView,
    NotifikasiTagihanKirimAPIView,
    NotifikasiTagihanPenerimaAPIView,
    NotifikasiTagihanRiwayatAPIView,
    RekapGajiDetailUpdateTokoAPIView,
    RekapGajiEksporAPIView,
    RekapGajiGenerateAPIView,
    RekapGajiKonfirmasiLunasAPIView,
    RekapGajiListAPIView,
    RekapGajiRincianListAPIView,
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

    # Modul Pembiayaan — Daftar, Detail, Persetujuan Kas & Realisasi (Tahap 12B)
    path(
        'pembiayaan/ringkasan/',
        PembiayaanRingkasanAPIView.as_view(),
        name='api_pembiayaan_ringkasan',
    ),
    path(
        'pembiayaan/ekspor/',
        PembiayaanEksporExcelAPIView.as_view(),
        name='api_pembiayaan_ekspor',
    ),
    path(
        'pembiayaan/saya/ringkasan/',
        PembiayaanSayaRingkasanAPIView.as_view(),
        name='api_pembiayaan_saya_ringkasan',
    ),
    path(
        'pembiayaan/saya/',
        PembiayaanSayaListAPIView.as_view(),
        name='api_pembiayaan_saya_list',
    ),
    path(
        'pembiayaan/persetujuan-kas/ringkasan/',
        PersetujuanKasRingkasanAPIView.as_view(),
        name='api_pembiayaan_persetujuan_kas_ringkasan',
    ),
    path(
        'pembiayaan/persetujuan-kas/',
        PersetujuanKasListAPIView.as_view(),
        name='api_pembiayaan_persetujuan_kas_list',
    ),
    path(
        'pembiayaan/',
        PembiayaanListAPIView.as_view(),
        name='api_pembiayaan_list',
    ),
    path(
        'pembiayaan/<int:pembiayaan_id>/',
        PembiayaanDetailAPIView.as_view(),
        name='api_pembiayaan_detail',
    ),
    path(
        'pembiayaan/<int:pembiayaan_id>/verifikasi/',
        PembiayaanVerifikasiAPIView.as_view(),
        name='api_pembiayaan_verifikasi',
    ),
    path(
        'pembiayaan/<int:pembiayaan_id>/persetujuan-kas/',
        PersetujuanKasProsesAPIView.as_view(),
        name='api_pembiayaan_persetujuan_kas_proses',
    ),
    path(
        'pembiayaan/<int:pembiayaan_id>/realisasi/',
        PembiayaanRealisasiAPIView.as_view(),
        name='api_pembiayaan_realisasi',
    ),
    path(
        'pembiayaan/<int:pembiayaan_id>/realisasi/bukti/',
        PembiayaanRealisasiBuktiAPIView.as_view(),
        name='api_pembiayaan_realisasi_bukti',
    ),

    # Modul Angsuran, Rekap Potong Gaji (Tgl 24) & Notifikasi Tagihan (Tgl 10) (Tahap 13)
    path(
        'angsuran/ringkasan/',
        AngsuranRingkasanAPIView.as_view(),
        name='api_angsuran_ringkasan',
    ),
    path(
        'angsuran/jadwal/',
        AngsuranJadwalListAPIView.as_view(),
        name='api_angsuran_jadwal_list',
    ),
    path(
        'angsuran/jadwal/<int:jadwal_id>/bayar/',
        AngsuranBayarAPIView.as_view(),
        name='api_angsuran_jadwal_bayar',
    ),
    path(
        'rekap-gaji/',
        RekapGajiListAPIView.as_view(),
        name='api_rekap_gaji_list',
    ),
    path(
        'rekap-gaji/generate/',
        RekapGajiGenerateAPIView.as_view(),
        name='api_rekap_gaji_generate',
    ),
    path(
        'rekap-gaji/detail/<int:detail_id>/potongan-toko/',
        RekapGajiDetailUpdateTokoAPIView.as_view(),
        name='api_rekap_gaji_detail_update_toko',
    ),
    path(
        'rekap-gaji/<int:rekap_id>/rincian/',
        RekapGajiRincianListAPIView.as_view(),
        name='api_rekap_gaji_rincian_list',
    ),
    path(
        'rekap-gaji/<int:rekap_id>/konfirmasi-lunas/',
        RekapGajiKonfirmasiLunasAPIView.as_view(),
        name='api_rekap_gaji_konfirmasi_lunas',
    ),
    path(
        'rekap-gaji/<int:rekap_id>/ekspor/',
        RekapGajiEksporAPIView.as_view(),
        name='api_rekap_gaji_ekspor',
    ),
    path(
        'notifikasi-tagihan/penerima/',
        NotifikasiTagihanPenerimaAPIView.as_view(),
        name='api_notifikasi_tagihan_penerima',
    ),
    path(
        'notifikasi-tagihan/riwayat/',
        NotifikasiTagihanRiwayatAPIView.as_view(),
        name='api_notifikasi_tagihan_riwayat',
    ),
    path(
        'notifikasi-tagihan/kirim/',
        NotifikasiTagihanKirimAPIView.as_view(),
        name='api_notifikasi_tagihan_kirim',
    ),

    # Modul Kuitansi PDF, Laporan Keuangan RAT & Audit Trail (Tahap 14A)
    path(
        'kuitansi/<str:no_kuitansi>/',
        KuitansiDetailAPIView.as_view(),
        name='api_kuitansi_detail',
    ),
    path(
        'kuitansi/<str:no_kuitansi>/pdf/',
        KuitansiPdfAPIView.as_view(),
        name='api_kuitansi_pdf',
    ),
    path(
        'laporan-keuangan/',
        LaporanKeuanganRingkasanAPIView.as_view(),
        name='api_laporan_keuangan_ringkasan',
    ),
    path(
        'laporan-keuangan/jurnal/',
        LaporanKeuanganJurnalListAPIView.as_view(),
        name='api_laporan_keuangan_jurnal',
    ),
    path(
        'laporan-keuangan/ekspor/',
        LaporanKeuanganEksporAPIView.as_view(),
        name='api_laporan_keuangan_ekspor',
    ),
    path(
        'audit-trail/referensi/',
        AuditTrailReferensiAPIView.as_view(),
        name='api_audit_trail_referensi',
    ),
    path(
        'audit-trail/',
        AuditTrailListAPIView.as_view(),
        name='api_audit_trail_list',
    ),
]
