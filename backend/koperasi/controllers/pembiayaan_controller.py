"""
PembiayaanController & Views Pembiayaan Syariah, Agunan, Persetujuan Kas (Two-Man Rule),
serta Pencatatan Realisasi Pencairan & Auto-Generate Kartu Angsuran
(Tahap 5 — UC-03, UC-04, UC-06, UC-07 | FR-FIN-01 s.d. FR-FIN-06, BR-01 s.d. BR-05).

Selaras dengan:
- 03_Class_Diagram_SI-KKPRIS.mmd (PembiayaanController)
- Sequence Diagram SQ-03 (Ajukan Pembiayaan & Agunan), SQ-05 (Setujui Pengeluaran Kas),
  dan SQ-06 (Catat Realisasi Pencairan Pembiayaan)
- 7 Wireframe Final Tahap 5:
  10. Ajukan Pembiayaan — Pilih Akad.png (WD-19)
  11. Ajukan Pembiayaan — Nominal & Tenor.png (WD-20)
  12. Ajukan Pembiayaan — Agunan.png (WD-21)
  13. Daftar Pembiayaan.png (WD-08)
  14. Detail Pembiayaan.png (WD-09)
  15. Persetujuan Kas.png (WD-18)
  16. Konfirmasi Persetujuan.png (Modal Konfirmasi Persetujuan Two-Man Rule)
"""

import os
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from django.conf import settings
from django.contrib import messages
from django.core.exceptions import ValidationError
from django.core.files.storage import default_storage
from django.core.paginator import Paginator
from django.db import transaction
from django.db.models import Q, Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.utils.text import get_valid_filename
from koperasi.controllers.auth_controller import (
    _ambil_ip_klien,
    login_wajib,
    peran_wajib,
)
from koperasi.models import (
    Agunan,
    Anggota,
    AuditTrailLog,
    DetailRekapPotongGaji,
    JadwalAngsuran,
    JenisAgunanChoices,
    JenisAkad,
    JenisSimpanan,
    JenisTransaksiSimpananChoices,
    KeputusanOtorisasiChoices,
    MetodeBayarChoices,
    MetodePencairanChoices,
    NamaAkadChoices,
    PembayaranAngsuran,
    Pembiayaan,
    Pengguna,
    PeranPenggunaChoices,
    PersetujuanPembiayaan,
    RealisasiPencairan,
    RekapPotongGaji,
    StatusAnggotaChoices,
    StatusBayarAngsuranChoices,
    StatusPembiayaanChoices,
    TransaksiSimpanan,
)
from koperasi.services import pembiayaan_service
from koperasi.utils import bersihkan_persen, bersihkan_rupiah


def _simpan_berkas_pembiayaan(berkas, subfolder: str, prefix: str) -> str:
    """Menyimpan berkas unggahan (Agunan / Bukti Transfer Pencairan) ke dalam MEDIA_ROOT."""
    return pembiayaan_service.simpan_berkas_pembiayaan(
        berkas, subfolder, prefix, validasi=False
    )


# ============================================================================
# CLASS CONTROLLER: PembiayaanController (Sesuai 03_Class_Diagram_SI-KKPRIS.mmd)
# ============================================================================

