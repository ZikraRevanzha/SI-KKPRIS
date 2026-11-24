"""
Service Manajemen Keanggotaan & Kliring Pengunduran Diri SI-KKPRIS (Tahap 10).
Menjadi sumber tunggal logika bisnis untuk controller MVT lama (AnggotaController)
dan REST API v1 (/api/v1/anggota/ & /api/v1/pengunduran-diri/).

Aturan konsistensi & presisi (AGENTS.md 4.E & 4.F):
- Seluruh nominal keuangan menggunakan Decimal (ROUND_HALF_UP, 2 desimal), tanpa float().
- Seluruh operasi tulis penting dibungkus transaction.atomic() + select_for_update().
- Status diperiksa di dalam kunci untuk menolak aksi ganda.
"""

import os
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from django.conf import settings
from django.core.exceptions import PermissionDenied, ValidationError
from django.core.files.storage import default_storage
from django.db import transaction
from django.db.models import Q, QuerySet
from django.http import Http404
from django.utils import timezone
from django.utils.text import get_valid_filename
from koperasi.models import (
    Anggota,
    AuditTrailLog,
    JenisSimpanan,
    JenisTransaksiSimpananChoices,
    MetodeBayarChoices,
    Pembiayaan,
    Pengguna,
    PengunduranDiri,
    PeranPenggunaChoices,
    StatusAnggotaChoices,
    StatusKepegawaianChoices,
    StatusKliringResignChoices,
    StatusPengajuanResignChoices,
    TransaksiSimpanan,
)

UKURAN_MAKS_BERKAS_BYTES = 5 * 1024 * 1024  # 5 MB
EKSTENSI_BERKAS_DIIZINKAN = {'.pdf', '.jpg', '.jpeg', '.png'}

PILIHAN_ALASAN_RESIGN = (
    'Pensiun / Purna Tugas',
    'Pindah Tugas / Mutasi Sekolah',
    'Keinginan Sendiri',
    'Kesehatan / Keluarga',
    'Lainnya',
)

PETA_NOMINAL_SIMPANAN_POKOK = {
    'LUNAS_AWAL': (Decimal('350000.00'), 'Setoran Lunas Simpanan Pokok Anggota Baru'),
    'CICIL_2X': (Decimal('175000.00'), 'Cicilan Ke-1 (dari 2x) Simpanan Pokok Anggota Baru'),
    'CICIL_5X': (Decimal('70000.00'), 'Cicilan Ke-1 (dari 5x) Simpanan Pokok Anggota Baru'),
}

PETA_NOMINAL_SIMPANAN_KHUSUS = {
    'LUNAS_AWAL': (Decimal('500000.00'), 'Setoran Lunas Simpanan Khusus Anggota Baru'),
    'CICIL_2X': (Decimal('250000.00'), 'Cicilan Ke-1 (dari 2x) Simpanan Khusus Anggota Baru'),
    'CICIL_5X': (Decimal('100000.00'), 'Cicilan Ke-1 (dari 5x) Simpanan Khusus Anggota Baru'),
}

SKEMA_CICILAN_VALID = ('LUNAS_AWAL', 'CICIL_2X', 'CICIL_5X', 'BELUM_SETOR')
KEPUTUSAN_RESIGN_VALID = ('VERIFIKASI', 'TOLAK', 'HITUNG_ULANG')
URUTAN_KODE_SIMPANAN = ('SPK', 'SWJ', 'SKH', 'SHR', 'SBR')


def validasi_berkas_unggah(berkas, nama_field: str = 'berkas') -> None:
    """Memvalidasi ukuran (maks 5 MB) dan ekstensi berkas unggahan (PDF/JPG/PNG)."""
    if not berkas:
        return
    nama_asli = getattr(berkas, 'name', '') or ''
    ekstensi = os.path.splitext(nama_asli)[1].lower()
    if ekstensi not in EKSTENSI_BERKAS_DIIZINKAN:
        raise ValidationError(
            {nama_field: ['Format berkas harus PDF, JPG, JPEG, atau PNG.']}
        )
    ukuran = getattr(berkas, 'size', 0) or 0
    if ukuran > UKURAN_MAKS_BERKAS_BYTES:
        raise ValidationError(
            {nama_field: ['Ukuran berkas melebihi batas maksimum 5 MB.']}
        )


def simpan_berkas_unggah(berkas, subfolder: str, prefix: str, nama_field: str = 'berkas') -> str:
    """Memvalidasi lalu menyimpan berkas unggahan ke MEDIA_ROOT dan mengembalikan path relatif."""
    if not berkas:
        return ''
    validasi_berkas_unggah(berkas, nama_field=nama_field)
    nama_aman = get_valid_filename(berkas.name)
    timestamp = timezone.now().strftime('%Y%m%d%H%M%S')
    rel_path = os.path.join(subfolder, f"{prefix}_{timestamp}_{nama_aman}").replace('\\', '/')
    full_path = os.path.join(settings.MEDIA_ROOT, rel_path)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    saved_path = default_storage.save(rel_path, berkas)
    return f"media/{saved_path}".replace('\\', '/')


