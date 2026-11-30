"""
Service Modul Pembiayaan Syariah SI-KKPRIS — Tahap 12A & Tahap 12B
(Simulasi, Pengajuan, Agunan, Daftar, Detail, Persetujuan Kas Two-Man Rule, Realisasi Pencairan).
Menjadi sumber tunggal logika bisnis untuk controller MVT lama (PembiayaanController)
dan REST API v1 (/api/v1/pembiayaan/).

Aturan bisnis, presisi & konsistensi (AGENTS.md 4.E, 4.F, 4.G):
- Periode pengajuan tanggal 1 s.d. 20 setiap bulan (BR-01).
- Margin flat berpresisi Decimal(15,2) ROUND_HALF_UP; tenor maks. 72 bulan (BR-02).
- Margin sementara dibaca dari settings.MARGIN_PERSEN_SEMENTARA (# PENDING PND-01).
- Hawalah memakai rumus yang sama dengan akad lain (# PENDING PND-02).
- Limit pembiayaan per anggota belum divalidasi (# PENDING PND-04).
- Agunan wajib jika pokok > Rp70.000.000 (# PENDING PND-05 untuk syarat agunan lain).
- Awal angsuran bulan berikutnya tanggal 24 (# PENDING PND-07).
- Operasi tulis dibungkus transaction.atomic() + select_for_update() dengan cek status di dalam kunci.
- Two-Man Rule: Ketua menyetujui pengeluaran kas sebelum Bendahara mencatat realisasi off-system.
"""

import os
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
from pathlib import Path
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import PermissionDenied, ValidationError
from django.core.files.storage import default_storage
from django.db import transaction
from django.db.models import Q, Sum
from django.http import Http404
from django.utils import timezone
from django.utils.text import get_valid_filename
from koperasi.models import (
    Agunan,
    Anggota,
    AuditTrailLog,
    JadwalAngsuran,
    JenisAgunanChoices,
    JenisAkad,
    KeputusanOtorisasiChoices,
    MetodePencairanChoices,
    NamaAkadChoices,
    PembayaranAngsuran,
    Pembiayaan,
    Pengguna,
    PeranPenggunaChoices,
    PersetujuanPembiayaan,
    RealisasiPencairan,
    StatusAnggotaChoices,
    StatusBayarAngsuranChoices,
    StatusPembiayaanChoices,
)
from koperasi.utils import bersihkan_persen, bersihkan_rupiah

# PENDING PND-05: batas wajib agunan > Rp70 juta terkonfirmasi; syarat agunan lain belum.
BATAS_AGUNAN_DEFAULT = Decimal('70000000.00')
TENOR_MAKS_DEFAULT = 72
PILIHAN_TENOR_DEFAULT = (6, 10, 12, 18, 24, 36, 48, 60, 72)

UKURAN_MAKS_BERKAS_AGUNAN_BYTES = 5 * 1024 * 1024  # 5 MB
EKSTENSI_BERKAS_AGUNAN_DIIZINKAN = {'.pdf', '.jpg', '.jpeg', '.png'}

IDEMPOTENCY_CACHE_PREFIX = 'pembiayaan_ajukan_idem'
IDEMPOTENCY_TTL_SECONDS = 300

# PENDING PND-01: teks penanda margin sementara untuk UI & API.
CATATAN_MARGIN_SEMENTARA = 'Margin sementara (belum dikonfirmasi koperasi)'
# PENDING PND-02: teks penanda perlakuan Hawalah sementara untuk UI & API.
CATATAN_HAWALAH_SEMENTARA = (
    'Perlakuan Hawalah masih memakai rumus margin flat sementara (belum dikonfirmasi koperasi).'
)

PETA_DESKRIPSI_AKAD = {
    NamaAkadChoices.MURABAHAH: {
        'judul': 'Murabahah',
        'ikon': '🛍',
        'tag': 'Jual Beli Barang (Margin Flat)',
        'deskripsi': (
            'Akad jual beli barang (kendaraan, elektronik, renovasi rumah, atau kebutuhan kerja) '
            'dengan harga pokok ditambah margin keuntungan tetap (flat) yang disepakati di awal.'
        ),
        'kode_pending': None,
        'catatan_pending': None,
    },
    NamaAkadChoices.IJARAH: {
        'judul': 'Ijarah',
        'ikon': '🎓',
        'tag': 'Sewa Jasa / Manfaat (Ujrah Flat)',
        'deskripsi': (
            'Akad pembiayaan manfaat jasa (biaya pendidikan anak, kesehatan, pernikahan, atau sewa) '
            'dengan imbalan ujrah tetap per bulan hingga masa tenor berakhir.'
        ),
        'kode_pending': None,
        'catatan_pending': None,
    },
    NamaAkadChoices.HAWALAH: {
        'judul': 'Hawalah',
        'ikon': '🔄',
        'tag': 'Pengalihan Utang / Take Over',
        'deskripsi': (
            'Akad pengalihan kewajiban atau pelunasan utang anggota dari pihak ketiga ke Koperasi '
            'Syariah KKPRIS dengan skema cicilan ujrah administrasi yang ringan dan transparan.'
        ),
        # PENDING PND-02: perlakuan Hawalah belum dikonfirmasi mitra.
        'kode_pending': 'PND-02',
        'catatan_pending': CATATAN_HAWALAH_SEMENTARA,
    },
}


def ambil_tanggal_hari_ini() -> date:
    """Mengembalikan tanggal hari ini sesuai server (dipisah agar dapat diuji deterministik)."""
    return date.today()


def ambil_margin_sementara() -> Decimal:
    """
    Margin sementara dari settings.MARGIN_PERSEN_SEMENTARA (env).
    PENDING PND-01: nilai contoh, BUKAN ketetapan koperasi.
    """
    return settings.MARGIN_PERSEN_SEMENTARA


def validasi_berkas_agunan(berkas, nama_field: str = 'berkas_agunan') -> None:
    """Memvalidasi format (PDF/JPG/JPEG/PNG), isi tidak kosong, dan ukuran maks 5 MB."""
    if not berkas:
        return
    nama_asli = getattr(berkas, 'name', '') or ''
    ekstensi = os.path.splitext(nama_asli)[1].lower()
    if ekstensi not in EKSTENSI_BERKAS_AGUNAN_DIIZINKAN:
        raise ValidationError(
            {nama_field: ['Format berkas agunan harus PDF, JPG, JPEG, atau PNG.']}
        )
    ukuran = getattr(berkas, 'size', 0) or 0
    if ukuran <= 0:
        raise ValidationError(
            {nama_field: ['Berkas agunan tidak boleh kosong.']}
        )
    if ukuran > UKURAN_MAKS_BERKAS_AGUNAN_BYTES:
        raise ValidationError(
            {nama_field: ['Ukuran berkas agunan melebihi batas maksimum 5 MB.']}
        )


def simpan_berkas_pembiayaan(
    berkas,
    subfolder: str,
    prefix: str,
    *,
    validasi: bool = True,
    nama_field: str = 'berkas_agunan',
) -> str:
    """Menyimpan berkas unggahan (Agunan / Bukti Transfer Pencairan) ke MEDIA_ROOT."""
    if not berkas:
        return ''
    if validasi:
        validasi_berkas_agunan(berkas, nama_field=nama_field)
    nama_aman = get_valid_filename(berkas.name)
    timestamp = timezone.now().strftime('%Y%m%d%H%M%S')
    rel_path = os.path.join(subfolder, f"{prefix}_{timestamp}_{nama_aman}").replace('\\', '/')
    full_path = os.path.join(settings.MEDIA_ROOT, rel_path)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    saved_path = default_storage.save(rel_path, berkas)
    return f"media/{saved_path}".replace('\\', '/')


def generate_no_pembiayaan(tahun: int | None = None) -> str:
    """
    Membangkitkan Nomor Pembiayaan unik dengan format PMB-YYYY-NNN
    (contoh: PMB-2026-001, PMB-2026-002).
    """
    thn = tahun or ambil_tanggal_hari_ini().year
    prefix = f"PMB-{thn}-"
    terakhir = (
        Pembiayaan.objects.filter(no_pembiayaan__startswith=prefix)
        .order_by('-no_pembiayaan')
        .first()
    )
    urutan = 1
    if terakhir:
        akhiran = terakhir.no_pembiayaan.replace(prefix, '').strip()
        if akhiran.isdigit():
            urutan = int(akhiran) + 1
    else:
        urutan = Pembiayaan.objects.count() + 1

    kandidat = f"{prefix}{urutan:03d}"
    while Pembiayaan.objects.filter(no_pembiayaan=kandidat).exists():
        urutan += 1
        kandidat = f"{prefix}{urutan:03d}"
    return kandidat


def hitung_no_antrean(tanggal_pengajuan: date | None = None) -> int:
    """
    Menghitung nomor antrean pengajuan pembiayaan pada periode bulan berjalan (FR-FIN-04).
    """
    tgl = tanggal_pengajuan or ambil_tanggal_hari_ini()
    jumlah_bulan_ini = Pembiayaan.objects.filter(
        tanggal_pengajuan__year=tgl.year,
        tanggal_pengajuan__month=tgl.month,
    ).count()
    return jumlah_bulan_ini + 1


