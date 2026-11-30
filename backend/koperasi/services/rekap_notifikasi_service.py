"""
Service Modul Angsuran, Rekap Potong Gaji (Tanggal 24), dan Notifikasi Tagihan (Tanggal 10)
SI-KKPRIS — Tahap 13 (UC-11, UC-12, UC-14 | FR-ANG-01 s.d. FR-ANG-03, FR-RKP-01 s.d. FR-RKP-03, FR-NTF-01).

Menjadi sumber tunggal logika bisnis untuk controller MVT lama
(PembiayaanController & RekapNotifikasiController) dan REST API v1 (/api/v1/angsuran/,
/api/v1/rekap-gaji/, /api/v1/notifikasi-tagihan/).

Aturan bisnis, presisi & konsistensi (AGENTS.md 4.E, 4.F, 4.G):
- Seluruh kalkulasi uang memakai Decimal(15,2) ROUND_HALF_UP; nol float().
- Pembayaran angsuran mengunci baris JadwalAngsuran (select_for_update) dan menolak bayar ganda.
- Rekap potong gaji tanggal 24 mengunci baris RekapPotongGaji & DetailRekapPotongGaji (select_for_update)
  serta memeriksa status LUNAS_KOLEKTIF di dalam kunci.
- Pelunasan kolektif mengunci baris Anggota sebelum mutasi Simpanan Wajib & JadwalAngsuran.
- Potongan margin / muqashah tetap apa adanya (# PENDING PND-08).
- Kanal & alur notifikasi tanggal 10 mempertahankan pencatatan log internal (# PENDING PND-10).
"""

from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
import re
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from xhtml2pdf import pisa
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Q, QuerySet, Sum
from django.shortcuts import get_object_or_404
from django.template.loader import render_to_string
from django.utils import timezone
from koperasi.models import (
    Anggota,
    AuditTrailLog,
    DetailRekapPotongGaji,
    JadwalAngsuran,
    JenisSimpanan,
    JenisTransaksiSimpananChoices,
    KanalNotifikasiChoices,
    MetodeBayarChoices,
    NamaAkadChoices,
    NotifikasiTagihan,
    PembayaranAngsuran,
    Pembiayaan,
    Pengguna,
    RekapPotongGaji,
    StatusAnggotaChoices,
    StatusBayarAngsuranChoices,
    StatusKirimNotifikasiChoices,
    StatusPembiayaanChoices,
    StatusPotonganGajiChoices,
    StatusRekapGajiChoices,
    TransaksiSimpanan,
)
from koperasi.utils import bersihkan_rupiah

POLA_PERIODE_BULAN = re.compile(r'^\d{4}-(0[1-9]|1[0-2])$')

# PENDING PND-08: kolom potongan_margin (muqashah) dipertahankan tanpa rumus otomatis.
CATATAN_PND_08 = (
    'Aturan pelunasan dipercepat dan potongan margin (muqashah) belum dikonfirmasi koperasi (PND-08).'
)

# PENDING PND-10: kanal dan mekanisme pengiriman notifikasi tanggal 10 belum dikonfirmasi mitra.
CATATAN_PND_10 = (
    'Kanal (WhatsApp/Email) dan jadwal pengiriman pengingat tanggal 10 masih menunggu konfirmasi mitra '
    '(PND-10); aksi kirim mencatat log notifikasi internal tanpa integrasi gateway eksternal.'
)

PILIHAN_JADWAL_NOTIFIKASI = (
    'Setiap tanggal 10',
    'H-3 Sebelum Cut-off Tanggal 24',
    'Kirim Sekarang (Manual)',
)

TEMPLATE_NOTIFIKASI_DEFAULT = (
    "Assalamu'alaikum Bapak/Ibu {nama} ({no_anggota}),\n\n"
    "Kami menginformasikan pengingat tagihan rutin Koperasi Syariah KKPRIS SMKN 1 Kota Solok:\n"
    "• Kontrak Pembiayaan: {no_pembiayaan} (Angsuran ke-{angsuran_ke})\n"
    "• Nominal Angsuran: {nominal}\n"
    "• Simpanan Wajib Bulanan: Rp 150.000\n"
    "• Tanggal Cut-off Potong Gaji: {jatuh_tempo}\n\n"
    "Terima kasih atas kerja sama dan kepercayaan Bapak/Ibu."
)


def _quantize_uang(nilai: Decimal) -> Decimal:
    return nilai.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def format_label_periode(periode_bulan: str) -> str:
    """Mengubah string YYYY-MM menjadi label Bahasa Indonesia (contoh: November 2026)."""
    nama_bulan = {
        1: 'Januari',
        2: 'Februari',
        3: 'Maret',
        4: 'April',
        5: 'Mei',
        6: 'Juni',
        7: 'Juli',
        8: 'Agustus',
        9: 'September',
        10: 'Oktober',
        11: 'November',
        12: 'Desember',
    }
    try:
        tahun, bulan = [int(x) for x in periode_bulan.split('-')]
        return f"{nama_bulan.get(bulan, str(bulan))} {tahun}"
    except Exception:
        return periode_bulan


# ============================================================================
# A. MODUL KELOLA ANGSURAN (UC-11)
# ============================================================================

def _queryset_pembiayaan_angsuran(
    anggota_id: int | None = None,
    akad: str = '',
) -> QuerySet[Pembiayaan]:
    qs_pembiayaan = (
        Pembiayaan.objects.select_related('anggota', 'jenis_akad')
        .filter(status__in=[StatusPembiayaanChoices.AKTIF, StatusPembiayaanChoices.LUNAS])
        .order_by('-id')
    )
    if anggota_id is not None:
        qs_pembiayaan = qs_pembiayaan.filter(anggota_id=anggota_id)
    akad_bersih = (akad or '').strip().upper()
    if akad_bersih in NamaAkadChoices.values:
        qs_pembiayaan = qs_pembiayaan.filter(jenis_akad__nama=akad_bersih)
    return qs_pembiayaan