class PembiayaanController:
    """
    Controller Pengelolaan Pembiayaan Syariah, Agunan, Otorisasi Pengeluaran Kas (Two-Man Rule),
    dan Pencatatan Realisasi Pencairan SI-KKPRIS.
    Bagian simulasi, pengajuan, dan agunan didelegasikan ke koperasi.services.pembiayaan_service.
    """

    # PENDING PND-05: batas wajib agunan > Rp70 juta terkonfirmasi; syarat agunan lain belum.
    BATAS_AGUNAN_DEFAULT = pembiayaan_service.BATAS_AGUNAN_DEFAULT

    @staticmethod
    def ambilMarginSementara() -> Decimal:
        """
        Margin sementara dari settings.MARGIN_PERSEN_SEMENTARA (env).
        PENDING PND-01: nilai contoh, BUKAN ketetapan koperasi.
        """
        return pembiayaan_service.ambil_margin_sementara()

    @staticmethod
    def generateNoPembiayaan(tahun: int = None) -> str:
        """
        Membangkitkan Nomor Pembiayaan unik dengan format PMB-YYYY-NNN
        (contoh: PMB-2026-001, PMB-2026-002).
        """
        return pembiayaan_service.generate_no_pembiayaan(tahun=tahun)

    @staticmethod
    def hitungNoAntrean(tanggal_pengajuan: date = None) -> int:
        """
        Menghitung nomor antrean pengajuan pembiayaan pada periode bulan berjalan (FR-FIN-04).
        """
        return pembiayaan_service.hitung_no_antrean(tanggal_pengajuan=tanggal_pengajuan)

    @classmethod
    def simulasiPembiayaan(
        cls,
        harga_pokok,
        tenor_bulan: int,
        margin_persen=None,
        batas_agunan: Decimal = None,
    ) -> dict:
        """
        Menghitung simulasi pembiayaan syariah metode margin flat berpresisi Decimal(15,2).
        """
        return pembiayaan_service.simulasi_pembiayaan(
            harga_pokok=harga_pokok,
            tenor_bulan=tenor_bulan,
            margin_persen=margin_persen,
            batas_agunan=batas_agunan or cls.BATAS_AGUNAN_DEFAULT,
        )

    @classmethod
    def inputAgunan(
        cls,
        pembiayaan_id: int,
        data_agunan: dict,
        berkas_agunan=None,
        pengguna_id: int = None,
        ip_address: str = '127.0.0.1',
    ) -> Agunan:
        """
        Menyimpan data dan berkas dokumen agunan (BPKB / Sertifikat) untuk pembiayaan (SQ-03 — UC-04).
        """
        return pembiayaan_service.input_agunan(
            pembiayaan_id=pembiayaan_id,
            data_agunan=data_agunan,
            berkas_agunan=berkas_agunan,
            pengguna_id=pengguna_id,
            ip_address=ip_address,
            validasi_ketat=False,
        )

    @classmethod
    def ajukanPembiayaan(
        cls,
        anggota: Anggota,
        data_pengajuan: dict,
        berkas_agunan=None,
        ip_address: str = '127.0.0.1',
    ) -> Pembiayaan:
        """
        Memvalidasi dan menyimpan pengajuan pembiayaan syariah baru oleh Anggota
        (SQ-03 — UC-03 & UC-04, FR-FIN-01 s.d. FR-FIN-04, BR-01 s.d. BR-03).
        """
        return pembiayaan_service.ajukan_pembiayaan(
            anggota=anggota,
            data_pengajuan=data_pengajuan,
            berkas_agunan=berkas_agunan,
            ip_address=ip_address,
            wajib_berkas_fisik=False,
            validasi_ketat_agunan=False,
        )

    @classmethod
    def verifikasiBendahara(
        cls,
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
        return pembiayaan_service.verifikasi_bendahara(
            pembiayaan_id=pembiayaan_id,
            bendahara=bendahara,
            keputusan=keputusan,
            catatan=catatan,
            ip_address=ip_address,
        )

    @classmethod
    def setujuiPengeluaranKas(
        cls,
        pembiayaan_id: int,
        pejabat: Pengguna,
        keputusan: str,
        catatan: str = '',
        ip_address: str = '127.0.0.1',
    ) -> PersetujuanPembiayaan:
        """
        Memproses otorisasi pengeluaran kas pembiayaan oleh Ketua Koperasi
        (SQ-05 — UC-06, FR-FIN-05, BR-04 Two-Man Rule).
        """
        return pembiayaan_service.setujui_pengeluaran_kas(
            pembiayaan_id=pembiayaan_id,
            pejabat=pejabat,
            keputusan=keputusan,
            catatan=catatan,
            ip_address=ip_address,
        )

    @classmethod
    def catatRealisasiPencairan(
        cls,
        pembiayaan_id: int,
        bendahara: Pengguna,
        data_realisasi: dict,
        berkas_bukti=None,
        ip_address: str = '127.0.0.1',
    ) -> RealisasiPencairan:
        """
        Mencatat realisasi pencairan dana off-system oleh Bendahara setelah disetujui Ketua,
        mengubah status pembiayaan menjadi AKTIF, dan otomatis membangkitkan Kartu Jadwal Angsuran
        (SQ-06 — UC-07, FR-FIN-06, BR-04, BR-05).
        """
        return pembiayaan_service.catat_realisasi_pencairan(
            pembiayaan_id=pembiayaan_id,
            bendahara=bendahara,
            data_realisasi=data_realisasi,
            berkas_bukti=berkas_bukti,
            ip_address=ip_address,
            validasi_ketat=False,
        )

    @classmethod
    def catatPembayaranAngsuran(
        cls,
        jadwal_id: int,
        bendahara: Pengguna,
        data_bayar: dict,
        ip_address: str = '127.0.0.1',
    ) -> PembayaranAngsuran:
        """
        Mencatat pembayaran angsuran bulanan (Cicilan Mandiri / Potong Gaji) serta
        otomatis melunasi kontrak pembiayaan apabila seluruh jadwal angsuran telah LUNAS.
        (Disiapkan sesuai Class Diagram untuk integrasi penuh Tahap 5 & Tahap 6).
        """
        potongan_margin = bersihkan_rupiah(
            data_bayar.get('potongan_margin'), default='0.00'
        )  # PENDING PND-08
        metode_bayar = (data_bayar.get('metode_bayar') or MetodeBayarChoices.TUNAI).strip().upper()

        with transaction.atomic():
            jadwal = get_object_or_404(
                JadwalAngsuran.objects.select_for_update(),
                pk=jadwal_id,
            )
            if jadwal.status_bayar == StatusBayarAngsuranChoices.LUNAS:
                raise ValidationError(
                    f'Angsuran ke-{jadwal.angsuran_ke} sudah berstatus LUNAS dan tidak dapat dibayar ulang.'
                )

            no_kuitansi = (data_bayar.get('no_kuitansi') or '').strip()
            if not no_kuitansi:
                no_kuitansi = f"KUI-ANG-{jadwal.pembiayaan.id}-{jadwal.angsuran_ke:02d}-{timezone.now():%H%M%S}"

            nominal_bayar = bersihkan_rupiah(
                data_bayar.get('nominal_bayar') or jadwal.jumlah_angsuran
            )

            pembayaran = PembayaranAngsuran.simpanPembayaranAngsuran(
                jadwal_id=jadwal.id,
                data_bayar={
                    'bendahara_id': bendahara.id,
                    'rekap_potong_gaji_id': data_bayar.get('rekap_potong_gaji_id'),
                    'no_kuitansi': no_kuitansi,
                    'nominal_bayar': nominal_bayar,
                    'potongan_margin': potongan_margin,
                    'metode_bayar': metode_bayar,
                    'nomor_referensi': data_bayar.get('nomor_referensi'),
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

    @classmethod
    def konfirmasiPelunasanBatch(
        cls,
        rekap_id: int,
        bendahara: Pengguna,
        no_ref_bank: str,
        ip_address: str = '127.0.0.1',
    ) -> bool:
        """
        Mengonfirmasi pelunasan kolektif rekap potong gaji tanggal 24 secara batch
        (Disiapkan sesuai Class Diagram untuk integrasi penuh Tahap 6).
        """
        rekap = get_object_or_404(RekapPotongGaji, pk=rekap_id)
        with transaction.atomic():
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


# ============================================================================
# HELPER STATISTIK & PROGRESS BAR PEMBIAYAAN
# ============================================================================

def _rakit_baris_pembiayaan(qs_pembiayaan):
    """Menyiapkan struktur data baris pembiayaan lengkap dengan progress cicilan & agunan."""
    return pembiayaan_service.rakit_baris_pembiayaan(qs_pembiayaan)


# ============================================================================
# DJANGO VIEWS: Daftar Pembiayaan, Ajukan Pembiayaan (3 Step), Detail,
#               Persetujuan Kas Ketua & Realisasi Pencairan Bendahara
# ============================================================================

@login_wajib
def kelola_pembiayaan_router_view(request):
    """
    Rute utama /pembiayaan/:
    - BENDAHARA / KETUA -> menampilkan halaman Daftar Pembiayaan (WD-08)
    - ANGGOTA -> menampilkan halaman Pembiayaan Saya (daftar kontrak & pengajuan pribadi)
    """
    if request.pengguna.peran in (PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA):
        return daftar_pembiayaan_pengurus_view(request)
    return pembiayaan_saya_anggota_view(request)


@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def daftar_pembiayaan_pengurus_view(request):
    """
    Menampilkan Halaman Daftar Pembiayaan untuk Bendahara & Ketua
    Sesuai Wireframe: 01_Wireframe_Final_PNG/Daftar Pembiayaan.png (WD-08).
    """
    ringkasan = pembiayaan_service.ambil_ringkasan_daftar_pembiayaan()
    q = (request.GET.get('q') or '').strip()
    filter_akad = (request.GET.get('akad') or '').strip().upper()
    filter_status = (request.GET.get('status') or '').strip().upper()

    qs_pembiayaan = pembiayaan_service.ambil_queryset_pembiayaan(
        q=q,
        akad=filter_akad,
        status_filter=filter_status,
    )

    paginator = Paginator(qs_pembiayaan, 6)
    page_obj = paginator.get_page(request.GET.get('page', 1))
    daftar_baris = _rakit_baris_pembiayaan(page_obj.object_list)

    context = {
        'active_menu': 'pembiayaan_syariah',
        'total_pembiayaan': ringkasan['total_pembiayaan'],
        'jumlah_kontrak_total': ringkasan['jumlah_kontrak_total'],
        'jumlah_pembiayaan_aktif': ringkasan['jumlah_pembiayaan_aktif'],
        'nominal_pembiayaan_aktif': ringkasan['nominal_pembiayaan_aktif'],
        'total_angsuran_masuk': ringkasan['total_angsuran_masuk'],
        'jumlah_cicilan_masuk': ringkasan['jumlah_cicilan_masuk'],
        'sisa_pembiayaan': ringkasan['sisa_pembiayaan'],
        'menunggu_tindakan_count': ringkasan['menunggu_tindakan_count'],
        'q': q,
        'filter_akad': filter_akad,
        'filter_status': filter_status,
        'nama_akad_choices': NamaAkadChoices.choices,
        'status_pembiayaan_choices': StatusPembiayaanChoices.choices,
        'page_obj': page_obj,
        'daftar_baris': daftar_baris,
        'hari_ini': ringkasan['tanggal_hari_ini'],
        'periode_buka': ringkasan['periode_buka'],
    }
    return render(request, 'pembiayaan/daftar_pembiayaan.html', context)


@peran_wajib(PeranPenggunaChoices.ANGGOTA)
def pembiayaan_saya_anggota_view(request):
    """
    Menampilkan Halaman Portal Mandiri 'Pembiayaan Saya' untuk Anggota.
    Memuat ringkasan pembiayaan milik anggota, status antrean & persetujuan,
    serta akses langsung ke Detail Pembiayaan & Ajukan Pembiayaan Baru.
    """
    anggota = getattr(request.pengguna, 'profil_anggota', None)
    if not anggota:
        messages.error(request, 'Profil keanggotaan tidak ditemukan.')
        return redirect('beranda_anggota')

    qs_milik = pembiayaan_service.ambil_queryset_pembiayaan_saya(request.pengguna)
    daftar_baris = _rakit_baris_pembiayaan(qs_milik)
    ringkasan = pembiayaan_service.ambil_ringkasan_pembiayaan_saya(request.pengguna)

    context = {
        'active_menu': 'pembiayaan_syariah',
        'anggota': anggota,
        'daftar_baris': daftar_baris,
        'total_pokok_anggota': ringkasan['total_pokok_anggota'],
        'sisa_kewajiban_anggota': ringkasan['sisa_kewajiban_anggota'],
        'total_terbayar_anggota': ringkasan['total_terbayar_anggota'],
        'hari_ini': ringkasan['tanggal_hari_ini'],
        'periode_buka': ringkasan['periode_buka'],
    }
    return render(request, 'pembiayaan/pembiayaan_saya.html', context)


@peran_wajib(PeranPenggunaChoices.ANGGOTA)
def ajukan_pembiayaan_view(request):
    """
    Menampilkan & memproses Wizard 3 Langkah 'Ajukan Pembiayaan' untuk Anggota
    Sesuai 3 Wireframe Final:
    - Step 1: Ajukan Pembiayaan — Pilih Akad.png (WD-19)
    - Step 2: Ajukan Pembiayaan — Nominal & Tenor.png (WD-20)
    - Step 3: Ajukan Pembiayaan — Agunan.png (WD-21)
    """
    anggota = getattr(request.pengguna, 'profil_anggota', None)
    if not anggota:
        messages.error(request, 'Profil keanggotaan tidak ditemukan pada akun ini.')
        return redirect('beranda_anggota')

    kartu_akad_list = pembiayaan_service.ambil_daftar_kartu_akad()

    step_aktif = request.GET.get('step', '1').strip()
    if step_aktif not in ('1', '2', '3'):
        step_aktif = '1'

    if request.method == 'POST':
        try:
            pembiayaan_baru = PembiayaanController.ajukanPembiayaan(
                anggota=anggota,
                data_pengajuan=request.POST,
                berkas_agunan=request.FILES.get('berkas_agunan'),
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Pengajuan pembiayaan {pembiayaan_baru.no_pembiayaan} ({pembiayaan_baru.jenis_akad.get_nama_display()}) "
                f"sebesar Rp {pembiayaan_baru.harga_pokok:,.0f} berhasil dikirim dengan Nomor Antrean #{pembiayaan_baru.no_antrean}.",
            )
            return redirect('detail_pembiayaan', pembiayaan_id=pembiayaan_baru.id)
        except ValidationError as exc:
            pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, f"Pengajuan belum dapat diproses: {pesan_err}")
            if 'agunan' in pesan_err.lower():
                step_aktif = '3'
            elif 'tenor' in pesan_err.lower() or 'nominal' in pesan_err.lower():
                step_aktif = '2'
        except Exception as exc:
            messages.error(request, f"Terjadi kesalahan saat menyimpan pengajuan: {exc}")

    hari_ini = pembiayaan_service.ambil_tanggal_hari_ini()
    periode_buka = 1 <= hari_ini.day <= 20
    pilihan_tenor = list(pembiayaan_service.PILIHAN_TENOR_DEFAULT)

    context = {
        'active_menu': 'ajukan_pembiayaan',
        'anggota': anggota,
        'kartu_akad_list': kartu_akad_list,
        'jenis_agunan_choices': JenisAgunanChoices.choices,
        'pilihan_tenor': pilihan_tenor,
        'step_aktif': step_aktif,
        'hari_ini': hari_ini,
        'periode_buka': periode_buka,
        'no_antrean_berikutnya': PembiayaanController.hitungNoAntrean(hari_ini),
        'default_margin_persen': PembiayaanController.ambilMarginSementara(),  # PENDING PND-01
        'batas_agunan': PembiayaanController.BATAS_AGUNAN_DEFAULT,
        'form_post': request.POST if request.method == 'POST' else {},
    }
    return render(request, 'pembiayaan/ajukan_pembiayaan.html', context)


@login_wajib
def detail_pembiayaan_view(request, pembiayaan_id: int):
    """
    Menampilkan Halaman Detail Pembiayaan (Ringkasan Akad, Jadwal Angsuran, Status Persetujuan,
    & Tombol Catat Realisasi Pencairan)
    Sesuai Wireframe: 01_Wireframe_Final_PNG/Detail Pembiayaan.png (WD-09).
    """
    from django.core.exceptions import PermissionDenied

    try:
        detail = pembiayaan_service.ambil_detail_pembiayaan(request.pengguna, pembiayaan_id)
    except PermissionDenied as exc:
        messages.error(request, str(exc))
        return redirect('kelola_pembiayaan')

    paginator = Paginator(detail['jadwal_mentah'], 6)
    page_obj = paginator.get_page(request.GET.get('page', 1))

    context = {
        'active_menu': 'pembiayaan_syariah',
        'pembiayaan': detail['pembiayaan'],
        'simulasi': detail['simulasi'],
        'jadwal_sudah_terbit': detail['jadwal_sudah_terbit'],
        'page_obj': page_obj,
        'daftar_agunan': detail['daftar_agunan'],
        'log_verifikasi_bendahara': detail['log_verifikasi_bendahara'],
        'log_persetujuan_ketua': detail['log_persetujuan_ketua'],
        'realisasi_obj': detail['realisasi_obj'],
        'step_diajukan_selesai': detail['step_diajukan_selesai'],
        'step_ketua_selesai': detail['step_ketua_selesai'],
        'step_realisasi_selesai': detail['step_realisasi_selesai'],
        'metode_pencairan_choices': MetodePencairanChoices.choices,
        'hari_ini_iso': pembiayaan_service.ambil_tanggal_hari_ini().isoformat(),
    }
    return render(request, 'pembiayaan/detail_pembiayaan.html', context)


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def verifikasi_bendahara_view(request, pembiayaan_id: int):
    """
    Memproses aksi Verifikasi Administrasi Level 1 oleh Bendahara (teruskan ke Ketua atau tolak).
    """
    if request.method == 'POST':
        keputusan = request.POST.get('keputusan', KeputusanOtorisasiChoices.DISETUJUI)
        catatan = request.POST.get('catatan', '')
        try:
            persetujuan = PembiayaanController.verifikasiBendahara(
                pembiayaan_id=pembiayaan_id,
                bendahara=request.pengguna,
                keputusan=keputusan,
                catatan=catatan,
                ip_address=_ambil_ip_klien(request),
            )
            if persetujuan.keputusan == KeputusanOtorisasiChoices.DISETUJUI:
                messages.success(
                    request,
                    f"Pengajuan {persetujuan.pembiayaan.no_pembiayaan} berhasil diverifikasi Bendahara dan diteruskan ke antrean Persetujuan Kas Ketua.",
                )
            else:
                messages.warning(
                    request,
                    f"Pengajuan {persetujuan.pembiayaan.no_pembiayaan} telah ditolak pada tahap verifikasi Bendahara.",
                )
        except ValidationError as exc:
            pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, pesan_err)

    return redirect('detail_pembiayaan', pembiayaan_id=pembiayaan_id)


@peran_wajib(PeranPenggunaChoices.BENDAHARA)
def catat_realisasi_pencairan_view(request, pembiayaan_id: int):
    """
    Memproses form Modal 'Catat Realisasi Pencairan' pada halaman Detail Pembiayaan (WD-09)
    oleh Bendahara (SQ-06 — UC-07).
    """
    if request.method == 'POST':
        try:
            realisasi = PembiayaanController.catatRealisasiPencairan(
                pembiayaan_id=pembiayaan_id,
                bendahara=request.pengguna,
                data_realisasi={
                    'tanggal_realisasi': request.POST.get('tanggal_realisasi') or date.today(),
                    'metode_pencairan': request.POST.get('metode_pencairan'),
                    'nomor_referensi_bank': request.POST.get('nomor_referensi_bank'),
                    'nominal_cair': request.POST.get('nominal_cair'),
                },
                berkas_bukti=request.FILES.get('bukti_transfer'),
                ip_address=_ambil_ip_klien(request),
            )
            messages.success(
                request,
                f"Realisasi pencairan pembiayaan {realisasi.pembiayaan.no_pembiayaan} sebesar "
                f"Rp {realisasi.nominal_cair:,.0f} (Ref: {realisasi.nomor_referensi_bank}) berhasil dicatat. "
                f"Status kini Aktif Berjalan dan Kartu Jadwal Angsuran ({realisasi.pembiayaan.tenor_bulan} bulan) telah diterbitkan.",
            )
        except ValidationError as exc:
            pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, f"Gagal mencatat realisasi pencairan: {pesan_err}")
        except Exception as exc:
            messages.error(request, f"Terjadi kesalahan saat mencatat realisasi: {exc}")

    return redirect('detail_pembiayaan', pembiayaan_id=pembiayaan_id)