def ambil_daftar_kartu_akad() -> list[dict]:
    """Menyusun daftar 3 skema akad syariah beserta metadata deskripsi & penanda PENDING."""
    daftar_akad_db = list(JenisAkad.objects.all().order_by('id'))
    kartu_akad_list: list[dict] = []
    for ak in daftar_akad_db:
        meta = PETA_DESKRIPSI_AKAD.get(
            ak.nama,
            {
                'judul': ak.get_nama_display(),
                'ikon': '▤',
                'tag': 'Akad Syariah',
                'deskripsi': 'Skema pembiayaan syariah sesuai ketentuan Koperasi KKPRIS.',
                'kode_pending': None,
                'catatan_pending': None,
            },
        )
        kartu_akad_list.append({
            'id': ak.id,
            'kode': ak.kode,
            'nama': ak.nama,
            'judul': meta['judul'],
            'ikon': meta['ikon'],
            'tag': meta['tag'],
            'deskripsi': meta['deskripsi'],
            'metode_margin': ak.metode_margin,
            'tenor_maks': ak.tenor_maks_bulan,
            'tenor_maks_bulan': ak.tenor_maks_bulan,
            'plafon_tanpa_agunan': ak.plafon_tanpa_agunan,
            'kode_pending': meta['kode_pending'],
            'catatan_pending': meta['catatan_pending'],
        })
    return kartu_akad_list


def ambil_referensi_pengajuan(pengguna: Pengguna) -> dict:
    """
    Mengambil seluruh data referensi untuk Wizard 3 Langkah Ajukan Pembiayaan (Anggota):
    daftar 3 akad syariah, status periode pengajuan tanggal 1-20, estimasi antrean berikutnya,
    margin sementara (PND-01), pilihan tenor, batas agunan, dan pilihan jenis agunan.
    """
    anggota = getattr(pengguna, 'profil_anggota', None)
    if anggota is None:
        raise Http404('Profil keanggotaan tidak ditemukan pada akun ini.')

    hari_ini = ambil_tanggal_hari_ini()
    periode_buka = 1 <= hari_ini.day <= 20
    pesan_periode = (
        f'Pengajuan dibuka tanggal 1–20 setiap bulan. Estimasi nomor antrean bulan ini: #{hitung_no_antrean(hari_ini)}.'
        if periode_buka
        else (
            f'Periode pengajuan bulan ini telah ditutup (hari ini tanggal {hari_ini.day}). '
            'Pengajuan pembiayaan syariah hanya dibuka tanggal 1 s.d. 20 setiap bulan.'
        )
    )

    daftar_jenis_agunan = [
        {'kode': kode, 'label': label}
        for kode, label in JenisAgunanChoices.choices
    ]

    return {
        'anggota_id': anggota.id,
        'anggota_no': anggota.no_anggota,
        'anggota_nama': anggota.nama,
        'anggota_status': anggota.status,
        'anggota_status_label': anggota.get_status_display(),
        'dapat_mengajukan': anggota.status == StatusAnggotaChoices.AKTIF and periode_buka,
        'tanggal_hari_ini': hari_ini,
        'periode_buka': periode_buka,
        'pesan_periode': pesan_periode,
        'no_antrean_berikutnya': hitung_no_antrean(hari_ini),
        'margin_persen_sementara': ambil_margin_sementara(),  # PENDING PND-01
        'margin_bersifat_sementara': True,
        'kode_pending_margin': 'PND-01',
        'catatan_margin': CATATAN_MARGIN_SEMENTARA,
        'batas_agunan': BATAS_AGUNAN_DEFAULT,  # PENDING PND-05
        'tenor_maks_bulan': TENOR_MAKS_DEFAULT,
        'pilihan_tenor': list(PILIHAN_TENOR_DEFAULT),
        'ukuran_maks_berkas_bytes': UKURAN_MAKS_BERKAS_AGUNAN_BYTES,
        'format_berkas_diizinkan': sorted(EKSTENSI_BERKAS_AGUNAN_DIIZINKAN),
        'daftar_akad': ambil_daftar_kartu_akad(),
        'daftar_jenis_agunan': daftar_jenis_agunan,
    }


def _cari_jenis_akad(data: dict) -> JenisAkad | None:
    jenis_akad_id = data.get('jenis_akad_id')
    kode_akad = (data.get('kode_akad') or '').strip()
    nama_akad = (data.get('nama_akad') or '').strip().upper()

    akad = None
    if jenis_akad_id not in (None, ''):
        try:
            akad = JenisAkad.objects.filter(pk=int(jenis_akad_id)).first()
        except (TypeError, ValueError):
            akad = None
    if not akad and kode_akad:
        akad = JenisAkad.objects.filter(kode__iexact=kode_akad).first()
    if not akad and nama_akad:
        akad = JenisAkad.objects.filter(nama=nama_akad).first()
    return akad


def simulasi_pembiayaan(
    harga_pokok,
    tenor_bulan,
    margin_persen=None,
    batas_agunan: Decimal | None = None,
    jenis_akad_id: int | None = None,
) -> dict:
    """
    Menghitung simulasi pembiayaan syariah metode margin flat berpresisi Decimal(15,2)
    menggunakan fungsi sumber tunggal Pembiayaan.hitungSimulasiMarginFlat (Tahap 8B).
    """
    # PENDING PND-02: Hawalah dihitung dengan rumus margin flat yang sama dengan
    # Murabahah/Ijarah (tidak ada cabang khusus). Perlakuan Hawalah belum dikonfirmasi; JANGAN diubah.
    try:
        pokok = bersihkan_rupiah(harga_pokok)
    except ValidationError as exc:
        pesan_list = exc.messages if hasattr(exc, 'messages') else [str(exc)]
        raise ValidationError({'harga_pokok': pesan_list}) from exc

    if pokok <= Decimal('0.00'):
        raise ValidationError({'harga_pokok': ['Nominal pembiayaan harus lebih besar dari Rp 0.']})

    akad = None
    tenor_maks = TENOR_MAKS_DEFAULT
    batas = batas_agunan or BATAS_AGUNAN_DEFAULT

    if jenis_akad_id not in (None, ''):
        try:
            akad = JenisAkad.objects.get(pk=int(jenis_akad_id))
        except (TypeError, ValueError, JenisAkad.DoesNotExist) as exc:
            raise ValidationError(
                {'jenis_akad_id': ['Skema akad syariah yang dipilih tidak ditemukan.']}
            ) from exc
        tenor_maks = int(akad.tenor_maks_bulan)
        if batas_agunan is None:
            batas = akad.plafon_tanpa_agunan

    try:
        tenor = int(tenor_bulan)
    except (TypeError, ValueError) as exc:
        raise ValidationError({'tenor_bulan': ['Tenor pembiayaan harus berupa bilangan bulat.']}) from exc

    if tenor < 1 or tenor > tenor_maks:
        raise ValidationError(
            {'tenor_bulan': [f'Tenor pembiayaan wajib berada pada rentang 1 s.d. {tenor_maks} bulan.']}
        )

    pakai_margin_sementara = margin_persen in (None, '')
    try:
        persen = bersihkan_persen(
            ambil_margin_sementara() if pakai_margin_sementara else margin_persen
        )
    except ValidationError as exc:
        pesan_list = exc.messages if hasattr(exc, 'messages') else [str(exc)]
        raise ValidationError({'margin_persen': pesan_list}) from exc

    if persen < Decimal('0.00'):
        raise ValidationError({'margin_persen': ['Persentase margin tidak boleh bernilai negatif.']})

    hasil = Pembiayaan.hitungSimulasiMarginFlat(
        harga_pokok=pokok,
        margin_persen=persen,
        tenor_bulan=tenor,
    )
    hasil['wajib_agunan'] = pokok > batas
    hasil['batas_agunan'] = batas
    hasil['metode_margin'] = akad.metode_margin if akad else 'FLAT'
    hasil['ada_selisih_pembulatan'] = hasil['angsuran_terakhir'] != hasil['angsuran_bulanan']
    # PENDING PND-01: seluruh simulasi sementara menandai status belum dikonfirmasi koperasi.
    hasil['margin_bersifat_sementara'] = True
    hasil['kode_pending_margin'] = 'PND-01'
    hasil['catatan_margin'] = CATATAN_MARGIN_SEMENTARA

    if akad is not None:
        hasil['jenis_akad_id'] = akad.id
        hasil['kode_akad'] = akad.kode
        hasil['nama_akad'] = akad.nama
        hasil['nama_akad_label'] = akad.get_nama_display()
        if akad.nama == NamaAkadChoices.HAWALAH:
            hasil['kode_pending_akad'] = 'PND-02'
            hasil['catatan_akad'] = CATATAN_HAWALAH_SEMENTARA
        else:
            hasil['kode_pending_akad'] = None
            hasil['catatan_akad'] = None
    else:
        hasil['jenis_akad_id'] = None
        hasil['kode_akad'] = None
        hasil['nama_akad'] = None
        hasil['nama_akad_label'] = None
        hasil['kode_pending_akad'] = None
        hasil['catatan_akad'] = None

    return hasil


