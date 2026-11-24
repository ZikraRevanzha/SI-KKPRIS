"""
SimpananController & Views Pengelolaan Transaksi Multi-Simpanan Anggota
(Tahap 4 — UC-02, UC-10, UC-13 | FR-SMP-01 s.d. FR-SMP-03, BR-08).

CATATAN ARSITEKTUR (Tahap 11):
Controller MVT lama ini dibekukan untuk fitur baru dan mendelegasikan seluruh
logika bisnis ke koperasi.services.simpanan_service sebagai sumber tunggal.
"""

from decimal import Decimal
from django.contrib import messages
from django.core.exceptions import ValidationError
from django.core.paginator import Paginator
from django.http import HttpResponse
from django.shortcuts import redirect, render
from koperasi.controllers.auth_controller import (
    _ambil_ip_klien,
    login_wajib,
    peran_wajib,
)
from koperasi.models import (
    Anggota,
    JenisSimpanan,
    JenisTransaksiSimpananChoices,
    MetodeBayarChoices,
    Pengguna,
    PeranPenggunaChoices,
    StatusAnggotaChoices,
    TransaksiSimpanan,
)
from koperasi.services import simpanan_service


def _hitung_saldo_sebelum(ts: TransaksiSimpanan) -> Decimal:
    """Delegasi ke simpanan_service.hitung_saldo_sebelum."""
    return simpanan_service.hitung_saldo_sebelum(ts)


# ============================================================================
# CLASS CONTROLLER: SimpananController (Delegasi ke simpanan_service)
# ============================================================================

class SimpananController:
    """
    Controller Pengelolaan 5 Skema Simpanan Anggota SI-KKPRIS.
    Seluruh logika bisnis didelegasikan ke koperasi.services.simpanan_service.
    """

    @staticmethod
    def generateNoKuitansiSimpanan(kode_jenis: str = 'SMP') -> str:
        return simpanan_service.generate_no_kuitansi_simpanan(kode_jenis=kode_jenis)

    @classmethod
    def lihatSaldoDanStatus(cls, anggota_id: int) -> dict:
        return simpanan_service.lihat_saldo_dan_status(anggota_id=anggota_id)

    @classmethod
    def catatSetorTarikSimpanan(
        cls,
        bendahara: Pengguna,
        data_input: dict,
        ip_address: str = '127.0.0.1',
    ) -> TransaksiSimpanan:
        return simpanan_service.catat_setor_tarik_simpanan(
            bendahara=bendahara,
            data_input=data_input,
            ip_address=ip_address,
        )


# ============================================================================
# DJANGO VIEWS: Kelola Simpanan (Pengurus), Simpanan Saya (Anggota), & Ekspor
# ============================================================================

@login_wajib
def kelola_simpanan_router_view(request):
    """
    Rute utama /simpanan/:
    - Jika diakses oleh BENDAHARA / KETUA -> menampilkan halaman Kelola Simpanan (WD-05 & WD-06)
    - Jika diakses oleh ANGGOTA -> menampilkan portal Simpanan Saya (UC-02, FR-SMP-01)
    """
    if request.pengguna.peran in (PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA):
        return kelola_simpanan_pengurus_view(request)
    return simpanan_anggota_view(request)


