"""
Service Pengelolaan Transaksi Multi-Simpanan Anggota SI-KKPRIS (Tahap 11).
Menjadi sumber tunggal logika bisnis untuk controller MVT lama (SimpananController)
dan REST API v1 (/api/v1/simpanan/).

Aturan bisnis & konsistensi (AGENTS.md 4.E, 4.F, 4.G):
- 5 skema simpanan: Pokok (SPK), Wajib (SWJ), Khusus (SKH) terkunci (dapat_ditarik=0);
  Hari Raya (SHR) dan Berencana (SBR) sukarela (dapat_ditarik=1).
- Input nominal rupiah diparse lewat koperasi.utils.bersihkan_rupiah (tanpa float()).
- Operasi tulis dibungkus transaction.atomic() + select_for_update() pada baris Anggota
  agar saldo berantai konsisten dan pengiriman ganda (idempotency_key) ditolak.
"""

from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from django.core.cache import cache
from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.db.models import Q, QuerySet, Sum
from django.http import Http404
from django.utils import timezone
from koperasi.models import (
    Anggota,
    AuditTrailLog,
    JenisSimpanan,
    JenisTransaksiSimpananChoices,
    MetodeBayarChoices,
    Pengguna,
    PeranPenggunaChoices,
    StatusAnggotaChoices,
    TransaksiSimpanan,
)
from koperasi.utils import bersihkan_rupiah

URUTAN_KODE_SIMPANAN = ('SPK', 'SWJ', 'SKH', 'SHR', 'SBR')
IDEMPOTENCY_CACHE_PREFIX = 'simpanan_idem'
IDEMPOTENCY_TTL_SECONDS = 300


def _quantize_uang(nilai: Decimal) -> Decimal:
    return nilai.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def hitung_saldo_sebelum(ts: TransaksiSimpanan) -> Decimal:
    """
    Menghitung Saldo Sebelum transaksi secara eksak berpresisi Decimal(15,2):
    - Jika SETOR: Saldo Sebelum = Saldo Sesudah - Nominal
    - Jika TARIK: Saldo Sebelum = Saldo Sesudah + Nominal
    """
    if ts.jenis_transaksi == JenisTransaksiSimpananChoices.SETOR:
        return _quantize_uang(ts.saldo_sesudah - ts.nominal)
    return _quantize_uang(ts.saldo_sesudah + ts.nominal)


def generate_no_kuitansi_simpanan(kode_jenis: str = 'SMP') -> str:
    """
    Membangkitkan nomor kuitansi transaksi simpanan unik dengan format:
    KUI-{KODE}-YYYYMMDD-NNN (contoh: KUI-SHR-20261116-001).
    """
    tgl_str = timezone.now().strftime('%Y%m%d')
    prefix = f"KUI-{kode_jenis.upper()}-{tgl_str}-"
    urutan = TransaksiSimpanan.objects.filter(no_kuitansi__startswith=prefix).count() + 1
    kandidat = f"{prefix}{urutan:03d}"
    while TransaksiSimpanan.objects.filter(no_kuitansi=kandidat).exists():
        urutan += 1
        kandidat = f"{prefix}{urutan:03d}"
    return kandidat


def _ambil_daftar_jenis_simpanan_terurut() -> list[dict]:
    peta_jenis = {js.kode: js for js in JenisSimpanan.objects.all()}
    hasil: list[dict] = []
    terproses: set[str] = set()

    for kode in URUTAN_KODE_SIMPANAN:
        js = peta_jenis.get(kode)
        if js:
            hasil.append({
                'id': js.id,
                'kode': js.kode,
                'nama': js.nama,
                'nama_singkat': js.nama.replace('Simpanan ', ''),
                'nominal_default': js.nominal_default,
                'dapat_ditarik': bool(js.dapat_ditarik),
                'is_wajib': bool(js.is_wajib),
                'is_periodik': bool(js.is_periodik),
            })
            terproses.add(kode)

    for js in JenisSimpanan.objects.exclude(kode__in=terproses).order_by('id'):
        hasil.append({
            'id': js.id,
            'kode': js.kode,
            'nama': js.nama,
            'nama_singkat': js.nama.replace('Simpanan ', ''),
            'nominal_default': js.nominal_default,
            'dapat_ditarik': bool(js.dapat_ditarik),
            'is_wajib': bool(js.is_wajib),
            'is_periodik': bool(js.is_periodik),
        })
    return hasil