def generate_no_anggota(tahun: int | None = None) -> str:
    """
    Membangkitkan Nomor Anggota unik otomatis dengan format KKP-YYYY-NNN
    (contoh: KKP-2026-001, KKP-2026-002).
    """
    thn = tahun or date.today().year
    prefix = f"KKP-{thn}-"
    terakhir = (
        Anggota.objects.filter(no_anggota__startswith=prefix)
        .order_by('-no_anggota')
        .first()
    )
    urutan_baru = 1
    if terakhir:
        bagian_akhir = terakhir.no_anggota.replace(prefix, '').strip()
        if bagian_akhir.isdigit():
            urutan_baru = int(bagian_akhir) + 1
    else:
        urutan_baru = Anggota.objects.count() + 1

    kandidat = f"{prefix}{urutan_baru:03d}"
    while Anggota.objects.filter(no_anggota=kandidat).exists():
        urutan_baru += 1
        kandidat = f"{prefix}{urutan_baru:03d}"
    return kandidat


def ambil_rincian_simpanan_anggota(anggota_id: int) -> list[dict]:
    """Mengambil saldo berjalan 5 skema simpanan milik satu anggota sesuai urutan baku."""
    peta_jenis = {js.kode: js for js in JenisSimpanan.objects.all()}
    rincian: list[dict] = []
    for kode in URUTAN_KODE_SIMPANAN:
        js = peta_jenis.get(kode)
        if not js:
            continue
        rincian.append({
            'kode': js.kode,
            'nama': js.nama,
            'saldo': TransaksiSimpanan.hitungSaldoBerjalan(anggota_id, js.id),
            'dapat_ditarik': bool(js.dapat_ditarik),
        })
    return rincian


def ambil_ringkasan_anggota() -> dict:
    """Menghimpun metrik 3 kartu statistik Data Anggota, antrean resign, dan opsi filter."""
    total_anggota = Anggota.objects.count()
    anggota_aktif = Anggota.objects.filter(status=StatusAnggotaChoices.AKTIF).count()
    anggota_nonaktif = Anggota.objects.exclude(status=StatusAnggotaChoices.AKTIF).count()
    resign_menunggu_count = PengunduranDiri.objects.filter(
        status_pengajuan=StatusPengajuanResignChoices.MENUNGGU_VERIFIKASI
    ).count()

    daftar_jenis_simpanan = [
        {
            'id': js.id,
            'kode': js.kode,
            'nama': js.nama,
            'nominal_default': js.nominal_default,
            'dapat_ditarik': bool(js.dapat_ditarik),
        }
        for js in JenisSimpanan.objects.all()
    ]

    return {
        'total_anggota': total_anggota,
        'anggota_aktif': anggota_aktif,
        'anggota_nonaktif': anggota_nonaktif,
        'resign_menunggu_count': resign_menunggu_count,
        'no_anggota_berikutnya': generate_no_anggota(),
        'daftar_jenis_simpanan': daftar_jenis_simpanan,
    }


def ambil_queryset_anggota(
    q: str = '',
    filter_status: str = '',
    filter_jenis_simpanan: str = '',
) -> tuple[QuerySet[Anggota], JenisSimpanan | None]:
    """Menyusun queryset daftar anggota dengan filter pencarian, status, dan jenis simpanan."""
    q_bersih = (q or '').strip()
    status_bersih = (filter_status or '').strip()
    jenis_bersih = (filter_jenis_simpanan or '').strip()

    qs_anggota = Anggota.objects.select_related('pengguna').all().order_by('no_anggota')

    if q_bersih:
        qs_anggota = qs_anggota.filter(
            Q(nama__icontains=q_bersih)
            | Q(no_anggota__icontains=q_bersih)
            | Q(nik__icontains=q_bersih)
            | Q(no_hp__icontains=q_bersih)
        )

    if status_bersih in StatusAnggotaChoices.values:
        qs_anggota = qs_anggota.filter(status=status_bersih)

    jenis_simpanan_terpilih = None
    if jenis_bersih:
        jenis_simpanan_terpilih = JenisSimpanan.objects.filter(kode=jenis_bersih).first()
        if jenis_simpanan_terpilih:
            anggota_ids_simpanan = (
                TransaksiSimpanan.objects.filter(jenis_simpanan=jenis_simpanan_terpilih)
                .values_list('anggota_id', flat=True)
                .distinct()
            )
            qs_anggota = qs_anggota.filter(id__in=anggota_ids_simpanan)

    return qs_anggota, jenis_simpanan_terpilih