def input_agunan(
    pembiayaan_id: int,
    data_agunan: dict,
    berkas_agunan=None,
    pengguna_id: int | None = None,
    ip_address: str = '127.0.0.1',
    *,
    validasi_ketat: bool = False,
) -> Agunan:
    """
    Menyimpan data dan berkas dokumen agunan (BPKB / Sertifikat) untuk pembiayaan (SQ-03 — UC-04).
    """
    try:
        pembiayaan = Pembiayaan.objects.select_related('anggota').get(pk=pembiayaan_id)
    except Pembiayaan.DoesNotExist as exc:
        raise Http404('Data pembiayaan tidak ditemukan.') from exc

    jenis_agunan = (data_agunan.get('jenis_agunan') or '').strip()
    if not jenis_agunan:
        jenis_agunan = JenisAgunanChoices.BPKB_MOTOR
    elif jenis_agunan not in JenisAgunanChoices.values:
        if validasi_ketat:
            raise ValidationError(
                {'jenis_agunan': ['Jenis agunan tidak valid. Pilih BPKB Motor, BPKB Mobil, atau Sertifikat.']}
            )
        jenis_agunan = JenisAgunanChoices.BPKB_MOTOR

    no_registrasi = (data_agunan.get('no_registrasi') or '').strip()
    if not no_registrasi:
        no_registrasi = f"REG-AGN-{pembiayaan.no_pembiayaan}"

    raw_taksiran = data_agunan.get('nilai_taksiran')
    if raw_taksiran not in (None, ''):
        try:
            nilai_taksiran = bersihkan_rupiah(raw_taksiran)
        except ValidationError as exc:
            pesan_list = exc.messages if hasattr(exc, 'messages') else [str(exc)]
            raise ValidationError({'nilai_taksiran': pesan_list}) from exc
        if nilai_taksiran <= Decimal('0.00'):
            if validasi_ketat:
                raise ValidationError(
                    {'nilai_taksiran': ['Nilai taksiran agunan harus lebih besar dari Rp 0.']}
                )
            nilai_taksiran = pembiayaan.harga_pokok
    else:
        nilai_taksiran = pembiayaan.harga_pokok

    if berkas_agunan:
        berkas_url = simpan_berkas_pembiayaan(
            berkas_agunan,
            'agunan',
            pembiayaan.no_pembiayaan,
            validasi=True,
            nama_field='berkas_agunan',
        )
    elif data_agunan.get('berkas_url'):
        berkas_url = str(data_agunan['berkas_url']).strip()
    else:
        berkas_url = f"media/agunan/agunan_{pembiayaan.no_pembiayaan.lower()}.pdf"

    agunan = Agunan.simpanDataAgunan(
        pembiayaan_id=pembiayaan.id,
        data_agunan={
            'jenis_agunan': jenis_agunan,
            'no_registrasi': no_registrasi[:100],
            'nilai_taksiran': nilai_taksiran,
            'berkas_url': berkas_url,
        },
    )

    actor_id = pengguna_id or pembiayaan.anggota.pengguna_id
    AuditTrailLog.catatLogAudit(
        pengguna_id=actor_id,
        aksi='INPUT_AGUNAN',
        nama_tabel='agunan',
        record_id=agunan.id,
        detail=(
            f"Lampiran agunan {agunan.get_jenis_agunan_display()} ({agunan.no_registrasi}) "
            f"taksiran Rp{agunan.nilai_taksiran:,.2f} untuk pembiayaan {pembiayaan.no_pembiayaan}."
        ),
        ip_address=ip_address,
    )
    return agunan


def ajukan_pembiayaan(
    anggota: Anggota,
    data_pengajuan: dict,
    berkas_agunan=None,
    ip_address: str = '127.0.0.1',
    *,
    wajib_berkas_fisik: bool = False,
    validasi_ketat_agunan: bool = False,
    idempotency_key: str | None = None,
) -> Pembiayaan:
    """
    Memvalidasi dan menyimpan pengajuan pembiayaan syariah baru oleh Anggota
    (SQ-03 — UC-03, UC-04, UC-07 | FR-FIN-01 s.d. FR-FIN-04, BR-01 s.d. BR-03).
    Seluruh operasi tulis dibungkus transaction.atomic() + Anggota.objects.select_for_update().
    """
    # PENDING PND-04: limit pembiayaan per anggota dan batas jumlah pembiayaan aktif
    # per anggota BELUM divalidasi (rumus/tabel limit belum dikonfirmasi mitra).
    # 1. Validasi Jenis Akad Syariah (Murabahah / Ijarah / Hawalah)
    akad = _cari_jenis_akad(data_pengajuan)
    if not akad:
        raise ValidationError(
            {'jenis_akad_id': ['Skema Akad Syariah (Murabahah / Ijarah / Hawalah) wajib dipilih.']}
        )

    # 2. Validasi Nominal Pokok & Tenor (Maks. 72 Bulan)
    raw_pokok = data_pengajuan.get('harga_pokok')
    if raw_pokok in (None, ''):
        raw_pokok = data_pengajuan.get('nominal')
    try:
        harga_pokok = bersihkan_rupiah(raw_pokok, default='0.00')
    except ValidationError as exc:
        pesan_list = exc.messages if hasattr(exc, 'messages') else [str(exc)]
        raise ValidationError({'harga_pokok': pesan_list}) from exc

    if harga_pokok <= Decimal('0.00'):
        raise ValidationError({'harga_pokok': ['Nominal pembiayaan harus lebih besar dari Rp 0.']})

    try:
        tenor_bulan = int(data_pengajuan.get('tenor_bulan') or data_pengajuan.get('tenor') or 0)
    except (TypeError, ValueError) as exc:
        raise ValidationError({'tenor_bulan': ['Tenor pembiayaan tidak valid.']}) from exc

    if not JenisAkad.validasiSkemaAkad(akad.id, tenor_bulan):
        raise ValidationError(
            {
                'tenor_bulan': [
                    f'Tenor pembiayaan untuk akad {akad.get_nama_display()} wajib berada pada rentang '
                    f'1 s.d. {akad.tenor_maks_bulan} bulan.'
                ]
            }
        )

    raw_margin = data_pengajuan.get('margin_persen')
    try:
        margin_persen = bersihkan_persen(
            ambil_margin_sementara() if raw_margin in (None, '') else raw_margin
        )
    except ValidationError as exc:
        pesan_list = exc.messages if hasattr(exc, 'messages') else [str(exc)]
        raise ValidationError({'margin_persen': pesan_list}) from exc

    if margin_persen < Decimal('0.00'):
        raise ValidationError({'margin_persen': ['Persentase margin tidak boleh bernilai negatif.']})

    tujuan_pembiayaan = (data_pengajuan.get('tujuan_pembiayaan') or '').strip()
    if not tujuan_pembiayaan:
        tujuan_pembiayaan = f"Pembiayaan {akad.get_nama_display()} Anggota {anggota.no_anggota}"

    # 3. Validasi Tanggal Pengajuan (Hanya dibuka tanggal 1 s.d. 20 setiap bulan — BR-01)
    tgl_pengajuan = data_pengajuan.get('tanggal_pengajuan') or ambil_tanggal_hari_ini()
    if isinstance(tgl_pengajuan, str):
        try:
            tgl_pengajuan = date.fromisoformat(tgl_pengajuan)
        except ValueError as exc:
            raise ValidationError({'tanggal_pengajuan': ['Format tanggal pengajuan tidak valid.']}) from exc

    if not (1 <= tgl_pengajuan.day <= 20):
        raise ValidationError(
            'Pengajuan pembiayaan syariah hanya dibuka pada tanggal 1 s.d. 20 setiap bulannya.'
        )

    # 4. Validasi Berkas & Kewajiban Agunan jika Nominal > Rp 70.000.000 (BR-03)
    if berkas_agunan:
        validasi_berkas_agunan(berkas_agunan, nama_field='berkas_agunan')

    batas_agunan = JenisAkad.ambilBatasPlafonAgunan(akad.id)
    wajib_agunan = harga_pokok > batas_agunan

    jenis_agunan = (data_pengajuan.get('jenis_agunan') or '').strip()
    no_registrasi_agunan = (data_pengajuan.get('no_registrasi') or '').strip()
    berkas_url_manual = (data_pengajuan.get('berkas_url') or '').strip()
    raw_taksiran = data_pengajuan.get('nilai_taksiran')

    if validasi_ketat_agunan and jenis_agunan and jenis_agunan not in JenisAgunanChoices.values:
        raise ValidationError(
            {'jenis_agunan': ['Jenis agunan tidak valid. Pilih BPKB Motor, BPKB Mobil, atau Sertifikat.']}
        )

    if raw_taksiran not in (None, ''):
        try:
            taksiran_cek = bersihkan_rupiah(raw_taksiran)
        except ValidationError as exc:
            pesan_list = exc.messages if hasattr(exc, 'messages') else [str(exc)]
            raise ValidationError({'nilai_taksiran': pesan_list}) from exc
        if validasi_ketat_agunan and taksiran_cek <= Decimal('0.00'):
            raise ValidationError(
                {'nilai_taksiran': ['Nilai taksiran agunan harus lebih besar dari Rp 0.']}
            )

    ada_input_agunan = bool(berkas_agunan or no_registrasi_agunan or berkas_url_manual or jenis_agunan)

    if wajib_agunan:
        if wajib_berkas_fisik:
            galat_agunan: dict[str, list[str]] = {}
            if not jenis_agunan:
                galat_agunan['jenis_agunan'] = [
                    'Jenis agunan wajib dipilih untuk pembiayaan di atas Rp 70.000.000.'
                ]
            if not no_registrasi_agunan:
                galat_agunan['no_registrasi'] = [
                    'Nomor BPKB / Sertifikat wajib diisi untuk pembiayaan di atas Rp 70.000.000.'
                ]
            if not berkas_agunan:
                galat_agunan['berkas_agunan'] = [
                    f'Pembiayaan dengan nominal di atas Rp {batas_agunan:,.0f} wajib melampirkan berkas dokumen agunan (BPKB / Sertifikat).'
                ]
            if galat_agunan:
                galat_agunan['non_field_errors'] = [
                    f'Pembiayaan dengan nominal di atas Rp {batas_agunan:,.0f} wajib melampirkan dokumen agunan (BPKB / Sertifikat).'
                ]
                raise ValidationError(galat_agunan)
        elif not (berkas_agunan or no_registrasi_agunan or berkas_url_manual):
            raise ValidationError(
                f'Pembiayaan dengan nominal di atas Rp {batas_agunan:,.0f} wajib melampirkan dokumen agunan (BPKB / Sertifikat).'
            )

    kunci_idem = (idempotency_key or data_pengajuan.get('idempotency_key') or '').strip()
    if len(kunci_idem) > 64:
        raise ValidationError({'idempotency_key': ['Kunci permintaan maksimal 64 karakter.']})
    cache_key = f"{IDEMPOTENCY_CACHE_PREFIX}:{anggota.id}:{kunci_idem}" if kunci_idem else None

    with transaction.atomic():
        # Kunci baris Anggota agar pemeriksaan status, nomor pembiayaan, antrean, & idempotensi aman
        anggota_terkunci = Anggota.objects.select_for_update().get(pk=anggota.id)
        if anggota_terkunci.status != StatusAnggotaChoices.AKTIF:
            raise ValidationError(
                'Pengajuan pembiayaan hanya dapat dilakukan oleh anggota yang berstatus Aktif.'
            )

        if cache_key and cache.get(cache_key):
            raise ValidationError(
                {
                    'idempotency_key': [
                        'Pengajuan pembiayaan dengan kunci permintaan ini sudah diproses sebelumnya.'
                    ]
                }
            )

        no_pembiayaan = (
            (data_pengajuan.get('no_pembiayaan') or '').strip()
            or generate_no_pembiayaan(tgl_pengajuan.year)
        )
        no_antrean = int(data_pengajuan.get('no_antrean') or hitung_no_antrean(tgl_pengajuan))

        pembiayaan = Pembiayaan.simpanPengajuanBaru({
            'no_pembiayaan': no_pembiayaan,
            'anggota_id': anggota_terkunci.id,
            'jenis_akad_id': akad.id,
            'tanggal_pengajuan': tgl_pengajuan,
            'harga_pokok': harga_pokok,
            'margin_persen': margin_persen,
            'tenor_bulan': tenor_bulan,
            'no_antrean': no_antrean,
            'tujuan_pembiayaan': tujuan_pembiayaan[:255],
        })

        if wajib_agunan or ada_input_agunan:
            input_agunan(
                pembiayaan_id=pembiayaan.id,
                data_agunan={
                    'jenis_agunan': jenis_agunan or JenisAgunanChoices.BPKB_MOTOR,
                    'no_registrasi': no_registrasi_agunan or f"BPKB-{pembiayaan.no_pembiayaan}",
                    'nilai_taksiran': raw_taksiran or harga_pokok,
                    'berkas_url': berkas_url_manual,
                },
                berkas_agunan=berkas_agunan,
                pengguna_id=anggota_terkunci.pengguna_id,
                ip_address=ip_address,
                validasi_ketat=validasi_ketat_agunan,
            )

        AuditTrailLog.catatLogAudit(
            pengguna_id=anggota_terkunci.pengguna_id,
            aksi='AJUKAN_PEMBIAYAAN',
            nama_tabel='pembiayaan',
            record_id=pembiayaan.id,
            detail=(
                f"Pengajuan pembiayaan {pembiayaan.no_pembiayaan} (Antrean #{pembiayaan.no_antrean}) "
                f"oleh {anggota_terkunci.no_anggota} ({anggota_terkunci.nama}) — Akad: {akad.nama}, "
                f"Pokok: Rp{pembiayaan.harga_pokok:,.2f}, Tenor: {pembiayaan.tenor_bulan} bln, "
                f"Angsuran: Rp{pembiayaan.angsuran_bulanan:,.2f}/bln."
            ),
            ip_address=ip_address,
        )

        if cache_key:
            cache.set(cache_key, pembiayaan.id, timeout=IDEMPOTENCY_TTL_SECONDS)

        return pembiayaan


