"""
Serializer input dan output terpisah untuk Modul Anggota & Kliring Pengunduran Diri (Tahap 10).
Seluruh field uang memakai DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True).
"""

from rest_framework import serializers
from koperasi.models import (
    StatusAnggotaChoices,
    StatusKepegawaianChoices,
    StatusKliringResignChoices,
    StatusPengajuanResignChoices,
)
from koperasi.services.anggota_service import (
    KEPUTUSAN_RESIGN_VALID,
    SKEMA_CICILAN_VALID,
)


def _uang_field(**kwargs) -> serializers.DecimalField:
    return serializers.DecimalField(
        max_digits=15,
        decimal_places=2,
        coerce_to_string=True,
        read_only=True,
        **kwargs,
    )


# ============================================================================
# SERIALIZER OUTPUT: MASTER ANGGOTA
# ============================================================================

class JenisSimpananOpsiSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    kode = serializers.CharField(read_only=True)
    nama = serializers.CharField(read_only=True)
    nominal_default = _uang_field()
    dapat_ditarik = serializers.BooleanField(read_only=True)


class AnggotaRingkasanSerializer(serializers.Serializer):
    total_anggota = serializers.IntegerField(read_only=True)
    anggota_aktif = serializers.IntegerField(read_only=True)
    anggota_nonaktif = serializers.IntegerField(read_only=True)
    resign_menunggu_count = serializers.IntegerField(read_only=True)
    no_anggota_berikutnya = serializers.CharField(read_only=True)
    daftar_jenis_simpanan = JenisSimpananOpsiSerializer(many=True, read_only=True)


class RincianSimpananAnggotaItemSerializer(serializers.Serializer):
    kode = serializers.CharField(read_only=True)
    nama = serializers.CharField(read_only=True)
    saldo = _uang_field()
    dapat_ditarik = serializers.BooleanField(read_only=True)


class AnggotaItemSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    pengguna_id = serializers.IntegerField(read_only=True)
    username = serializers.CharField(read_only=True)
    is_akun_aktif = serializers.BooleanField(read_only=True)
    no_anggota = serializers.CharField(read_only=True)
    nik = serializers.CharField(read_only=True)
    nama = serializers.CharField(read_only=True)
    status_kepegawaian = serializers.ChoiceField(
        choices=StatusKepegawaianChoices.choices,
        read_only=True,
    )
    status_kepegawaian_label = serializers.CharField(read_only=True)
    masa_dinas_tahun = serializers.IntegerField(read_only=True)
    no_hp = serializers.CharField(read_only=True)
    tanggal_masuk = serializers.DateField(read_only=True)
    tanggal_keluar = serializers.DateField(allow_null=True, read_only=True)
    status = serializers.ChoiceField(
        choices=StatusAnggotaChoices.choices,
        read_only=True,
    )
    status_label = serializers.CharField(read_only=True)
    total_simpanan = _uang_field()
    sisa_pembiayaan = _uang_field()


class AnggotaPaginatedSerializer(serializers.Serializer):
    count = serializers.IntegerField(read_only=True)
    next = serializers.CharField(allow_null=True, read_only=True)
    previous = serializers.CharField(allow_null=True, read_only=True)
    results = AnggotaItemSerializer(many=True, read_only=True)


class AnggotaDetailSerializer(AnggotaItemSerializer):
    rincian_simpanan = RincianSimpananAnggotaItemSerializer(many=True, read_only=True)


# ============================================================================
# SERIALIZER INPUT: BUAT, PERBARUI, NONAKTIFKAN ANGGOTA
# ============================================================================

class AnggotaCreateInputSerializer(serializers.Serializer):
    nama = serializers.CharField(
        max_length=150,
        error_messages={
            'blank': 'Nama lengkap wajib diisi.',
            'required': 'Nama lengkap wajib diisi.',
        },
    )
    nik = serializers.CharField(
        max_length=20,
        error_messages={
            'blank': 'Nomor KTP (NIK) wajib diisi.',
            'required': 'Nomor KTP (NIK) wajib diisi.',
        },
    )
    status_kepegawaian = serializers.ChoiceField(
        choices=StatusKepegawaianChoices.choices,
        default=StatusKepegawaianChoices.PNS,
        error_messages={'invalid_choice': 'Status kepegawaian tidak valid.'},
    )
    masa_dinas_tahun = serializers.IntegerField(
        min_value=0,
        max_value=60,
        required=False,
        default=0,
        error_messages={
            'invalid': 'Masa dinas harus berupa angka bulat.',
            'min_value': 'Masa dinas minimal 0 tahun.',
            'max_value': 'Masa dinas maksimal 60 tahun.',
        },
    )
    no_hp = serializers.CharField(
        max_length=20,
        error_messages={
            'blank': 'Nomor HP wajib diisi.',
            'required': 'Nomor HP wajib diisi.',
        },
    )
    tanggal_masuk = serializers.DateField(
        required=False,
        error_messages={'invalid': 'Format tanggal masuk harus YYYY-MM-DD.'},
    )
    cicilan_simpanan_pokok = serializers.ChoiceField(
        choices=[(item, item) for item in SKEMA_CICILAN_VALID],
        required=False,
        default='LUNAS_AWAL',
        error_messages={'invalid_choice': 'Pilihan cicilan Simpanan Pokok tidak valid.'},
    )
    cicilan_simpanan_khusus = serializers.ChoiceField(
        choices=[(item, item) for item in SKEMA_CICILAN_VALID],
        required=False,
        default='LUNAS_AWAL',
        error_messages={'invalid_choice': 'Pilihan cicilan Simpanan Khusus tidak valid.'},
    )
    password = serializers.CharField(
        max_length=128,
        required=False,
        allow_blank=True,
        write_only=True,
    )
    berkas_ktp = serializers.FileField(required=False, allow_null=True)