def susun_baris_anggota(
    anggota_list,
    jenis_simpanan_terpilih: JenisSimpanan | None = None,
) -> list[dict]:
    """Melengkapi setiap objek Anggota dengan total_simpanan (atau saldo jenis terpilih) dan sisa_pembiayaan."""
    daftar_baris: list[dict] = []
    for ag in anggota_list:
        if jenis_simpanan_terpilih:
            total_simpanan = TransaksiSimpanan.hitungSaldoBerjalan(ag.id, jenis_simpanan_terpilih.id)
        else:
            total_simpanan = TransaksiSimpanan.hitungTotalSimpananAnggota(ag.id)
        sisa_pembiayaan = Pembiayaan.hitungSisaKewajibanAnggota(ag.id)
        daftar_baris.append({
            'obj': ag,
            'total_simpanan': total_simpanan,
            'sisa_pembiayaan': sisa_pembiayaan,
        })
    return daftar_baris


def ambil_detail_anggota(anggota_id: int) -> dict:
    """Mengambil detail profil lengkap satu anggota beserta rincian 5 simpanan dan sisa kewajiban."""
    try:
        anggota = Anggota.objects.select_related('pengguna').get(pk=anggota_id)
    except Anggota.DoesNotExist as exc:
        raise Http404('Data anggota tidak ditemukan.') from exc

    total_simpanan = TransaksiSimpanan.hitungTotalSimpananAnggota(anggota.id)
    sisa_pembiayaan = Pembiayaan.hitungSisaKewajibanAnggota(anggota.id)
    rincian_simpanan = ambil_rincian_simpanan_anggota(anggota.id)

    return {
        'anggota': anggota,
        'total_simpanan': total_simpanan,
        'sisa_pembiayaan': sisa_pembiayaan,
        'rincian_simpanan': rincian_simpanan,
    }


def ambil_profil_anggota_saya(pengguna: Pengguna) -> dict:
    """Mengambil profil keanggotaan milik pengguna dengan peran ANGGOTA yang sedang login."""
    anggota = getattr(pengguna, 'profil_anggota', None)
    if anggota is None:
        raise Http404('Profil keanggotaan tidak ditemukan pada akun ini.')
    return ambil_detail_anggota(anggota.id)