@peran_wajib(PeranPenggunaChoices.KETUA, PeranPenggunaChoices.BENDAHARA)
def persetujuan_kas_view(request):
    """
    Menampilkan Halaman Persetujuan Kas & Modal Konfirmasi Persetujuan (Two-Man Rule)
    Sesuai Wireframe:
    - 01_Wireframe_Final_PNG/Persetujuan Kas.png (WD-18)
    - 01_Wireframe_Final_PNG/Konfirmasi Persetujuan.png
    """
    ringkasan = pembiayaan_service.ambil_ringkasan_persetujuan_kas()
    daftar_semua = pembiayaan_service.ambil_daftar_persetujuan_kas()

    paginator = Paginator(daftar_semua, 6)
    page_obj = paginator.get_page(request.GET.get('page', 1))
    daftar_baris = _rakit_baris_pembiayaan(page_obj.object_list)

    context = {
        'active_menu': 'persetujuan_kas',
        'total_pengajuan_count': ringkasan['total_pengajuan_count'],
        'total_pengajuan_nominal': ringkasan['total_pengajuan_nominal'],
        'menunggu_count': ringkasan['menunggu_count'],
        'menunggu_nominal': ringkasan['menunggu_nominal'],
        'disetujui_count': ringkasan['disetujui_count'],
        'disetujui_nominal': ringkasan['disetujui_nominal'],
        'page_obj': page_obj,
        'daftar_baris': daftar_baris,
    }
    return render(request, 'pembiayaan/persetujuan_kas.html', context)


