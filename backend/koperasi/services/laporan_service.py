"""
Service Laporan Keuangan Triwulanan & Tahunan RAT, Kuitansi Digital PDF,
dan Jejak Audit Sistem (Audit Trail Log) SI-KKPRIS (Tahap 14A).

Menjadi sumber tunggal logika bisnis untuk controller MVT lama (LaporanBuktiController)
dan REST API v1 (/api/v1/kuitansi/, /api/v1/laporan-keuangan/, /api/v1/audit-trail/).

Aturan bisnis & konsistensi (AGENTS.md 4.E, 4.F, 4.G):
- Seluruh kalkulasi finansial memakai Decimal(15,2) dan ROUND_HALF_UP (tanpa float()).
- Ekspor Excel menulis objek Decimal langsung dengan format '#,##0.00'.
- Kuitansi PDF merender template PDF terpisah dari Tahap 8B (tanpa tombol/emoji).
- Rumus SHU, neraca, dan potongan margin tetap mempertahankan status PENDING (PND-08, PND-09).
"""

from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from xhtml2pdf import pisa
from django.core.exceptions import PermissionDenied, ValidationError
from django.db.models import Q, QuerySet, Sum
from django.http import Http404
from django.template.loader import render_to_string
from django.utils import timezone
from koperasi.models import (
    AuditTrailLog,
    JadwalAngsuran,
    JenisTransaksiSimpananChoices,
    PembayaranAngsuran,
    Pengguna,
    PeranPenggunaChoices,
    RealisasiPencairan,
    StatusBayarAngsuranChoices,
    StatusPembiayaanChoices,
    TransaksiSimpanan,
)
from koperasi.services.simpanan_service import hitung_saldo_sebelum

TAB_LAPORAN_VALID = ('SIMPANAN', 'PEMBIAYAAN', 'KAS_MASUK_KELUAR')
PERIODE_LAPORAN_VALID = ('TAHUNAN', 'TW1', 'TW2', 'TW3', 'TW4')
PILIHAN_PERIODE = [
    ('TAHUNAN', 'Tahunan (RAT — Januari s.d. Desember)'),
    ('TW1', 'Triwulan I (Januari – Maret)'),
    ('TW2', 'Triwulan II (April – Juni)'),
    ('TW3', 'Triwulan III (Juli – September)'),
    ('TW4', 'Triwulan IV (Oktober – Desember)'),
]
CATATAN_PND_09 = (
    'Format sementara (PND-09): Rumus pembagian SHU, struktur neraca, '
    'dan daftar akun RAT belum dikonfirmasi oleh mitra koperasi.'
)


def _quantize_uang(nilai: Decimal) -> Decimal:
    return nilai.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def rentang_tanggal_periode(
    kode_periode: str,
    tahun: int | str | None,
    ketat: bool = False,
) -> tuple[date, date, str, str, int]:
    """
    Menentukan tanggal mulai, tanggal selesai, label periode, kode periode ternormalisasi,
    dan tahun buku berdasarkan pilihan Triwulan (TW1..TW4) atau Tahunan (TAHUNAN).
    """
    tahun_sekarang = date.today().year
    if tahun is None or str(tahun).strip() == '':
        thn = tahun_sekarang
    else:
        raw_thn = str(tahun).strip()
        if not raw_thn.isdigit():
            if ketat:
                raise ValidationError({'tahun': ['Parameter tahun harus berupa bilangan bulat (2000–2100).']})
            thn = tahun_sekarang
        else:
            thn = int(raw_thn)
            if ketat and (thn < 2000 or thn > 2100):
                raise ValidationError({'tahun': ['Tahun buku harus berada pada rentang 2000 sampai 2100.']})

    kode = (kode_periode or 'TAHUNAN').strip().upper()
    peta = {
        'TW1': (date(thn, 1, 1), date(thn, 3, 31), f'Triwulan I (Januari – Maret {thn})'),
        'TW2': (date(thn, 4, 1), date(thn, 6, 30), f'Triwulan II (April – Juni {thn})'),
        'TW3': (date(thn, 7, 1), date(thn, 9, 30), f'Triwulan III (Juli – September {thn})'),
        'TW4': (date(thn, 10, 1), date(thn, 12, 31), f'Triwulan IV (Oktober – Desember {thn})'),
        'TAHUNAN': (date(thn, 1, 1), date(thn, 12, 31), f'Laporan Tahunan RAT ({thn})'),
    }
    if kode not in peta:
        if ketat:
            raise ValidationError(
                {'periode': ["Periode laporan tidak valid. Gunakan 'TAHUNAN', 'TW1', 'TW2', 'TW3', atau 'TW4'."]}
            )
        kode = 'TAHUNAN'

    tgl_mulai, tgl_selesai, label = peta[kode]
    return tgl_mulai, tgl_selesai, label, kode, thn