def ambil_ringkasan_kelola_angsuran(
    anggota_id: int | None = None,
    akad: str = '',
    pembiayaan_id: int | None = None,
) -> dict:
    """
    Menghitung 3 kartu statistik Kelola Angsuran (Total Pembiayaan, Terbayar, Sisa)
    beserta daftar opsi filter Anggota, Akad, dan Pembiayaan.
    """
    qs_pembiayaan = _queryset_pembiayaan_angsuran(anggota_id=anggota_id, akad=akad)

    pembiayaan_terpilih = None
    if pembiayaan_id is not None:
        pembiayaan_terpilih = qs_pembiayaan.filter(pk=pembiayaan_id).first()
    if not pembiayaan_terpilih and anggota_id is not None:
        pembiayaan_terpilih = qs_pembiayaan.first()

    qs_jadwal_ringkasan = JadwalAngsuran.objects.filter(pembiayaan__in=qs_pembiayaan)
    if pembiayaan_terpilih:
        qs_jadwal_ringkasan = qs_jadwal_ringkasan.filter(pembiayaan=pembiayaan_terpilih)
        total_pembiayaan = _quantize_uang(pembiayaan_terpilih.total_kewajiban)
    else:
        total_pembiayaan = _quantize_uang(
            qs_pembiayaan.aggregate(total=Sum('total_kewajiban'))['total'] or Decimal('0.00')
        )

    terbayar_nominal = _quantize_uang(
        qs_jadwal_ringkasan.filter(status_bayar=StatusBayarAngsuranChoices.LUNAS).aggregate(
            total=Sum('jumlah_angsuran')
        )['total']
        or Decimal('0.00')
    )
    sisa_nominal = _quantize_uang(
        qs_jadwal_ringkasan.filter(status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS).aggregate(
            total=Sum('jumlah_angsuran')
        )['total']
        or Decimal('0.00')
    )
    lunas_count = qs_jadwal_ringkasan.filter(status_bayar=StatusBayarAngsuranChoices.LUNAS).count()
    belum_count = qs_jadwal_ringkasan.filter(status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS).count()

    daftar_anggota_pembiayaan = [
        {
            'id': ag.id,
            'no_anggota': ag.no_anggota,
            'nama': ag.nama,
        }
        for ag in Anggota.objects.filter(
            pembiayaan_list__status__in=[StatusPembiayaanChoices.AKTIF, StatusPembiayaanChoices.LUNAS]
        )
        .distinct()
        .order_by('no_anggota')
    ]

    daftar_pembiayaan_opsi = [
        {
            'id': p.id,
            'no_pembiayaan': p.no_pembiayaan,
            'anggota_id': p.anggota_id,
            'anggota_no': p.anggota.no_anggota,
            'anggota_nama': p.anggota.nama,
            'jenis_akad_nama': p.jenis_akad.nama,
            'jenis_akad_label': p.jenis_akad.get_nama_display(),
            'status': p.status,
            'total_kewajiban': _quantize_uang(p.total_kewajiban),
        }
        for p in qs_pembiayaan
    ]

    return {
        'total_pembiayaan': total_pembiayaan,
        'terbayar_nominal': terbayar_nominal,
        'sisa_nominal': sisa_nominal,
        'lunas_count': lunas_count,
        'belum_count': belum_count,
        'pembiayaan_terpilih': (
            {
                'id': pembiayaan_terpilih.id,
                'no_pembiayaan': pembiayaan_terpilih.no_pembiayaan,
                'anggota_id': pembiayaan_terpilih.anggota_id,
                'anggota_no': pembiayaan_terpilih.anggota.no_anggota,
                'anggota_nama': pembiayaan_terpilih.anggota.nama,
                'jenis_akad_nama': pembiayaan_terpilih.jenis_akad.nama,
                'jenis_akad_label': pembiayaan_terpilih.jenis_akad.get_nama_display(),
                'status': pembiayaan_terpilih.status,
                'total_kewajiban': _quantize_uang(pembiayaan_terpilih.total_kewajiban),
            }
            if pembiayaan_terpilih
            else None
        ),
        'daftar_anggota_pembiayaan': daftar_anggota_pembiayaan,
        'daftar_pembiayaan_opsi': daftar_pembiayaan_opsi,
        'daftar_akad_opsi': [
            {'value': val, 'label': label} for val, label in NamaAkadChoices.choices
        ],
        'metode_bayar_opsi': [
            {'value': val, 'label': label} for val, label in MetodeBayarChoices.choices
        ],
        'pnd_08_kode': 'PND-08',
        'pnd_08_catatan': CATATAN_PND_08,
    }


def ambil_queryset_jadwal_angsuran(
    anggota_id: int | None = None,
    akad: str = '',
    pembiayaan_id: int | None = None,
) -> QuerySet[JadwalAngsuran]:
    """Mengembalikan queryset jadwal angsuran sesuai filter anggota, akad, dan pembiayaan."""
    qs_pembiayaan = _queryset_pembiayaan_angsuran(anggota_id=anggota_id, akad=akad)

    pembiayaan_terpilih = None
    if pembiayaan_id is not None:
        pembiayaan_terpilih = qs_pembiayaan.filter(pk=pembiayaan_id).first()
    if not pembiayaan_terpilih and anggota_id is not None:
        pembiayaan_terpilih = qs_pembiayaan.first()

    qs_jadwal = (
        JadwalAngsuran.objects.select_related(
            'pembiayaan', 'pembiayaan__anggota', 'pembiayaan__jenis_akad'
        )
        .prefetch_related('pembayaran_list', 'pembayaran_list__bendahara')
        .filter(pembiayaan__in=qs_pembiayaan)
        .order_by('status_bayar', 'jatuh_tempo', 'angsuran_ke')
    )

    if pembiayaan_terpilih:
        qs_jadwal = qs_jadwal.filter(pembiayaan=pembiayaan_terpilih).order_by('angsuran_ke')
    return qs_jadwal


