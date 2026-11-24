"""
AnggotaController & Views Manajemen Keanggotaan serta Kliring Pengunduran Diri
(Tahap 3 — UC-05, UC-08, UC-09 | FR-MBR-01 s.d. FR-MBR-04).

Refaktor Tahap 10: seluruh logika bisnis didelegasikan ke koperasi.services.anggota_service
sebagai sumber kebenaran tunggal bersama REST API v1. View dan template MVT lama
tetap dipertahankan dan kompatibel sampai Tahap 14B.
"""

from datetime import date
from django.contrib import messages
from django.core.exceptions import ValidationError
from django.core.paginator import Paginator
from django.shortcuts import redirect, render
from koperasi.controllers.auth_controller import (
    _ambil_ip_klien,
    login_wajib,
    peran_wajib,
)
from koperasi.models import (
    Anggota,
    JenisSimpanan,
    Pengguna,
    PengunduranDiri,
    PeranPenggunaChoices,
    StatusAnggotaChoices,
    StatusKepegawaianChoices,
    StatusPengajuanResignChoices,
)
from koperasi.services import anggota_service


def _format_validation_error(exc: ValidationError) -> str:
    if hasattr(exc, 'message_dict'):
        bagian = []
        for pesan_list in exc.message_dict.values():
            bagian.extend(pesan_list)
        return '; '.join(bagian)
    if hasattr(exc, 'messages'):
        return '; '.join(exc.messages)
    return str(exc)


# ============================================================================
# CLASS CONTROLLER: AnggotaController (Fasad ke anggota_service)
# ============================================================================

class AnggotaController:
    """
    Controller Manajemen Data Anggota & Pengunduran Diri (Kliring) SI-KKPRIS.
    Seluruh logika bisnis didelegasikan ke koperasi.services.anggota_service.
    """

    @staticmethod
    def generateNoAnggota(tahun: int = None) -> str:
        return anggota_service.generate_no_anggota(tahun=tahun)

    @classmethod
    def kelolaDataAnggota(
        cls,
        bendahara: Pengguna,
        data_input: dict,
        berkas_ktp=None,
        ip_address: str = '127.0.0.1',
    ) -> Anggota:
        return anggota_service.buat_anggota_baru(
            bendahara=bendahara,
            data_input=data_input,
            berkas_ktp=berkas_ktp,
            ip_address=ip_address,
        )

    @classmethod
    def perbaruiDataAnggota(
        cls,
        bendahara: Pengguna,
        anggota_id: int,
        data_update: dict,
        ip_address: str = '127.0.0.1',
    ) -> Anggota:
        return anggota_service.perbarui_data_anggota(
            bendahara=bendahara,
            anggota_id=anggota_id,
            data_update=data_update,
            ip_address=ip_address,
        )

    @classmethod
    def ajukanPengunduranDiri(
        cls,
        anggota: Anggota,
        alasan_kategori: str,
        keterangan: str = '',
        berkas_surat=None,
        surat_url_manual: str = '',
        ip_address: str = '127.0.0.1',
    ) -> PengunduranDiri:
        return anggota_service.ajukan_pengunduran_diri(
            anggota=anggota,
            alasan_kategori=alasan_kategori,
            keterangan=keterangan,
            berkas_surat=berkas_surat,
            surat_url_manual=surat_url_manual,
            ip_address=ip_address,
        )

    @classmethod
    def verifikasiPengunduranDiri(
        cls,
        bendahara: Pengguna,
        pengunduran_id: int,
        keputusan: str = 'VERIFIKASI',
        catatan: str = '',
        berita_acara_berkas=None,
        ip_address: str = '127.0.0.1',
    ) -> PengunduranDiri:
        return anggota_service.verifikasi_pengunduran_diri(
            bendahara=bendahara,
            pengunduran_id=pengunduran_id,
            keputusan=keputusan,
            catatan=catatan,
            berita_acara_berkas=berita_acara_berkas,
            ip_address=ip_address,
        )


# ============================================================================
# DJANGO VIEWS LAMA (MVT — Dibekukan, mendelegasikan ke anggota_service)
# ============================================================================