def kompilasi_arus_kas_dan_realisasi(
    periode_mulai: date,
    periode_selesai: date,
    tab_aktif: str = 'SIMPANAN',
    ketat: bool = False,
) -> dict:
    """
    Mengompilasi jurnal mutasi Debit (Kas Masuk), Kredit (Kas Keluar), dan Saldo Berjalan
    berdasarkan tab laporan ('SIMPANAN', 'PEMBIAYAAN', atau 'KAS_MASUK_KELUAR').
    """
    tab = (tab_aktif or 'SIMPANAN').strip().upper()
    if tab not in TAB_LAPORAN_VALID:
        if ketat:
            raise ValidationError(
                {'tab': ["Tab laporan tidak valid. Gunakan 'SIMPANAN', 'PEMBIAYAAN', atau 'KAS_MASUK_KELUAR'."]}
            )
        tab = 'SIMPANAN'

    entri_mentah = []

    # 1. Komponen Transaksi Simpanan (Setor = Debit/Kas Masuk, Tarik = Kredit/Kas Keluar)
    if tab in ('SIMPANAN', 'KAS_MASUK_KELUAR'):
        qs_smp = (
            TransaksiSimpanan.objects.select_related('anggota', 'jenis_simpanan')
            .filter(
                tanggal_transaksi__date__gte=periode_mulai,
                tanggal_transaksi__date__lte=periode_selesai,
            )
            .order_by('tanggal_transaksi', 'id')
        )
        for ts in qs_smp:
            is_setor = ts.jenis_transaksi == JenisTransaksiSimpananChoices.SETOR
            entri_mentah.append({
                'tanggal': ts.tanggal_transaksi.date(),
                'waktu_urut': ts.tanggal_transaksi,
                'no_referensi': ts.no_kuitansi,
                'tipe_kuitansi': 'SIMPANAN',
                'kategori': ts.jenis_simpanan.nama,
                'keterangan': (
                    f"{ts.get_jenis_transaksi_display()} {ts.jenis_simpanan.nama} — "
                    f"{ts.anggota.nama} ({ts.anggota.no_anggota}) [{ts.no_kuitansi}]"
                ),
                'debit': ts.nominal if is_setor else Decimal('0.00'),
                'kredit': Decimal('0.00') if is_setor else ts.nominal,
            })

    # 2. Komponen Pembiayaan & Angsuran (Angsuran Masuk = Debit, Pencairan/Realisasi = Kredit)
    if tab in ('PEMBIAYAAN', 'KAS_MASUK_KELUAR'):
        qs_cair = (
            RealisasiPencairan.objects.select_related(
                'pembiayaan', 'pembiayaan__anggota', 'pembiayaan__jenis_akad'
            )
            .filter(
                tanggal_realisasi__gte=periode_mulai,
                tanggal_realisasi__lte=periode_selesai,
            )
            .order_by('tanggal_realisasi', 'id')
        )
        for rc in qs_cair:
            pmb = rc.pembiayaan
            entri_mentah.append({
                'tanggal': rc.tanggal_realisasi,
                'waktu_urut': timezone.make_aware(
                    datetime.combine(rc.tanggal_realisasi, datetime.min.time())
                ),
                'no_referensi': pmb.no_pembiayaan,
                'tipe_kuitansi': 'REALISASI',
                'kategori': f"Pencairan {pmb.jenis_akad.get_nama_display()}",
                'keterangan': (
                    f"Realisasi Pencairan {pmb.jenis_akad.get_nama_display()} ({pmb.no_pembiayaan}) — "
                    f"{pmb.anggota.nama} (Ref: {rc.nomor_referensi_bank})"
                ),
                'debit': Decimal('0.00'),
                'kredit': rc.nominal_cair,
            })

        qs_ang = (
            PembayaranAngsuran.objects.select_related(
                'jadwal_angsuran',
                'jadwal_angsuran__pembiayaan',
                'jadwal_angsuran__pembiayaan__anggota',
                'jadwal_angsuran__pembiayaan__jenis_akad',
            )
            .filter(
                tanggal_bayar__date__gte=periode_mulai,
                tanggal_bayar__date__lte=periode_selesai,
            )
            .order_by('tanggal_bayar', 'id')
        )
        for pa in qs_ang:
            jdw = pa.jadwal_angsuran
            pmb = jdw.pembiayaan
            entri_mentah.append({
                'tanggal': pa.tanggal_bayar.date(),
                'waktu_urut': pa.tanggal_bayar,
                'no_referensi': pa.no_kuitansi,
                'tipe_kuitansi': 'ANGSURAN',
                'kategori': f"Angsuran {pmb.jenis_akad.get_nama_display()}",
                'keterangan': (
                    f"Angsuran ke-{jdw.angsuran_ke} {pmb.no_pembiayaan} — "
                    f"{pmb.anggota.nama} ({pmb.anggota.no_anggota}) [{pa.no_kuitansi}]"
                ),
                'debit': pa.nominal_bayar,
                'kredit': Decimal('0.00'),
            })

    entri_mentah.sort(key=lambda x: (x['tanggal'], x['no_referensi']))

    total_debit = Decimal('0.00')
    total_kredit = Decimal('0.00')
    saldo_berjalan = Decimal('0.00')
    baris_jurnal = []

    for item in entri_mentah:
        debit = _quantize_uang(item['debit'])
        kredit = _quantize_uang(item['kredit'])
        total_debit += debit
        total_kredit += kredit
        saldo_berjalan = _quantize_uang(saldo_berjalan + debit - kredit)
        baris_jurnal.append({
            'tanggal': item['tanggal'],
            'no_referensi': item['no_referensi'],
            'tipe_kuitansi': item['tipe_kuitansi'],
            'kategori': item['kategori'],
            'keterangan': item['keterangan'],
            'debit': debit,
            'kredit': kredit,
            'saldo': saldo_berjalan,
        })

    baris_jurnal_terbaru = list(reversed(baris_jurnal))

    return {
        'tab_aktif': tab,
        'periode_mulai': periode_mulai,
        'periode_selesai': periode_selesai,
        'total_debit': _quantize_uang(total_debit),
        'total_kredit': _quantize_uang(total_kredit),
        'saldo_akhir': _quantize_uang(total_debit - total_kredit),
        'baris_jurnal': baris_jurnal_terbaru,
        'baris_jurnal_kronologis': baris_jurnal,
    }


