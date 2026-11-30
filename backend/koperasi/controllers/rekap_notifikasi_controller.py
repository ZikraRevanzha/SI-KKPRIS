"""
RekapNotifikasiController & Views Kelola Angsuran, Cetak Bukti Pembayaran,
Rekap Potong Gaji (Tanggal 24), serta Notifikasi Tagihan (Tanggal 10)
(Tahap 6 — UC-11, UC-12, UC-13, UC-14 | FR-ANG-01 s.d. FR-ANG-03, FR-RKP-01 s.d. FR-RKP-03, FR-NTF-01).

Controller lama (MVT) dibekukan; seluruh logika bisnis didelegasikan ke
koperasi.services.rekap_notifikasi_service.
"""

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
    DetailRekapPotongGaji,
    MetodeBayarChoices,
    NamaAkadChoices,
    PembayaranAngsuran,
    Pengguna,
    PeranPenggunaChoices,
    RekapPotongGaji,
)
from koperasi.services import rekap_notifikasi_service


def _format_label_periode(periode_bulan: str) -> str:
    """Mengubah string YYYY-MM menjadi label Bahasa Indonesia (contoh: November 2026)."""
    return rekap_notifikasi_service.format_label_periode(periode_bulan)


# ============================================================================
# CLASS CONTROLLER: RekapNotifikasiController (Sesuai Class Diagram)
# ============================================================================

class RekapNotifikasiController:
    """
    Controller Otomatisasi Rekap Potong Gaji Tanggal 24, Ekspor Dokumen Bendahara Gaji Sekolah,
    dan Pengiriman Notifikasi Pengingat Tagihan Tanggal 10 SI-KKPRIS.
    """

    @classmethod
    def generateRekapPotongGaji(
        cls,
        periode_bulan: str,
        bendahara: Pengguna,
        ip_address: str = '127.0.0.1',
    ) -> RekapPotongGaji:
        return rekap_notifikasi_service.generate_rekap_potong_gaji(
            periode_bulan=periode_bulan,
            bendahara=bendahara,
            ip_address=ip_address,
            validasi_ketat_periode=False,
        )

    @classmethod
    def perbaruiPotonganTambahanAnggota(
        cls,
        detail_id: int,
        nominal_belanja_toko,
        bendahara: Pengguna,
        ip_address: str = '127.0.0.1',
    ) -> DetailRekapPotongGaji:
        return rekap_notifikasi_service.perbarui_potongan_tambahan_anggota(
            detail_id=detail_id,
            nominal_belanja_toko=nominal_belanja_toko,
            bendahara=bendahara,
            ip_address=ip_address,
        )

    @classmethod
    def konfirmasiPelunasanKolektif(
        cls,
        rekap_id: int,
        bendahara: Pengguna,
        no_ref_bank: str,
        ip_address: str = '127.0.0.1',
    ) -> RekapPotongGaji:
        return rekap_notifikasi_service.konfirmasi_pelunasan_kolektif(
            rekap_id=rekap_id,
            bendahara=bendahara,
            no_ref_bank=no_ref_bank,
            ip_address=ip_address,
        )

    @classmethod
    def eksporFileRekapGaji(cls, rekap_id: int, format_file: str = 'xlsx') -> HttpResponse:
        buffer, filename, content_type = rekap_notifikasi_service.buat_dokumen_rekap_gaji(
            rekap_id=rekap_id,
            format_file=format_file,
            ketat_format=False,
        )
        response = HttpResponse(buffer.getvalue(), content_type=content_type)
        if content_type != 'text/html':
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response

    @classmethod
    def kirimNotifikasiTagihan(
        cls,
        bendahara: Pengguna,
        jadwal_ids: list,
        kanal_list: list = None,
        template_pesan: str = '',
        jadwal_kirim_label: str = 'Setiap tanggal 10',
        ip_address: str = '127.0.0.1',
    ) -> list:
        return rekap_notifikasi_service.kirim_notifikasi_tagihan(
            bendahara=bendahara,
            jadwal_ids=jadwal_ids,
            kanal_list=kanal_list,
            template_pesan=template_pesan,
            jadwal_kirim_label=jadwal_kirim_label,
            ip_address=ip_address,
            ketat_validasi=False,
        )


