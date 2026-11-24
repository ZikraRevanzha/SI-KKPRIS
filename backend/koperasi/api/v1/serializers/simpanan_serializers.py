"""
Serializer input dan output terpisah untuk Modul Simpanan (Tahap 11).
Seluruh field uang memakai DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True).
"""

from rest_framework import serializers
from koperasi.models import (
    JenisTransaksiSimpananChoices,
    MetodeBayarChoices,
    StatusAnggotaChoices,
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
# SERIALIZER OUTPUT: REFERENSI, RINGKASAN, SALDO, & TRANSAKSI SIMPANAN
# ============================================================================

class JenisSimpananDetailSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    kode = serializers.CharField(read_only=True)
    nama = serializers.CharField(read_only=True)
    nama_singkat = serializers.CharField(read_only=True)
    nominal_default = _uang_field()
    dapat_ditarik = serializers.BooleanField(read_only=True)
    is_wajib = serializers.BooleanField(read_only=True)
    is_periodik = serializers.BooleanField(read_only=True)


class RincianSaldoSimpananSerializer(JenisSimpananDetailSerializer):
    saldo = _uang_field()


class AnggotaOpsiRingkasSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    no_anggota = serializers.CharField(read_only=True)
    nama = serializers.CharField(read_only=True)
    status = serializers.ChoiceField(choices=StatusAnggotaChoices.choices, read_only=True)
    status_label = serializers.CharField(read_only=True)


class SimpananRingkasanSerializer(serializers.Serializer):
    total_simpanan = _uang_field()
    saldo_pokok = _uang_field()
    saldo_wajib = _uang_field()
    saldo_khusus = _uang_field()
    saldo_hari_raya = _uang_field()
    saldo_berencana = _uang_field()
    daftar_jenis_simpanan = JenisSimpananDetailSerializer(many=True, read_only=True)
    daftar_anggota_aktif = AnggotaOpsiRingkasSerializer(many=True, read_only=True)


class SaldoAnggotaSimpananSerializer(serializers.Serializer):
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    anggota_status = serializers.ChoiceField(choices=StatusAnggotaChoices.choices, read_only=True)
    anggota_status_label = serializers.CharField(read_only=True)
    rincian_saldo = RincianSaldoSimpananSerializer(many=True, read_only=True)
    total_terkunci = _uang_field()
    total_sukarela = _uang_field()
    total_keseluruhan = _uang_field()


class SimpananSayaRingkasanSerializer(SaldoAnggotaSimpananSerializer):
    daftar_jenis_simpanan = JenisSimpananDetailSerializer(many=True, read_only=True)


class TransaksiSimpananItemSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    no_kuitansi = serializers.CharField(read_only=True)
    tanggal_transaksi = serializers.DateTimeField(read_only=True)
    anggota_id = serializers.IntegerField(read_only=True)
    anggota_no = serializers.CharField(read_only=True)
    anggota_nama = serializers.CharField(read_only=True)
    jenis_simpanan_id = serializers.IntegerField(read_only=True)
    jenis_simpanan_kode = serializers.CharField(read_only=True)
    jenis_simpanan_nama = serializers.CharField(read_only=True)
    jenis_simpanan_dapat_ditarik = serializers.BooleanField(read_only=True)
    jenis_transaksi = serializers.ChoiceField(
        choices=JenisTransaksiSimpananChoices.choices,
        read_only=True,
    )
    jenis_transaksi_label = serializers.CharField(read_only=True)
    metode_bayar = serializers.ChoiceField(
        choices=MetodeBayarChoices.choices,
        read_only=True,
    )
    metode_bayar_label = serializers.CharField(read_only=True)
    nominal = _uang_field()
    saldo_sebelum = _uang_field()
    saldo_sesudah = _uang_field()
    keterangan = serializers.CharField(allow_null=True, read_only=True)
    bendahara_id = serializers.IntegerField(read_only=True)
    bendahara_nama = serializers.CharField(read_only=True)


class TransaksiSimpananPaginatedSerializer(serializers.Serializer):
    count = serializers.IntegerField(read_only=True)
    next = serializers.CharField(allow_null=True, read_only=True)
    previous = serializers.CharField(allow_null=True, read_only=True)
    results = TransaksiSimpananItemSerializer(many=True, read_only=True)


# ============================================================================
# SERIALIZER INPUT: CATAT SETOR / TARIK SIMPANAN
# ============================================================================

class TransaksiSimpananCreateInputSerializer(serializers.Serializer):
    anggota_id = serializers.IntegerField(
        min_value=1,
        error_messages={
            'required': 'Anggota wajib dipilih.',
            'invalid': 'ID anggota harus berupa bilangan bulat.',
            'min_value': 'ID anggota tidak valid.',
        },
    )
    jenis_simpanan_id = serializers.IntegerField(
        min_value=1,
        error_messages={
            'required': 'Jenis simpanan wajib dipilih.',
            'invalid': 'ID jenis simpanan harus berupa bilangan bulat.',
            'min_value': 'ID jenis simpanan tidak valid.',
        },
    )
    jenis_transaksi = serializers.ChoiceField(
        choices=JenisTransaksiSimpananChoices.choices,
        error_messages={
            'required': 'Jenis transaksi wajib dipilih.',
            'invalid_choice': 'Jenis transaksi harus SETOR atau TARIK.',
        },
    )
    metode_bayar = serializers.ChoiceField(
        choices=MetodeBayarChoices.choices,
        required=False,
        default=MetodeBayarChoices.TUNAI,
        error_messages={'invalid_choice': 'Metode pembayaran tidak valid.'},
    )
    nominal = serializers.CharField(
        max_length=40,
        error_messages={
            'required': 'Jumlah nominal wajib diisi.',
            'blank': 'Jumlah nominal wajib diisi.',
        },
    )
    keterangan = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        default='',
    )
    idempotency_key = serializers.CharField(
        max_length=64,
        required=False,
        allow_blank=True,
        default='',
    )

    def validate_nominal(self, value: str) -> str:
        raw_awal = self.initial_data.get('nominal') if hasattr(self, 'initial_data') else None
        if isinstance(raw_awal, (float, bool)):
            raise serializers.ValidationError(
                'Nominal rupiah harus dikirim sebagai string desimal, bukan tipe float atau boolean.'
            )
        return value