def _bangkitkan_no_kuitansi_angsuran(pembiayaan_id: int, angsuran_ke: int) -> str:
    prefix = f"KUI-ANG-{pembiayaan_id}-{angsuran_ke:02d}-{timezone.now():%H%M%S}"
    if not PembayaranAngsuran.objects.filter(no_kuitansi=prefix).exists():
        return prefix
    urutan = 1
    kandidat = f"{prefix}-{urutan}"
    while PembayaranAngsuran.objects.filter(no_kuitansi=kandidat).exists():
        urutan += 1
        kandidat = f"{prefix}-{urutan}"
    return kandidat


def catat_pembayaran_angsuran(
    jadwal_id: int,
    bendahara: Pengguna,
    data_bayar: dict,
    ip_address: str = '127.0.0.1',
) -> PembayaranAngsuran:
    """
    Mencatat pembayaran angsuran bulanan (Cicilan Mandiri / Potong Gaji) di dalam kunci baris
    select_for_update, menolak pembayaran ganda, serta otomatis melunasi kontrak pembiayaan
    apabila seluruh jadwal angsuran telah LUNAS.
    """
    # PENDING PND-08: potongan_margin / muqashah dipertahankan tanpa rumus potongan otomatis.
    potongan_margin = bersihkan_rupiah(data_bayar.get('potongan_margin'), default='0.00')
    if potongan_margin < Decimal('0.00'):
        raise ValidationError({'potongan_margin': ['Potongan margin tidak boleh bernilai negatif.']})

    metode_bayar = (data_bayar.get('metode_bayar') or MetodeBayarChoices.TUNAI).strip().upper()
    if metode_bayar not in MetodeBayarChoices.values:
        raise ValidationError({'metode_bayar': ['Metode pembayaran tidak valid.']})

    with transaction.atomic():
        jadwal = get_object_or_404(
            JadwalAngsuran.objects.select_for_update().select_related(
                'pembiayaan', 'pembiayaan__anggota', 'pembiayaan__jenis_akad'
            ),
            pk=jadwal_id,
        )
        if jadwal.status_bayar == StatusBayarAngsuranChoices.LUNAS:
            raise ValidationError(
                f'Angsuran ke-{jadwal.angsuran_ke} sudah berstatus LUNAS dan tidak dapat dibayar ulang.'
            )

        no_kuitansi = (data_bayar.get('no_kuitansi') or '').strip()
        if not no_kuitansi:
            no_kuitansi = _bangkitkan_no_kuitansi_angsuran(jadwal.pembiayaan.id, jadwal.angsuran_ke)

        raw_nominal = data_bayar.get('nominal_bayar')
        nominal_sumber = raw_nominal if raw_nominal not in (None, '') else jadwal.jumlah_angsuran
        nominal_bayar = bersihkan_rupiah(nominal_sumber)
        if nominal_bayar <= Decimal('0.00'):
            raise ValidationError({'nominal_bayar': ['Nominal bayar harus lebih besar dari Rp0.']})

        pembayaran = PembayaranAngsuran.simpanPembayaranAngsuran(
            jadwal_id=jadwal.id,
            data_bayar={
                'bendahara_id': bendahara.id,
                'rekap_potong_gaji_id': data_bayar.get('rekap_potong_gaji_id'),
                'no_kuitansi': no_kuitansi,
                'nominal_bayar': nominal_bayar,
                'potongan_margin': potongan_margin,
                'metode_bayar': metode_bayar,
                'nomor_referensi': (data_bayar.get('nomor_referensi') or '').strip() or None,
                'bukti_bayar_url': data_bayar.get('bukti_bayar_url'),
            },
        )
        masih_belum_lunas = JadwalAngsuran.objects.filter(
            pembiayaan=jadwal.pembiayaan,
            status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS,
        ).exists()
        if not masih_belum_lunas:
            Pembiayaan.perbaruiStatusPembiayaan(
                jadwal.pembiayaan_id,
                StatusPembiayaanChoices.LUNAS,
            )

        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='BAYAR_ANGSURAN',
            nama_tabel='pembayaran_angsuran',
            record_id=pembayaran.id,
            detail=(
                f"Pembayaran angsuran ke-{jadwal.angsuran_ke} [{pembayaran.no_kuitansi}] "
                f"{jadwal.pembiayaan.no_pembiayaan} ({jadwal.pembiayaan.anggota.nama}) Rp{pembayaran.nominal_bayar:,.2f}."
            ),
            ip_address=ip_address,
        )
        return pembayaran


# ============================================================================
# B. MODUL REKAP POTONG GAJI TANGGAL 24 (UC-12)
# ============================================================================