# ============================================================================
# DJANGO VIEWS: Kelola Angsuran, Cetak Bukti Pembayaran, Rekap Potong Gaji,
#               & Notifikasi Tagihan
# ============================================================================

@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def kelola_angsuran_view(request):
    """
    Menampilkan Halaman Kelola Angsuran & Modal Cetak Bukti Pembayaran
    Sesuai Wireframe:
    - 01_Wireframe_Final_PNG/Kelola Angsuran.png (WD-10)
    - 01_Wireframe_Final_PNG/Cetak Bukti Pembayaran.png (WD-11)
    """
    filter_anggota_id = (request.GET.get('anggota_id') or '').strip()
    filter_akad = (request.GET.get('akad') or '').strip().upper()
    filter_pembiayaan_id = (request.GET.get('pembiayaan_id') or '').strip()

    anggota_id_int = int(filter_anggota_id) if filter_anggota_id.isdigit() else None
    pembiayaan_id_int = int(filter_pembiayaan_id) if filter_pembiayaan_id.isdigit() else None

    ringkasan = rekap_notifikasi_service.ambil_ringkasan_kelola_angsuran(
        anggota_id=anggota_id_int,
        akad=filter_akad,
        pembiayaan_id=pembiayaan_id_int,
    )
    qs_jadwal = rekap_notifikasi_service.ambil_queryset_jadwal_angsuran(
        anggota_id=anggota_id_int,
        akad=filter_akad,
        pembiayaan_id=pembiayaan_id_int,
    )

    paginator = Paginator(qs_jadwal, 8)
    page_obj = paginator.get_page(request.GET.get('page', 1))

    daftar_baris_jadwal = []
    for jdw in page_obj.object_list:
        bukti_terakhir = jdw.pembayaran_list.first()
        daftar_baris_jadwal.append({
            'obj': jdw,
            'bukti': bukti_terakhir,
        })

    kode_cetak = (request.GET.get('cetak') or '').strip()
    pembayaran_cetak = PembayaranAngsuran.cariBuktiAngsuran(kode_cetak) if kode_cetak else None

    pembiayaan_terpilih_obj = None
    if ringkasan['pembiayaan_terpilih']:
        from koperasi.models import Pembiayaan
        pembiayaan_terpilih_obj = (
            Pembiayaan.objects.select_related('jenis_akad', 'anggota')
            .filter(pk=ringkasan['pembiayaan_terpilih']['id'])
            .first()
        )

    context = {
        'active_menu': 'kelola_angsuran',
        'filter_anggota_id': filter_anggota_id,
        'filter_akad': filter_akad,
        'pembiayaan_terpilih': pembiayaan_terpilih_obj,
        'daftar_anggota_pembiayaan': ringkasan['daftar_anggota_pembiayaan'],
        'nama_akad_choices': NamaAkadChoices.choices,
        'metode_bayar_choices': MetodeBayarChoices.choices,
        'total_pembiayaan': ringkasan['total_pembiayaan'],
        'terbayar_nominal': ringkasan['terbayar_nominal'],
        'sisa_nominal': ringkasan['sisa_nominal'],
        'lunas_count': ringkasan['lunas_count'],
        'belum_count': ringkasan['belum_count'],
        'page_obj': page_obj,
        'daftar_baris_jadwal': daftar_baris_jadwal,
        'pembayaran_cetak': pembayaran_cetak,
    }
    return render(request, 'angsuran/kelola_angsuran.html', context)


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def catat_pembayaran_angsuran_view(request, jadwal_id: int):
    """
    Memproses pencatatan pembayaran cicilan angsuran mandiri / potong gaji oleh Bendahara (UC-11).
    """
    if request.method == 'POST':
        try:
            pembayaran = rekap_notifikasi_service.catat_pembayaran_angsuran(
                jadwal_id=jadwal_id,
                bendahara=request.pengguna,
                data_bayar={
                    'nominal_bayar': request.POST.get('nominal_bayar'),
                    'potongan_margin': request.POST.get('potongan_margin', '0.00'),
                    'metode_bayar': request.POST.get('metode_bayar', MetodeBayarChoices.TUNAI),
                    'nomor_referensi': request.POST.get('nomor_referensi'),
                },
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Pembayaran Angsuran ke-{pembayaran.jadwal_angsuran.angsuran_ke} "
                f"({pembayaran.jadwal_angsuran.pembiayaan.no_pembiayaan} — {pembayaran.jadwal_angsuran.pembiayaan.anggota.nama}) "
                f"sebesar Rp {pembayaran.nominal_bayar:,.0f} berhasil dicatat dengan No. Kuitansi {pembayaran.no_kuitansi}.",
            )
            anggota_id = pembayaran.jadwal_angsuran.pembiayaan.anggota_id
            return redirect(f"/angsuran/?anggota_id={anggota_id}&cetak={pembayaran.no_kuitansi}")
        except ValidationError as exc:
            pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, f"Gagal mencatat pembayaran angsuran: {pesan_err}")
        except Exception as exc:
            messages.error(request, f"Terjadi kesalahan: {exc}")

    return redirect('kelola_angsuran')