def buat_anggota_baru(
    bendahara: Pengguna,
    data_input: dict,
    berkas_ktp=None,
    ip_address: str = '127.0.0.1',
) -> Anggota:
    """
    Mendaftarkan anggota koperasi baru beserta akun login dan setoran awal
    Simpanan Pokok / Simpanan Khusus sesuai skema cicilan (FR-MBR-01).
    Nomor anggota dibangkitkan otomatis di server bila tidak disediakan.
    """
    nama = (data_input.get('nama') or '').strip()
    nik = (data_input.get('nik') or '').strip()
    no_anggota_input = (data_input.get('no_anggota') or '').strip()
    status_kepegawaian = data_input.get('status_kepegawaian') or StatusKepegawaianChoices.PNS

    masa_dinas_raw = data_input.get('masa_dinas_tahun', 0)
    try:
        masa_dinas_tahun = int(masa_dinas_raw if masa_dinas_raw not in (None, '') else 0)
    except (TypeError, ValueError) as exc:
        raise ValidationError({'masa_dinas_tahun': ['Masa dinas harus berupa angka bulat.']}) from exc

    if masa_dinas_tahun < 0 or masa_dinas_tahun > 60:
        raise ValidationError({'masa_dinas_tahun': ['Masa dinas harus antara 0 sampai 60 tahun.']})

    if status_kepegawaian not in StatusKepegawaianChoices.values:
        raise ValidationError({'status_kepegawaian': ['Status kepegawaian tidak valid.']})

    no_hp = (data_input.get('no_hp') or '081200000000').strip()
    tanggal_masuk = data_input.get('tanggal_masuk') or date.today()
    if isinstance(tanggal_masuk, str):
        try:
            tanggal_masuk = date.fromisoformat(tanggal_masuk)
        except ValueError as exc:
            raise ValidationError({'tanggal_masuk': ['Format tanggal masuk harus YYYY-MM-DD.']}) from exc

    skema_pokok = data_input.get('cicilan_simpanan_pokok') or 'LUNAS_AWAL'
    skema_khusus = data_input.get('cicilan_simpanan_khusus') or 'LUNAS_AWAL'
    if skema_pokok not in SKEMA_CICILAN_VALID:
        raise ValidationError({'cicilan_simpanan_pokok': ['Pilihan cicilan Simpanan Pokok tidak valid.']})
    if skema_khusus not in SKEMA_CICILAN_VALID:
        raise ValidationError({'cicilan_simpanan_khusus': ['Pilihan cicilan Simpanan Khusus tidak valid.']})

    if not nama or not nik:
        galat: dict[str, list[str]] = {}
        if not nama:
            galat['nama'] = ['Nama lengkap wajib diisi.']
        if not nik:
            galat['nik'] = ['Nomor KTP (NIK) wajib diisi.']
        raise ValidationError(galat)

    if berkas_ktp:
        validasi_berkas_unggah(berkas_ktp, nama_field='berkas_ktp')

    password_awal = (data_input.get('password') or '').strip() or 'Kkpris2026!'

    with transaction.atomic():
        no_anggota = no_anggota_input or generate_no_anggota(tahun=tanggal_masuk.year)
        if Anggota.objects.filter(nik=nik).exists():
            raise ValidationError({'nik': [f'NIK {nik} sudah terdaftar pada data anggota lain.']})
        if Anggota.objects.filter(no_anggota=no_anggota).exists():
            raise ValidationError({'no_anggota': [f'Nomor Anggota {no_anggota} sudah digunakan.']})

        username = (data_input.get('username') or nik or no_anggota).strip()
        if Pengguna.objects.filter(username=username).exists():
            username = no_anggota
            if Pengguna.objects.filter(username=username).exists():
                raise ValidationError({'username': [f'Username {username} sudah digunakan.']})

        ktp_url = ''
        if berkas_ktp:
            ktp_url = simpan_berkas_unggah(berkas_ktp, 'ktp', no_anggota, nama_field='berkas_ktp')

        akun_baru = Pengguna.buatAkunPengguna({
            'username': username,
            'password': password_awal,
            'nama_lengkap': nama,
            'peran': PeranPenggunaChoices.ANGGOTA,
            'is_aktif': True,
        })

        anggota_baru = Anggota.simpanDataAnggota({
            'pengguna': akun_baru,
            'no_anggota': no_anggota,
            'nik': nik,
            'nama': nama,
            'status_kepegawaian': status_kepegawaian,
            'masa_dinas_tahun': masa_dinas_tahun,
            'no_hp': no_hp,
            'tanggal_masuk': tanggal_masuk,
            'status': StatusAnggotaChoices.AKTIF,
        })

        js_spk = JenisSimpanan.objects.filter(kode='SPK').first()
        if js_spk and skema_pokok in PETA_NOMINAL_SIMPANAN_POKOK:
            nom_spk, ket_spk = PETA_NOMINAL_SIMPANAN_POKOK[skema_pokok]
            no_kui_spk = f"KUI-SPK-{anggota_baru.id}-{timezone.now().strftime('%H%M%S')}"
            TransaksiSimpanan.simpanMutasiSimpanan({
                'anggota_id': anggota_baru.id,
                'jenis_simpanan_id': js_spk.id,
                'bendahara_id': bendahara.id,
                'no_kuitansi': no_kui_spk,
                'jenis_transaksi': JenisTransaksiSimpananChoices.SETOR,
                'metode_bayar': MetodeBayarChoices.TUNAI,
                'nominal': nom_spk,
                'bukti_transaksi_url': ktp_url or None,
                'keterangan': ket_spk,
            })

        js_skh = JenisSimpanan.objects.filter(kode='SKH').first()
        if js_skh and skema_khusus in PETA_NOMINAL_SIMPANAN_KHUSUS:
            nom_skh, ket_skh = PETA_NOMINAL_SIMPANAN_KHUSUS[skema_khusus]
            no_kui_skh = f"KUI-SKH-{anggota_baru.id}-{timezone.now().strftime('%H%M%S')}"
            TransaksiSimpanan.simpanMutasiSimpanan({
                'anggota_id': anggota_baru.id,
                'jenis_simpanan_id': js_skh.id,
                'bendahara_id': bendahara.id,
                'no_kuitansi': no_kui_skh,
                'jenis_transaksi': JenisTransaksiSimpananChoices.SETOR,
                'metode_bayar': MetodeBayarChoices.TUNAI,
                'nominal': nom_skh,
                'bukti_transaksi_url': ktp_url or None,
                'keterangan': ket_skh,
            })

        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='TAMBAH_ANGGOTA_BARU',
            nama_tabel='anggota',
            record_id=anggota_baru.id,
            detail=(
                f"Registrasi anggota baru {anggota_baru.no_anggota} - {anggota_baru.nama} "
                f"(Status: {anggota_baru.status_kepegawaian}, Pokok: {skema_pokok}, Khusus: {skema_khusus})."
            ),
            ip_address=ip_address,
        )
        return anggota_baru