def lihat_saldo_dan_status(anggota_id: int) -> dict:
    """
    Mengambil rincian saldo berjalan 5 skema simpanan milik seorang anggota
    beserta ringkasan simpanan terkunci vs sukarela (SQ-02 — UC-02, FR-SMP-01).
    """
    peta_jenis = {js.kode: js for js in JenisSimpanan.objects.all()}

    rincian_saldo = []
    total_terkunci = Decimal('0.00')
    total_sukarela = Decimal('0.00')

    for kode in URUTAN_KODE_SIMPANAN:
        js = peta_jenis.get(kode)
        if not js:
            continue
        saldo = TransaksiSimpanan.hitungSaldoBerjalan(anggota_id, js.id)
        if js.dapat_ditarik:
            total_sukarela += saldo
        else:
            total_terkunci += saldo

        rincian_saldo.append({
            'id': js.id,
            'kode': js.kode,
            'nama': js.nama,
            'nama_singkat': js.nama.replace('Simpanan ', ''),
            'nominal_default': js.nominal_default,
            'dapat_ditarik': bool(js.dapat_ditarik),
            'is_wajib': bool(js.is_wajib),
            'is_periodik': bool(js.is_periodik),
            'saldo': saldo,
        })

    total_terkunci = _quantize_uang(total_terkunci)
    total_sukarela = _quantize_uang(total_sukarela)
    total_keseluruhan = _quantize_uang(total_terkunci + total_sukarela)

    return {
        'rincian_saldo': rincian_saldo,
        'total_terkunci': total_terkunci,
        'total_sukarela': total_sukarela,
        'total_keseluruhan': total_keseluruhan,
    }


def _hitung_saldo_total_kode(kode_js: str) -> Decimal:
    agg = TransaksiSimpanan.objects.filter(jenis_simpanan__kode=kode_js).aggregate(
        setor=Sum('nominal', filter=Q(jenis_transaksi=JenisTransaksiSimpananChoices.SETOR)),
        tarik=Sum('nominal', filter=Q(jenis_transaksi=JenisTransaksiSimpananChoices.TARIK)),
    )
    return _quantize_uang((agg['setor'] or Decimal('0.00')) - (agg['tarik'] or Decimal('0.00')))


def ambil_ringkasan_simpanan() -> dict:
    """
    Menghimpun 4 kartu statistik utama + rincian 5 skema simpanan seluruh anggota,
    daftar jenis simpanan, dan daftar anggota aktif untuk form Transaksi Baru.
    """
    agg_all = TransaksiSimpanan.objects.aggregate(
        setor=Sum('nominal', filter=Q(jenis_transaksi=JenisTransaksiSimpananChoices.SETOR)),
        tarik=Sum('nominal', filter=Q(jenis_transaksi=JenisTransaksiSimpananChoices.TARIK)),
    )
    total_simpanan = _quantize_uang(
        (agg_all['setor'] or Decimal('0.00')) - (agg_all['tarik'] or Decimal('0.00'))
    )
    saldo_pokok = _hitung_saldo_total_kode('SPK')
    saldo_wajib = _hitung_saldo_total_kode('SWJ')
    saldo_khusus = _hitung_saldo_total_kode('SKH')
    saldo_hari_raya = _hitung_saldo_total_kode('SHR')
    saldo_berencana = _hitung_saldo_total_kode('SBR')

    daftar_anggota_aktif = [
        {
            'id': ag.id,
            'no_anggota': ag.no_anggota,
            'nama': ag.nama,
            'status': ag.status,
            'status_label': ag.get_status_display(),
        }
        for ag in Anggota.objects.exclude(
            status=StatusAnggotaChoices.NON_AKTIF_KELUAR
        ).order_by('no_anggota')
    ]

    return {
        'total_simpanan': total_simpanan,
        'saldo_pokok': saldo_pokok,
        'saldo_wajib': saldo_wajib,
        'saldo_khusus': saldo_khusus,
        'saldo_hari_raya': saldo_hari_raya,
        'saldo_berencana': saldo_berencana,
        'daftar_jenis_simpanan': _ambil_daftar_jenis_simpanan_terurut(),
        'daftar_anggota_aktif': daftar_anggota_aktif,
    }