def ambil_data_rekap_potong_gaji(periode_terpilih: str = '') -> dict:
    """
    Mengambil data halaman Rekap Potong Gaji Tanggal 24: periode terpilih,
    pilihan periode dropdown, daftar semua rekap, serta rekap aktif beserta total belanja toko.
    """
    periode_default = date.today().strftime('%Y-%m')
    periode_bersih = (periode_terpilih or '').strip()

    semua_rekap = list(RekapPotongGaji.objects.select_related('bendahara').order_by('-periode_bulan'))
    if not periode_bersih:
        periode_bersih = semua_rekap[0].periode_bulan if semua_rekap else periode_default

    rekap_aktif = (
        RekapPotongGaji.objects.select_related('bendahara')
        .filter(periode_bulan=periode_bersih)
        .first()
    )

    kumpulan_periode = {periode_default, periode_bersih, '2026-10', '2026-11', '2026-12'}
    for r in semua_rekap:
        kumpulan_periode.add(r.periode_bulan)
    pilihan_periode = [
        {'kode': p, 'label': f"{format_label_periode(p)} ({p})"}
        for p in sorted(kumpulan_periode, reverse=True)
        if POLA_PERIODE_BULAN.match(p)
    ]

    total_belanja_toko = Decimal('0.00')
    jumlah_anggota = 0
    if rekap_aktif:
        agregat_rekap = rekap_aktif.detail_list.aggregate(total=Sum('nominal_simpanan_sukarela'))
        total_belanja_toko = _quantize_uang(agregat_rekap['total'] or Decimal('0.00'))
        jumlah_anggota = rekap_aktif.detail_list.count()

    return {
        'periode_terpilih': periode_bersih,
        'label_periode_terpilih': format_label_periode(periode_bersih),
        'pilihan_periode': pilihan_periode,
        'rekap_aktif': rekap_aktif,
        'total_belanja_toko': total_belanja_toko,
        'jumlah_anggota': jumlah_anggota,
        'daftar_rekap': semua_rekap,
    }


def ambil_queryset_detail_rekap(rekap: RekapPotongGaji | None) -> QuerySet[DetailRekapPotongGaji]:
    """Mengembalikan queryset rincian potongan anggota untuk satu header RekapPotongGaji."""
    if not rekap:
        return DetailRekapPotongGaji.objects.none()
    return (
        rekap.detail_list.select_related(
            'anggota', 'jadwal_angsuran', 'jadwal_angsuran__pembiayaan'
        )
        .all()
        .order_by('anggota__no_anggota')
    )


def generate_rekap_potong_gaji(
    periode_bulan: str,
    bendahara: Pengguna,
    ip_address: str = '127.0.0.1',
    validasi_ketat_periode: bool = False,
) -> RekapPotongGaji:
    """
    One-Click Generator Rekap Potong Gaji Tanggal 24 (SQ-11 — UC-12, FR-RKP-01, BR-06).
    Mengompilasi tagihan Simpanan Wajib (Rp 150.000), Angsuran Pembiayaan jatuh tempo,
    serta potongan sukarela / belanja toko untuk seluruh anggota aktif pada periode YYYY-MM.
    """
    periode = (periode_bulan or '').strip()
    if not periode:
        periode = date.today().strftime('%Y-%m')
    elif not POLA_PERIODE_BULAN.match(periode):
        if validasi_ketat_periode:
            raise ValidationError(
                {'periode_bulan': ['Format periode rekap potong gaji harus YYYY-MM (contoh: 2026-11).']}
            )
        if len(periode) != 7 or '-' not in periode:
            periode = date.today().strftime('%Y-%m')

    try:
        tahun, bulan = [int(x) for x in periode.split('-')]
        tgl_cutoff = date(tahun, bulan, 24)
    except ValueError:
        raise ValidationError('Format periode rekap potong gaji harus YYYY-MM (contoh: 2026-11).')

    js_wajib = JenisSimpanan.ambilJenisSimpananWajib()
    default_wajib = js_wajib.nominal_default if js_wajib else Decimal('150000.00')

    with transaction.atomic():
        rekap = RekapPotongGaji.objects.select_for_update().filter(periode_bulan=periode).first()
        if rekap and rekap.status_rekap == StatusRekapGajiChoices.LUNAS_KOLEKTIF:
            raise ValidationError(
                f"Rekap potong gaji periode {format_label_periode(periode)} ({rekap.kode_rekap}) "
                f"sudah berstatus Lunas Kolektif dan tidak dapat di-generate ulang."
            )

        peta_sukarela_lama = {}
        if rekap:
            for d in rekap.detail_list.all():
                peta_sukarela_lama[d.anggota_id] = d.nominal_simpanan_sukarela
            rekap.detail_list.all().delete()
            rekap.tanggal_cut_off = tgl_cutoff
            rekap.bendahara = bendahara
            rekap.status_rekap = StatusRekapGajiChoices.DIKUNCI
        else:
            rekap = RekapPotongGaji.buatHeaderRekap(
                periode_bulan=periode,
                bendahara_id=bendahara.id,
            )

        anggota_aktif_list = Anggota.objects.filter(
            status=StatusAnggotaChoices.AKTIF
        ).order_by('no_anggota')

        rincian_items = []
        total_wajib_akumulasi = Decimal('0.00')
        total_angsuran_akumulasi = Decimal('0.00')
        total_tagihan_akumulasi = Decimal('0.00')

        for ag in anggota_aktif_list:
            jadwal = (
                JadwalAngsuran.objects.filter(
                    pembiayaan__anggota=ag,
                    pembiayaan__status=StatusPembiayaanChoices.AKTIF,
                    status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS,
                    jatuh_tempo__year=tahun,
                    jatuh_tempo__month=bulan,
                )
                .order_by('angsuran_ke')
                .first()
            )
            if not jadwal:
                jadwal = (
                    JadwalAngsuran.objects.filter(
                        pembiayaan__anggota=ag,
                        pembiayaan__status=StatusPembiayaanChoices.AKTIF,
                        status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS,
                    )
                    .order_by('angsuran_ke')
                    .first()
                )

            nom_wajib = _quantize_uang(default_wajib)
            nom_angsuran = _quantize_uang(jadwal.jumlah_angsuran) if jadwal else Decimal('0.00')
            nom_sukarela = _quantize_uang(peta_sukarela_lama.get(ag.id, Decimal('0.00')))
            subtotal = _quantize_uang(nom_wajib + nom_angsuran + nom_sukarela)

            rincian_items.append({
                'anggota_id': ag.id,
                'jadwal_angsuran_id': jadwal.id if jadwal else None,
                'nominal_simpanan_wajib': nom_wajib,
                'nominal_simpanan_sukarela': nom_sukarela,
                'nominal_angsuran': nom_angsuran,
                'subtotal_potongan': subtotal,
                'status_potongan': StatusPotonganGajiChoices.TERTAGIH,
            })

            total_wajib_akumulasi += nom_wajib
            total_angsuran_akumulasi += nom_angsuran
            total_tagihan_akumulasi += subtotal

        if rincian_items:
            DetailRekapPotongGaji.simpanRincianRekapAnggota(rekap.id, rincian_items)

        rekap.total_simpanan_wajib = _quantize_uang(total_wajib_akumulasi)
        rekap.total_angsuran = _quantize_uang(total_angsuran_akumulasi)
        rekap.total_tagihan = _quantize_uang(total_tagihan_akumulasi)
        rekap.save()

        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='GENERATE_REKAP_POTONG_GAJI',
            nama_tabel='rekap_potong_gaji',
            record_id=rekap.id,
            detail=(
                f"Generate Rekap Potong Gaji {rekap.kode_rekap} (Periode {periode}, Cut-off {tgl_cutoff:%d/%m/%Y}): "
                f"{len(rincian_items)} anggota, Total Tagihan Rp{rekap.total_tagihan:,.2f}."
            ),
            ip_address=ip_address,
        )
        return rekap