def perbarui_data_anggota(
    bendahara: Pengguna,
    anggota_id: int,
    data_update: dict,
    ip_address: str = '127.0.0.1',
) -> Anggota:
    """Memperbarui profil kepegawaian, NIK, nomor HP, atau masa dinas anggota (FR-MBR-02)."""
    with transaction.atomic():
        try:
            anggota = Anggota.objects.select_for_update().select_related('pengguna').get(pk=anggota_id)
        except Anggota.DoesNotExist as exc:
            raise Http404('Data anggota tidak ditemukan.') from exc

        nama_baru = (data_update.get('nama') if 'nama' in data_update else anggota.nama)
        nama_baru = (nama_baru or '').strip()
        if not nama_baru:
            raise ValidationError({'nama': ['Nama lengkap wajib diisi.']})

        nik_baru = (data_update.get('nik') if 'nik' in data_update else anggota.nik)
        nik_baru = (nik_baru or '').strip()
        if not nik_baru:
            raise ValidationError({'nik': ['Nomor KTP (NIK) wajib diisi.']})

        status_kepeg = data_update.get('status_kepegawaian') or anggota.status_kepegawaian
        if status_kepeg not in StatusKepegawaianChoices.values:
            raise ValidationError({'status_kepegawaian': ['Status kepegawaian tidak valid.']})

        masa_dinas_raw = data_update.get('masa_dinas_tahun', anggota.masa_dinas_tahun)
        try:
            masa_dinas = int(masa_dinas_raw)
        except (TypeError, ValueError) as exc:
            raise ValidationError({'masa_dinas_tahun': ['Masa dinas harus berupa angka bulat.']}) from exc
        if masa_dinas < 0 or masa_dinas > 60:
            raise ValidationError({'masa_dinas_tahun': ['Masa dinas harus antara 0 sampai 60 tahun.']})

        no_hp_baru = (data_update.get('no_hp') if 'no_hp' in data_update else anggota.no_hp)
        no_hp_baru = (no_hp_baru or '').strip()
        if not no_hp_baru:
            raise ValidationError({'no_hp': ['Nomor HP wajib diisi.']})

        if Anggota.objects.exclude(pk=anggota.id).filter(nik=nik_baru).exists():
            raise ValidationError({'nik': [f'NIK {nik_baru} sudah terdaftar pada anggota lain.']})

        anggota.nama = nama_baru
        anggota.nik = nik_baru
        anggota.status_kepegawaian = status_kepeg
        anggota.masa_dinas_tahun = masa_dinas
        anggota.no_hp = no_hp_baru
        anggota.save()

        if anggota.pengguna.nama_lengkap != nama_baru:
            anggota.pengguna.nama_lengkap = nama_baru
            anggota.pengguna.save(update_fields=['nama_lengkap'])

        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='UPDATE_PROFIL_ANGGOTA',
            nama_tabel='anggota',
            record_id=anggota.id,
            detail=(
                f"Pembaruan data anggota {anggota.no_anggota} ({anggota.nama}) — "
                f"Kepegawaian: {anggota.status_kepegawaian}, Masa Dinas: {anggota.masa_dinas_tahun} thn."
            ),
            ip_address=ip_address,
        )
        return anggota


def nonaktifkan_anggota(
    bendahara: Pengguna,
    anggota_id: int,
    alasan: str = '',
    ip_address: str = '127.0.0.1',
) -> Anggota:
    """
    Menonaktifkan status keanggotaan menjadi NON_AKTIF_KELUAR dan menonaktifkan akun loginnya.
    Memakai kunci baris select_for_update() dan menolak penonaktifan ganda.
    """
    alasan_bersih = (alasan or '').strip()
    with transaction.atomic():
        try:
            anggota = Anggota.objects.select_for_update().select_related('pengguna').get(pk=anggota_id)
        except Anggota.DoesNotExist as exc:
            raise Http404('Data anggota tidak ditemukan.') from exc

        if anggota.status == StatusAnggotaChoices.NON_AKTIF_KELUAR:
            raise ValidationError('Anggota sudah berstatus Non-Aktif Keluar.')

        tgl_keluar = date.today()
        anggota.status = StatusAnggotaChoices.NON_AKTIF_KELUAR
        anggota.tanggal_keluar = tgl_keluar
        anggota.save(update_fields=['status', 'tanggal_keluar'])

        Pengguna.objects.filter(pk=anggota.pengguna_id).update(is_aktif=False)
        anggota.pengguna.is_aktif = False

        catatan_alasan = f" Alasan: {alasan_bersih}." if alasan_bersih else ''
        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='NONAKTIFKAN_ANGGOTA',
            nama_tabel='anggota',
            record_id=anggota.id,
            detail=(
                f"Penonaktifan keanggotaan {anggota.no_anggota} ({anggota.nama}) oleh Bendahara."
                f"{catatan_alasan} Akun login dinonaktifkan."
            ),
            ip_address=ip_address,
        )
        return anggota


