"""
LaporanKeuangan (Facade) & LaporanBuktiController serta Views Laporan Keuangan
Triwulanan & Tahunan RAT (SHU & Neraca), Cetak Kuitansi PDF Digital, dan Audit Trail Log
(Tahap 7 — UC-13, UC-15 | FR-RPT-01 s.d. FR-RPT-04, NFR-SEC-03).

Sumber tunggal logika bisnis berada pada koperasi.services.laporan_service (Tahap 14A).
Controller dan view MVT lama di berkas ini mendelegasikan ke service tersebut.
"""

from datetime import date
from django.contrib import messages
from django.core.exceptions import PermissionDenied
from django.core.paginator import Paginator
from django.http import Http404, HttpResponse
from django.shortcuts import redirect, render
from koperasi.controllers.auth_controller import (
    _ambil_ip_klien,
    login_wajib,
    peran_wajib,
)
from koperasi.models import (
    AuditTrailLog,
    Pengguna,
    PeranPenggunaChoices,
)
from koperasi.services import laporan_service


def _rentang_tanggal_periode(kode_periode: str, tahun: int) -> tuple[date, date, str]:
    """Delegasi ke laporan_service.rentang_tanggal_periode untuk kompatibilitas pemanggil lama."""
    tgl_mulai, tgl_selesai, label, _, _ = laporan_service.rentang_tanggal_periode(
        kode_periode=kode_periode,
        tahun=tahun,
        ketat=False,
    )
    return tgl_mulai, tgl_selesai, label


# ============================================================================
# CLASS SERVICE FACADE: LaporanKeuangan (Kompatibilitas Class Diagram & Tes Lama)
# ============================================================================

class LaporanKeuangan:
    """
    Facade untuk koperasi.services.laporan_service agar pemanggil lama tetap kompatibel.
    """

    def __init__(
        self,
        jenis_laporan: str = 'KAS_MASUK_KELUAR',
        periode_mulai: date = None,
        periode_selesai: date = None,
    ):
        self.jenis_laporan = (jenis_laporan or 'SIMPANAN').upper()
        hari_ini = date.today()
        self.periode_mulai = periode_mulai or date(hari_ini.year, 1, 1)
        self.periode_selesai = periode_selesai or date(hari_ini.year, 12, 31)

    @classmethod
    def kompilasiArusKasDanRealisasi(
        cls,
        periode_mulai: date,
        periode_selesai: date,
        tab_aktif: str = 'SIMPANAN',
    ) -> dict:
        return laporan_service.kompilasi_arus_kas_dan_realisasi(
            periode_mulai=periode_mulai,
            periode_selesai=periode_selesai,
            tab_aktif=tab_aktif,
            ketat=False,
        )

    @classmethod
    def hitungNeracaDanSHU(cls, tahun_buku: int = None) -> dict:
        return laporan_service.hitung_neraca_dan_shu(tahun_buku=tahun_buku)

    @classmethod
    def renderDokumenLaporan(cls, data_laporan: dict, format_file: str = 'pdf') -> HttpResponse:
        buffer, filename, content_type = laporan_service.buat_dokumen_laporan(
            data_laporan=data_laporan,
            format_file=format_file,
            ketat_format=False,
        )
        response = HttpResponse(buffer.getvalue(), content_type=content_type)
        if content_type != 'text/html':
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response

    @classmethod
    def generatePdfKuitansi(cls, data_bukti: dict) -> HttpResponse:
        buffer, filename, content_type = laporan_service.buat_pdf_kuitansi(
            no_kuitansi=data_bukti['no_kuitansi'],
            cek_otorisasi=False,
            ketat=False,
        )
        response = HttpResponse(buffer.getvalue(), content_type=content_type)
        if content_type != 'text/html':
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response


# ============================================================================
# CLASS CONTROLLER: LaporanBuktiController (Facade MVT)
# ============================================================================

class LaporanBuktiController:
    """
    Controller Cetak Bukti Transaksi/Pembayaran Kuitansi Digital & Laporan Keuangan RAT SI-KKPRIS.
    Mendelegasikan seluruh logika bisnis ke koperasi.services.laporan_service.
    """

    @classmethod
    def cetakBuktiTransaksi(
        cls,
        no_kuitansi: str,
        tipe_transaksi: str = 'AUTO',
        format_output: str = 'pdf',
    ) -> HttpResponse | None:
        if format_output != 'pdf':
            return None
        try:
            buffer, filename, content_type = laporan_service.buat_pdf_kuitansi(
                no_kuitansi=no_kuitansi,
                tipe_transaksi=tipe_transaksi,
                cek_otorisasi=False,
                ketat=False,
            )
        except Http404:
            return None

        response = HttpResponse(buffer.getvalue(), content_type=content_type)
        if content_type != 'text/html':
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response

    @classmethod
    def lihatLaporanKeuangan(
        cls,
        jenis_laporan: str,
        kode_periode: str,
        tahun_buku: int,
    ) -> dict:
        return laporan_service.lihat_laporan_keuangan(
            jenis_laporan=jenis_laporan,
            kode_periode=kode_periode,
            tahun_buku=tahun_buku,
            ketat=False,
        )

    @classmethod
    def eksporLaporan(
        cls,
        jenis_laporan: str,
        format_file: str,
        kode_periode: str,
        tahun_buku: int,
        pengguna: Pengguna = None,
        ip_address: str = '127.0.0.1',
    ) -> HttpResponse:
        buffer, filename, content_type = laporan_service.ekspor_laporan_keuangan(
            jenis_laporan=jenis_laporan,
            format_file=format_file,
            kode_periode=kode_periode,
            tahun_buku=tahun_buku,
            pengguna=pengguna,
            ip_address=ip_address,
            ketat=False,
        )
        response = HttpResponse(buffer.getvalue(), content_type=content_type)
        if content_type != 'text/html':
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response