def hitung_neraca_dan_shu(tahun_buku: int | None = None) -> dict:
    """
    Menghitung Neraca Keuangan Koperasi & Sisa Hasil Usaha (SHU) untuk Laporan Tahunan RAT (FR-RPT-02).
    """
    # PENDING PND-09: rumus SHU, format neraca, dan daftar akun belum dikonfirmasi mitra
    # (terkait TBD-05 SRS v4.0). Seluruh perhitungan di fungsi ini bersifat sementara.
    thn = int(tahun_buku or date.today().year)
    akhir_tahun = date(thn, 12, 31)

    agg_smp = TransaksiSimpanan.objects.filter(
        tanggal_transaksi__date__lte=akhir_tahun
    ).aggregate(
        setor_terkunci=Sum(
            'nominal',
            filter=Q(jenis_transaksi='SETOR', jenis_simpanan__dapat_ditarik=False),
        ),
        tarik_terkunci=Sum(
            'nominal',
            filter=Q(jenis_transaksi='TARIK', jenis_simpanan__dapat_ditarik=False),
        ),
        setor_sukarela=Sum(
            'nominal',
            filter=Q(jenis_transaksi='SETOR', jenis_simpanan__dapat_ditarik=True),
        ),
        tarik_sukarela=Sum(
            'nominal',
            filter=Q(jenis_transaksi='TARIK', jenis_simpanan__dapat_ditarik=True),
        ),
    )
    simpanan_terkunci = _quantize_uang(
        (agg_smp['setor_terkunci'] or Decimal('0.00'))
        - (agg_smp['tarik_terkunci'] or Decimal('0.00'))
    )
    simpanan_sukarela = _quantize_uang(
        (agg_smp['setor_sukarela'] or Decimal('0.00'))
        - (agg_smp['tarik_sukarela'] or Decimal('0.00'))
    )
    total_modal_simpanan = _quantize_uang(simpanan_terkunci + simpanan_sukarela)

    agg_jadwal = JadwalAngsuran.objects.filter(
        pembiayaan__status__in=[StatusPembiayaanChoices.AKTIF, StatusPembiayaanChoices.LUNAS]
    ).aggregate(
        piutang_pokok=Sum(
            'porsi_pokok',
            filter=Q(status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS),
        ),
        piutang_margin=Sum(
            'porsi_margin',
            filter=Q(status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS),
        ),
        margin_terealisasi=Sum(
            'porsi_margin',
            filter=Q(status_bayar=StatusBayarAngsuranChoices.LUNAS),
        ),
        pokok_tertagih=Sum(
            'porsi_pokok',
            filter=Q(status_bayar=StatusBayarAngsuranChoices.LUNAS),
        ),
    )
    piutang_pokok = _quantize_uang(agg_jadwal['piutang_pokok'] or Decimal('0.00'))
    piutang_margin = _quantize_uang(agg_jadwal['piutang_margin'] or Decimal('0.00'))
    pendapatan_margin_shu = _quantize_uang(agg_jadwal['margin_terealisasi'] or Decimal('0.00'))

    # PENDING PND-08: aturan potongan pelunasan dipercepat belum dikonfirmasi.
    total_muqashah = (
        PembayaranAngsuran.objects.filter(tanggal_bayar__year=thn).aggregate(
            pot=Sum('potongan_margin')
        )['pot']
        or Decimal('0.00')
    )
    shu_bersih = max(
        Decimal('0.00'),
        _quantize_uang(pendapatan_margin_shu - total_muqashah),
    )

    # PENDING PND-09: persentase alokasi SHU di bawah TIDAK bersumber dari wawancara/SRS
    # (nilai contoh). Wajib diganti dengan ketentuan AD/ART KKPRIS setelah dikonfirmasi.
    alokasi_shu = [
        {
            'komponen': 'Jasa Simpanan Anggota (Modal)',
            'persen': 40,
            'nominal': _quantize_uang(shu_bersih * Decimal('0.40')),
        },
        {
            'komponen': 'Jasa Transaksi Pembiayaan Anggota',
            'persen': 25,
            'nominal': _quantize_uang(shu_bersih * Decimal('0.25')),
        },
        {
            'komponen': 'Cadangan Modal Koperasi KKPRIS',
            'persen': 20,
            'nominal': _quantize_uang(shu_bersih * Decimal('0.20')),
        },
        {
            'komponen': 'Dana Pengurus, Pendidikan & Sosial',
            'persen': 15,
            'nominal': _quantize_uang(shu_bersih * Decimal('0.15')),
        },
    ]

    ringkasan_triwulan = []
    max_nilai_tw = Decimal('1.00')
    for idx_tw, (bln_awal, bln_akhir, label_tw) in enumerate(
        [
            (1, 3, 'Triwulan I'),
            (4, 6, 'Triwulan II'),
            (7, 9, 'Triwulan III'),
            (10, 12, 'Triwulan IV'),
        ],
        start=1,
    ):
        tgl_a = date(thn, bln_awal, 1)
        tgl_b = date(thn, bln_akhir, 31 if bln_akhir in (3, 12) else 30)
        komp = kompilasi_arus_kas_dan_realisasi(tgl_a, tgl_b, 'KAS_MASUK_KELUAR')
        if komp['total_debit'] > max_nilai_tw:
            max_nilai_tw = komp['total_debit']
        if komp['total_kredit'] > max_nilai_tw:
            max_nilai_tw = komp['total_kredit']
        ringkasan_triwulan.append({
            'kode': f'TW{idx_tw}',
            'label': label_tw,
            'debit': komp['total_debit'],
            'kredit': komp['total_kredit'],
            'saldo': komp['saldo_akhir'],
        })

    for item in ringkasan_triwulan:
        item['tinggi_debit'] = (
            max(12, int((item['debit'] / max_nilai_tw) * 100))
            if item['debit'] > Decimal('0.00')
            else 8
        )
        item['tinggi_kredit'] = (
            max(12, int((item['kredit'] / max_nilai_tw) * 100))
            if item['kredit'] > Decimal('0.00')
            else 8
        )

    return {
        'tahun_buku': thn,
        'simpanan_terkunci': simpanan_terkunci,
        'simpanan_sukarela': simpanan_sukarela,
        'total_modal_simpanan': total_modal_simpanan,
        'piutang_pokok': piutang_pokok,
        'piutang_margin': piutang_margin,
        'total_piutang_pembiayaan': _quantize_uang(piutang_pokok + piutang_margin),
        'pendapatan_margin_shu': pendapatan_margin_shu,
        'total_muqashah': _quantize_uang(total_muqashah),
        'shu_bersih': shu_bersih,
        'alokasi_shu': alokasi_shu,
        'ringkasan_triwulan': ringkasan_triwulan,
    }