def ambil_berkas_agunan(pengguna: Pengguna, agunan_id: int) -> tuple[Path, str]:
    """
    Mengambil path absolut berkas dokumen agunan secara terotorisasi:
    - Bendahara dan Ketua dapat mengakses seluruh berkas agunan.
    - Anggota hanya dapat mengakses berkas agunan pada pembiayaan miliknya sendiri.
    """
    try:
        agunan = Agunan.objects.select_related('pembiayaan__anggota').get(pk=agunan_id)
    except Agunan.DoesNotExist as exc:
        raise Http404('Data agunan tidak ditemukan.') from exc

    if pengguna.peran == PeranPenggunaChoices.ANGGOTA:
        anggota_login = getattr(pengguna, 'profil_anggota', None)
        if not anggota_login or agunan.pembiayaan.anggota_id != anggota_login.id:
            raise PermissionDenied(
                'Akses ditolak: Anda hanya dapat mengakses berkas agunan milik Anda sendiri.'
            )

    berkas_url = (agunan.berkas_url or '').strip()
    if not berkas_url:
        raise Http404('Berkas agunan belum tersedia.')

    rel = berkas_url[6:] if berkas_url.startswith('media/') else berkas_url.lstrip('/')
    media_root = Path(settings.MEDIA_ROOT).resolve()
    target_path = (media_root / rel).resolve()
    try:
        target_path.relative_to(media_root)
    except ValueError as exc:
        raise Http404('Lokasi berkas agunan tidak valid.') from exc

    if not target_path.is_file():
        raise Http404('Berkas fisik agunan tidak ditemukan di server.')

    return target_path, target_path.name


# ============================================================================
# TAHAP 12B: DAFTAR, DETAIL, VERIFIKASI, PERSETUJUAN KAS & REALISASI PENCAIRAN
# ============================================================================

# PENDING PND-07: teks catatan aturan awal angsuran sementara untuk pratinjau jadwal.
CATATAN_AWAL_ANGSURAN_SEMENTARA = (
    'Pratinjau jadwal memakai tanggal 24 bulan berikutnya sebagai aturan sementara (belum dikonfirmasi koperasi).'
)

PRIORITAS_STATUS_PERSETUJUAN_KAS = {
    StatusPembiayaanChoices.MENUNGGU_PERSETUJUAN_KETUA: 0,
    StatusPembiayaanChoices.MENUNGGU_VERIFIKASI: 1,
    StatusPembiayaanChoices.DISETUJUI_KETUA: 2,
    StatusPembiayaanChoices.AKTIF: 3,
    StatusPembiayaanChoices.LUNAS: 4,
    StatusPembiayaanChoices.DITOLAK: 5,
}


