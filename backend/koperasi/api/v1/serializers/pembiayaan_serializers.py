"""
Serializer input dan output terpisah untuk Modul Pembiayaan — Tahap 12A (Simulasi, Pengajuan, Agunan).
Seluruh field uang memakai DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True).
"""

from rest_framework import serializers
from koperasi.models import (
    JenisAgunanChoices,
    MetodeMarginChoices,
    NamaAkadChoices,
    StatusAnggotaChoices,
    StatusPembiayaanChoices,
)


def _uang_field(**kwargs) -> serializers.DecimalField:
    return serializers.DecimalField(
        max_digits=15,
        decimal_places=2,
        coerce_to_string=True,
        read_only=True,
        **kwargs,
    )


def _persen_field(**kwargs) -> serializers.DecimalField:
    return serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        coerce_to_string=True,
        read_only=True,
        **kwargs,
    )


# ============================================================================
# SERIALIZER OUTPUT: REFERENSI PENGAJUAN, SIMULASI, & HASIL PENGAJUAN
# ============================================================================

class JenisAkadKartuSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    kode = serializers.CharField(read_only=True)
    nama = serializers.ChoiceField(choices=NamaAkadChoices.choices, read_only=True)
    judul = serializers.CharField(read_only=True)
    tag = serializers.CharField(read_only=True)
    deskripsi = serializers.CharField(read_only=True)
    metode_margin = serializers.ChoiceField(choices=MetodeMarginChoices.choices, read_only=True)
    tenor_maks_bulan = serializers.IntegerField(read_only=True)
    plafon_tanpa_agunan = _uang_field()
    kode_pending = serializers.CharField(allow_null=True, read_only=True)
    catatan_pending = serializers.CharField(allow_null=True, read_only=True)


class JenisAgunanOpsiSerializer(serializers.Serializer):
    kode = serializers.ChoiceField(choices=JenisAgunanChoices.choices, read_only=True)
    label = serializers.CharField(read_only=True)


class ReferensiPengajuanSerializer(serializers.Serializer):
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    anggota_status = serializers.ChoiceField(choices=StatusAnggotaChoices.choices, read_only=True)
    anggota_status_label = serializers.CharField(read_only=True)
    dapat_mengajukan = serializers.BooleanField(read_only=True)
    tanggal_hari_ini = serializers.DateField(read_only=True)
    periode_buka = serializers.BooleanField(read_only=True)
    pesan_periode = serializers.CharField(read_only=True)
    no_antrean_berikutnya = serializers.IntegerField(read_only=True)
    margin_persen_sementara = _persen_field()
    margin_bersifat_sementara = serializers.BooleanField(read_only=True)
    kode_pending_margin = serializers.CharField(read_only=True)
    catatan_margin = serializers.CharField(read_only=True)
    batas_agunan = _uang_field()
    tenor_maks_bulan = serializers.IntegerField(read_only=True)
    pilihan_tenor = serializers.ListField(child=serializers.IntegerField(), read_only=True)
    ukuran_maks_berkas_bytes = serializers.IntegerField(read_only=True)
    format_berkas_diizinkan = serializers.ListField(child=serializers.CharField(), read_only=True)
    daftar_akad = JenisAkadKartuSerializer(many=True, read_only=True)
    daftar_jenis_agunan = JenisAgunanOpsiSerializer(many=True, read_only=True)


class SimulasiPembiayaanOutputSerializer(serializers.Serializer):
    jenis_akad_id = serializers.IntegerField(allow_null=True, read_only=True)
    kode_akad = serializers.CharField(allow_null=True, read_only=True)
    nama_akad = serializers.ChoiceField(
        choices=NamaAkadChoices.choices,
        allow_null=True,
        read_only=True,
    )
    nama_akad_label = serializers.CharField(allow_null=True, read_only=True)
    metode_margin = serializers.ChoiceField(choices=MetodeMarginChoices.choices, read_only=True)
    harga_pokok = _uang_field()
    margin_persen = _persen_field()
    margin_bersifat_sementara = serializers.BooleanField(read_only=True)
    kode_pending_margin = serializers.CharField(read_only=True)
    catatan_margin = serializers.CharField(read_only=True)
    kode_pending_akad = serializers.CharField(allow_null=True, read_only=True)
    catatan_akad = serializers.CharField(allow_null=True, read_only=True)
    tenor_bulan = serializers.IntegerField(read_only=True)
    porsi_pokok = _uang_field()
    porsi_margin = _uang_field()
    total_margin = _uang_field()
    total_kewajiban = _uang_field()
    angsuran_bulanan = _uang_field()
    angsuran_terakhir = _uang_field()
    ada_selisih_pembulatan = serializers.BooleanField(read_only=True)
    wajib_agunan = serializers.BooleanField(read_only=True)
    batas_agunan = _uang_field()


class AgunanItemSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    jenis_agunan = serializers.ChoiceField(choices=JenisAgunanChoices.choices, read_only=True)
    jenis_agunan_label = serializers.CharField(read_only=True)
    no_registrasi = serializers.CharField(read_only=True)
    nilai_taksiran = _uang_field()
    ada_berkas = serializers.BooleanField(read_only=True)
    berkas_endpoint = serializers.CharField(allow_null=True, read_only=True)


class PengajuanPembiayaanOutputSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    no_pembiayaan = serializers.CharField(read_only=True)
    no_antrean = serializers.IntegerField(read_only=True)
    tanggal_pengajuan = serializers.DateField(read_only=True)
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    jenis_akad_id = serializers.IntegerField(read_only=True)
    jenis_akad_kode = serializers.CharField(read_only=True)
    jenis_akad_nama = serializers.ChoiceField(choices=NamaAkadChoices.choices, read_only=True)
    jenis_akad_label = serializers.CharField(read_only=True)
    harga_pokok = _uang_field()
    margin_persen = _persen_field()
    margin_bersifat_sementara = serializers.BooleanField(read_only=True)
    kode_pending_margin = serializers.CharField(read_only=True)
    total_margin = _uang_field()
    total_kewajiban = _uang_field()
    tenor_bulan = serializers.IntegerField(read_only=True)
    angsuran_bulanan = _uang_field()
    angsuran_terakhir = _uang_field()
    tujuan_pembiayaan = serializers.CharField(read_only=True)
    status = serializers.ChoiceField(choices=StatusPembiayaanChoices.choices, read_only=True)
    status_label = serializers.CharField(read_only=True)
    wajib_agunan = serializers.BooleanField(read_only=True)
    agunan = AgunanItemSerializer(many=True, read_only=True)


# ============================================================================
# SERIALIZER INPUT: SIMULASI & PENGAJUAN PEMBIAYAAN
# ============================================================================

class SimulasiPembiayaanInputSerializer(serializers.Serializer):
    jenis_akad_id = serializers.IntegerField(
        min_value=1,
        required=False,
        allow_null=True,
        error_messages={
            'invalid': 'ID jenis akad harus berupa bilangan bulat.',
            'min_value': 'ID jenis akad tidak valid.',
        },
    )
    harga_pokok = serializers.CharField(
        max_length=40,
        error_messages={
            'required': 'Nominal pembiayaan wajib diisi.',
            'blank': 'Nominal pembiayaan wajib diisi.',
        },
    )
    tenor_bulan = serializers.IntegerField(
        error_messages={
            'required': 'Tenor pembiayaan wajib dipilih.',
            'invalid': 'Tenor pembiayaan harus berupa bilangan bulat.',
        },
    )

    def validate_harga_pokok(self, value: str) -> str:
        raw_awal = self.initial_data.get('harga_pokok') if hasattr(self, 'initial_data') else None
        if isinstance(raw_awal, (float, bool)):
            raise serializers.ValidationError(
                'Nominal pembiayaan harus dikirim sebagai string desimal, bukan tipe float atau boolean.'
            )
        return value


class AjukanPembiayaanInputSerializer(serializers.Serializer):
    jenis_akad_id = serializers.IntegerField(
        min_value=1,
        error_messages={
            'required': 'Skema Akad Syariah wajib dipilih.',
            'invalid': 'ID jenis akad harus berupa bilangan bulat.',
            'min_value': 'ID jenis akad tidak valid.',
        },
    )
    harga_pokok = serializers.CharField(
        max_length=40,
        error_messages={
            'required': 'Nominal pembiayaan wajib diisi.',
            'blank': 'Nominal pembiayaan wajib diisi.',
        },
    )
    tenor_bulan = serializers.IntegerField(
        error_messages={
            'required': 'Tenor pembiayaan wajib dipilih.',
            'invalid': 'Tenor pembiayaan harus berupa bilangan bulat.',
        },
    )
    tujuan_pembiayaan = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        default='',
    )
    jenis_agunan = serializers.CharField(
        max_length=30,
        required=False,
        allow_blank=True,
        default='',
    )
    no_registrasi = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
        default='',
    )
    nilai_taksiran = serializers.CharField(
        max_length=40,
        required=False,
        allow_blank=True,
        default='',
    )
    berkas_agunan = serializers.FileField(
        required=False,
        allow_null=True,
    )
    idempotency_key = serializers.CharField(
        max_length=64,
        required=False,
        allow_blank=True,
        default='',
    )

    def validate_harga_pokok(self, value: str) -> str:
        raw_awal = self.initial_data.get('harga_pokok') if hasattr(self, 'initial_data') else None
        if isinstance(raw_awal, (float, bool)):
            raise serializers.ValidationError(
                'Nominal pembiayaan harus dikirim sebagai string desimal, bukan tipe float atau boolean.'
            )
        return value

    def validate_nilai_taksiran(self, value: str) -> str:
        raw_awal = self.initial_data.get('nilai_taksiran') if hasattr(self, 'initial_data') else None
        if isinstance(raw_awal, (float, bool)):
            raise serializers.ValidationError(
                'Nilai taksiran agunan harus dikirim sebagai string desimal, bukan tipe float atau boolean.'
            )
        return value