@login_wajib
def cetak_kuitansi_angsuran_view(request, no_kuitansi: str):
    """
    Menampilkan lembar Kuitansi Bukti Pembayaran Angsuran resmi siap cetak / simpan PDF (UC-13).
    """
    pembayaran = PembayaranAngsuran.cariBuktiAngsuran(no_kuitansi)
    if not pembayaran:
        messages.error(request, f'Bukti pembayaran angsuran {no_kuitansi} tidak ditemukan.')
        return redirect('kelola_angsuran')

    if request.pengguna.peran == PeranPenggunaChoices.ANGGOTA:
        anggota_login = getattr(request.pengguna, 'profil_anggota', None)
        if not anggota_login or pembayaran.jadwal_angsuran.pembiayaan.anggota_id != anggota_login.id:
            messages.error(request, 'Akses ditolak: Anda hanya dapat mencetak kuitansi milik Anda sendiri.')
            return redirect('beranda_anggota')

    return render(
        request,
        'angsuran/kuitansi_angsuran_print.html',
        {'pembayaran': pembayaran},
    )


@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def rekap_potong_gaji_view(request):
    """
    Menampilkan Halaman Rekap Potong Gaji Tanggal 24
    Sesuai Wireframe: 01_Wireframe_Final_PNG/Rekap Potong Gaji.png (WD-12).
    """
    data_rekap = rekap_notifikasi_service.ambil_data_rekap_potong_gaji(
        periode_terpilih=request.GET.get('periode', '')
    )
    rincian_qs = rekap_notifikasi_service.ambil_queryset_detail_rekap(data_rekap['rekap_aktif'])

    paginator = Paginator(rincian_qs, 8)
    page_obj = paginator.get_page(request.GET.get('page', 1))

    context = {
        'active_menu': 'rekap_potong_gaji',
        'periode_terpilih': data_rekap['periode_terpilih'],
        'label_periode_terpilih': data_rekap['label_periode_terpilih'],
        'pilihan_periode': data_rekap['pilihan_periode'],
        'rekap_aktif': data_rekap['rekap_aktif'],
        'total_belanja_toko': data_rekap['total_belanja_toko'],
        'page_obj': page_obj,
    }
    return render(request, 'angsuran/rekap_potong_gaji.html', context)


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def generate_rekap_potong_gaji_view(request):
    """
    Memproses tombol 'Generate Rekap' (One-Click Generator Tanggal 24 — UC-12).
    """
    if request.method == 'POST':
        periode = (request.POST.get('periode') or '').strip()
        try:
            rekap = RekapNotifikasiController.generateRekapPotongGaji(
                periode_bulan=periode,
                bendahara=request.pengguna,
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Rekap Potong Gaji {rekap.kode_rekap} untuk periode {_format_label_periode(rekap.periode_bulan)} "
                f"(Cut-off Tanggal 24) berhasil di-generate dengan total tagihan Rp {rekap.total_tagihan:,.0f}.",
            )
            return redirect(f"/rekap-potong-gaji/?periode={rekap.periode_bulan}")
        except ValidationError as exc:
            pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, f"Gagal men-generate rekap potong gaji: {pesan_err}")
        except Exception as exc:
            messages.error(request, f"Terjadi kesalahan: {exc}")

    return redirect('rekap_potong_gaji')


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def update_potongan_toko_rekap_view(request, detail_id: int):
    """
    Memperbarui nilai potongan Belanja Toko / Sukarela pada salah satu anggota di Rekap Potong Gaji.
    """
    if request.method == 'POST':
        try:
            detail = RekapNotifikasiController.perbaruiPotonganTambahanAnggota(
                detail_id=detail_id,
                nominal_belanja_toko=request.POST.get('nominal_simpanan_sukarela', '0'),
                bendahara=request.pengguna,
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Potongan Belanja Toko / Sukarela untuk {detail.anggota.nama} berhasil diperbarui menjadi "
                f"Rp {detail.nominal_simpanan_sukarela:,.0f}.",
            )
            return redirect(f"/rekap-potong-gaji/?periode={detail.rekap_potong_gaji.periode_bulan}")
        except ValidationError as exc:
            pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, pesan_err)

    return redirect('rekap_potong_gaji')


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def konfirmasi_lunas_rekap_gaji_view(request, rekap_id: int):
    """
    Memproses konfirmasi pelunasan kolektif (batch) setelah dana potong gaji diterima dari Bendahara Gaji Sekolah.
    """
    if request.method == 'POST':
        no_ref = request.POST.get('nomor_referensi_transfer', '')
        try:
            rekap = RekapNotifikasiController.konfirmasiPelunasanKolektif(
                rekap_id=rekap_id,
                bendahara=request.pengguna,
                no_ref_bank=no_ref,
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Pelunasan kolektif Rekap {rekap.kode_rekap} (Ref: {rekap.nomor_referensi_transfer}) berhasil dikonfirmasi. "
                f"Seluruh Simpanan Wajib & Angsuran anggota pada periode ini telah ditandai LUNAS.",
            )
            return redirect(f"/rekap-potong-gaji/?periode={rekap.periode_bulan}")
        except ValidationError as exc:
            pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, pesan_err)

    return redirect('rekap_potong_gaji')