def rakit_baris_pembiayaan(qs_pembiayaan) -> list[dict]:
    """Menyiapkan struktur data baris pembiayaan lengkap dengan progress cicilan, agunan & otorisasi."""
    hasil: list[dict] = []
    for pmb in qs_pembiayaan:
        total_tenor = pmb.tenor_bulan or 1
        lunas_count = JadwalAngsuran.objects.filter(
            pembiayaan=pmb,
            status_bayar=StatusBayarAngsuranChoices.LUNAS,
        ).count()
        sisa_kewajiban = (
            JadwalAngsuran.objects.filter(
                pembiayaan=pmb,
                status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS,
            ).aggregate(sisa=Sum('jumlah_angsuran'))['sisa']
        )
        if sisa_kewajiban is None:
            sisa_kewajiban = (
                pmb.total_kewajiban
                if pmb.status not in (StatusPembiayaanChoices.LUNAS, StatusPembiayaanChoices.DITOLAK)
                else Decimal('0.00')
            )
        persen_progress = int((lunas_count / total_tenor) * 100) if total_tenor > 0 else 0
        if pmb.status == StatusPembiayaanChoices.LUNAS:
            persen_progress = 100

        rincian_angsuran = Pembiayaan.hitungRincianAngsuran(
            harga_pokok=pmb.harga_pokok,
            margin_persen=pmb.margin_persen,
            tenor_bulan=total_tenor,
        )
        porsi_margin_bulanan = rincian_angsuran[0][1]
        angsuran_terakhir = rincian_angsuran[-1][2]
        agunan_utama = pmb.agunan_list.first()
        verifikasi_bendahara_log = pmb.persetujuan_list.filter(level_persetujuan=1).first()
        persetujuan_ketua_log = pmb.persetujuan_list.filter(level_persetujuan=2).first()

        hasil.append({
            'obj': pmb,
            'lunas_count': lunas_count,
            'total_tenor': total_tenor,
            'persen_progress': persen_progress,
            'sisa_kewajiban': sisa_kewajiban,
            'porsi_margin_bulanan': porsi_margin_bulanan,
            'angsuran_terakhir': angsuran_terakhir,
            'agunan': agunan_utama,
            'wajib_agunan': pmb.harga_pokok > pmb.jenis_akad.plafon_tanpa_agunan,
            'verifikasi_bendahara': verifikasi_bendahara_log,
            'persetujuan_ketua': persetujuan_ketua_log,
        })
    return hasil