def ambil_status_resign_anggota(pengguna: Pengguna) -> dict:
    """
    Mengambil estimasi kliring saldo terkini (simpanan - kewajiban) serta riwayat
    permohonan pengunduran diri milik Anggota yang sedang login.
    """
    anggota = getattr(pengguna, 'profil_anggota', None)
    if anggota is None:
        raise Http404('Profil keanggotaan tidak ditemukan pada akun ini.')

    estimasi_simpanan = TransaksiSimpanan.hitungTotalSimpananAnggota(anggota.id)
    estimasi_kewajiban = Pembiayaan.hitungSisaKewajibanAnggota(anggota.id)
    estimasi_selisih = (estimasi_simpanan - estimasi_kewajiban).quantize(
        Decimal('0.01'), rounding=ROUND_HALF_UP
    )
    estimasi_status_kliring = (
        StatusKliringResignChoices.HAK_PENGEMBALIAN
        if estimasi_selisih >= Decimal('0.00')
        else StatusKliringResignChoices.WAJIB_SETOR_PELUNASAN
    )

    riwayat_resign = list(
        PengunduranDiri.objects.select_related('anggota', 'bendahara')
        .filter(anggota=anggota)
        .order_by('-id')
    )
    pengajuan_aktif = next(
        (
            item
            for item in riwayat_resign
            if item.status_pengajuan == StatusPengajuanResignChoices.MENUNGGU_VERIFIKASI
        ),
        None,
    )

    return {
        'anggota': anggota,
        'pilihan_alasan': list(PILIHAN_ALASAN_RESIGN),
        'estimasi_simpanan': estimasi_simpanan,
        'estimasi_kewajiban': estimasi_kewajiban,
        'estimasi_selisih': estimasi_selisih,
        'estimasi_status_kliring': estimasi_status_kliring,
        'estimasi_status_kliring_label': StatusKliringResignChoices(estimasi_status_kliring).label,
        'pengajuan_aktif': pengajuan_aktif,
        'riwayat_resign': riwayat_resign,
    }


def ajukan_pengunduran_diri(
    anggota: Anggota,
    alasan_kategori: str,
    keterangan: str = '',
    berkas_surat=None,
    surat_url_manual: str = '',
    ip_address: str = '127.0.0.1',
) -> PengunduranDiri:
    """
    Memproses pengajuan pengunduran diri mandiri oleh Anggota (FR-MBR-03).
    Mengunci baris Anggota dengan select_for_update() untuk menolak pengajuan ganda.
    """
    alasan_kategori = (alasan_kategori or '').strip()
    keterangan = (keterangan or '').strip()
    if not alasan_kategori and not keterangan:
        raise ValidationError({'alasan': ['Alasan pengunduran diri wajib diisi.']})

    if berkas_surat:
        validasi_berkas_unggah(berkas_surat, nama_field='surat_pengunduran_diri')

    alasan_lengkap = (
        f"{alasan_kategori} — {keterangan}"
        if (alasan_kategori and keterangan)
        else (alasan_kategori or keterangan)
    )[:255]

    with transaction.atomic():
        anggota_terkunci = Anggota.objects.select_for_update().get(pk=anggota.id)

        if anggota_terkunci.status == StatusAnggotaChoices.NON_AKTIF_KELUAR:
            raise ValidationError('Keanggotaan Anda sudah berstatus Non-Aktif Keluar.')

        masih_menunggu = PengunduranDiri.objects.filter(
            anggota=anggota_terkunci,
            status_pengajuan=StatusPengajuanResignChoices.MENUNGGU_VERIFIKASI,
        ).exists()
        if masih_menunggu:
            raise ValidationError(
                'Anda sudah memiliki permohonan pengunduran diri yang sedang menunggu verifikasi Bendahara.'
            )

        if berkas_surat:
            surat_url = simpan_berkas_unggah(
                berkas_surat,
                'resign',
                anggota_terkunci.no_anggota,
                nama_field='surat_pengunduran_diri',
            )
        elif surat_url_manual:
            surat_url = surat_url_manual
        else:
            surat_url = f"media/resign/surat_{anggota_terkunci.no_anggota.lower()}.pdf"

        resign = PengunduranDiri.simpanPermohonanResign(
            anggota_id=anggota_terkunci.id,
            alasan=alasan_lengkap,
            surat_url=surat_url,
        )

        AuditTrailLog.catatLogAudit(
            pengguna_id=anggota_terkunci.pengguna_id,
            aksi='AJUKAN_PENGUNDURAN_DIRI',
            nama_tabel='pengunduran_diri',
            record_id=resign.id,
            detail=(
                f"Anggota {anggota_terkunci.no_anggota} ({anggota_terkunci.nama}) mengajukan pengunduran diri. "
                f"Hak Simpanan: Rp{resign.total_hak_simpanan:,.2f}, "
                f"Kewajiban: Rp{resign.total_kewajiban_pembiayaan:,.2f}, "
                f"Selisih: Rp{resign.selisih_akhir:,.2f}."
            ),
            ip_address=ip_address,
        )
        return resign


def ambil_queryset_pengunduran_diri(status_pengajuan: str = '') -> QuerySet[PengunduranDiri]:
    """Menyusun queryset daftar pengajuan pengunduran diri untuk Bendahara/Ketua."""
    qs = PengunduranDiri.objects.select_related('anggota', 'bendahara').all().order_by(
        'status_pengajuan', '-tanggal_pengajuan', '-id'
    )
    status_bersih = (status_pengajuan or '').strip()
    if status_bersih in StatusPengajuanResignChoices.values:
        qs = qs.filter(status_pengajuan=status_bersih)
    return qs