def perbarui_potongan_tambahan_anggota(
    detail_id: int,
    nominal_belanja_toko,
    bendahara: Pengguna,
    ip_address: str = '127.0.0.1',
) -> DetailRekapPotongGaji:
    """
    Memperbarui komponen potongan tambahan (Belanja Toko / Simpanan Sukarela) pada satu baris
    DetailRekapPotongGaji di dalam kunci baris serta menyegarkan total header RekapPotongGaji.
    """
    nom_toko = bersihkan_rupiah(nominal_belanja_toko, default='0.00')
    if nom_toko < Decimal('0.00'):
        raise ValidationError(
            {'nominal_simpanan_sukarela': ['Nominal potongan belanja toko / sukarela tidak boleh negatif.']}
        )

    with transaction.atomic():
        detail = get_object_or_404(
            DetailRekapPotongGaji.objects.select_for_update().select_related(
                'rekap_potong_gaji', 'anggota'
            ),
            pk=detail_id,
        )
        rekap = RekapPotongGaji.objects.select_for_update().get(pk=detail.rekap_potong_gaji_id)
        if rekap.status_rekap == StatusRekapGajiChoices.LUNAS_KOLEKTIF:
            raise ValidationError('Rekap sudah berstatus Lunas Kolektif dan tidak dapat diubah.')

        detail.nominal_simpanan_sukarela = _quantize_uang(nom_toko)
        detail.subtotal_potongan = _quantize_uang(
            detail.nominal_simpanan_wajib + detail.nominal_angsuran + detail.nominal_simpanan_sukarela
        )
        detail.save()

        agg = rekap.detail_list.aggregate(
            sum_wajib=Sum('nominal_simpanan_wajib'),
            sum_angsuran=Sum('nominal_angsuran'),
            sum_total=Sum('subtotal_potongan'),
        )
        rekap.total_simpanan_wajib = _quantize_uang(agg['sum_wajib'] or Decimal('0.00'))
        rekap.total_angsuran = _quantize_uang(agg['sum_angsuran'] or Decimal('0.00'))
        rekap.total_tagihan = _quantize_uang(agg['sum_total'] or Decimal('0.00'))
        rekap.save()

        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='UPDATE_RINCIAN_REKAP_GAJI',
            nama_tabel='detail_rekap_potong_gaji',
            record_id=detail.id,
            detail=(
                f"Pembaruan potongan Belanja Toko / Sukarela {detail.anggota.no_anggota} "
                f"pada {rekap.kode_rekap} menjadi Rp{nom_toko:,.2f} (Subtotal: Rp{detail.subtotal_potongan:,.2f})."
            ),
            ip_address=ip_address,
        )
        return detail


def konfirmasi_pelunasan_batch(
    rekap_id: int,
    bendahara: Pengguna,
    no_ref_bank: str,
    ip_address: str = '127.0.0.1',
) -> bool:
    """
    Mengonfirmasi pelunasan kolektif status header rekap dan seluruh rincian secara batch
    di dalam kunci baris.
    """
    with transaction.atomic():
        rekap = get_object_or_404(RekapPotongGaji.objects.select_for_update(), pk=rekap_id)
        RekapPotongGaji.perbaruiStatusRekapKolektif(rekap.id, no_ref_bank)
        DetailRekapPotongGaji.tandaiRincianLunas(rekap.id)
        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='KONFIRMASI_PELUNASAN_KOLEKTIF',
            nama_tabel='rekap_potong_gaji',
            record_id=rekap.id,
            detail=f"Pelunasan kolektif rekap potong gaji {rekap.kode_rekap} (Ref: {no_ref_bank}).",
            ip_address=ip_address,
        )
        return True