@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def data_anggota_view(request):
    ringkasan = anggota_service.ambil_ringkasan_anggota()

    q = (request.GET.get('q') or '').strip()
    filter_status = (request.GET.get('status') or '').strip()
    filter_jenis_simpanan = (request.GET.get('jenis_simpanan') or '').strip()

    qs_anggota, jenis_simpanan_terpilih = anggota_service.ambil_queryset_anggota(
        q=q,
        filter_status=filter_status,
        filter_jenis_simpanan=filter_jenis_simpanan,
    )

    paginator = Paginator(qs_anggota, 8)
    page_number = request.GET.get('page', 1)
    page_obj = paginator.get_page(page_number)

    daftar_baris_anggota = anggota_service.susun_baris_anggota(
        page_obj.object_list,
        jenis_simpanan_terpilih=jenis_simpanan_terpilih,
    )

    context = {
        'active_menu': 'data_anggota',
        'total_anggota': ringkasan['total_anggota'],
        'anggota_aktif': ringkasan['anggota_aktif'],
        'anggota_nonaktif': ringkasan['anggota_nonaktif'],
        'resign_menunggu_count': ringkasan['resign_menunggu_count'],
        'q': q,
        'filter_status': filter_status,
        'filter_jenis_simpanan': filter_jenis_simpanan,
        'jenis_simpanan_terpilih': jenis_simpanan_terpilih,
        'daftar_jenis_simpanan': JenisSimpanan.objects.all(),
        'status_anggota_choices': StatusAnggotaChoices.choices,
        'status_kepegawaian_choices': StatusKepegawaianChoices.choices,
        'page_obj': page_obj,
        'daftar_baris_anggota': daftar_baris_anggota,
        'no_anggota_otomatis': ringkasan['no_anggota_berikutnya'],
        'hari_ini_iso': date.today().isoformat(),
    }
    return render(request, 'anggota/data_anggota.html', context)


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def tambah_anggota_view(request):
    if request.method == 'POST':
        try:
            anggota_baru = AnggotaController.kelolaDataAnggota(
                bendahara=request.pengguna,
                data_input=request.POST,
                berkas_ktp=request.FILES.get('berkas_ktp'),
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Anggota baru {anggota_baru.nama} ({anggota_baru.no_anggota}) berhasil ditambahkan.",
            )
        except ValidationError as exc:
            messages.error(request, f"Gagal menyimpan anggota baru: {_format_validation_error(exc)}")
        except Exception as exc:
            messages.error(request, f"Terjadi kesalahan saat menyimpan anggota: {exc}")

    return redirect('data_anggota')


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def edit_anggota_view(request, anggota_id: int):
    if request.method == 'POST':
        try:
            anggota = AnggotaController.perbaruiDataAnggota(
                bendahara=request.pengguna,
                anggota_id=anggota_id,
                data_update=request.POST,
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Profil anggota {anggota.no_anggota} ({anggota.nama}) berhasil diperbarui.",
            )
        except ValidationError as exc:
            messages.error(request, f"Gagal memperbarui data anggota: {_format_validation_error(exc)}")

    return redirect('data_anggota')


@login_wajib
def pengunduran_diri_router_view(request):
    if request.pengguna.peran in (PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA):
        return verifikasi_pengunduran_diri_view(request)
    return ajukan_pengunduran_diri_view(request)