def lihat_laporan_keuangan(
    jenis_laporan: str = 'SIMPANAN',
    kode_periode: str = 'TAHUNAN',
    tahun_buku: int | str | None = None,
    ketat: bool = False,
) -> dict:
    """
    Mengambil kompilasi laporan keuangan (Simpanan / Pembiayaan / Kas Masuk-Keluar)
    beserta perhitungan Neraca & SHU RAT.
    """
    tgl_mulai, tgl_selesai, label_periode, kode_norm, thn_norm = rentang_tanggal_periode(
        kode_periode=kode_periode,
        tahun=tahun_buku,
        ketat=ketat,
    )
    kompilasi = kompilasi_arus_kas_dan_realisasi(
        periode_mulai=tgl_mulai,
        periode_selesai=tgl_selesai,
        tab_aktif=jenis_laporan,
        ketat=ketat,
    )
    neraca_shu = hitung_neraca_dan_shu(tahun_buku=thn_norm)
    tahun_sekarang = date.today().year
    pilihan_tahun = sorted(
        {tahun_sekarang, tahun_sekarang - 1, tahun_sekarang - 2, thn_norm},
        reverse=True,
    )

    return {
        'tab_aktif': kompilasi['tab_aktif'],
        'kode_periode': kode_norm,
        'label_periode': label_periode,
        'tahun_buku': thn_norm,
        'pilihan_periode': [{'value': val, 'label': lbl} for val, lbl in PILIHAN_PERIODE],
        'pilihan_tahun': pilihan_tahun,
        'kompilasi': kompilasi,
        'neraca_shu': neraca_shu,
        'tanggal_cetak': date.today(),
        'pnd_09_kode': 'PND-09',
        'pnd_09_catatan': CATATAN_PND_09,
    }