@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def ekspor_rekap_potong_gaji_view(request, rekap_id: int):
    """
    Mengekspor dokumen Rekap Potong Gaji Tanggal 24 ke format Excel (.xlsx) atau PDF (.pdf).
    """
    fmt = request.GET.get('format', 'xlsx')
    return RekapNotifikasiController.eksporFileRekapGaji(rekap_id=rekap_id, format_file=fmt)


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def notifikasi_tagihan_view(request):
    """
    Menampilkan & memproses Halaman Notifikasi Tagihan (Pengingat Tanggal 10 via WhatsApp & Email)
    Sesuai Wireframe: 01_Wireframe_Final_PNG/Notifikasi Tagihan.png (WD-13).
    """
    if request.method == 'POST':
        jadwal_ids = request.POST.getlist('jadwal_ids')
        kanal_list = request.POST.getlist('kanal')
        jadwal_label = request.POST.get('jadwal_pengiriman', 'Setiap tanggal 10')
        isi_pesan_template = request.POST.get('isi_pesan', '')

        try:
            terkirim = RekapNotifikasiController.kirimNotifikasiTagihan(
                bendahara=request.pengguna,
                jadwal_ids=jadwal_ids,
                kanal_list=kanal_list,
                template_pesan=isi_pesan_template,
                jadwal_kirim_label=jadwal_label,
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Berhasil mengirim dan mencatat {len(terkirim)} notifikasi pengingat tagihan "
                f"({', '.join(kanal_list or ['WHATSAPP'])}) dengan jadwal '{jadwal_label}'.",
            )
            return redirect('notifikasi_tagihan')
        except ValidationError as exc:
            pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, pesan_err)

    q = (request.GET.get('q') or '').strip()
    daftar_penerima = rekap_notifikasi_service.ambil_daftar_penerima_notifikasi(q=q)
    riwayat_notifikasi = rekap_notifikasi_service.ambil_queryset_riwayat_notifikasi()[:8]

    context = {
        'active_menu': 'notifikasi_tagihan',
        'q': q,
        'daftar_penerima': daftar_penerima,
        'riwayat_notifikasi': riwayat_notifikasi,
        'template_default': rekap_notifikasi_service.TEMPLATE_NOTIFIKASI_DEFAULT,
    }
    return render(request, 'angsuran/notifikasi_tagihan.html', context)