@peran_wajib(PeranPenggunaChoices.ANGGOTA)
def ajukan_pengunduran_diri_view(request):
    anggota = getattr(request.pengguna, 'profil_anggota', None)
    if not anggota:
        messages.error(request, 'Profil keanggotaan tidak ditemukan pada akun ini.')
        return redirect('beranda_anggota')

    if request.method == 'POST':
        alasan_kategori = request.POST.get('alasan', '').strip()
        keterangan = request.POST.get('keterangan', '').strip()
        berkas_surat = request.FILES.get('surat_pengunduran_diri')

        try:
            resign = AnggotaController.ajukanPengunduranDiri(
                anggota=anggota,
                alasan_kategori=alasan_kategori,
                keterangan=keterangan,
                berkas_surat=berkas_surat,
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Permohonan pengunduran diri Anda telah berhasil diajukan (Estimasi Selisih Kliring: Rp {resign.selisih_akhir:,.0f}) "
                f"dan sedang menunggu verifikasi Bendahara.",
            )
            return redirect('pengunduran_diri')
        except ValidationError as exc:
            messages.error(request, _format_validation_error(exc))

    data_status = anggota_service.ambil_status_resign_anggota(request.pengguna)
    context = {
        'active_menu': 'pengunduran_diri',
        'anggota': data_status['anggota'],
        'pilihan_alasan': data_status['pilihan_alasan'],
        'estimasi_simpanan': data_status['estimasi_simpanan'],
        'estimasi_kewajiban': data_status['estimasi_kewajiban'],
        'estimasi_selisih': data_status['estimasi_selisih'],
        'pengajuan_aktif': data_status['pengajuan_aktif'],
        'riwayat_resign': data_status['riwayat_resign'],
    }
    return render(request, 'anggota/ajukan_pengunduran_diri.html', context)


@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def verifikasi_pengunduran_diri_view(request):
    qs_resign = anggota_service.ambil_queryset_pengunduran_diri()

    paginator = Paginator(qs_resign, 6)
    page_number = request.GET.get('page', 1)
    page_obj = paginator.get_page(page_number)

    selected_id = request.GET.get('pilih')
    resign_terpilih = None
    if selected_id and str(selected_id).isdigit():
        resign_terpilih = qs_resign.filter(pk=int(selected_id)).first()
    if not resign_terpilih:
        resign_terpilih = (
            qs_resign.filter(status_pengajuan=StatusPengajuanResignChoices.MENUNGGU_VERIFIKASI).first()
            or qs_resign.first()
        )

    rincian_simpanan_terpilih = []
    if resign_terpilih:
        detail = anggota_service.ambil_detail_pengunduran_diri(resign_terpilih.id)
        resign_terpilih = detail['resign']
        rincian_simpanan_terpilih = detail['rincian_simpanan']

    context = {
        'active_menu': 'data_anggota',
        'page_obj': page_obj,
        'resign_terpilih': resign_terpilih,
        'rincian_simpanan_terpilih': rincian_simpanan_terpilih,
        'total_menunggu': anggota_service.hitung_resign_menunggu(),
    }
    return render(request, 'anggota/verifikasi_pengunduran_diri.html', context)


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def proses_verifikasi_resign_view(request, pengunduran_id: int):
    if request.method == 'POST':
        keputusan = request.POST.get('keputusan', 'VERIFIKASI').upper()
        catatan = request.POST.get('catatan', '').strip()
        berita_acara_berkas = request.FILES.get('berita_acara')

        try:
            resign = AnggotaController.verifikasiPengunduranDiri(
                bendahara=request.pengguna,
                pengunduran_id=pengunduran_id,
                keputusan=keputusan,
                catatan=catatan,
                berita_acara_berkas=berita_acara_berkas,
                ip_address=_ambil_ip_klien(request),
            )
            if keputusan == 'TOLAK':
                messages.warning(
                    request,
                    f"Pengajuan pengunduran diri {resign.anggota.nama} telah ditolak dan status anggota kembali Aktif.",
                )
            elif keputusan == 'HITUNG_ULANG':
                messages.info(
                    request,
                    f"Perhitungan kliring {resign.anggota.nama} berhasil diperbarui (Selisih: Rp {resign.selisih_akhir:,.0f}).",
                )
            else:
                messages.success(
                    request,
                    f"Verifikasi kliring pengunduran diri {resign.anggota.nama} ({resign.anggota.no_anggota}) selesai. "
                    f"Status anggota kini Non-Aktif Keluar.",
                )
        except ValidationError as exc:
            messages.error(request, _format_validation_error(exc))

    return redirect(f"/anggota/verifikasi-resign/?pilih={pengunduran_id}")