def konfirmasi_pelunasan_kolektif(
    rekap_id: int,
    bendahara: Pengguna,
    no_ref_bank: str,
    ip_address: str = '127.0.0.1',
) -> RekapPotongGaji:
    """
    Memproses pelunasan kolektif (batch) rekap potong gaji tanggal 24 setelah dana diterima
    dari Bendahara Gaji Sekolah:
    - Menolak aksi ganda bila status sudah LUNAS_KOLEKTIF
    - Mencatat setoran Simpanan Wajib (SWJ) dengan kunci baris Anggota untuk setiap anggota
    - Mencatat PembayaranAngsuran & melunasi JadwalAngsuran terkait secara batch
    - Menandai header & seluruh rincian menjadi LUNAS_KOLEKTIF / TERPOTONG_LUNAS
    """
    js_wajib = JenisSimpanan.ambilJenisSimpananWajib()

    with transaction.atomic():
        rekap = get_object_or_404(
            RekapPotongGaji.objects.select_for_update(),
            pk=rekap_id,
        )
        if rekap.status_rekap == StatusRekapGajiChoices.LUNAS_KOLEKTIF:
            raise ValidationError(f'Rekap {rekap.kode_rekap} sudah berstatus Lunas Kolektif.')

        no_ref = (no_ref_bank or '').strip() or f"TRF-GAJI-{rekap.kode_rekap}"
        detail_list = list(
            rekap.detail_list.select_related(
                'anggota', 'jadwal_angsuran', 'jadwal_angsuran__pembiayaan'
            ).order_by('anggota__no_anggota')
        )
        for det in detail_list:
            # 1. Catat Setoran Simpanan Wajib (SWJ) dengan select_for_update pada Anggota
            if js_wajib and det.nominal_simpanan_wajib > Decimal('0.00'):
                no_kui_swj = f"KUI-SWJ-{rekap.kode_rekap}-{det.anggota.id}"
                Anggota.objects.select_for_update().get(pk=det.anggota_id)
                if not TransaksiSimpanan.objects.filter(no_kuitansi=no_kui_swj).exists():
                    TransaksiSimpanan.simpanMutasiSimpanan({
                        'anggota_id': det.anggota_id,
                        'jenis_simpanan_id': js_wajib.id,
                        'bendahara_id': bendahara.id,
                        'no_kuitansi': no_kui_swj,
                        'jenis_transaksi': JenisTransaksiSimpananChoices.SETOR,
                        'metode_bayar': MetodeBayarChoices.POTONG_GAJI,
                        'nominal': det.nominal_simpanan_wajib,
                        'keterangan': f"Potong Gaji Simpanan Wajib Periode {rekap.periode_bulan} ({rekap.kode_rekap})",
                    })

            # 2. Catat Pembayaran Angsuran jika jadwal_angsuran belum lunas
            if det.jadwal_angsuran_id and det.nominal_angsuran > Decimal('0.00'):
                jadwal_terkunci = JadwalAngsuran.objects.select_for_update().get(
                    pk=det.jadwal_angsuran_id
                )
                if jadwal_terkunci.status_bayar == StatusBayarAngsuranChoices.BELUM_LUNAS:
                    no_kui_ang = f"KUI-ANG-{rekap.kode_rekap}-{jadwal_terkunci.id}"
                    if not PembayaranAngsuran.objects.filter(no_kuitansi=no_kui_ang).exists():
                        PembayaranAngsuran.simpanPembayaranAngsuran(
                            jadwal_id=jadwal_terkunci.id,
                            data_bayar={
                                'bendahara_id': bendahara.id,
                                'rekap_potong_gaji_id': rekap.id,
                                'no_kuitansi': no_kui_ang,
                                'nominal_bayar': det.nominal_angsuran,
                                'potongan_margin': Decimal('0.00'),
                                'metode_bayar': MetodeBayarChoices.POTONG_GAJI,
                                'nomor_referensi': no_ref,
                            },
                        )
                        masih_belum_lunas = JadwalAngsuran.objects.filter(
                            pembiayaan_id=jadwal_terkunci.pembiayaan_id,
                            status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS,
                        ).exists()
                        if not masih_belum_lunas:
                            Pembiayaan.perbaruiStatusPembiayaan(
                                jadwal_terkunci.pembiayaan_id,
                                StatusPembiayaanChoices.LUNAS,
                            )

        konfirmasi_pelunasan_batch(
            rekap_id=rekap.id,
            bendahara=bendahara,
            no_ref_bank=no_ref,
            ip_address=ip_address,
        )
        rekap.refresh_from_db()
        return rekap


