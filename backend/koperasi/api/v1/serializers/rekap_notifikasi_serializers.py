"""
Serializer input dan output terpisah untuk Modul Angsuran, Rekap Potong Gaji, dan Notifikasi Tagihan (Tahap 13).
Seluruh field uang memakai DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True).
"""

from rest_framework import serializers
from koperasi.models import (
    KanalNotifikasiChoices,
    MetodeBayarChoices,
    NamaAkadChoices,
    StatusBayarAngsuranChoices,
    StatusKirimNotifikasiChoices,
    StatusPembiayaanChoices,
    StatusPotonganGajiChoices,
    StatusRekapGajiChoices,
)


def _uang_field(**kwargs) -> serializers.DecimalField:
    return serializers.DecimalField(
        max_digits=15,
        decimal_places=2,
        coerce_to_string=True,
        read_only=True,
        **kwargs,
    )


def _tolak_float_bool(initial_data, nama_field: str) -> None:
    if isinstance(initial_data, dict):
        raw_awal = initial_data.get(nama_field)
        if isinstance(raw_awal, (float, bool)):
            raise serializers.ValidationError(
                f'Nilai {nama_field} harus dikirim sebagai string desimal, bukan tipe float atau boolean.'
            )


# ============================================================================
# SERIALIZER OUTPUT: KELOLA ANGSURAN (UC-11)
# ============================================================================

class AnggotaAngsuranOpsiSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    no_anggota = serializers.CharField(read_only=True)
    nama = serializers.CharField(read_only=True)


class PembiayaanAngsuranOpsiSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    no_pembiayaan = serializers.CharField(read_only=True)
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    jenis_akad_nama = serializers.ChoiceField(choices=NamaAkadChoices.choices, read_only=True)
    jenis_akad_label = serializers.CharField(read_only=True)
    status = serializers.ChoiceField(choices=StatusPembiayaanChoices.choices, read_only=True)
    total_kewajiban = _uang_field()


class OpsiPilihanSerializer(serializers.Serializer):
    value = serializers.CharField(read_only=True)
    label = serializers.CharField(read_only=True)


class AngsuranRingkasanSerializer(serializers.Serializer):
    total_pembiayaan = _uang_field()
    terbayar_nominal = _uang_field()
    sisa_nominal = _uang_field()
    lunas_count = serializers.IntegerField(read_only=True)
    belum_count = serializers.IntegerField(read_only=True)
    pembiayaan_terpilih = PembiayaanAngsuranOpsiSerializer(allow_null=True, read_only=True)
    daftar_anggota_pembiayaan = AnggotaAngsuranOpsiSerializer(many=True, read_only=True)
    daftar_pembiayaan_opsi = PembiayaanAngsuranOpsiSerializer(many=True, read_only=True)
    daftar_akad_opsi = OpsiPilihanSerializer(many=True, read_only=True)
    metode_bayar_opsi = OpsiPilihanSerializer(many=True, read_only=True)
    pnd_08_kode = serializers.CharField(read_only=True)
    pnd_08_catatan = serializers.CharField(read_only=True)


class BuktiPembayaranAngsuranSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    no_kuitansi = serializers.CharField(read_only=True)
    tanggal_bayar = serializers.DateTimeField(read_only=True)
    nominal_bayar = _uang_field()
    potongan_margin = _uang_field()
    metode_bayar = serializers.ChoiceField(choices=MetodeBayarChoices.choices, read_only=True)
    metode_bayar_label = serializers.CharField(read_only=True)
    nomor_referensi = serializers.CharField(allow_null=True, read_only=True)
    bendahara_nama = serializers.CharField(read_only=True)


class JadwalAngsuranKelolaItemSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    pembiayaan_id = serializers.IntegerField(read_only=True)
    no_pembiayaan = serializers.CharField(read_only=True)
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    jenis_akad_nama = serializers.ChoiceField(choices=NamaAkadChoices.choices, read_only=True)
    jenis_akad_label = serializers.CharField(read_only=True)
    angsuran_ke = serializers.IntegerField(read_only=True)
    jatuh_tempo = serializers.DateField(read_only=True)
    porsi_pokok = _uang_field()
    porsi_margin = _uang_field()
    jumlah_angsuran = _uang_field()
    status_bayar = serializers.ChoiceField(choices=StatusBayarAngsuranChoices.choices, read_only=True)
    status_bayar_label = serializers.CharField(read_only=True)
    tanggal_bayar = serializers.DateField(allow_null=True, read_only=True)
    cara_bayar = serializers.ChoiceField(
        choices=MetodeBayarChoices.choices,
        allow_null=True,
        read_only=True,
    )
    cara_bayar_label = serializers.CharField(allow_null=True, read_only=True)
    bukti = BuktiPembayaranAngsuranSerializer(allow_null=True, read_only=True)


class JadwalAngsuranKelolaPaginatedSerializer(serializers.Serializer):
    count = serializers.IntegerField(read_only=True)
    next = serializers.CharField(allow_null=True, read_only=True)
    previous = serializers.CharField(allow_null=True, read_only=True)
    results = JadwalAngsuranKelolaItemSerializer(many=True, read_only=True)


class BayarAngsuranOutputSerializer(serializers.Serializer):
    pembayaran = BuktiPembayaranAngsuranSerializer(read_only=True)
    jadwal_id = serializers.IntegerField(read_only=True)
    angsuran_ke = serializers.IntegerField(read_only=True)
    pembiayaan_id = serializers.IntegerField(read_only=True)
    no_pembiayaan = serializers.CharField(read_only=True)
    pembiayaan_status = serializers.ChoiceField(choices=StatusPembiayaanChoices.choices, read_only=True)
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    jenis_akad_label = serializers.CharField(read_only=True)
    pnd_08_kode = serializers.CharField(read_only=True)
    pnd_08_catatan = serializers.CharField(read_only=True)


# ============================================================================
# SERIALIZER INPUT: BAYAR ANGSURAN (UC-11)
# ============================================================================

class BayarAngsuranInputSerializer(serializers.Serializer):
    nominal_bayar = serializers.CharField(
        max_length=40,
        error_messages={
            'required': 'Nominal bayar wajib diisi.',
            'blank': 'Nominal bayar wajib diisi.',
        },
    )
    # PENDING PND-08: kolom potongan_margin dipertahankan tanpa rumus otomatis.
    potongan_margin = serializers.CharField(
        max_length=40,
        required=False,
        allow_blank=True,
        default='0.00',
    )
    metode_bayar = serializers.ChoiceField(
        choices=MetodeBayarChoices.choices,
        required=False,
        default=MetodeBayarChoices.TUNAI,
        error_messages={'invalid_choice': 'Metode pembayaran tidak valid.'},
    )
    nomor_referensi = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
        default='',
    )

    def validate_nominal_bayar(self, value: str) -> str:
        _tolak_float_bool(getattr(self, 'initial_data', None), 'nominal_bayar')
        return value

    def validate_potongan_margin(self, value: str) -> str:
        _tolak_float_bool(getattr(self, 'initial_data', None), 'potongan_margin')
        return value


# ============================================================================
# SERIALIZER OUTPUT & INPUT: REKAP POTONG GAJI TANGGAL 24 (UC-12)
# ============================================================================

class PilihanPeriodeRekapSerializer(serializers.Serializer):
    kode = serializers.CharField(read_only=True)
    label = serializers.CharField(read_only=True)


class RekapPotongGajiHeaderSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    kode_rekap = serializers.CharField(read_only=True)
    periode_bulan = serializers.CharField(read_only=True)
    label_periode = serializers.CharField(read_only=True)
    tanggal_cut_off = serializers.DateField(read_only=True)
    total_simpanan_wajib = _uang_field()
    total_angsuran = _uang_field()
    total_belanja_toko = _uang_field()
    total_tagihan = _uang_field()
    jumlah_anggota = serializers.IntegerField(read_only=True)
    status_rekap = serializers.ChoiceField(choices=StatusRekapGajiChoices.choices, read_only=True)
    status_rekap_label = serializers.CharField(read_only=True)
    tanggal_lunas_kolektif = serializers.DateField(allow_null=True, read_only=True)
    nomor_referensi_transfer = serializers.CharField(allow_null=True, read_only=True)
    bendahara_nama = serializers.CharField(read_only=True)


class RekapGajiRingkasanSerializer(serializers.Serializer):
    periode_terpilih = serializers.CharField(read_only=True)
    label_periode_terpilih = serializers.CharField(read_only=True)
    pilihan_periode = PilihanPeriodeRekapSerializer(many=True, read_only=True)
    rekap_aktif = RekapPotongGajiHeaderSerializer(allow_null=True, read_only=True)
    daftar_rekap = RekapPotongGajiHeaderSerializer(many=True, read_only=True)


class DetailRekapGajiItemSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    rekap_id = serializers.IntegerField(read_only=True)
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    jadwal_angsuran_id = serializers.IntegerField(allow_null=True, read_only=True)
    no_pembiayaan = serializers.CharField(allow_null=True, read_only=True)
    angsuran_ke = serializers.IntegerField(allow_null=True, read_only=True)
    nominal_simpanan_wajib = _uang_field()
    nominal_angsuran = _uang_field()
    nominal_simpanan_sukarela = _uang_field()
    subtotal_potongan = _uang_field()
    status_potongan = serializers.ChoiceField(choices=StatusPotonganGajiChoices.choices, read_only=True)
    status_potongan_label = serializers.CharField(read_only=True)


class DetailRekapGajiPaginatedSerializer(serializers.Serializer):
    count = serializers.IntegerField(read_only=True)
    next = serializers.CharField(allow_null=True, read_only=True)
    previous = serializers.CharField(allow_null=True, read_only=True)
    results = DetailRekapGajiItemSerializer(many=True, read_only=True)


class GenerateRekapGajiInputSerializer(serializers.Serializer):
    periode_bulan = serializers.CharField(
        max_length=7,
        required=False,
        allow_blank=True,
        default='',
    )


class UpdatePotonganTokoInputSerializer(serializers.Serializer):
    nominal_simpanan_sukarela = serializers.CharField(
        max_length=40,
        error_messages={
            'required': 'Nominal belanja toko / sukarela wajib diisi.',
            'blank': 'Nominal belanja toko / sukarela wajib diisi.',
        },
    )

    def validate_nominal_simpanan_sukarela(self, value: str) -> str:
        _tolak_float_bool(getattr(self, 'initial_data', None), 'nominal_simpanan_sukarela')
        return value


class UpdatePotonganTokoOutputSerializer(serializers.Serializer):
    detail = DetailRekapGajiItemSerializer(read_only=True)
    rekap = RekapPotongGajiHeaderSerializer(read_only=True)


class KonfirmasiLunasRekapInputSerializer(serializers.Serializer):
    nomor_referensi_transfer = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
        default='',
    )


# ============================================================================
# SERIALIZER OUTPUT & INPUT: NOTIFIKASI TAGIHAN TANGGAL 10 (UC-14 — PND-10)
# ============================================================================