def ambil_ringkasan_daftar_pembiayaan() -> dict:
    """
    Menghitung 4 kartu statistik halaman Daftar Pembiayaan (Bendahara & Ketua):
    Total Pembiayaan, Pembiayaan Aktif, Total Angsuran, Sisa Pembiayaan.
    """
    qs_all = Pembiayaan.objects.exclude(status=StatusPembiayaanChoices.DITOLAK)
    total_pembiayaan = (
        qs_all.aggregate(total=Sum('harga_pokok'))['total'] or Decimal('0.00')
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    jumlah_kontrak_total = Pembiayaan.objects.count()

    qs_aktif = Pembiayaan.objects.filter(status=StatusPembiayaanChoices.AKTIF)
    jumlah_pembiayaan_aktif = qs_aktif.count()
    nominal_pembiayaan_aktif = (
        qs_aktif.aggregate(total=Sum('harga_pokok'))['total'] or Decimal('0.00')
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    total_angsuran_masuk = (
        PembayaranAngsuran.objects.aggregate(total=Sum('nominal_bayar'))['total']
        or Decimal('0.00')
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    jumlah_cicilan_masuk = PembayaranAngsuran.objects.count()

    sisa_pembiayaan = (
        JadwalAngsuran.objects.filter(
            pembiayaan__status=StatusPembiayaanChoices.AKTIF,
            status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS,
        ).aggregate(total=Sum('jumlah_angsuran'))['total']
        or Decimal('0.00')
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    menunggu_tindakan_count = Pembiayaan.objects.filter(
        status__in=[
            StatusPembiayaanChoices.MENUNGGU_VERIFIKASI,
            StatusPembiayaanChoices.MENUNGGU_PERSETUJUAN_KETUA,
            StatusPembiayaanChoices.DISETUJUI_KETUA,
        ]
    ).count()

    hari_ini = ambil_tanggal_hari_ini()
    periode_buka = 1 <= hari_ini.day <= 20

    return {
        'total_pembiayaan': total_pembiayaan,
        'jumlah_kontrak_total': jumlah_kontrak_total,
        'jumlah_pembiayaan_aktif': jumlah_pembiayaan_aktif,
        'nominal_pembiayaan_aktif': nominal_pembiayaan_aktif,
        'total_angsuran_masuk': total_angsuran_masuk,
        'jumlah_cicilan_masuk': jumlah_cicilan_masuk,
        'sisa_pembiayaan': sisa_pembiayaan,
        'menunggu_tindakan_count': menunggu_tindakan_count,
        'tanggal_hari_ini': hari_ini,
        'periode_buka': periode_buka,
    }


def ambil_queryset_pembiayaan(
    *,
    q: str = '',
    akad: str = '',
    status_filter: str = '',
):
    """Mengambil queryset daftar pembiayaan terfilter untuk pengurus (Bendahara & Ketua)."""
    qs = (
        Pembiayaan.objects.select_related('anggota', 'jenis_akad')
        .prefetch_related('agunan_list', 'persetujuan_list')
        .all()
        .order_by('-tanggal_pengajuan', 'no_antrean', '-id')
    )
    kata = (q or '').strip()
    akad_norm = (akad or '').strip().upper()
    status_norm = (status_filter or '').strip().upper()

    if kata:
        qs = qs.filter(
            Q(no_pembiayaan__icontains=kata)
            | Q(anggota__nama__icontains=kata)
            | Q(anggota__no_anggota__icontains=kata)
            | Q(tujuan_pembiayaan__icontains=kata)
        )
    if akad_norm in NamaAkadChoices.values:
        qs = qs.filter(jenis_akad__nama=akad_norm)
    if status_norm in StatusPembiayaanChoices.values:
        qs = qs.filter(status=status_norm)
    return qs


def ambil_ringkasan_pembiayaan_saya(pengguna: Pengguna) -> dict:
    """Mengambil ringkasan pembiayaan pribadi untuk portal mandiri Anggota."""
    anggota = getattr(pengguna, 'profil_anggota', None)
    if anggota is None:
        raise Http404('Profil keanggotaan tidak ditemukan pada akun ini.')

    qs_milik = Pembiayaan.objects.filter(anggota=anggota)
    total_pokok_anggota = (
        qs_milik.exclude(status=StatusPembiayaanChoices.DITOLAK).aggregate(
            total=Sum('harga_pokok')
        )['total']
        or Decimal('0.00')
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    sisa_kewajiban_anggota = Pembiayaan.hitungSisaKewajibanAnggota(anggota.id)
    total_terbayar_anggota = (
        PembayaranAngsuran.objects.filter(
            jadwal_angsuran__pembiayaan__anggota=anggota
        ).aggregate(total=Sum('nominal_bayar'))['total']
        or Decimal('0.00')
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    hari_ini = ambil_tanggal_hari_ini()
    periode_buka = 1 <= hari_ini.day <= 20

    return {
        'anggota_id': anggota.id,
        'anggota_no': anggota.no_anggota,
        'anggota_nama': anggota.nama,
        'total_pokok_anggota': total_pokok_anggota,
        'sisa_kewajiban_anggota': sisa_kewajiban_anggota,
        'total_terbayar_anggota': total_terbayar_anggota,
        'jumlah_kontrak': qs_milik.count(),
        'jumlah_aktif': qs_milik.filter(status=StatusPembiayaanChoices.AKTIF).count(),
        'jumlah_menunggu': qs_milik.filter(
            status__in=[
                StatusPembiayaanChoices.MENUNGGU_VERIFIKASI,
                StatusPembiayaanChoices.MENUNGGU_PERSETUJUAN_KETUA,
                StatusPembiayaanChoices.DISETUJUI_KETUA,
            ]
        ).count(),
        'tanggal_hari_ini': hari_ini,
        'periode_buka': periode_buka,
    }


def ambil_queryset_pembiayaan_saya(pengguna: Pengguna, *, status_filter: str = ''):
    """Mengambil daftar kontrak pembiayaan pribadi milik anggota yang sedang masuk."""
    anggota = getattr(pengguna, 'profil_anggota', None)
    if anggota is None:
        raise Http404('Profil keanggotaan tidak ditemukan pada akun ini.')

    qs = (
        Pembiayaan.objects.select_related('anggota', 'jenis_akad')
        .prefetch_related('agunan_list', 'persetujuan_list')
        .filter(anggota=anggota)
        .order_by('-tanggal_pengajuan', '-id')
    )
    status_norm = (status_filter or '').strip().upper()
    if status_norm in StatusPembiayaanChoices.values:
        qs = qs.filter(status=status_norm)
    return qs


def buat_pratinjau_jadwal_angsuran(pembiayaan: Pembiayaan) -> list[dict]:
    """
    Menyusun pratinjau kartu jadwal angsuran sebelum pembiayaan dicairkan,
    memakai fungsi tunggal Pembiayaan.hitungRincianAngsuran (Tahap 8B).
    PENDING PND-07: pratinjau memakai aturan sementara (bulan berikutnya, tgl 24).
    """
    pratinjau_list: list[dict] = []
    tgl_acuan = pembiayaan.tanggal_pengajuan or ambil_tanggal_hari_ini()
    rincian_pratinjau = Pembiayaan.hitungRincianAngsuran(
        harga_pokok=pembiayaan.harga_pokok,
        margin_persen=pembiayaan.margin_persen,
        tenor_bulan=pembiayaan.tenor_bulan,
    )
    for ke, (pokok_ke, margin_ke, jumlah_ke) in enumerate(rincian_pratinjau, start=1):
        tahun = tgl_acuan.year + ((tgl_acuan.month - 1 + ke) // 12)
        bulan = ((tgl_acuan.month - 1 + ke) % 12) + 1
        pratinjau_list.append({
            'id': None,
            'angsuran_ke': ke,
            'jatuh_tempo': date(tahun, bulan, 24),
            'porsi_pokok': pokok_ke,
            'porsi_margin': margin_ke,
            'jumlah_angsuran': jumlah_ke,
            'status_bayar': 'PRATINJAU',
            'status_bayar_label': 'Pratinjau (Menunggu Cair)',
            'get_status_bayar_display': 'Pratinjau (Menunggu Cair)',
        })
    return pratinjau_list


def ambil_detail_pembiayaan(pengguna: Pengguna, pembiayaan_id: int) -> dict:
    """
    Mengambil detail lengkap satu kontrak pembiayaan beserta agunan, log persetujuan,
    realisasi pencairan, stepper status 3 tahap, dan kartu/pratinjau jadwal angsuran.
    RBAC: Bendahara & Ketua bebas; Anggota hanya boleh melihat pembiayaan miliknya sendiri.
    """
    try:
        pembiayaan = (
            Pembiayaan.objects.select_related('anggota', 'jenis_akad')
            .prefetch_related('agunan_list', 'persetujuan_list__pejabat')
            .get(pk=pembiayaan_id)
        )
    except Pembiayaan.DoesNotExist as exc:
        raise Http404('Data pembiayaan tidak ditemukan.') from exc

    if pengguna.peran == PeranPenggunaChoices.ANGGOTA:
        anggota_login = getattr(pengguna, 'profil_anggota', None)
        if not anggota_login or pembiayaan.anggota_id != anggota_login.id:
            raise PermissionDenied(
                'Akses ditolak: Anda hanya dapat melihat detail pembiayaan milik Anda sendiri.'
            )

    simulasi = Pembiayaan.hitungSimulasiMarginFlat(
        harga_pokok=pembiayaan.harga_pokok,
        margin_persen=pembiayaan.margin_persen,
        tenor_bulan=pembiayaan.tenor_bulan,
    )

    qs_jadwal = JadwalAngsuran.objects.filter(pembiayaan=pembiayaan).order_by('angsuran_ke')
    jadwal_sudah_terbit = qs_jadwal.exists()

    if jadwal_sudah_terbit:
        daftar_jadwal_db = list(qs_jadwal)
        jadwal_items = [
            {
                'id': j.id,
                'angsuran_ke': j.angsuran_ke,
                'jatuh_tempo': j.jatuh_tempo,
                'porsi_pokok': j.porsi_pokok,
                'porsi_margin': j.porsi_margin,
                'jumlah_angsuran': j.jumlah_angsuran,
                'status_bayar': j.status_bayar,
                'status_bayar_label': j.get_status_bayar_display(),
            }
            for j in daftar_jadwal_db
        ]
        lunas_count = sum(
            1 for j in daftar_jadwal_db if j.status_bayar == StatusBayarAngsuranChoices.LUNAS
        )
        sisa_kewajiban = sum(
            (
                j.jumlah_angsuran
                for j in daftar_jadwal_db
                if j.status_bayar == StatusBayarAngsuranChoices.BELUM_LUNAS
            ),
            Decimal('0.00'),
        ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        jadwal_mentah = daftar_jadwal_db
    else:
        pratinjau_list = buat_pratinjau_jadwal_angsuran(pembiayaan)
        jadwal_items = [
            {
                'id': None,
                'angsuran_ke': item['angsuran_ke'],
                'jatuh_tempo': item['jatuh_tempo'],
                'porsi_pokok': item['porsi_pokok'],
                'porsi_margin': item['porsi_margin'],
                'jumlah_angsuran': item['jumlah_angsuran'],
                'status_bayar': item['status_bayar'],
                'status_bayar_label': item['status_bayar_label'],
            }
            for item in pratinjau_list
        ]
        lunas_count = 0
        sisa_kewajiban = (
            pembiayaan.total_kewajiban
            if pembiayaan.status not in (StatusPembiayaanChoices.LUNAS, StatusPembiayaanChoices.DITOLAK)
            else Decimal('0.00')
        )
        jadwal_mentah = pratinjau_list

    total_pokok_jadwal = sum(
        (item['porsi_pokok'] for item in jadwal_items),
        Decimal('0.00'),
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    total_margin_jadwal = sum(
        (item['porsi_margin'] for item in jadwal_items),
        Decimal('0.00'),
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    total_angsuran_jadwal = sum(
        (item['jumlah_angsuran'] for item in jadwal_items),
        Decimal('0.00'),
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    total_tenor = pembiayaan.tenor_bulan or 1
    persen_progress = int((lunas_count / total_tenor) * 100) if total_tenor > 0 else 0
    if pembiayaan.status == StatusPembiayaanChoices.LUNAS:
        persen_progress = 100

    daftar_agunan = list(Agunan.ambilAgunanPembiayaan(pembiayaan.id))
    log_verifikasi_bendahara = pembiayaan.persetujuan_list.filter(level_persetujuan=1).first()
    log_persetujuan_ketua = pembiayaan.persetujuan_list.filter(level_persetujuan=2).first()
    realisasi_obj = (
        RealisasiPencairan.objects.select_related('bendahara')
        .filter(pembiayaan=pembiayaan)
        .first()
    )

    step_diajukan_selesai = True
    step_ketua_selesai = pembiayaan.status in (
        StatusPembiayaanChoices.DISETUJUI_KETUA,
        StatusPembiayaanChoices.AKTIF,
        StatusPembiayaanChoices.LUNAS,
    )
    step_realisasi_selesai = pembiayaan.status in (
        StatusPembiayaanChoices.AKTIF,
        StatusPembiayaanChoices.LUNAS,
    ) or bool(realisasi_obj)

    return {
        'pembiayaan': pembiayaan,
        'simulasi': simulasi,
        'jadwal_sudah_terbit': jadwal_sudah_terbit,
        'jadwal_items': jadwal_items,
        'jadwal_mentah': jadwal_mentah,
        'total_pokok_jadwal': total_pokok_jadwal,
        'total_margin_jadwal': total_margin_jadwal,
        'total_angsuran_jadwal': total_angsuran_jadwal,
        'lunas_count': lunas_count,
        'sisa_kewajiban': sisa_kewajiban,
        'persen_progress': persen_progress,
        'daftar_agunan': daftar_agunan,
        'log_verifikasi_bendahara': log_verifikasi_bendahara,
        'log_persetujuan_ketua': log_persetujuan_ketua,
        'realisasi_obj': realisasi_obj,
        'step_diajukan_selesai': step_diajukan_selesai,
        'step_ketua_selesai': step_ketua_selesai,
        'step_realisasi_selesai': step_realisasi_selesai,
        'kode_pending_jadwal': 'PND-07',
        'catatan_jadwal': CATATAN_AWAL_ANGSURAN_SEMENTARA,
    }


def ambil_ringkasan_persetujuan_kas() -> dict:
    """
    Menghitung 3 kartu statistik halaman Persetujuan Kas (Ketua & Bendahara):
    Pengajuan Kas, Menunggu Persetujuan, dan Disetujui.
    """
    qs_all = Pembiayaan.objects.all()
    total_pengajuan_count = qs_all.count()
    total_pengajuan_nominal = (
        qs_all.aggregate(total=Sum('harga_pokok'))['total'] or Decimal('0.00')
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    qs_menunggu = qs_all.filter(
        status__in=[
            StatusPembiayaanChoices.MENUNGGU_VERIFIKASI,
            StatusPembiayaanChoices.MENUNGGU_PERSETUJUAN_KETUA,
        ]
    )
    menunggu_count = qs_menunggu.count()
    menunggu_nominal = (
        qs_menunggu.aggregate(total=Sum('harga_pokok'))['total'] or Decimal('0.00')
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    qs_disetujui = qs_all.filter(
        status__in=[
            StatusPembiayaanChoices.DISETUJUI_KETUA,
            StatusPembiayaanChoices.AKTIF,
            StatusPembiayaanChoices.LUNAS,
        ]
    )
    disetujui_count = qs_disetujui.count()
    disetujui_nominal = (
        qs_disetujui.aggregate(total=Sum('harga_pokok'))['total'] or Decimal('0.00')
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    return {
        'total_pengajuan_count': total_pengajuan_count,
        'total_pengajuan_nominal': total_pengajuan_nominal,
        'menunggu_count': menunggu_count,
        'menunggu_nominal': menunggu_nominal,
        'disetujui_count': disetujui_count,
        'disetujui_nominal': disetujui_nominal,
    }


def ambil_daftar_persetujuan_kas(
    *,
    q: str = '',
    status_filter: str = '',
) -> list[Pembiayaan]:
    """
    Mengambil daftar pengajuan kas terurut berdasarkan prioritas aksi Ketua:
    MENUNGGU_PERSETUJUAN_KETUA -> MENUNGGU_VERIFIKASI -> DISETUJUI_KETUA -> AKTIF -> LUNAS -> DITOLAK.
    """
    qs = (
        Pembiayaan.objects.select_related('anggota', 'jenis_akad')
        .prefetch_related('agunan_list', 'persetujuan_list__pejabat')
        .all()
    )
    kata = (q or '').strip()
    status_norm = (status_filter or '').strip().upper()
    if kata:
        qs = qs.filter(
            Q(no_pembiayaan__icontains=kata)
            | Q(anggota__nama__icontains=kata)
            | Q(anggota__no_anggota__icontains=kata)
            | Q(tujuan_pembiayaan__icontains=kata)
        )
    if status_norm in StatusPembiayaanChoices.values:
        qs = qs.filter(status=status_norm)

    daftar_semua = list(qs.order_by('-tanggal_pengajuan', 'no_antrean', '-id'))
    daftar_semua.sort(
        key=lambda x: (PRIORITAS_STATUS_PERSETUJUAN_KAS.get(x.status, 9), x.no_antrean, -x.id)
    )
    return daftar_semua


def verifikasi_bendahara(
    pembiayaan_id: int,
    bendahara: Pengguna,
    keputusan: str = KeputusanOtorisasiChoices.DISETUJUI,
    catatan: str = '',
    ip_address: str = '127.0.0.1',
) -> PersetujuanPembiayaan:
    """
    Memproses verifikasi administrasi tahap 1 oleh Bendahara (Level 1) sebelum diteruskan
    ke antrean Persetujuan Kas Ketua (Level 2 — Two-Man Rule).
    """
    if bendahara.peran != PeranPenggunaChoices.BENDAHARA:
        raise ValidationError(
            'Verifikasi administrasi tahap pertama hanya dapat dilakukan oleh Bendahara.'
        )

    keputusan_norm = (keputusan or KeputusanOtorisasiChoices.DISETUJUI).strip().upper()
    if keputusan_norm not in KeputusanOtorisasiChoices.values:
        raise ValidationError(
            {'keputusan': ['Keputusan verifikasi harus berupa DISETUJUI atau DITOLAK.']}
        )

    catatan_bersih = (catatan or '').strip() or (
        'Berkas pengajuan & kelayakan diverifikasi Bendahara, diteruskan ke Ketua.'
        if keputusan_norm == KeputusanOtorisasiChoices.DISETUJUI
        else 'Pengajuan pembiayaan ditolak pada tahap verifikasi Bendahara.'
    )

    with transaction.atomic():
        try:
            pembiayaan = (
                Pembiayaan.objects.select_for_update()
                .select_related('anggota')
                .get(pk=pembiayaan_id)
            )
        except Pembiayaan.DoesNotExist as exc:
            raise Http404('Data pembiayaan tidak ditemukan.') from exc

        if pembiayaan.status != StatusPembiayaanChoices.MENUNGGU_VERIFIKASI:
            raise ValidationError(
                f'Pembiayaan {pembiayaan.no_pembiayaan} sudah berstatus '
                f'{pembiayaan.get_status_display()} dan tidak dapat diverifikasi ulang.'
            )

        persetujuan = PersetujuanPembiayaan.simpanKeputusanOtorisasi(
            pembiayaan_id=pembiayaan.id,
            pejabat_id=bendahara.id,
            keputusan=keputusan_norm,
            catatan=catatan_bersih[:255],
            level_persetujuan=1,
        )
        status_baru = (
            StatusPembiayaanChoices.MENUNGGU_PERSETUJUAN_KETUA
            if keputusan_norm == KeputusanOtorisasiChoices.DISETUJUI
            else StatusPembiayaanChoices.DITOLAK
        )
        Pembiayaan.perbaruiStatusPembiayaan(pembiayaan.id, status_baru)

        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='VERIFIKASI_PEMBIAYAAN_BENDAHARA',
            nama_tabel='persetujuan_pembiayaan',
            record_id=persetujuan.id,
            detail=(
                f"Verifikasi Level 1 Bendahara untuk {pembiayaan.no_pembiayaan} "
                f"({pembiayaan.anggota.nama}): {keputusan_norm} -> Status: {status_baru}."
            ),
            ip_address=ip_address,
        )
        return persetujuan


def setujui_pengeluaran_kas(
    pembiayaan_id: int,
    pejabat: Pengguna,
    keputusan: str,
    catatan: str = '',
    ip_address: str = '127.0.0.1',
) -> PersetujuanPembiayaan:
    """
    Memproses otorisasi pengeluaran kas pembiayaan oleh Ketua Koperasi
    (SQ-05 — UC-06/UC-09, FR-FIN-05, BR-04 Two-Man Rule).
    Status diperiksa di dalam transaction.atomic() + select_for_update() untuk menolak aksi ganda.
    """
    if pejabat.peran != PeranPenggunaChoices.KETUA:
        raise ValidationError(
            'Otorisasi pengeluaran kas (Two-Man Rule) hanya dapat dieksekusi oleh Ketua Koperasi.'
        )

    keputusan_norm = (keputusan or '').strip().upper()
    if keputusan_norm not in KeputusanOtorisasiChoices.values:
        raise ValidationError(
            {'keputusan': ['Keputusan otorisasi Ketua harus berupa DISETUJUI atau DITOLAK.']}
        )

    catatan_bersih = (catatan or '').strip() or (
        'Pengeluaran kas pembiayaan disetujui oleh Ketua Koperasi (Two-Man Rule).'
        if keputusan_norm == KeputusanOtorisasiChoices.DISETUJUI
        else 'Pengajuan pengeluaran kas pembiayaan ditolak oleh Ketua Koperasi.'
    )

    with transaction.atomic():
        try:
            pembiayaan = (
                Pembiayaan.objects.select_for_update()
                .select_related('anggota')
                .get(pk=pembiayaan_id)
            )
        except Pembiayaan.DoesNotExist as exc:
            raise Http404('Data pembiayaan tidak ditemukan.') from exc

        if pembiayaan.status not in (
            StatusPembiayaanChoices.MENUNGGU_VERIFIKASI,
            StatusPembiayaanChoices.MENUNGGU_PERSETUJUAN_KETUA,
        ):
            raise ValidationError(
                f'Pembiayaan {pembiayaan.no_pembiayaan} sudah berstatus '
                f'{pembiayaan.get_status_display()} dan tidak dapat diproses ulang.'
            )

        persetujuan = PersetujuanPembiayaan.simpanKeputusanOtorisasi(
            pembiayaan_id=pembiayaan.id,
            pejabat_id=pejabat.id,
            keputusan=keputusan_norm,
            catatan=catatan_bersih[:255],
            level_persetujuan=2,
        )
        status_baru = (
            StatusPembiayaanChoices.DISETUJUI_KETUA
            if keputusan_norm == KeputusanOtorisasiChoices.DISETUJUI
            else StatusPembiayaanChoices.DITOLAK
        )
        Pembiayaan.perbaruiStatusPembiayaan(pembiayaan.id, status_baru)

        AuditTrailLog.catatLogAudit(
            pengguna_id=pejabat.id,
            aksi='OTORISASI_KAS_KETUA',
            nama_tabel='persetujuan_pembiayaan',
            record_id=persetujuan.id,
            detail=(
                f"Otorisasi Kas Ketua (Level 2) untuk {pembiayaan.no_pembiayaan} "
                f"({pembiayaan.anggota.nama} - Rp{pembiayaan.harga_pokok:,.2f}): "
                f"{keputusan_norm}. Catatan: {catatan_bersih}"
            ),
            ip_address=ip_address,
        )
        return persetujuan


def catat_realisasi_pencairan(
    pembiayaan_id: int,
    bendahara: Pengguna,
    data_realisasi: dict,
    berkas_bukti=None,
    ip_address: str = '127.0.0.1',
    *,
    validasi_ketat: bool = False,
) -> RealisasiPencairan:
    """
    Mencatat realisasi pencairan dana off-system oleh Bendahara setelah disetujui Ketua,
    mengubah status pembiayaan menjadi AKTIF, dan otomatis membangkitkan Kartu Jadwal Angsuran
    memakai fungsi tunggal Pembiayaan.hitungRincianAngsuran (SQ-06 — UC-10, FR-FIN-06, BR-04, BR-05).
    """
    if bendahara.peran != PeranPenggunaChoices.BENDAHARA:
        raise ValidationError(
            'Pencatatan realisasi pencairan hanya dapat dilakukan oleh Bendahara.'
        )

    metode_raw = (data_realisasi.get('metode_pencairan') or '').strip().upper()
    if not metode_raw:
        metode_pencairan = MetodePencairanChoices.TRANSFER_BANK
    elif metode_raw not in MetodePencairanChoices.values:
        if validasi_ketat:
            raise ValidationError(
                {'metode_pencairan': ['Metode pencairan harus berupa TRANSFER_BANK atau TUNAI.']}
            )
        metode_pencairan = MetodePencairanChoices.TRANSFER_BANK
    else:
        metode_pencairan = metode_raw

    tgl_raw = data_realisasi.get('tanggal_realisasi')
    if tgl_raw in (None, ''):
        tgl_realisasi = ambil_tanggal_hari_ini()
    elif isinstance(tgl_raw, date):
        tgl_realisasi = tgl_raw
    elif isinstance(tgl_raw, str):
        try:
            tgl_realisasi = date.fromisoformat(tgl_raw.strip())
        except ValueError as exc:
            raise ValidationError(
                {'tanggal_realisasi': ['Format tanggal realisasi harus YYYY-MM-DD.']}
            ) from exc
    else:
        raise ValidationError({'tanggal_realisasi': ['Format tanggal realisasi tidak valid.']})

    if berkas_bukti:
        validasi_berkas_agunan(berkas_bukti, nama_field='bukti_transfer')

    with transaction.atomic():
        try:
            pembiayaan = (
                Pembiayaan.objects.select_for_update()
                .select_related('anggota')
                .get(pk=pembiayaan_id)
            )
        except Pembiayaan.DoesNotExist as exc:
            raise Http404('Data pembiayaan tidak ditemukan.') from exc

        if pembiayaan.status != StatusPembiayaanChoices.DISETUJUI_KETUA:
            raise ValidationError(
                'Pencairan hanya dapat direalisasikan untuk pembiayaan yang telah disetujui Ketua (Two-Man Rule).'
            )
        if RealisasiPencairan.objects.filter(pembiayaan=pembiayaan).exists():
            raise ValidationError(
                f'Realisasi pencairan untuk {pembiayaan.no_pembiayaan} sudah pernah dicatat.'
            )

        nomor_referensi = (data_realisasi.get('nomor_referensi_bank') or '').strip()
        if not nomor_referensi:
            nomor_referensi = f"REF-{pembiayaan.no_pembiayaan}-{ambil_tanggal_hari_ini():%Y%m%d}"

        raw_nominal_cair = data_realisasi.get('nominal_cair')
        if raw_nominal_cair not in (None, ''):
            try:
                nominal_cair = bersihkan_rupiah(raw_nominal_cair)
            except ValidationError as exc:
                pesan_list = exc.messages if hasattr(exc, 'messages') else [str(exc)]
                raise ValidationError({'nominal_cair': pesan_list}) from exc
            if nominal_cair <= Decimal('0.00'):
                raise ValidationError(
                    {'nominal_cair': ['Nominal pencairan harus lebih besar dari Rp 0.']}
                )
        else:
            nominal_cair = pembiayaan.harga_pokok

        if berkas_bukti:
            bukti_url = simpan_berkas_pembiayaan(
                berkas_bukti,
                'pencairan',
                pembiayaan.no_pembiayaan,
                validasi=True,
                nama_field='bukti_transfer',
            )
        elif data_realisasi.get('bukti_transfer_url'):
            bukti_url = str(data_realisasi['bukti_transfer_url']).strip()
        else:
            bukti_url = f"media/pencairan/bukti_{pembiayaan.no_pembiayaan.lower()}.pdf"

        realisasi = RealisasiPencairan.simpanRealisasiPencairan(
            pembiayaan_id=pembiayaan.id,
            data_realisasi={
                'bendahara_id': bendahara.id,
                'tanggal_realisasi': tgl_realisasi,
                'metode_pencairan': metode_pencairan,
                'nomor_referensi_bank': nomor_referensi[:100],
                'nominal_cair': nominal_cair,
                'bukti_transfer_url': bukti_url,
            },
        )

        Pembiayaan.perbaruiStatusPembiayaan(
            pembiayaan_id=pembiayaan.id,
            status_baru=StatusPembiayaanChoices.AKTIF,
            tanggal_cair=tgl_realisasi,
        )

        # Auto-generate Kartu Jadwal Angsuran sejumlah tenor_bulan (fungsi tunggal Tahap 8B)
        if not JadwalAngsuran.objects.filter(pembiayaan=pembiayaan).exists():
            JadwalAngsuran.generateJadwalAngsuran(
                pembiayaan_id=pembiayaan.id,
                tenor_bulan=pembiayaan.tenor_bulan,
                harga_pokok=pembiayaan.harga_pokok,
                margin_persen=pembiayaan.margin_persen,
                tanggal_mulai=tgl_realisasi,
            )

        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi='REALISASI_PENCAIRAN_PEMBIAYAAN',
            nama_tabel='realisasi_pencairan',
            record_id=realisasi.id,
            detail=(
                f"Realisasi pencairan off-system {pembiayaan.no_pembiayaan} ({pembiayaan.anggota.nama}) "
                f"sebesar Rp{realisasi.nominal_cair:,.2f} via {realisasi.get_metode_pencairan_display()} "
                f"(Ref: {realisasi.nomor_referensi_bank}). Kartu angsuran {pembiayaan.tenor_bulan} bulan diterbitkan."
            ),
            ip_address=ip_address,
        )
        return realisasi


def ambil_berkas_realisasi(pengguna: Pengguna, pembiayaan_id: int) -> tuple[Path, str]:
    """
    Mengambil path absolut berkas bukti transfer realisasi secara terotorisasi:
    - Bendahara dan Ketua dapat mengakses seluruh bukti realisasi.
    - Anggota hanya dapat mengakses bukti realisasi milik pembiayaannya sendiri.
    """
    try:
        realisasi = RealisasiPencairan.objects.select_related('pembiayaan__anggota').get(
            pembiayaan_id=pembiayaan_id
        )
    except RealisasiPencairan.DoesNotExist as exc:
        raise Http404('Data realisasi pencairan tidak ditemukan.') from exc

    if pengguna.peran == PeranPenggunaChoices.ANGGOTA:
        anggota_login = getattr(pengguna, 'profil_anggota', None)
        if not anggota_login or realisasi.pembiayaan.anggota_id != anggota_login.id:
            raise PermissionDenied(
                'Akses ditolak: Anda hanya dapat mengakses bukti pencairan milik Anda sendiri.'
            )

    berkas_url = (realisasi.bukti_transfer_url or '').strip()
    if not berkas_url:
        raise Http404('Berkas bukti pencairan belum tersedia.')

    rel = berkas_url[6:] if berkas_url.startswith('media/') else berkas_url.lstrip('/')
    media_root = Path(settings.MEDIA_ROOT).resolve()
    target_path = (media_root / rel).resolve()
    try:
        target_path.relative_to(media_root)
    except ValueError as exc:
        raise Http404('Lokasi berkas bukti pencairan tidak valid.') from exc

    if not target_path.is_file():
        raise Http404('Berkas fisik bukti pencairan tidak ditemukan di server.')

    return target_path, target_path.name


def buat_excel_daftar_pembiayaan(
    *,
    q: str = '',
    akad: str = '',
    status_filter: str = '',
) -> tuple[BytesIO, str]:
    """
    Membangkitkan berkas Excel (.xlsx) rekapitulasi daftar pembiayaan syariah
    dengan nilai numerik presisi Decimal (tanpa float()).
    """
    qs = ambil_queryset_pembiayaan(q=q, akad=akad, status_filter=status_filter)

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Daftar Pembiayaan'

    header_font = Font(bold=True, color='FFFFFF')
    header_fill = PatternFill(start_color='14452F', end_color='14452F', fill_type='solid')
    thin_border = Border(
        left=Side(style='thin', color='CBD5E1'),
        right=Side(style='thin', color='CBD5E1'),
        top=Side(style='thin', color='CBD5E1'),
        bottom=Side(style='thin', color='CBD5E1'),
    )

    hari_ini = ambil_tanggal_hari_ini()
    ws.append(['REKAPITULASI DAFTAR PEMBIAYAAN SYARIAH — SI-KKPRIS SMKN 1 KOTA SOLOK'])
    ws['A1'].font = Font(bold=True, size=12)
    ws.append([f'Tanggal Unduh: {hari_ini:%d/%m/%Y}'])
    ws.append([])

    headers = [
        'No',
        'No. Pembiayaan',
        'Antrean',
        'Tanggal Pengajuan',
        'No. Anggota',
        'Nama Anggota',
        'Akad Syariah',
        'Harga Pokok (Rp)',
        'Total Margin/Ujrah (Rp)',
        'Total Kewajiban (Rp)',
        'Tenor (Bln)',
        'Angsuran/Bulan (Rp)',
        'Status',
        'Tujuan Pembiayaan',
    ]
    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=4, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center', vertical='center')

    for idx, pmb in enumerate(qs, start=1):
        row_data = [
            idx,
            pmb.no_pembiayaan,
            pmb.no_antrean,
            pmb.tanggal_pengajuan.strftime('%d/%m/%Y'),
            pmb.anggota.no_anggota,
            pmb.anggota.nama,
            pmb.jenis_akad.get_nama_display(),
            pmb.harga_pokok,
            pmb.total_margin,
            pmb.total_kewajiban,
            pmb.tenor_bulan,
            pmb.angsuran_bulanan,
            pmb.get_status_display(),
            pmb.tujuan_pembiayaan,
        ]
        ws.append(row_data)
        curr_row = 4 + idx
        for col_idx in range(1, len(headers) + 1):
            c = ws.cell(row=curr_row, column=col_idx)
            c.border = thin_border
            if col_idx in (8, 9, 10, 12):
                c.number_format = '#,##0.00'

    for col in ws.columns:
        max_len = max(len(str(cell.value or '')) for cell in col)
        ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 12), 40)

    output = BytesIO()
    wb.save(output)
    output.seek(0)
    filename = f"Daftar_Pembiayaan_SI-KKPRIS_{hari_ini:%Y%m%d}.xlsx"
    return output, filename