def buat_dokumen_rekap_gaji(
    rekap_id: int,
    format_file: str = 'xlsx',
    ketat_format: bool = False,
) -> tuple[BytesIO, str, str]:
    """
    Menghasilkan berkas Rekapitulasi Potong Gaji Tanggal 24 dalam format Excel (.xlsx)
    berbasis Decimal murni (tanpa float()) atau PDF (.pdf) memakai template terpisah.
    Mengembalikan tuple (BytesIO, nama_file, content_type).
    """
    fmt = (format_file or 'xlsx').strip().lower()
    if ketat_format and fmt not in ('xlsx', 'pdf'):
        raise ValidationError({'format_file': ["Format ekspor harus 'xlsx' atau 'pdf'."]})

    rekap = get_object_or_404(
        RekapPotongGaji.objects.select_related('bendahara').prefetch_related(
            'detail_list__anggota',
            'detail_list__jadwal_angsuran',
            'detail_list__jadwal_angsuran__pembiayaan',
        ),
        pk=rekap_id,
    )
    rincian = list(rekap.detail_list.all().order_by('anggota__no_anggota'))
    total_toko = _quantize_uang(
        sum((d.nominal_simpanan_sukarela for d in rincian), Decimal('0.00'))
    )

    if fmt == 'pdf':
        html_string = render_to_string(
            'angsuran/rekap_potong_gaji_pdf.html',
            {
                'rekap': rekap,
                'label_periode': format_label_periode(rekap.periode_bulan),
                'rincian': rincian,
                'total_toko': total_toko,
                'tanggal_cetak': date.today(),
            },
        )
        pdf_buffer = BytesIO()
        pisa_status = pisa.CreatePDF(html_string, dest=pdf_buffer)
        if pisa_status.err:
            if ketat_format:
                raise ValidationError('Gagal menyusun berkas PDF rekap potong gaji.')
            fallback_buf = BytesIO(html_string.encode('utf-8'))
            fallback_buf.seek(0)
            return fallback_buf, f"Rekap_Potong_Gaji_{rekap.kode_rekap}.html", 'text/html'

        pdf_buffer.seek(0)
        return (
            pdf_buffer,
            f"Rekap_Potong_Gaji_{rekap.kode_rekap}.pdf",
            'application/pdf',
        )

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = f"Rekap {rekap.periode_bulan}"

    header_font = Font(bold=True, color='FFFFFF')
    header_fill = PatternFill(start_color='0F766E', end_color='0F766E', fill_type='solid')
    total_fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
    thin_border = Border(
        left=Side(style='thin', color='CBD5E1'),
        right=Side(style='thin', color='CBD5E1'),
        top=Side(style='thin', color='CBD5E1'),
        bottom=Side(style='thin', color='CBD5E1'),
    )

    ws.append(['DAFTAR REKAPITULASI POTONG GAJI ANGGOTA (CUT-OFF TANGGAL 24) — SI-KKPRIS SMKN 1 KOTA SOLOK'])
    ws['A1'].font = Font(bold=True, size=12)
    ws.append([
        f"Kode Rekap: {rekap.kode_rekap} | Periode: {format_label_periode(rekap.periode_bulan)} | "
        f"Tanggal Cut-off: {rekap.tanggal_cut_off:%d/%m/%Y} | Status: {rekap.get_status_rekap_display()}"
    ])
    ws.append([])

    headers = [
        'No',
        'No. Anggota',
        'Nama Anggota',
        'Simpanan Wajib (Rp)',
        'Angsuran Pembiayaan (Rp)',
        'Belanja Toko / Sukarela (Rp)',
        'Total Potongan (Rp)',
        'Status Potongan',
    ]
    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=4, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center', vertical='center')

    for idx, d in enumerate(rincian, start=1):
        ws.append([
            idx,
            d.anggota.no_anggota,
            d.anggota.nama,
            d.nominal_simpanan_wajib,
            d.nominal_angsuran,
            d.nominal_simpanan_sukarela,
            d.subtotal_potongan,
            d.get_status_potongan_display(),
        ])
        curr_row = 4 + idx
        for col_idx in range(1, len(headers) + 1):
            c = ws.cell(row=curr_row, column=col_idx)
            c.border = thin_border
            if col_idx in (4, 5, 6, 7):
                c.number_format = '#,##0.00'

    total_row_idx = 4 + len(rincian) + 1
    ws.append([
        '',
        '',
        'TOTAL KESELURUHAN',
        rekap.total_simpanan_wajib,
        rekap.total_angsuran,
        total_toko,
        rekap.total_tagihan,
        rekap.get_status_rekap_display(),
    ])
    for col_idx in range(1, len(headers) + 1):
        c = ws.cell(row=total_row_idx, column=col_idx)
        c.font = Font(bold=True)
        c.fill = total_fill
        c.border = thin_border
        if col_idx in (4, 5, 6, 7):
            c.number_format = '#,##0.00'

    for col in ws.columns:
        max_len = max(len(str(cell.value or '')) for cell in col)
        ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 14), 38)

    output = BytesIO()
    wb.save(output)
    output.seek(0)
    return (
        output,
        f"Rekap_Potong_Gaji_{rekap.kode_rekap}.xlsx",
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )


# ============================================================================
# C. MODUL NOTIFIKASI TAGIHAN TANGGAL 10 (UC-14 — PENDING PND-10)
# ============================================================================

def ambil_daftar_penerima_notifikasi(q: str = '') -> list[dict]:
    """
    Mengambil satu jadwal angsuran belum lunas paling awal untuk setiap pembiayaan aktif
    beserta informasi anggota, pembiayaan, dan status notifikasi terakhirnya.
    """
    kata_kunci = (q or '').strip()
    qs_jadwal_aktif = (
        JadwalAngsuran.objects.select_related(
            'pembiayaan', 'pembiayaan__anggota', 'pembiayaan__jenis_akad'
        )
        .filter(
            pembiayaan__status=StatusPembiayaanChoices.AKTIF,
            status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS,
        )
        .order_by('pembiayaan_id', 'angsuran_ke')
    )
    if kata_kunci:
        qs_jadwal_aktif = qs_jadwal_aktif.filter(
            Q(pembiayaan__anggota__nama__icontains=kata_kunci)
            | Q(pembiayaan__anggota__no_anggota__icontains=kata_kunci)
            | Q(pembiayaan__no_pembiayaan__icontains=kata_kunci)
            | Q(pembiayaan__anggota__no_hp__icontains=kata_kunci)
        )

    seen_pembiayaan: set[int] = set()
    daftar_penerima: list[dict] = []
    for jdw in qs_jadwal_aktif:
        if jdw.pembiayaan_id in seen_pembiayaan:
            continue
        seen_pembiayaan.add(jdw.pembiayaan_id)
        notif_terakhir = NotifikasiTagihan.objects.filter(
            anggota=jdw.pembiayaan.anggota,
            jadwal_angsuran=jdw,
        ).first()
        daftar_penerima.append({
            'jadwal': jdw,
            'anggota': jdw.pembiayaan.anggota,
            'pembiayaan': jdw.pembiayaan,
            'notif_terakhir': notif_terakhir,
        })
    return daftar_penerima