class AnggotaUpdateInputSerializer(serializers.Serializer):
    nama = serializers.CharField(
        max_length=150,
        required=False,
        error_messages={'blank': 'Nama lengkap wajib diisi.'},
    )
    nik = serializers.CharField(
        max_length=20,
        required=False,
        error_messages={'blank': 'Nomor KTP (NIK) wajib diisi.'},
    )
    status_kepegawaian = serializers.ChoiceField(
        choices=StatusKepegawaianChoices.choices,
        required=False,
        error_messages={'invalid_choice': 'Status kepegawaian tidak valid.'},
    )
    masa_dinas_tahun = serializers.IntegerField(
        min_value=0,
        max_value=60,
        required=False,
        error_messages={
            'invalid': 'Masa dinas harus berupa angka bulat.',
            'min_value': 'Masa dinas minimal 0 tahun.',
            'max_value': 'Masa dinas maksimal 60 tahun.',
        },
    )
    no_hp = serializers.CharField(
        max_length=20,
        required=False,
        error_messages={'blank': 'Nomor HP wajib diisi.'},
    )


class AnggotaNonaktifkanInputSerializer(serializers.Serializer):
    alasan = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')


# ============================================================================
# SERIALIZER OUTPUT & INPUT: PENGUNDURAN DIRI & KLIRING
# ============================================================================

class PengunduranDiriItemSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    anggota_status_kepegawaian = serializers.CharField(read_only=True)
    anggota_status_kepegawaian_label = serializers.CharField(read_only=True)
    bendahara_id = serializers.IntegerField(allow_null=True, read_only=True)
    bendahara_nama = serializers.CharField(allow_null=True, read_only=True)
    tanggal_pengajuan = serializers.DateField(read_only=True)
    alasan_keluar = serializers.CharField(read_only=True)
    surat_permohonan_url = serializers.CharField(read_only=True)
    surat_tersedia = serializers.BooleanField(read_only=True)
    total_hak_simpanan = _uang_field()
    total_kewajiban_pembiayaan = _uang_field()
    selisih_akhir = _uang_field()
    status_kliring = serializers.ChoiceField(
        choices=StatusKliringResignChoices.choices,
        read_only=True,
    )
    status_kliring_label = serializers.CharField(read_only=True)
    status_pengajuan = serializers.ChoiceField(
        choices=StatusPengajuanResignChoices.choices,
        read_only=True,
    )
    status_pengajuan_label = serializers.CharField(read_only=True)
    berita_acara_url = serializers.CharField(allow_null=True, read_only=True)
    berita_acara_tersedia = serializers.BooleanField(read_only=True)
    tanggal_keputusan = serializers.DateField(allow_null=True, read_only=True)


class PengunduranDiriDetailSerializer(PengunduranDiriItemSerializer):
    rincian_simpanan = RincianSimpananAnggotaItemSerializer(many=True, read_only=True)


class PengunduranDiriPaginatedSerializer(serializers.Serializer):
    count = serializers.IntegerField(read_only=True)
    next = serializers.CharField(allow_null=True, read_only=True)
    previous = serializers.CharField(allow_null=True, read_only=True)
    total_menunggu = serializers.IntegerField(read_only=True)
    results = PengunduranDiriItemSerializer(many=True, read_only=True)


class PengunduranDiriSayaStatusSerializer(serializers.Serializer):
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    anggota_status = serializers.ChoiceField(
        choices=StatusAnggotaChoices.choices,
        read_only=True,
    )
    anggota_status_label = serializers.CharField(read_only=True)
    pilihan_alasan = serializers.ListField(child=serializers.CharField(), read_only=True)
    estimasi_simpanan = _uang_field()
    estimasi_kewajiban = _uang_field()
    estimasi_selisih = _uang_field()
    estimasi_status_kliring = serializers.ChoiceField(
        choices=StatusKliringResignChoices.choices,
        read_only=True,
    )
    estimasi_status_kliring_label = serializers.CharField(read_only=True)
    pengajuan_aktif = PengunduranDiriItemSerializer(allow_null=True, read_only=True)
    riwayat_resign = PengunduranDiriItemSerializer(many=True, read_only=True)


class PengunduranDiriAjukanInputSerializer(serializers.Serializer):
    alasan = serializers.CharField(
        max_length=120,
        error_messages={
            'blank': 'Alasan pengunduran diri wajib dipilih.',
            'required': 'Alasan pengunduran diri wajib dipilih.',
        },
    )
    keterangan = serializers.CharField(
        max_length=200,
        required=False,
        allow_blank=True,
        default='',
    )
    surat_pengunduran_diri = serializers.FileField(required=False, allow_null=True)


class PengunduranDiriProsesInputSerializer(serializers.Serializer):
    keputusan = serializers.ChoiceField(
        choices=[(item, item) for item in KEPUTUSAN_RESIGN_VALID],
        error_messages={
            'required': 'Keputusan verifikasi wajib diisi.',
            'invalid_choice': 'Keputusan harus VERIFIKASI, TOLAK, atau HITUNG_ULANG.',
        },
    )
    catatan = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        default='',
    )
    berita_acara = serializers.FileField(required=False, allow_null=True)