@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def kelola_simpanan_pengurus_view(request):
    """Menampilkan Halaman Kelola Simpanan, Modal Transaksi Baru, & Dialog Cetak Bukti (MVT lama)."""
    ringkasan = simpanan_service.ambil_ringkasan_simpanan()

    q = (request.GET.get('q') or '').strip()
    filter_jenis_simpanan = (request.GET.get('jenis_simpanan') or '').strip()
    filter_jenis_transaksi = (request.GET.get('jenis_transaksi') or '').strip().upper()

    qs_mutasi = simpanan_service.ambil_queryset_transaksi_simpanan(
        q=q,
        filter_jenis_simpanan=filter_jenis_simpanan,
        filter_jenis_transaksi=filter_jenis_transaksi,
    )

    paginator = Paginator(qs_mutasi, 8)
    page_number = request.GET.get('page', 1)
    page_obj = paginator.get_page(page_number)

    daftar_baris_mutasi = [
        {
            'obj': ts,
            'saldo_sebelum': simpanan_service.hitung_saldo_sebelum(ts),
        }
        for ts in page_obj.object_list
    ]

    kuitansi_cetak_kode = (request.GET.get('cetak') or '').strip()
    transaksi_cetak = None
    saldo_sebelum_cetak = Decimal('0.00')
    if kuitansi_cetak_kode:
        transaksi_cetak = TransaksiSimpanan.cariBerdasarkanKuitansi(kuitansi_cetak_kode)
        if transaksi_cetak:
            saldo_sebelum_cetak = simpanan_service.hitung_saldo_sebelum(transaksi_cetak)

    context = {
        'active_menu': 'simpanan',
        'total_simpanan': ringkasan['total_simpanan'],
        'saldo_pokok': ringkasan['saldo_pokok'],
        'saldo_wajib': ringkasan['saldo_wajib'],
        'saldo_khusus': ringkasan['saldo_khusus'],
        'saldo_hari_raya': ringkasan['saldo_hari_raya'],
        'saldo_berencana': ringkasan['saldo_berencana'],
        'q': q,
        'filter_jenis_simpanan': filter_jenis_simpanan,
        'filter_jenis_transaksi': filter_jenis_transaksi,
        'daftar_jenis_simpanan': JenisSimpanan.objects.all(),
        'daftar_anggota_aktif': Anggota.objects.exclude(
            status=StatusAnggotaChoices.NON_AKTIF_KELUAR
        ).order_by('no_anggota'),
        'jenis_transaksi_choices': JenisTransaksiSimpananChoices.choices,
        'metode_bayar_choices': MetodeBayarChoices.choices,
        'page_obj': page_obj,
        'daftar_baris_mutasi': daftar_baris_mutasi,
        'transaksi_cetak': transaksi_cetak,
        'saldo_sebelum_cetak': saldo_sebelum_cetak,
    }
    return render(request, 'simpanan/kelola_simpanan.html', context)


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def tambah_transaksi_simpanan_view(request):
    """Memproses form Modal Transaksi Baru (MVT lama) oleh Bendahara."""
    if request.method == 'POST':
        try:
            mutasi = SimpananController.catatSetorTarikSimpanan(
                bendahara=request.pengguna,
                data_input={
                    'anggota_id': request.POST.get('anggota_id'),
                    'jenis_simpanan_id': request.POST.get('jenis_simpanan_id'),
                    'jenis_transaksi': request.POST.get('jenis_transaksi'),
                    'metode_bayar': request.POST.get('metode_bayar', MetodeBayarChoices.TUNAI),
                    'nominal': request.POST.get('nominal'),
                    'keterangan': request.POST.get('keterangan'),
                },
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Transaksi {mutasi.get_jenis_transaksi_display()} ({mutasi.jenis_simpanan.nama}) "
                f"sebesar Rp {mutasi.nominal:,.0f} untuk {mutasi.anggota.nama} berhasil disimpan "
                f"dengan No. Kuitansi {mutasi.no_kuitansi}.",
            )
            return redirect(f"/simpanan/?cetak={mutasi.no_kuitansi}")
        except ValidationError as exc:
            if hasattr(exc, 'message_dict'):
                semua_pesan = []
                for daftar in exc.message_dict.values():
                    semua_pesan.extend(daftar)
                pesan_err = '; '.join(semua_pesan)
            else:
                pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, f"Transaksi ditolak: {pesan_err}")
        except Exception as exc:
            messages.error(request, f"Gagal mencatat transaksi simpanan: {exc}")

    return redirect('kelola_simpanan')