def buat_dokumen_laporan(
    data_laporan: dict,
    format_file: str = 'pdf',
    ketat_format: bool = False,
) -> tuple[BytesIO, str, str]:
    """
    Merender dokumen Laporan Keuangan (Triwulanan / Tahunan RAT) ke dalam berkas
    PDF (.pdf) atau Microsoft Excel (.xlsx) tanpa float().
    """
    fmt = (format_file or 'pdf').strip().lower()
    if fmt not in ('pdf', 'xlsx'):
        if ketat_format:
            raise ValidationError({'format_file': ["Format ekspor hanya mendukung 'pdf' atau 'xlsx'."]})
        fmt = 'pdf'

    tab = data_laporan['kompilasi']['tab_aktif']
    thn = data_laporan['neraca_shu']['tahun_buku']
    kode_periode = data_laporan.get('kode_periode', 'TAHUNAN')

    if fmt == 'xlsx':
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = f"Laporan {tab[:12]}"

        header_font = Font(bold=True, color='FFFFFF')
        header_fill = PatternFill(start_color='0F766E', end_color='0F766E', fill_type='solid')
        total_fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
        thin_border = Border(
            left=Side(style='thin', color='CBD5E1'),
            right=Side(style='thin', color='CBD5E1'),
            top=Side(style='thin', color='CBD5E1'),
            bottom=Side(style='thin', color='CBD5E1'),
        )

        ws.append([f"LAPORAN KEUANGAN & RAT ({tab}) — KOPERASI SYARIAH KKPRIS SMKN 1 KOTA SOLOK"])
        ws['A1'].font = Font(bold=True, size=12)
        ws.append([
            f"Periode: {data_laporan['label_periode']} | "
            f"Total Debit: Rp {data_laporan['kompilasi']['total_debit']:,.2f} | "
            f"Total Kredit: Rp {data_laporan['kompilasi']['total_kredit']:,.2f} | "
            f"Saldo: Rp {data_laporan['kompilasi']['saldo_akhir']:,.2f}"
        ])
        ws.append([])

        headers = ['No', 'Tanggal', 'No. Referensi', 'Kategori', 'Keterangan', 'Debit (Rp)', 'Kredit (Rp)', 'Saldo (Rp)']
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=4, column=col_idx)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal='center', vertical='center')

        baris_list = data_laporan['kompilasi']['baris_jurnal_kronologis']
        for idx, b in enumerate(baris_list, start=1):
            ws.append([
                idx,
                b['tanggal'].strftime('%d/%m/%Y'),
                b['no_referensi'],
                b['kategori'],
                b['keterangan'],
                b['debit'],
                b['kredit'],
                b['saldo'],
            ])
            curr_row = 4 + idx
            for col_idx in range(1, len(headers) + 1):
                c = ws.cell(row=curr_row, column=col_idx)
                c.border = thin_border
                if col_idx in (6, 7, 8):
                    c.number_format = '#,##0.00'

        total_row = 4 + len(baris_list) + 1
        ws.append([
            '',
            '',
            '',
            '',
            'TOTAL AKUMULASI PERIODE',
            data_laporan['kompilasi']['total_debit'],
            data_laporan['kompilasi']['total_kredit'],
            data_laporan['kompilasi']['saldo_akhir'],
        ])
        for col_idx in range(1, len(headers) + 1):
            c = ws.cell(row=total_row, column=col_idx)
            c.font = Font(bold=True)
            c.fill = total_fill
            c.border = thin_border
            if col_idx in (6, 7, 8):
                c.number_format = '#,##0.00'

        # Sheet ke-2: Ringkasan Neraca & SHU RAT (row 4 kolom 2 harus tetap numerik untuk test_15)
        ws_rat = wb.create_sheet(title=f"Neraca & SHU {thn}")
        ws_rat.append([f"NERACA & SISA HASIL USAHA (SHU) RAT TAHUN BUKU {thn} — SI-KKPRIS (FORMAT SEMENTARA — PND-09)"])
        ws_rat['A1'].font = Font(bold=True, size=12)
        ws_rat.append([])
        neraca = data_laporan['neraca_shu']
        ws_rat.append(['Komponen Neraca / SHU', 'Nilai (Rp)'])
        for k_label, k_val in [
            ('Simpanan Terkunci (Pokok, Wajib, Khusus)', neraca['simpanan_terkunci']),
            ('Simpanan Sukarela (Hari Raya, Berencana)', neraca['simpanan_sukarela']),
            ('Total Modal Simpanan Anggota', neraca['total_modal_simpanan']),
            ('Piutang Pokok Pembiayaan Berjalan', neraca['piutang_pokok']),
            ('Piutang Margin Pembiayaan Berjalan', neraca['piutang_margin']),
            ('Pendapatan Margin/Ujrah Terealisasi (SHU Kotor)', neraca['pendapatan_margin_shu']),
            ('Potongan Margin Pelunasan Dipercepat (Muqashah)', neraca['total_muqashah']),
            ('Sisa Hasil Usaha (SHU) Bersih Tahun Buku', neraca['shu_bersih']),
        ]:
            ws_rat.append([k_label, k_val])
            ws_rat.cell(row=ws_rat.max_row, column=2).number_format = '#,##0.00'

        for sheet in (ws, ws_rat):
            for col in sheet.columns:
                max_len = max(len(str(cell.value or '')) for cell in col)
                sheet.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 14), 45)

        output = BytesIO()
        wb.save(output)
        output.seek(0)
        filename = f"Laporan_Keuangan_SI-KKPRIS_{tab}_{kode_periode}_{thn}.xlsx"
        return output, filename, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

    html_string = render_to_string('laporan/laporan_keuangan_pdf.html', data_laporan)
    pdf_buffer = BytesIO()
    pisa_status = pisa.CreatePDF(html_string, dest=pdf_buffer)
    if pisa_status.err:
        if ketat_format:
            raise ValidationError({'detail': ['Gagal menghasilkan dokumen PDF laporan keuangan.']})
        fallback_buf = BytesIO(html_string.encode('utf-8'))
        fallback_buf.seek(0)
        return fallback_buf, f"Laporan_Keuangan_SI-KKPRIS_{tab}_{kode_periode}_{thn}.html", 'text/html'

    pdf_buffer.seek(0)
    filename = f"Laporan_Keuangan_SI-KKPRIS_{tab}_{kode_periode}_{thn}.pdf"
    return pdf_buffer, filename, 'application/pdf'