# ============================================================================
# DJANGO VIEWS MVT LAMA (Dibekukan — Mendelegasikan ke Service)
# ============================================================================

@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def laporan_keuangan_view(request):
    tab_aktif = (request.GET.get('tab') or 'SIMPANAN').strip().upper()
    kode_periode = (request.GET.get('periode') or 'TAHUNAN').strip().upper()
    raw_tahun = (request.GET.get('tahun') or str(date.today().year)).strip()

    data_laporan = laporan_service.lihat_laporan_keuangan(
        jenis_laporan=tab_aktif,
        kode_periode=kode_periode,
        tahun_buku=raw_tahun,
        ketat=False,
    )
    kompilasi = data_laporan['kompilasi']
    neraca_shu = data_laporan['neraca_shu']

    paginator = Paginator(kompilasi['baris_jurnal'], 8)
    page_obj = paginator.get_page(request.GET.get('page', 1))

    context = {
        'active_menu': 'laporan_keuangan',
        'tab_aktif': data_laporan['tab_aktif'],
        'kode_periode': data_laporan['kode_periode'],
        'tahun_buku': data_laporan['tahun_buku'],
        'label_periode': data_laporan['label_periode'],
        'pilihan_periode': laporan_service.PILIHAN_PERIODE,
        'pilihan_tahun': data_laporan['pilihan_tahun'],
        'total_debit': kompilasi['total_debit'],
        'total_kredit': kompilasi['total_kredit'],
        'saldo_akhir': kompilasi['saldo_akhir'],
        'neraca_shu': neraca_shu,
        'page_obj': page_obj,
    }
    return render(request, 'laporan/laporan_keuangan.html', context)


@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def ekspor_laporan_keuangan_view(request):
    tab_aktif = (request.GET.get('tab') or 'SIMPANAN').strip().upper()
    kode_periode = (request.GET.get('periode') or 'TAHUNAN').strip().upper()
    raw_tahun = (request.GET.get('tahun') or str(date.today().year)).strip()
    format_file = (request.GET.get('format') or 'pdf').strip().lower()

    return LaporanBuktiController.eksporLaporan(
        jenis_laporan=tab_aktif,
        format_file=format_file,
        kode_periode=kode_periode,
        tahun_buku=raw_tahun,
        pengguna=request.pengguna,
        ip_address=_ambil_ip_klien(request),
    )


@login_wajib
def unduh_kuitansi_pdf_view(request, no_kuitansi: str):
    kode = (no_kuitansi or '').strip()
    try:
        buffer, filename, content_type = laporan_service.buat_pdf_kuitansi(
            no_kuitansi=kode,
            pengguna=request.pengguna,
            tipe_transaksi='AUTO',
            cek_otorisasi=True,
            ketat=False,
        )
    except PermissionDenied:
        messages.error(request, 'Akses ditolak: Anda hanya dapat mengunduh kuitansi milik Anda sendiri.')
        return redirect('beranda_anggota')
    except Http404:
        messages.error(request, f'Kuitansi dengan nomor {kode} tidak ditemukan.')
        return redirect('root_redirect')

    response = HttpResponse(buffer.getvalue(), content_type=content_type)
    if content_type != 'text/html':
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response


@peran_wajib(PeranPenggunaChoices.KETUA, PeranPenggunaChoices.BENDAHARA)
def audit_trail_log_view(request):
    q = (request.GET.get('q') or '').strip()
    filter_peran = (request.GET.get('peran') or '').strip().upper()

    qs_logs = laporan_service.ambil_queryset_audit_trail(
        q=q,
        filter_peran=filter_peran,
        ketat=False,
    )

    paginator = Paginator(qs_logs, 12)
    page_obj = paginator.get_page(request.GET.get('page', 1))

    context = {
        'active_menu': 'laporan_keuangan',
        'q': q,
        'filter_peran': filter_peran,
        'peran_choices': PeranPenggunaChoices.choices,
        'total_logs': AuditTrailLog.objects.count(),
        'page_obj': page_obj,
    }
    return render(request, 'laporan/audit_trail_log.html', context)