def ambil_queryset_transaksi_simpanan(
    q: str = '',
    filter_jenis_simpanan: str = '',
    filter_jenis_transaksi: str = '',
    anggota_id: int | None = None,
) -> QuerySet[TransaksiSimpanan]:
    """Menyusun queryset riwayat mutasi simpanan dengan filter pencarian, jenis, dan anggota."""
    q_bersih = (q or '').strip()
    jenis_bersih = (filter_jenis_simpanan or '').strip().upper()
    transaksi_bersih = (filter_jenis_transaksi or '').strip().upper()

    qs = TransaksiSimpanan.objects.select_related(
        'anggota', 'jenis_simpanan', 'bendahara'
    ).all().order_by('-tanggal_transaksi', '-id')

    if anggota_id is not None:
        qs = qs.filter(anggota_id=anggota_id)

    if q_bersih:
        qs = qs.filter(
            Q(anggota__nama__icontains=q_bersih)
            | Q(anggota__no_anggota__icontains=q_bersih)
            | Q(no_kuitansi__icontains=q_bersih)
            | Q(keterangan__icontains=q_bersih)
        )

    if jenis_bersih:
        qs = qs.filter(jenis_simpanan__kode=jenis_bersih)

    if transaksi_bersih in JenisTransaksiSimpananChoices.values:
        qs = qs.filter(jenis_transaksi=transaksi_bersih)

    return qs


def ambil_saldo_anggota_untuk_pengurus(anggota_id: int) -> dict:
    """Mengambil saldo 5 skema simpanan satu anggota untuk Bendahara/Ketua."""
    try:
        anggota = Anggota.objects.get(pk=anggota_id)
    except Anggota.DoesNotExist as exc:
        raise Http404('Data anggota tidak ditemukan.') from exc

    data_saldo = lihat_saldo_dan_status(anggota.id)
    return {
        'anggota_id': anggota.id,
        'anggota_no': anggota.no_anggota,
        'anggota_nama': anggota.nama,
        'anggota_status': anggota.status,
        'anggota_status_label': anggota.get_status_display(),
        **data_saldo,
    }


def ambil_ringkasan_simpanan_saya(pengguna: Pengguna) -> dict:
    """Mengambil ringkasan 5 skema simpanan milik Anggota yang sedang login."""
    anggota = getattr(pengguna, 'profil_anggota', None)
    if anggota is None:
        raise Http404('Profil keanggotaan tidak ditemukan pada akun ini.')

    data_saldo = lihat_saldo_dan_status(anggota.id)
    return {
        'anggota_id': anggota.id,
        'anggota_no': anggota.no_anggota,
        'anggota_nama': anggota.nama,
        'anggota_status': anggota.status,
        'anggota_status_label': anggota.get_status_display(),
        'daftar_jenis_simpanan': _ambil_daftar_jenis_simpanan_terurut(),
        **data_saldo,
    }


def ambil_queryset_transaksi_simpanan_saya(
    pengguna: Pengguna,
    filter_jenis_simpanan: str = '',
    filter_jenis_transaksi: str = '',
) -> QuerySet[TransaksiSimpanan]:
    """Mengambil riwayat mutasi simpanan pribadi milik Anggota yang sedang login."""
    anggota = getattr(pengguna, 'profil_anggota', None)
    if anggota is None:
        raise Http404('Profil keanggotaan tidak ditemukan pada akun ini.')

    return ambil_queryset_transaksi_simpanan(
        filter_jenis_simpanan=filter_jenis_simpanan,
        filter_jenis_transaksi=filter_jenis_transaksi,
        anggota_id=anggota.id,
    )


def ambil_detail_transaksi_simpanan(pengguna: Pengguna, transaksi_id: int) -> TransaksiSimpanan:
    """
    Mengambil detail satu transaksi simpanan dengan otorisasi peran:
    - Bendahara dan Ketua dapat melihat seluruh transaksi.
    - Anggota hanya dapat melihat transaksi miliknya sendiri.
    """
    try:
        mutasi = TransaksiSimpanan.objects.select_related(
            'anggota', 'jenis_simpanan', 'bendahara'
        ).get(pk=transaksi_id)
    except TransaksiSimpanan.DoesNotExist as exc:
        raise Http404('Data transaksi simpanan tidak ditemukan.') from exc

    if pengguna.peran == PeranPenggunaChoices.ANGGOTA:
        anggota_login = getattr(pengguna, 'profil_anggota', None)
        if not anggota_login or mutasi.anggota_id != anggota_login.id:
            raise PermissionDenied(
                'Akses ditolak: Anda hanya dapat melihat transaksi simpanan milik Anda sendiri.'
            )

    return mutasi