def ekspor_laporan_keuangan(
    jenis_laporan: str,
    format_file: str,
    kode_periode: str,
    tahun_buku: int | str | None,
    pengguna: Pengguna | None = None,
    ip_address: str = '127.0.0.1',
    ketat: bool = False,
) -> tuple[BytesIO, str, str]:
    """
    Mengekspor Laporan Keuangan Triwulanan / Tahunan RAT ke PDF atau Excel (.xlsx)
    serta mencatat AuditTrailLog.
    """
    data = lihat_laporan_keuangan(
        jenis_laporan=jenis_laporan,
        kode_periode=kode_periode,
        tahun_buku=tahun_buku,
        ketat=ketat,
    )
    fmt_bersih = (format_file or 'pdf').strip().lower()
    if ketat and fmt_bersih not in ('pdf', 'xlsx'):
        raise ValidationError({'format_file': ["Format ekspor hanya mendukung 'pdf' atau 'xlsx'."]})

    buffer, filename, content_type = buat_dokumen_laporan(
        data,
        format_file=fmt_bersih,
        ketat_format=ketat,
    )
    if pengguna:
        AuditTrailLog.catatLogAudit(
            pengguna_id=pengguna.id,
            aksi='EKSPOR_LAPORAN_KEUANGAN',
            nama_tabel='transaksi_simpanan',
            record_id=pengguna.id,
            detail=(
                f"Ekspor Laporan Keuangan ({data['tab_aktif']} - {data['label_periode']}) "
                f"ke format {fmt_bersih.upper()} oleh {pengguna.username}."
            ),
            ip_address=ip_address,
        )
    return buffer, filename, content_type