def ambil_queryset_riwayat_notifikasi() -> QuerySet[NotifikasiTagihan]:
    """Mengembalikan queryset log riwayat pengiriman notifikasi tagihan."""
    return NotifikasiTagihan.objects.select_related(
        'anggota', 'jadwal_angsuran', 'jadwal_angsuran__pembiayaan', 'bendahara'
    ).all()


def kirim_notifikasi_tagihan(
    bendahara: Pengguna,
    jadwal_ids: list,
    kanal_list: list | None = None,
    template_pesan: str = '',
    jadwal_kirim_label: str = 'Setiap tanggal 10',
    ip_address: str = '127.0.0.1',
    ketat_validasi: bool = False,
) -> list[NotifikasiTagihan]:
    """
    Mencatat log pengiriman pengingat tagihan angsuran jatuh tempo setiap tanggal 10
    melalui kanal WhatsApp dan/atau Email (SQ-13 — UC-14, FR-NTF-01, # PENDING PND-10).
    """
    # PENDING PND-10: kanal dan mekanisme pengiriman nyata belum dikonfirmasi mitra.
    kanal_mentah = [str(k).strip().upper() for k in (kanal_list or []) if str(k).strip()]
    if ketat_validasi:
        if not kanal_mentah:
            raise ValidationError({'kanal': ['Pilih minimal satu kanal pengiriman (WhatsApp atau Email).']})
        kanal_tidak_valid = [k for k in kanal_mentah if k not in KanalNotifikasiChoices.values]
        if kanal_tidak_valid:
            raise ValidationError(
                {'kanal': [f"Kanal notifikasi tidak valid: {', '.join(kanal_tidak_valid)}."]}
            )
        kanal_dipilih = list(dict.fromkeys(kanal_mentah))
        if not jadwal_ids:
            raise ValidationError(
                {'jadwal_ids': ['Pilih minimal satu penerima tagihan angsuran untuk dikirimkan notifikasi.']}
            )
    else:
        kanal_dipilih = kanal_mentah or [KanalNotifikasiChoices.WHATSAPP]

    label_jadwal = (jadwal_kirim_label or 'Setiap tanggal 10').strip() or 'Setiap tanggal 10'

    qs_jadwal = JadwalAngsuran.objects.select_related(
        'pembiayaan', 'pembiayaan__anggota', 'pembiayaan__jenis_akad'
    ).filter(status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS)

    if jadwal_ids:
        valid_ids = [int(x) for x in jadwal_ids if str(x).isdigit()]
        if ketat_validasi and len(valid_ids) != len(jadwal_ids):
            raise ValidationError({'jadwal_ids': ['Daftar ID jadwal penerima harus berupa bilangan bulat.']})
        qs_jadwal = qs_jadwal.filter(id__in=valid_ids)
    else:
        qs_jadwal = qs_jadwal.filter(pembiayaan__status=StatusPembiayaanChoices.AKTIF)

    daftar_jadwal = list(qs_jadwal)
    if not daftar_jadwal:
        raise ValidationError('Pilih minimal satu penerima tagihan angsuran untuk dikirimkan notifikasi.')

    log_terkirim: list[NotifikasiTagihan] = []
    with transaction.atomic():
        for jdw in daftar_jadwal:
            ag = jdw.pembiayaan.anggota
            pesan_final = (template_pesan or '').strip()
            if not pesan_final:
                pesan_final = (
                    f"Assalamu'alaikum Bapak/Ibu {ag.nama} ({ag.no_anggota}), "
                    f"pengingat tagihan Koperasi Syariah KKPRIS SMKN 1 Kota Solok ({label_jadwal}): "
                    f"Angsuran ke-{jdw.angsuran_ke} akad {jdw.pembiayaan.jenis_akad.get_nama_display()} "
                    f"({jdw.pembiayaan.no_pembiayaan}) sebesar Rp {jdw.jumlah_angsuran:,.0f} "
                    f"(Jatuh Tempo: {jdw.jatuh_tempo:%d/%m/%Y}) beserta Simpanan Wajib Rp 150.000. Terima kasih."
                )
            else:
                pesan_final = (
                    pesan_final.replace('{nama}', ag.nama)
                    .replace('{no_anggota}', ag.no_anggota)
                    .replace('{no_pembiayaan}', jdw.pembiayaan.no_pembiayaan)
                    .replace('{angsuran_ke}', str(jdw.angsuran_ke))
                    .replace('{nominal}', f"Rp {jdw.jumlah_angsuran:,.0f}")
                    .replace('{jatuh_tempo}', jdw.jatuh_tempo.strftime('%d/%m/%Y'))
                )

            for kanal in kanal_dipilih:
                if kanal not in KanalNotifikasiChoices.values:
                    continue
                tujuan = (
                    ag.no_hp
                    if kanal == KanalNotifikasiChoices.WHATSAPP
                    else f"{ag.no_anggota.lower()}@smkn1solok.sch.id"
                )
                notif = NotifikasiTagihan.simpanLogNotifikasi({
                    'anggota_id': ag.id,
                    'jadwal_angsuran_id': jdw.id,
                    'bendahara_id': bendahara.id,
                    'kanal_kirim': kanal,
                    'tujuan_kirim': tujuan,
                    'isi_pesan': pesan_final[:500],
                    'status_kirim': StatusKirimNotifikasiChoices.TERKIRIM,
                })
                log_terkirim.append(notif)

        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='KIRIM_NOTIFIKASI_TAGIHAN',
            nama_tabel='notifikasi_tagihan',
            record_id=log_terkirim[0].id if log_terkirim else bendahara.id,
            detail=(
                f"Pengiriman {len(log_terkirim)} notifikasi pengingat tagihan ({', '.join(kanal_dipilih)}) "
                f"dengan jadwal '{label_jadwal}' kepada {len(daftar_jadwal)} anggota."
            ),
            ip_address=ip_address,
        )
    return log_terkirim