def catat_setor_tarik_simpanan(
    bendahara: Pengguna,
    data_input: dict,
    ip_address: str = '127.0.0.1',
    idempotency_key: str | None = None,
) -> TransaksiSimpanan:
    """
    Memvalidasi dan mencatat transaksi setoran (SETOR) atau penarikan (TARIK) simpanan
    (SQ-09 — UC-10, FR-SMP-02, BR-08).
    Seluruh perhitungan saldo berjalan & pemeriksaan kunci idempotensi dijalankan di dalam
    transaction.atomic() + Anggota.objects.select_for_update().
    """
    anggota_id_raw = data_input.get('anggota_id')
    jenis_simpanan_id_raw = data_input.get('jenis_simpanan_id')
    jenis_transaksi = (data_input.get('jenis_transaksi') or '').strip().upper()
    metode_bayar = (data_input.get('metode_bayar') or MetodeBayarChoices.TUNAI).strip().upper()
    keterangan = (data_input.get('keterangan') or '').strip()

    if not anggota_id_raw or not jenis_simpanan_id_raw:
        raise ValidationError('Anggota dan Jenis Simpanan wajib dipilih.')

    try:
        anggota_id = int(anggota_id_raw)
    except (TypeError, ValueError) as exc:
        raise ValidationError({'anggota_id': ['ID anggota tidak valid.']}) from exc

    try:
        jenis_simpanan_id = int(jenis_simpanan_id_raw)
    except (TypeError, ValueError) as exc:
        raise ValidationError({'jenis_simpanan_id': ['ID jenis simpanan tidak valid.']}) from exc

    if jenis_transaksi not in JenisTransaksiSimpananChoices.values:
        raise ValidationError({'jenis_transaksi': ['Jenis transaksi harus berupa SETOR atau TARIK.']})

    if metode_bayar not in MetodeBayarChoices.values:
        metode_bayar = MetodeBayarChoices.TUNAI

    try:
        nominal = bersihkan_rupiah(data_input.get('nominal'), default='0.00')
    except ValidationError as exc:
        pesan_list = exc.messages if hasattr(exc, 'messages') else [str(exc)]
        raise ValidationError({'nominal': pesan_list}) from exc

    if nominal <= Decimal('0.00'):
        raise ValidationError({'nominal': ['Jumlah nominal transaksi harus lebih besar dari Rp 0.']})

    try:
        jenis_simpanan = JenisSimpanan.objects.get(pk=jenis_simpanan_id)
    except JenisSimpanan.DoesNotExist as exc:
        raise ValidationError({'jenis_simpanan_id': ['Jenis simpanan yang dipilih tidak ditemukan.']}) from exc

    kunci_idem = (idempotency_key or data_input.get('idempotency_key') or '').strip()
    if len(kunci_idem) > 64:
        raise ValidationError({'idempotency_key': ['Kunci permintaan maksimal 64 karakter.']})
    cache_key = f"{IDEMPOTENCY_CACHE_PREFIX}:{bendahara.id}:{kunci_idem}" if kunci_idem else None

    with transaction.atomic():
        try:
            anggota = Anggota.objects.select_for_update().get(pk=anggota_id)
        except Anggota.DoesNotExist as exc:
            raise ValidationError({'anggota_id': ['Anggota yang dipilih tidak ditemukan.']}) from exc

        if cache_key and cache.get(cache_key) is not None:
            raise ValidationError(
                'Permintaan transaksi ini sudah diproses sebelumnya (pengiriman ganda ditolak).'
            )

        if anggota.status == StatusAnggotaChoices.NON_AKTIF_KELUAR:
            raise ValidationError({
                'anggota_id': [
                    f"Anggota {anggota.nama} ({anggota.no_anggota}) sudah berstatus Non-Aktif Keluar dan tidak dapat bertransaksi."
                ]
            })

        if jenis_transaksi == JenisTransaksiSimpananChoices.TARIK:
            if not jenis_simpanan.dapat_ditarik:
                raise ValidationError({
                    'jenis_transaksi': [
                        'Simpanan Pokok, Wajib, dan Khusus bersifat terkunci dan hanya dapat dicairkan saat pengunduran diri.'
                    ]
                })
            saldo_sekarang = TransaksiSimpanan.hitungSaldoBerjalan(anggota.id, jenis_simpanan.id)
            if nominal > saldo_sekarang:
                raise ValidationError({
                    'nominal': ['Nominal penarikan melebihi saldo simpanan yang tersedia.']
                })

        no_kuitansi = (
            (data_input.get('no_kuitansi') or '').strip()
            or generate_no_kuitansi_simpanan(jenis_simpanan.kode)
        )

        if not keterangan:
            aksi_label = 'Setoran' if jenis_transaksi == JenisTransaksiSimpananChoices.SETOR else 'Penarikan'
            keterangan = f"{aksi_label} {jenis_simpanan.nama} ({anggota.no_anggota})"

        mutasi = TransaksiSimpanan.simpanMutasiSimpanan({
            'anggota_id': anggota.id,
            'jenis_simpanan_id': jenis_simpanan.id,
            'bendahara_id': bendahara.id,
            'no_kuitansi': no_kuitansi,
            'jenis_transaksi': jenis_transaksi,
            'metode_bayar': metode_bayar,
            'nominal': nominal,
            'keterangan': keterangan,
        })

        saldo_sebelum = hitung_saldo_sebelum(mutasi)
        aksi_audit = (
            'SETOR_SIMPANAN'
            if jenis_transaksi == JenisTransaksiSimpananChoices.SETOR
            else 'TARIK_SIMPANAN'
        )
        AuditTrailLog.catatLogAudit(
            pengguna_id=bendahara.id,
            aksi=aksi_audit,
            nama_tabel='transaksi_simpanan',
            record_id=mutasi.id,
            detail=(
                f"{aksi_audit} [{mutasi.no_kuitansi}] {anggota.no_anggota} ({anggota.nama}) — "
                f"{jenis_simpanan.nama}: Rp{mutasi.nominal:,.2f} "
                f"(Saldo: Rp{saldo_sebelum:,.2f} -> Rp{mutasi.saldo_sesudah:,.2f})."
            ),
            ip_address=ip_address,
        )

        if cache_key:
            cache.set(cache_key, mutasi.id, timeout=IDEMPOTENCY_TTL_SECONDS)

        return mutasi