def cari_dan_otorisasi_kuitansi(
    no_kuitansi: str,
    pengguna: Pengguna | None = None,
    tipe_transaksi: str = 'AUTO',
    cek_otorisasi: bool = True,
) -> tuple[str, TransaksiSimpanan | PembayaranAngsuran]:
    """
    Mencari kuitansi Simpanan atau Angsuran dan memeriksa kepemilikan bila pengguna
    berperan sebagai ANGGOTA.
    """
    kode = (no_kuitansi or '').strip()
    tipe = (tipe_transaksi or 'AUTO').strip().upper()
    if tipe not in ('AUTO', 'SIMPANAN', 'ANGSURAN'):
        raise ValidationError({'tipe': ["Tipe kuitansi harus 'AUTO', 'SIMPANAN', atau 'ANGSURAN'."]})

    if tipe in ('AUTO', 'SIMPANAN'):
        mutasi = TransaksiSimpanan.cariBerdasarkanKuitansi(kode)
        if mutasi:
            if cek_otorisasi and pengguna and pengguna.peran == PeranPenggunaChoices.ANGGOTA:
                anggota_login = getattr(pengguna, 'profil_anggota', None)
                if not anggota_login or mutasi.anggota_id != anggota_login.id:
                    raise PermissionDenied('Akses ditolak: Anda hanya dapat mengakses kuitansi milik Anda sendiri.')
            return 'SIMPANAN', mutasi

    if tipe in ('AUTO', 'ANGSURAN'):
        pembayaran = PembayaranAngsuran.cariBuktiAngsuran(kode)
        if pembayaran:
            if cek_otorisasi and pengguna and pengguna.peran == PeranPenggunaChoices.ANGGOTA:
                anggota_login = getattr(pengguna, 'profil_anggota', None)
                if (
                    not anggota_login
                    or pembayaran.jadwal_angsuran.pembiayaan.anggota_id != anggota_login.id
                ):
                    raise PermissionDenied('Akses ditolak: Anda hanya dapat mengakses kuitansi milik Anda sendiri.')
            return 'ANGSURAN', pembayaran

    raise Http404(f'Kuitansi dengan nomor {kode} tidak ditemukan.')


def ambil_detail_kuitansi(
    no_kuitansi: str,
    pengguna: Pengguna,
    tipe_transaksi: str = 'AUTO',
) -> dict:
    """
    Mengembalikan rincian kuitansi resmi untuk pratinjau Cetak Bukti Transaksi (Simpanan)
    atau Cetak Bukti Pembayaran (Angsuran).
    """
    tipe_ditemukan, objek = cari_dan_otorisasi_kuitansi(
        no_kuitansi=no_kuitansi,
        pengguna=pengguna,
        tipe_transaksi=tipe_transaksi,
        cek_otorisasi=True,
    )

    if tipe_ditemukan == 'SIMPANAN':
        mutasi: TransaksiSimpanan = objek
        return {
            'tipe_kuitansi': 'SIMPANAN',
            'no_kuitansi': mutasi.no_kuitansi,
            'simpanan': {
                'id': mutasi.id,
                'no_kuitansi': mutasi.no_kuitansi,
                'tanggal_transaksi': mutasi.tanggal_transaksi,
                'anggota_no': mutasi.anggota.no_anggota,
                'anggota_nama': mutasi.anggota.nama,
                'jenis_simpanan_kode': mutasi.jenis_simpanan.kode,
                'jenis_simpanan_nama': mutasi.jenis_simpanan.nama,
                'jenis_transaksi': mutasi.jenis_transaksi,
                'jenis_transaksi_label': mutasi.get_jenis_transaksi_display(),
                'metode_bayar_label': mutasi.get_metode_bayar_display(),
                'nominal': mutasi.nominal,
                'saldo_sebelum': hitung_saldo_sebelum(mutasi),
                'saldo_sesudah': mutasi.saldo_sesudah,
                'keterangan': mutasi.keterangan or '-',
                'bendahara_nama': mutasi.bendahara.nama_lengkap,
            },
            'angsuran': None,
        }

    pembayaran: PembayaranAngsuran = objek
    jdw = pembayaran.jadwal_angsuran
    pmb = jdw.pembiayaan
    return {
        'tipe_kuitansi': 'ANGSURAN',
        'no_kuitansi': pembayaran.no_kuitansi,
        'simpanan': None,
        'angsuran': {
            'id': pembayaran.id,
            'no_kuitansi': pembayaran.no_kuitansi,
            'tanggal_bayar': pembayaran.tanggal_bayar,
            'anggota_no': pmb.anggota.no_anggota,
            'anggota_nama': pmb.anggota.nama,
            'no_pembiayaan': pmb.no_pembiayaan,
            'jenis_akad_label': pmb.jenis_akad.get_nama_display(),
            'angsuran_ke': jdw.angsuran_ke,
            'tenor_bulan': pmb.tenor_bulan,
            'jatuh_tempo': jdw.jatuh_tempo,
            'porsi_pokok': jdw.porsi_pokok,
            'porsi_margin': jdw.porsi_margin,
            'potongan_margin': pembayaran.potongan_margin,
            'nominal_bayar': pembayaran.nominal_bayar,
            'metode_bayar_label': pembayaran.get_metode_bayar_display(),
            'nomor_referensi': pembayaran.nomor_referensi or '-',
            'bendahara_nama': pembayaran.bendahara.nama_lengkap,
        },
    }