@peran_wajib(PeranPenggunaChoices.KETUA)
def proses_persetujuan_kas_view(request, pembiayaan_id: int):
    """
    Memproses tombol 'Setujui' atau 'Tolak' dari halaman Persetujuan Kas / Modal Konfirmasi Persetujuan
    oleh Ketua Koperasi (Two-Man Rule — SQ-05, UC-06).
    """
    if request.method == 'POST':
        keputusan = request.POST.get('keputusan', KeputusanOtorisasiChoices.DISETUJUI)
        catatan = request.POST.get('catatan', '')
        try:
            persetujuan = PembiayaanController.setujuiPengeluaranKas(
                pembiayaan_id=pembiayaan_id,
                pejabat=request.pengguna,
                keputusan=keputusan,
                catatan=catatan,
                ip_address=_ambil_ip_klien(request),
            )
            if persetujuan.keputusan == KeputusanOtorisasiChoices.DISETUJUI:
                messages.success(
                    request,
                    f"Pengeluaran kas untuk pembiayaan {persetujuan.pembiayaan.no_pembiayaan} "
                    f"({persetujuan.pembiayaan.anggota.nama} — Rp {persetujuan.pembiayaan.harga_pokok:,.0f}) "
                    f"telah DISETUJUI oleh Ketua. Bendahara kini dapat mencatat realisasi pencairan.",
                )
            else:
                messages.warning(
                    request,
                    f"Permohonan pengeluaran kas pembiayaan {persetujuan.pembiayaan.no_pembiayaan} "
                    f"({persetujuan.pembiayaan.anggota.nama}) telah DITOLAK oleh Ketua.",
                )
        except ValidationError as exc:
            pesan_err = '; '.join(exc.messages) if hasattr(exc, 'messages') else str(exc)
            messages.error(request, f"Gagal memproses otorisasi kas: {pesan_err}")

    next_url = request.POST.get('next') or 'persetujuan_kas'
    return redirect(next_url)


@peran_wajib(PeranPenggunaChoices.BENDAHARA, PeranPenggunaChoices.KETUA)
def ekspor_pembiayaan_excel_view(request):
    """
    Mengekspor daftar kontrak pembiayaan syariah ke berkas Microsoft Excel (.xlsx)
    sesuai tombol 'Ekspor' pada Wireframe Daftar Pembiayaan.png (WD-08).
    """
    q = (request.GET.get('q') or '').strip()
    filter_akad = (request.GET.get('akad') or '').strip().upper()
    filter_status = (request.GET.get('status') or '').strip().upper()

    output, filename = pembiayaan_service.buat_excel_daftar_pembiayaan(
        q=q,
        akad=filter_akad,
        status_filter=filter_status,
    )
    response = HttpResponse(
        output.getvalue(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response