@peran_wajib(PeranPenggunaChoices.ANGGOTA)
def simpanan_anggota_view(request):
    """Menampilkan Halaman Portal Mandiri 'Simpanan Saya' untuk Anggota (MVT lama)."""
    anggota = getattr(request.pengguna, 'profil_anggota', None)
    if not anggota:
        messages.error(request, 'Profil keanggotaan tidak ditemukan.')
        return redirect('beranda_anggota')

    data_saldo = simpanan_service.lihat_saldo_dan_status(anggota.id)

    filter_jenis = (request.GET.get('jenis_simpanan') or '').strip()
    filter_transaksi = (request.GET.get('jenis_transaksi') or '').strip().upper()

    qs_mutasi = simpanan_service.ambil_queryset_transaksi_simpanan_saya(
        pengguna=request.pengguna,
        filter_jenis_simpanan=filter_jenis,
        filter_jenis_transaksi=filter_transaksi,
    )

    paginator = Paginator(qs_mutasi, 8)
    page_obj = paginator.get_page(request.GET.get('page', 1))

    daftar_baris_mutasi = [
        {
            'obj': ts,
            'saldo_sebelum': simpanan_service.hitung_saldo_sebelum(ts),
        }
        for ts in page_obj.object_list
    ]

    context = {
        'active_menu': 'simpanan',
        'anggota': anggota,
        'rincian_saldo': data_saldo['rincian_saldo'],
        'total_terkunci': data_saldo['total_terkunci'],
        'total_sukarela': data_saldo['total_sukarela'],
        'total_keseluruhan': data_saldo['total_keseluruhan'],
        'filter_jenis': filter_jenis,
        'filter_transaksi': filter_transaksi,
        'daftar_jenis_simpanan': JenisSimpanan.objects.all(),
        'jenis_transaksi_choices': JenisTransaksiSimpananChoices.choices,
        'page_obj': page_obj,
        'daftar_baris_mutasi': daftar_baris_mutasi,
    }
    return render(request, 'simpanan/simpanan_anggota.html', context)


@login_wajib
def cetak_kuitansi_simpanan_view(request, no_kuitansi: str):
    """Menampilkan lembar Kuitansi Bukti Transaksi Simpanan Resmi siap cetak (MVT lama)."""
    mutasi = TransaksiSimpanan.cariBerdasarkanKuitansi(no_kuitansi)
    if not mutasi:
        messages.error(request, f'Kuitansi dengan nomor {no_kuitansi} tidak ditemukan.')
        return redirect('kelola_simpanan')

    if request.pengguna.peran == PeranPenggunaChoices.ANGGOTA:
        anggota_login = getattr(request.pengguna, 'profil_anggota', None)
        if not anggota_login or mutasi.anggota_id != anggota_login.id:
            messages.error(request, 'Akses ditolak: Anda hanya dapat melihat bukti kuitansi milik Anda sendiri.')
            return redirect('kelola_simpanan')

    context = {
        'mutasi': mutasi,
        'saldo_sebelum': simpanan_service.hitung_saldo_sebelum(mutasi),
    }
    return render(request, 'simpanan/kuitansi_simpanan_print.html', context)


@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def ekspor_simpanan_excel_view(request):
    """Mengekspor daftar riwayat transaksi simpanan ke berkas Microsoft Excel (.xlsx) (MVT lama)."""
    q = (request.GET.get('q') or '').strip()
    filter_jenis_simpanan = (request.GET.get('jenis_simpanan') or '').strip()
    filter_jenis_transaksi = (request.GET.get('jenis_transaksi') or '').strip().upper()

    output, filename = simpanan_service.buat_excel_simpanan(
        q=q,
        filter_jenis_simpanan=filter_jenis_simpanan,
        filter_jenis_transaksi=filter_jenis_transaksi,
    )

    response = HttpResponse(
        output.getvalue(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response