def buat_pdf_kuitansi(
    no_kuitansi: str,
    pengguna: Pengguna | None = None,
    tipe_transaksi: str = 'AUTO',
    cek_otorisasi: bool = True,
    ketat: bool = False,
) -> tuple[BytesIO, str, str]:
    """
    Membangkitkan berkas PDF Kuitansi Digital resmi untuk Simpanan atau Angsuran
    menggunakan template PDF terpisah hasil Tahap 8B (tanpa tombol/emoji).
    """
    tipe_ditemukan, objek = cari_dan_otorisasi_kuitansi(
        no_kuitansi=no_kuitansi,
        pengguna=pengguna,
        tipe_transaksi=tipe_transaksi,
        cek_otorisasi=cek_otorisasi,
    )

    if tipe_ditemukan == 'SIMPANAN':
        mutasi: TransaksiSimpanan = objek
        template_name = 'simpanan/kuitansi_simpanan_pdf.html'
        ctx = {
            'mutasi': mutasi,
            'saldo_sebelum': hitung_saldo_sebelum(mutasi),
        }
        kode_kuitansi = mutasi.no_kuitansi
    else:
        pembayaran: PembayaranAngsuran = objek
        template_name = 'angsuran/kuitansi_angsuran_pdf.html'
        ctx = {'pembayaran': pembayaran}
        kode_kuitansi = pembayaran.no_kuitansi

    html_string = render_to_string(template_name, ctx)
    pdf_buffer = BytesIO()
    pisa_status = pisa.CreatePDF(html_string, dest=pdf_buffer)
    if pisa_status.err:
        if ketat:
            raise ValidationError({'detail': ['Gagal menghasilkan dokumen PDF kuitansi.']})
        fallback_buf = BytesIO(html_string.encode('utf-8'))
        fallback_buf.seek(0)
        return fallback_buf, f"Kuitansi_{kode_kuitansi}.html", 'text/html'

    pdf_buffer.seek(0)
    return pdf_buffer, f"Kuitansi_{kode_kuitansi}.pdf", 'application/pdf'


def ambil_referensi_filter_audit() -> dict:
    """Mengembalikan opsi filter untuk halaman Audit Trail Log Ketua."""
    daftar_pengguna = list(
        Pengguna.objects.order_by('nama_lengkap', 'id').values('id', 'username', 'nama_lengkap', 'peran')
    )
    daftar_aksi = list(
        AuditTrailLog.objects.values_list('aksi', flat=True).distinct().order_by('aksi')
    )
    return {
        'total_logs': AuditTrailLog.objects.count(),
        'daftar_pengguna': daftar_pengguna,
        'daftar_aksi': daftar_aksi,
        'daftar_peran': [
            {'value': val, 'label': label} for val, label in PeranPenggunaChoices.choices
        ],
    }


def ambil_queryset_audit_trail(
    q: str = '',
    filter_peran: str = '',
    pengguna_id: int | None = None,
    filter_aksi: str = '',
    tanggal_mulai: date | None = None,
    tanggal_selesai: date | None = None,
    ketat: bool = False,
) -> QuerySet[AuditTrailLog]:
    """Menyusun queryset terfilter AuditTrailLog terbaru lebih dahulu (Append-Only)."""
    if tanggal_mulai and tanggal_selesai and tanggal_mulai > tanggal_selesai:
        raise ValidationError(
            {'tanggal_selesai': ['Tanggal selesai tidak boleh lebih awal dari tanggal mulai.']}
        )

    qs_logs = AuditTrailLog.objects.select_related('pengguna').all().order_by('-created_at', '-id')
    bersih_q = (q or '').strip()
    if bersih_q:
        qs_logs = qs_logs.filter(
            Q(aksi__icontains=bersih_q)
            | Q(nama_tabel__icontains=bersih_q)
            | Q(detail_perubahan__icontains=bersih_q)
            | Q(pengguna__username__icontains=bersih_q)
            | Q(pengguna__nama_lengkap__icontains=bersih_q)
            | Q(ip_address__icontains=bersih_q)
        )

    peran_norm = (filter_peran or '').strip().upper()
    if peran_norm:
        if peran_norm in PeranPenggunaChoices.values:
            qs_logs = qs_logs.filter(pengguna__peran=peran_norm)
        elif ketat:
            raise ValidationError(
                {'peran': ["Peran filter tidak valid. Gunakan 'ANGGOTA', 'BENDAHARA', atau 'KETUA'."]}
            )

    if pengguna_id is not None:
        qs_logs = qs_logs.filter(pengguna_id=pengguna_id)

    aksi_norm = (filter_aksi or '').strip()
    if aksi_norm:
        qs_logs = qs_logs.filter(aksi__icontains=aksi_norm)

    if tanggal_mulai:
        qs_logs = qs_logs.filter(created_at__date__gte=tanggal_mulai)
    if tanggal_selesai:
        qs_logs = qs_logs.filter(created_at__date__lte=tanggal_selesai)

    return qs_logs