def hitung_resign_menunggu() -> int:
    """Menghitung jumlah permohonan pengunduran diri yang masih menunggu verifikasi Bendahara."""
    return PengunduranDiri.objects.filter(
        status_pengajuan=StatusPengajuanResignChoices.MENUNGGU_VERIFIKASI
    ).count()


def _berkas_fisik_tersedia(url_path: str | None) -> bool:
    """Memeriksa apakah berkas yang dirujuk oleh path relatif benar-benar ada di MEDIA_ROOT."""
    path_absolut = _resolusi_path_media(url_path)
    return path_absolut is not None and path_absolut.is_file()


def _resolusi_path_media(url_path: str | None) -> Path | None:
    """Mengubah path media/... menjadi path absolut aman di dalam MEDIA_ROOT."""
    if not url_path:
        return None
    bersih = url_path.strip().lstrip('/')
    if bersih.startswith('media/'):
        bersih = bersih[len('media/'):]
    media_root = Path(settings.MEDIA_ROOT).resolve()
    target = (media_root / bersih).resolve()
    try:
        target.relative_to(media_root)
    except ValueError:
        return None
    return target


def ambil_detail_pengunduran_diri(pengunduran_id: int) -> dict:
    """
    Mengambil detail pengajuan pengunduran diri beserta sinkronisasi kliring terkini
    (bila masih MENUNGGU_VERIFIKASI) dan rincian saldo 5 skema simpanan.
    """
    try:
        resign = PengunduranDiri.objects.select_related('anggota', 'bendahara').get(pk=pengunduran_id)
    except PengunduranDiri.DoesNotExist as exc:
        raise Http404('Data permohonan pengunduran diri tidak ditemukan.') from exc

    if resign.status_pengajuan == StatusPengajuanResignChoices.MENUNGGU_VERIFIKASI:
        simpanan_terbaru = TransaksiSimpanan.hitungTotalSimpananAnggota(resign.anggota_id)
        kewajiban_terbaru = Pembiayaan.hitungSisaKewajibanAnggota(resign.anggota_id)
        if (
            simpanan_terbaru != resign.total_hak_simpanan
            or kewajiban_terbaru != resign.total_kewajiban_pembiayaan
        ):
            resign = PengunduranDiri.hitungKliringResign(
                pengunduran_id=resign.id,
                total_simpanan=simpanan_terbaru,
                total_kewajiban=kewajiban_terbaru,
            )

    rincian_simpanan = ambil_rincian_simpanan_anggota(resign.anggota_id)
    return {
        'resign': resign,
        'rincian_simpanan': rincian_simpanan,
        'surat_tersedia': _berkas_fisik_tersedia(resign.surat_permohonan_url),
        'berita_acara_tersedia': _berkas_fisik_tersedia(resign.berita_acara_url),
    }