class NotifikasiPenerimaItemSerializer(serializers.Serializer):
    jadwal_id = serializers.IntegerField(read_only=True)
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    no_hp = serializers.CharField(read_only=True)
    email_tujuan = serializers.CharField(read_only=True)
    pembiayaan_id = serializers.IntegerField(read_only=True)
    no_pembiayaan = serializers.CharField(read_only=True)
    jenis_akad_label = serializers.CharField(read_only=True)
    angsuran_ke = serializers.IntegerField(read_only=True)
    jatuh_tempo = serializers.DateField(read_only=True)
    jumlah_angsuran = _uang_field()
    sudah_dikirim = serializers.BooleanField(read_only=True)
    waktu_kirim_terakhir = serializers.DateTimeField(allow_null=True, read_only=True)
    kanal_terakhir = serializers.ChoiceField(
        choices=KanalNotifikasiChoices.choices,
        allow_null=True,
        read_only=True,
    )


class NotifikasiPenerimaResponseSerializer(serializers.Serializer):
    jumlah_penerima = serializers.IntegerField(read_only=True)
    daftar_penerima = NotifikasiPenerimaItemSerializer(many=True, read_only=True)
    kanal_opsi = OpsiPilihanSerializer(many=True, read_only=True)
    pilihan_jadwal = serializers.ListField(child=serializers.CharField(), read_only=True)
    template_default = serializers.CharField(read_only=True)
    pnd_10_kode = serializers.CharField(read_only=True)
    pnd_10_catatan = serializers.CharField(read_only=True)


class NotifikasiRiwayatItemSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    waktu_kirim = serializers.DateTimeField(read_only=True)
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    jadwal_angsuran_id = serializers.IntegerField(read_only=True)
    no_pembiayaan = serializers.CharField(read_only=True)
    angsuran_ke = serializers.IntegerField(read_only=True)
    kanal_kirim = serializers.ChoiceField(choices=KanalNotifikasiChoices.choices, read_only=True)
    kanal_kirim_label = serializers.CharField(read_only=True)
    tujuan_kirim = serializers.CharField(read_only=True)
    isi_pesan = serializers.CharField(read_only=True)
    status_kirim = serializers.ChoiceField(choices=StatusKirimNotifikasiChoices.choices, read_only=True)
    status_kirim_label = serializers.CharField(read_only=True)
    bendahara_nama = serializers.CharField(read_only=True)


class NotifikasiRiwayatPaginatedSerializer(serializers.Serializer):
    count = serializers.IntegerField(read_only=True)
    next = serializers.CharField(allow_null=True, read_only=True)
    previous = serializers.CharField(allow_null=True, read_only=True)
    results = NotifikasiRiwayatItemSerializer(many=True, read_only=True)


class KirimNotifikasiInputSerializer(serializers.Serializer):
    jadwal_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        min_length=1,
        error_messages={
            'required': 'Pilih minimal satu penerima tagihan angsuran.',
            'empty': 'Pilih minimal satu penerima tagihan angsuran.',
            'min_length': 'Pilih minimal satu penerima tagihan angsuran.',
        },
    )
    kanal = serializers.ListField(
        child=serializers.ChoiceField(choices=KanalNotifikasiChoices.choices),
        min_length=1,
        error_messages={
            'required': 'Pilih minimal satu kanal pengiriman.',
            'empty': 'Pilih minimal satu kanal pengiriman.',
            'min_length': 'Pilih minimal satu kanal pengiriman.',
        },
    )
    jadwal_pengiriman = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
        default='Setiap tanggal 10',
    )
    isi_pesan = serializers.CharField(
        max_length=1000,
        required=False,
        allow_blank=True,
        default='',
    )


class KirimNotifikasiOutputSerializer(serializers.Serializer):
    jumlah_terkirim = serializers.IntegerField(read_only=True)
    kanal = serializers.ListField(
        child=serializers.ChoiceField(choices=KanalNotifikasiChoices.choices),
        read_only=True,
    )
    jadwal_pengiriman = serializers.CharField(read_only=True)
    pesan = serializers.CharField(read_only=True)
    pnd_10_kode = serializers.CharField(read_only=True)
    pnd_10_catatan = serializers.CharField(read_only=True)
    riwayat = NotifikasiRiwayatItemSerializer(many=True, read_only=True)
