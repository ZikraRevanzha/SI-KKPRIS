"""
Serializer output untuk Modul Kuitansi Digital PDF, Laporan Keuangan RAT,
dan Jejak Audit Sistem (Tahap 14A).
Seluruh field uang memakai DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True).
"""

from rest_framework import serializers
from koperasi.models import JenisTransaksiSimpananChoices, PeranPenggunaChoices


def _uang_field(**kwargs) -> serializers.DecimalField:
    return serializers.DecimalField(
        max_digits=15,
        decimal_places=2,
        coerce_to_string=True,
        read_only=True,
        **kwargs,
    )


TAB_LAPORAN_CHOICES = [
    ('SIMPANAN', 'Simpanan'),
    ('PEMBIAYAAN', 'Pembiayaan'),
    ('KAS_MASUK_KELUAR', 'Kas Masuk/Keluar'),
]

PERIODE_LAPORAN_CHOICES = [
    ('TAHUNAN', 'Tahunan (RAT)'),
    ('TW1', 'Triwulan I'),
    ('TW2', 'Triwulan II'),
    ('TW3', 'Triwulan III'),
    ('TW4', 'Triwulan IV'),
]

TIPE_KUITANSI_CHOICES = [
    ('SIMPANAN', 'Simpanan'),
    ('ANGSURAN', 'Angsuran'),
]

TIPE_KUITANSI_BARIS_CHOICES = [
    ('SIMPANAN', 'Simpanan'),
    ('ANGSURAN', 'Angsuran'),
    ('REALISASI', 'Realisasi Pencairan'),
]


# ============================================================================
# SERIALIZER: KUITANSI DIGITAL (UC-13)
# ============================================================================

class KuitansiSimpananDetailSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    no_kuitansi = serializers.CharField(read_only=True)
    tanggal_transaksi = serializers.DateTimeField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    jenis_simpanan_kode = serializers.CharField(read_only=True)
    jenis_simpanan_nama = serializers.CharField(read_only=True)
    jenis_transaksi = serializers.ChoiceField(choices=JenisTransaksiSimpananChoices.choices, read_only=True)
    jenis_transaksi_label = serializers.CharField(read_only=True)
    metode_bayar_label = serializers.CharField(read_only=True)
    nominal = _uang_field()
    saldo_sebelum = _uang_field()
    saldo_sesudah = _uang_field()
    keterangan = serializers.CharField(read_only=True)
    bendahara_nama = serializers.CharField(read_only=True)


class KuitansiAngsuranDetailSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    no_kuitansi = serializers.CharField(read_only=True)
    tanggal_bayar = serializers.DateTimeField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    no_pembiayaan = serializers.CharField(read_only=True)
    jenis_akad_label = serializers.CharField(read_only=True)
    angsuran_ke = serializers.IntegerField(read_only=True)
    tenor_bulan = serializers.IntegerField(read_only=True)
    jatuh_tempo = serializers.DateField(read_only=True)
    porsi_pokok = _uang_field()
    porsi_margin = _uang_field()
    potongan_margin = _uang_field()
    nominal_bayar = _uang_field()
    metode_bayar_label = serializers.CharField(read_only=True)
    nomor_referensi = serializers.CharField(read_only=True)
    bendahara_nama = serializers.CharField(read_only=True)


class KuitansiDetailResponseSerializer(serializers.Serializer):
    tipe_kuitansi = serializers.ChoiceField(choices=TIPE_KUITANSI_CHOICES, read_only=True)
    no_kuitansi = serializers.CharField(read_only=True)
    simpanan = KuitansiSimpananDetailSerializer(allow_null=True, read_only=True)
    angsuran = KuitansiAngsuranDetailSerializer(allow_null=True, read_only=True)


# ============================================================================
# SERIALIZER: LAPORAN KEUANGAN TRIWULANAN & RAT (FR-RPT-01 s.d. FR-RPT-04)
# ============================================================================

class PilihanPeriodeLaporanSerializer(serializers.Serializer):
    value = serializers.ChoiceField(choices=PERIODE_LAPORAN_CHOICES, read_only=True)
    label = serializers.CharField(read_only=True)


class AlokasiShuItemSerializer(serializers.Serializer):
    komponen = serializers.CharField(read_only=True)
    persen = serializers.IntegerField(read_only=True)
    nominal = _uang_field()


class RingkasanTriwulanItemSerializer(serializers.Serializer):
    kode = serializers.CharField(read_only=True)
    label = serializers.CharField(read_only=True)
    debit = _uang_field()
    kredit = _uang_field()
    saldo = _uang_field()
    tinggi_debit = serializers.IntegerField(read_only=True)
    tinggi_kredit = serializers.IntegerField(read_only=True)