def verifikasi_pengunduran_diri(
    bendahara: Pengguna,
    pengunduran_id: int,
    keputusan: str = 'VERIFIKASI',
    catatan: str = '',
    berita_acara_berkas=None,
    ip_address: str = '127.0.0.1',
) -> PengunduranDiri:
    """
    Memproses verifikasi kliring pengunduran diri oleh Bendahara (FR-MBR-04):
    - HITUNG_ULANG: menyegarkan Total Simpanan, Sisa Pembiayaan, dan Selisih.
    - TOLAK: menolak pengajuan dan mengembalikan status anggota ke AKTIF.
    - VERIFIKASI: menyelesaikan kliring, menonaktifkan anggota (NON_AKTIF_KELUAR) dan akunnya.
    Memakai transaction.atomic() + select_for_update() dan memeriksa status di dalam kunci.
    """
    keputusan_norm = (keputusan or 'VERIFIKASI').strip().upper()
    if keputusan_norm not in KEPUTUSAN_RESIGN_VALID:
        raise ValidationError(
            {'keputusan': ['Keputusan harus salah satu dari: VERIFIKASI, TOLAK, atau HITUNG_ULANG.']}
        )

    if berita_acara_berkas:
        validasi_berkas_unggah(berita_acara_berkas, nama_field='berita_acara')

    with transaction.atomic():
        try:
            resign = (
                PengunduranDiri.objects.select_for_update()
                .select_related('anggota', 'anggota__pengguna')
                .get(pk=pengunduran_id)
            )
        except PengunduranDiri.DoesNotExist as exc:
            raise Http404('Data permohonan pengunduran diri tidak ditemukan.') from exc

        if resign.status_pengajuan != StatusPengajuanResignChoices.MENUNGGU_VERIFIKASI:
            raise ValidationError(
                'Permohonan pengunduran diri ini sudah diproses sebelumnya dan tidak dapat diubah lagi.'
            )

        anggota = Anggota.objects.select_for_update().select_related('pengguna').get(pk=resign.anggota_id)

        # Hitung ulang nilai kliring terbaru dari transaksi_simpanan & pembiayaan di dalam kunci
        total_simpanan = TransaksiSimpanan.hitungTotalSimpananAnggota(anggota.id)
        total_kewajiban = Pembiayaan.hitungSisaKewajibanAnggota(anggota.id)
        resign = PengunduranDiri.hitungKliringResign(
            pengunduran_id=resign.id,
            total_simpanan=total_simpanan,
            total_kewajiban=total_kewajiban,
        )

        if keputusan_norm == 'HITUNG_ULANG':
            AuditTrailLog.catatLogAudit(
                pengguna_id=bendahara.id,
                aksi='HITUNG_KLIRING_RESIGN',
                nama_tabel='pengunduran_diri',
                record_id=resign.id,
                detail=(
                    f"Perhitungan ulang kliring resign {anggota.no_anggota}: "
                    f"Simpanan Rp{resign.total_hak_simpanan:,.2f} - Kewajiban Rp{resign.total_kewajiban_pembiayaan:,.2f} "
                    f"= Rp{resign.selisih_akhir:,.2f}."
                ),
                ip_address=ip_address,
            )
            return resign

        if keputusan_norm == 'TOLAK':
            resign.bendahara = bendahara
            resign.status_pengajuan = StatusPengajuanResignChoices.DITOLAK
            resign.tanggal_keputusan = date.today()
            resign.save()

            Anggota.ubahStatusAnggota(anggota.id, StatusAnggotaChoices.AKTIF)

            AuditTrailLog.catatLogAudit(
                pengguna_id=bendahara.id,
                aksi='TOLAK_PENGUNDURAN_DIRI',
                nama_tabel='pengunduran_diri',
                record_id=resign.id,
                detail=(
                    f"Pengajuan pengunduran diri {anggota.no_anggota} ({anggota.nama}) ditolak oleh Bendahara. "
                    f"Status anggota dikembalikan ke AKTIF. {catatan}"
                ).strip(),
                ip_address=ip_address,
            )
            return resign

        # Keputusan VERIFIKASI (Setujui Keluar & Selesai Kliring)
        if berita_acara_berkas:
            ba_url = simpan_berkas_unggah(
                berita_acara_berkas,
                'resign',
                f"ba_{anggota.no_anggota}",
                nama_field='berita_acara',
            )
        else:
            ba_url = resign.berita_acara_url or f"media/resign/ba_kliring_{anggota.no_anggota.lower()}.pdf"

        PengunduranDiri.selesaikanVerifikasiResign(
            pengunduran_id=resign.id,
            bendahara_id=bendahara.id,
            berita_acara_url=ba_url,
        )
        resign.refresh_from_db()

        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='VERIFIKASI_KLIRING_RESIGN',
            nama_tabel='pengunduran_diri',
            record_id=resign.id,
            detail=(
                f"Kliring pengunduran diri {anggota.no_anggota} ({anggota.nama}) diselesaikan. "
                f"Selisih Akhir: Rp{resign.selisih_akhir:,.2f}. Akun & status anggota dinonaktifkan."
            ),
            ip_address=ip_address,
        )
        return resign


def ambil_berkas_pengunduran_diri(
    pengguna: Pengguna,
    pengunduran_id: int,
    jenis: str = 'surat',
) -> tuple[Path, str]:
    """
    Memverifikasi kepemilikan/peran lalu mengembalikan (path_absolut, nama_berkas)
    untuk berkas surat permohonan atau berita acara kliring pengunduran diri.
    """
    try:
        resign = PengunduranDiri.objects.select_related('anggota').get(pk=pengunduran_id)
    except PengunduranDiri.DoesNotExist as exc:
        raise Http404('Data permohonan pengunduran diri tidak ditemukan.') from exc

    if pengguna.peran == PeranPenggunaChoices.ANGGOTA:
        anggota_pengguna = getattr(pengguna, 'profil_anggota', None)
        if not anggota_pengguna or anggota_pengguna.id != resign.anggota_id:
            raise PermissionDenied('Akses ditolak: Anda hanya dapat mengakses berkas pengajuan milik sendiri.')
    elif pengguna.peran not in (PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA):
        raise PermissionDenied('Akses ditolak: Anda tidak memiliki izin untuk mengakses berkas ini.')

    jenis_norm = (jenis or 'surat').strip().lower()
    if jenis_norm == 'surat':
        url_path = resign.surat_permohonan_url
    elif jenis_norm == 'berita_acara':
        url_path = resign.berita_acara_url
    else:
        raise ValidationError({'jenis': ['Jenis berkas harus "surat" atau "berita_acara".']})

    path_absolut = _resolusi_path_media(url_path)
    if path_absolut is None or not path_absolut.is_file():
        raise Http404('Berkas dokumen tidak tersedia pada penyimpanan server.')

    return path_absolut, path_absolut.name