def buat_excel_simpanan(
    q: str = '',
    filter_jenis_simpanan: str = '',
    filter_jenis_transaksi: str = '',
) -> tuple[BytesIO, str]:
    """
    Menghasilkan berkas Microsoft Excel (.xlsx) rekapitulasi mutasi simpanan
    berpresisi Decimal (tanpa float()).
    """
    qs = ambil_queryset_transaksi_simpanan(
        q=q,
        filter_jenis_simpanan=filter_jenis_simpanan,
        filter_jenis_transaksi=filter_jenis_transaksi,
    )

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Mutasi Simpanan'

    header_font = Font(bold=True, color='FFFFFF')
    header_fill = PatternFill(start_color='14452F', end_color='14452F', fill_type='solid')
    thin_border = Border(
        left=Side(style='thin', color='CBD5E1'),
        right=Side(style='thin', color='CBD5E1'),
        top=Side(style='thin', color='CBD5E1'),
        bottom=Side(style='thin', color='CBD5E1'),
    )

    ws.append(['REKAPITULASI TRANSAKSI SIMPANAN ANGGOTA — SI-KKPRIS SMKN 1 KOTA SOLOK'])
    ws['A1'].font = Font(bold=True, size=12)
    ws.append([f'Tanggal Unduh: {date.today():%d/%m/%Y}'])
    ws.append([])

    headers = [
        'No',
        'No. Kuitansi',
        'Tanggal',
        'No. Anggota',
        'Nama Anggota',
        'Jenis Simpanan',
        'Transaksi',
        'Metode Bayar',
        'Jumlah (Rp)',
        'Saldo Sebelum (Rp)',
        'Saldo Sesudah (Rp)',
        'Keterangan',
    ]
    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=4, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center', vertical='center')

    for idx, ts in enumerate(qs, start=1):
        saldo_sblm = hitung_saldo_sebelum(ts)
        row_data = [
            idx,
            ts.no_kuitansi,
            ts.tanggal_transaksi.strftime('%d/%m/%Y %H:%M'),
            ts.anggota.no_anggota,
            ts.anggota.nama,
            ts.jenis_simpanan.nama,
            ts.get_jenis_transaksi_display(),
            ts.get_metode_bayar_display(),
            ts.nominal,
            saldo_sblm,
            ts.saldo_sesudah,
            ts.keterangan or '-',
        ]
        ws.append(row_data)
        curr_row = 4 + idx
        for col_idx in range(1, len(headers) + 1):
            c = ws.cell(row=curr_row, column=col_idx)
            c.border = thin_border
            if col_idx in (9, 10, 11):
                c.number_format = '#,##0.00'

    for col in ws.columns:
        max_len = max(len(str(cell.value or '')) for cell in col)
        ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 12), 38)

    output = BytesIO()
    wb.save(output)
    output.seek(0)

    filename = f"Mutasi_Simpanan_SI-KKPRIS_{date.today():%Y%m%d}.xlsx"
    return output, filename