class NeracaShuSerializer(serializers.Serializer):
    tahun_buku = serializers.IntegerField(read_only=True)
    simpanan_terkunci = _uang_field()
    simpanan_sukarela = _uang_field()
    total_modal_simpanan = _uang_field()
    piutang_pokok = _uang_field()
    piutang_margin = _uang_field()
    total_piutang_pembiayaan = _uang_field()
    pendapatan_margin_shu = _uang_field()
    total_muqashah = _uang_field()
    shu_bersih = _uang_field()
    alokasi_shu = AlokasiShuItemSerializer(many=True, read_only=True)
    ringkasan_triwulan = RingkasanTriwulanItemSerializer(many=True, read_only=True)


class LaporanKeuanganRingkasanSerializer(serializers.Serializer):
    tab_aktif = serializers.ChoiceField(choices=TAB_LAPORAN_CHOICES, read_only=True)
    kode_periode = serializers.ChoiceField(choices=PERIODE_LAPORAN_CHOICES, read_only=True)
    label_periode = serializers.CharField(read_only=True)
    tahun_buku = serializers.IntegerField(read_only=True)
    periode_mulai = serializers.DateField(read_only=True)
    periode_selesai = serializers.DateField(read_only=True)
    total_debit = _uang_field()
    total_kredit = _uang_field()
    saldo_akhir = _uang_field()
    pilihan_periode = PilihanPeriodeLaporanSerializer(many=True, read_only=True)
    pilihan_tahun = serializers.ListField(child=serializers.IntegerField(read_only=True), read_only=True)
    neraca_shu = NeracaShuSerializer(read_only=True)
    pnd_09_kode = serializers.CharField(read_only=True)
    pnd_09_catatan = serializers.CharField(read_only=True)


class BarisJurnalLaporanSerializer(serializers.Serializer):
    tanggal = serializers.DateField(read_only=True)
    no_referensi = serializers.CharField(read_only=True)
    tipe_kuitansi = serializers.ChoiceField(choices=TIPE_KUITANSI_BARIS_CHOICES, read_only=True)
    kategori = serializers.CharField(read_only=True)
    keterangan = serializers.CharField(read_only=True)
    debit = _uang_field()
    kredit = _uang_field()
    saldo = _uang_field()


class BarisJurnalLaporanPaginatedSerializer(serializers.Serializer):
    count = serializers.IntegerField(read_only=True)
    next = serializers.CharField(allow_null=True, read_only=True)
    previous = serializers.CharField(allow_null=True, read_only=True)
    results = BarisJurnalLaporanSerializer(many=True, read_only=True)


# ============================================================================
# SERIALIZER: AUDIT TRAIL LOG (NFR-SEC-03)
# ============================================================================

class AuditTrailPenggunaOpsiSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    username = serializers.CharField(read_only=True)
    nama_lengkap = serializers.CharField(read_only=True)
    peran = serializers.ChoiceField(choices=PeranPenggunaChoices.choices, read_only=True)


class AuditTrailPeranOpsiSerializer(serializers.Serializer):
    value = serializers.ChoiceField(choices=PeranPenggunaChoices.choices, read_only=True)
    label = serializers.CharField(read_only=True)


class AuditTrailReferensiSerializer(serializers.Serializer):
    total_logs = serializers.IntegerField(read_only=True)
    daftar_pengguna = AuditTrailPenggunaOpsiSerializer(many=True, read_only=True)
    daftar_aksi = serializers.ListField(child=serializers.CharField(read_only=True), read_only=True)
    daftar_peran = AuditTrailPeranOpsiSerializer(many=True, read_only=True)


class AuditTrailItemSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)
    pengguna_id = serializers.IntegerField(read_only=True)
    pengguna_username = serializers.CharField(read_only=True)
    pengguna_nama = serializers.CharField(read_only=True)
    pengguna_peran = serializers.ChoiceField(choices=PeranPenggunaChoices.choices, read_only=True)
    aksi = serializers.CharField(read_only=True)
    nama_tabel = serializers.CharField(read_only=True)
    record_id = serializers.IntegerField(read_only=True)
    detail_perubahan = serializers.CharField(read_only=True)
    ip_address = serializers.CharField(read_only=True)


class AuditTrailPaginatedSerializer(serializers.Serializer):
    count = serializers.IntegerField(read_only=True)
    next = serializers.CharField(allow_null=True, read_only=True)
    previous = serializers.CharField(allow_null=True, read_only=True)
    results = AuditTrailItemSerializer(many=True, read_only=True)
