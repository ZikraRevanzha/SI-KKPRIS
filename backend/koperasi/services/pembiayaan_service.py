"""
Service Modul Pembiayaan Syariah SI-KKPRIS — Tahap 12A (Simulasi, Pengajuan, Agunan).
Menjadi sumber tunggal logika bisnis untuk controller MVT lama (PembiayaanController)
dan REST API v1 (/api/v1/pembiayaan/).

Aturan bisnis, presisi & konsistensi (AGENTS.md 4.E, 4.F, 4.G):
- Periode pengajuan tanggal 1 s.d. 20 setiap bulan (BR-01).
- Margin flat berpresisi Decimal(15,2) ROUND_HALF_UP; tenor maks. 72 bulan (BR-02).
- Margin sementara dibaca dari settings.MARGIN_PERSEN_SEMENTARA (# PENDING PND-01).
- Hawalah memakai rumus yang sama dengan akad lain (# PENDING PND-02).
- Limit pembiayaan per anggota belum divalidasi (# PENDING PND-04).
- Agunan wajib jika pokok > Rp70.000.000 (# PENDING PND-05 untuk syarat agunan lain).
- Operasi tulis pengajuan dibungkus transaction.atomic() + Anggota.objects.select_for_update().
"""

import os
from datetime import date
from decimal import Decimal
from pathlib import Path
from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import PermissionDenied, ValidationError
from django.core.files.storage import default_storage
from django.db import transaction
from django.http import Http404
from django.utils import timezone
from django.utils.text import get_valid_filename
from koperasi.models import (
    Agunan,
    Anggota,
    AuditTrailLog,
    JenisAgunanChoices,
    JenisAkad,
    NamaAkadChoices,
    Pembiayaan,
    Pengguna,
    PeranPenggunaChoices,
    StatusAnggotaChoices,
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
