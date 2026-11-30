"""
Unit Test untuk 16 Model, Aturan Bisnis Utama, Invarian Finansial, Keamanan,
Template PDF, dan Penyajian SPA Produksi SI-KKPRIS (SRS v4.0).
"""

import os
from datetime import date
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import openpyxl
from pypdf import PdfReader
from django.core.exceptions import ImproperlyConfigured, ValidationError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.template.loader import get_template
from django.test import RequestFactory, TestCase, override_settings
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
    KanalNotifikasiChoices,
    KeputusanOtorisasiChoices,
    MetodeBayarChoices,
    MetodePencairanChoices,
    NotifikasiTagihan,
    PembayaranAngsuran,
    Pembiayaan,
    Pengguna,
    PengunduranDiri,
    PersetujuanPembiayaan,
    RealisasiPencairan,
    RekapPotongGaji,
    StatusAnggotaChoices,
    StatusBayarAngsuranChoices,
    StatusPembiayaanChoices,
    TransaksiSimpanan,
)
from koperasi.services import (
    auth_service,
    laporan_service,
    pembiayaan_service,
    rekap_notifikasi_service,
    simpanan_service,
)


@override_settings(SEED_PASSWORD='dummy-test-pass-14b')
class SIKKPRISModelsTestCase(TestCase):
    TEST_SEED_PASSWORD = 'dummy-test-pass-14b'

    def setUp(self):
        call_command('seed_master', verbosity=0)
        self.ketua = Pengguna.objects.get(username='ketua01')
        self.bendahara = Pengguna.objects.get(username='bendahara01')
        self.anggota = Anggota.objects.get(no_anggota='KKP-2026-001')

    def test_01_autentikasi_dan_audit_log(self):
        user_valid = Pengguna.verifikasiKredensial('bendahara01', self.TEST_SEED_PASSWORD)
        self.assertIsNotNone(user_valid)
        self.assertEqual(user_valid.peran, 'BENDAHARA')

        log = AuditTrailLog.catatLogAudit(
            pengguna_id=self.bendahara.id,
            aksi='LOGIN',
            nama_tabel='pengguna',
            record_id=self.bendahara.id,
            detail='Login berhasil ke sistem SI-KKPRIS',
        )
        self.assertEqual(AuditTrailLog.objects.count(), 1)
        self.assertEqual(log.nama_tabel, 'pengguna')

    def test_02_simpanan_terkunci_vs_sukarela(self):
        spk = JenisSimpanan.objects.get(kode='SPK')
        shr = JenisSimpanan.objects.get(kode='SHR')

        TransaksiSimpanan.simpanMutasiSimpanan({
            'anggota_id': self.anggota.id,
            'jenis_simpanan_id': spk.id,
            'bendahara_id': self.bendahara.id,
            'no_kuitansi': 'KUI-SMP-001',
            'jenis_transaksi': JenisTransaksiSimpananChoices.SETOR,
            'nominal': Decimal('350000.00'),
        })

        with self.assertRaises(ValidationError):
            TransaksiSimpanan.simpanMutasiSimpanan({
                'anggota_id': self.anggota.id,
                'jenis_simpanan_id': spk.id,
                'bendahara_id': self.bendahara.id,
                'no_kuitansi': 'KUI-SMP-002',
                'jenis_transaksi': JenisTransaksiSimpananChoices.TARIK,
                'nominal': Decimal('100000.00'),
            })

        TransaksiSimpanan.simpanMutasiSimpanan({
            'anggota_id': self.anggota.id,
            'jenis_simpanan_id': shr.id,
            'bendahara_id': self.bendahara.id,
            'no_kuitansi': 'KUI-SMP-003',
            'jenis_transaksi': JenisTransaksiSimpananChoices.SETOR,
            'nominal': Decimal('500000.00'),
        })
        mutasi_tarik = TransaksiSimpanan.simpanMutasiSimpanan({
            'anggota_id': self.anggota.id,
            'jenis_simpanan_id': shr.id,
            'bendahara_id': self.bendahara.id,
            'no_kuitansi': 'KUI-SMP-004',
            'jenis_transaksi': JenisTransaksiSimpananChoices.TARIK,
            'nominal': Decimal('200000.00'),
        })
        self.assertEqual(mutasi_tarik.saldo_sesudah, Decimal('300000.00'))
        self.assertEqual(
            TransaksiSimpanan.hitungTotalSimpananAnggota(self.anggota.id),
            Decimal('650000.00'),
        )

    def test_03_alur_pembiayaan_agunan_approval_realisasi_rekap_dan_resign(self):
        akad_mrb = JenisAkad.objects.get(kode='AKD-MRB')

        with self.assertRaises(ValidationError):
            Pembiayaan.simpanPengajuanBaru({
                'no_pembiayaan': 'PMB-2026-ERR',
                'anggota_id': self.anggota.id,
                'jenis_akad_id': akad_mrb.id,
                'tanggal_pengajuan': date(2026, 11, 25),
                'harga_pokok': Decimal('12000000.00'),
                'margin_persen': Decimal('1.00'),
                'tenor_bulan': 12,
                'no_antrean': 1,
                'tujuan_pembiayaan': 'Pembelian Laptop Kerja',
            })

        pembiayaan = Pembiayaan.simpanPengajuanBaru({
            'no_pembiayaan': 'PMB-2026-001',
            'anggota_id': self.anggota.id,
            'jenis_akad_id': akad_mrb.id,
            'tanggal_pengajuan': date(2026, 11, 15),
            'harga_pokok': Decimal('80000000.00'),
            'margin_persen': Decimal('1.00'),
            'tenor_bulan': 10,
            'no_antrean': 1,
            'tujuan_pembiayaan': 'Renovasi Rumah (> Rp70 Juta)',
        })
        self.assertEqual(pembiayaan.total_margin, Decimal('8000000.00'))
        self.assertEqual(pembiayaan.total_kewajiban, Decimal('88000000.00'))
        self.assertEqual(pembiayaan.angsuran_bulanan, Decimal('8800000.00'))

        agunan = Agunan.simpanDataAgunan(pembiayaan.id, {
            'jenis_agunan': JenisAgunanChoices.BPKB_MOBIL,
            'no_registrasi': 'BA-1234-PK',
            'nilai_taksiran': Decimal('120000000.00'),
            'berkas_url': 'media/agunan/bpkb_ba1234pk.pdf',
        })
        self.assertEqual(agunan.pembiayaan_id, pembiayaan.id)

        with self.assertRaises(ValidationError):
            RealisasiPencairan.simpanRealisasiPencairan(pembiayaan.id, {
                'bendahara_id': self.bendahara.id,
                'metode_pencairan': MetodePencairanChoices.TRANSFER_BANK,
                'nomor_referensi_bank': 'REF-BNI-001',
                'nominal_cair': Decimal('80000000.00'),
                'bukti_transfer_url': 'media/pencairan/ref001.pdf',
            })

        PersetujuanPembiayaan.simpanKeputusanOtorisasi(
            pembiayaan_id=pembiayaan.id,
            pejabat_id=self.ketua.id,
            keputusan=KeputusanOtorisasiChoices.DISETUJUI,
            catatan='Likuiditas kas mencukupi, disetujui cair.',
            level_persetujuan=2,
        )
        Pembiayaan.perbaruiStatusPembiayaan(pembiayaan.id, StatusPembiayaanChoices.DISETUJUI_KETUA)

        realisasi = RealisasiPencairan.simpanRealisasiPencairan(pembiayaan.id, {
            'bendahara_id': self.bendahara.id,
            'tanggal_realisasi': date(2026, 11, 16),
            'metode_pencairan': MetodePencairanChoices.TRANSFER_BANK,
            'nomor_referensi_bank': 'REF-BNI-001',
            'nominal_cair': Decimal('80000000.00'),
            'bukti_transfer_url': 'media/pencairan/ref001.pdf',
        })
        self.assertEqual(realisasi.nominal_cair, Decimal('80000000.00'))
        Pembiayaan.perbaruiStatusPembiayaan(
            pembiayaan.id,
            StatusPembiayaanChoices.AKTIF,
            tanggal_cair=date(2026, 11, 16),
        )

        jadwal_list = JadwalAngsuran.generateJadwalAngsuran(
            pembiayaan_id=pembiayaan.id,
            tenor_bulan=10,
            porsi_pokok=Decimal('8000000.00'),
            porsi_margin=Decimal('800000.00'),
            tanggal_mulai=date(2026, 11, 16),
        )
        self.assertEqual(len(jadwal_list), 10)
        jadwal_pertama = JadwalAngsuran.objects.get(pembiayaan=pembiayaan, angsuran_ke=1)

        NotifikasiTagihan.simpanLogNotifikasi({
            'anggota_id': self.anggota.id,
            'jadwal_angsuran_id': jadwal_pertama.id,
            'bendahara_id': self.bendahara.id,
            'kanal_kirim': KanalNotifikasiChoices.WHATSAPP,
            'tujuan_kirim': self.anggota.no_hp,
            'isi_pesan': 'Pengingat tagihan angsuran ke-1 SI-KKPRIS.',
        })
        self.assertEqual(NotifikasiTagihan.objects.count(), 1)

        rekap = RekapPotongGaji.buatHeaderRekap('2026-12', self.bendahara.id)
        DetailRekapPotongGaji.simpanRincianRekapAnggota(rekap.id, [{
            'anggota_id': self.anggota.id,
            'jadwal_angsuran_id': jadwal_pertama.id,
            'nominal_simpanan_wajib': Decimal('150000.00'),
            'nominal_simpanan_sukarela': Decimal('0.00'),
            'nominal_angsuran': Decimal('8800000.00'),
            'subtotal_potongan': Decimal('8950000.00'),
        }])
        self.assertEqual(DetailRekapPotongGaji.objects.count(), 1)

        bayar = PembayaranAngsuran.simpanPembayaranAngsuran(jadwal_pertama.id, {
            'bendahara_id': self.bendahara.id,
            'rekap_potong_gaji_id': rekap.id,
            'no_kuitansi': 'KUI-ANG-001',
            'nominal_bayar': Decimal('8800000.00'),
            'metode_bayar': MetodeBayarChoices.POTONG_GAJI,
        })
        jadwal_pertama.refresh_from_db()
        self.assertEqual(jadwal_pertama.status_bayar, StatusBayarAngsuranChoices.LUNAS)
        self.assertEqual(bayar.nominal_bayar, Decimal('8800000.00'))

        resign = PengunduranDiri.simpanPermohonanResign(
            anggota_id=self.anggota.id,
            alasan='Pindah Tugas ke Provinsi Lain',
            surat_url='media/resign/surat_anggota01.pdf',
        )
        self.anggota.refresh_from_db()
        self.assertEqual(self.anggota.status, StatusAnggotaChoices.PROSES_RESIGN)
        self.assertEqual(resign.total_kewajiban_pembiayaan, Decimal('79200000.00'))

    def test_04_template_pdf_dan_spa_produksi(self):
        """Memastikan 6 template PDF tersedia di backend/koperasi/templates/ dan SPA catch-all bekerja."""
        for tpl_name in (
            'simpanan/_kuitansi_isi.html',
            'simpanan/kuitansi_simpanan_pdf.html',
            'angsuran/_kuitansi_isi.html',
            'angsuran/kuitansi_angsuran_pdf.html',
            'angsuran/rekap_potong_gaji_pdf.html',
            'laporan/laporan_keuangan_pdf.html',
        ):
            tpl = get_template(tpl_name)
            self.assertIn('koperasi/templates', str(tpl.origin.name).replace('\\', '/'))

        with TemporaryDirectory() as tmp_dir:
            dist_path = Path(tmp_dir)
            (dist_path / 'index.html').write_text(
                '<!doctype html><html><body><div id="root"></div></body></html>',
                encoding='utf-8',
            )
            with override_settings(WEB_DIST_DIR=dist_path):
                resp_root = self.client.get('/')
                self.assertEqual(resp_root.status_code, 200)
                self.assertIn('<div id="root"></div>', resp_root.content.decode('utf-8'))

                resp_route = self.client.get('/laporan')
                self.assertEqual(resp_route.status_code, 200)
                self.assertIn('<div id="root"></div>', resp_route.content.decode('utf-8'))

                resp_api_404 = self.client.get('/api/v1/tidak-ditemukan/')
                self.assertEqual(resp_api_404.status_code, 404)

    @override_settings(MARGIN_PERSEN_SEMENTARA=Decimal('1.50'))
    def test_11_simulasi_pakai_margin_sementara_dari_settings(self):
        """Memastikan simulasi pembiayaan membaca settings.MARGIN_PERSEN_SEMENTARA (PENDING PND-01)."""
        self.assertEqual(pembiayaan_service.ambil_margin_sementara(), Decimal('1.50'))

        hasil = pembiayaan_service.simulasi_pembiayaan(
            harga_pokok=Decimal('10000000.00'),
            tenor_bulan=10,
        )
        self.assertEqual(hasil['margin_persen'], Decimal('1.50'))
        self.assertEqual(hasil['porsi_pokok'], Decimal('1000000.00'))
        self.assertEqual(hasil['porsi_margin'], Decimal('150000.00'))
        self.assertEqual(hasil['total_margin'], Decimal('1500000.00'))
        self.assertEqual(hasil['total_kewajiban'], Decimal('11500000.00'))
        self.assertEqual(hasil['angsuran_bulanan'], Decimal('1150000.00'))

    @override_settings(SEED_PASSWORD='')
    def test_12_seed_master_wajib_seed_password_dari_env(self):
        """Memastikan seed_master menolak jalan jika SEED_PASSWORD kosong (tidak hardcoded)."""
        with patch.dict(os.environ, {'SEED_PASSWORD': ''}):
            with self.assertRaises(CommandError):
                call_command('seed_master', verbosity=0)

    def test_13_invarian_pembulatan_angsuran_terakhir(self):
        """
        Memastikan angsuran terakhir menyerap sisa pembulatan pokok sehingga
        sum(porsi_pokok) == harga_pokok dan sum(jumlah_angsuran) == total_kewajiban.
        """
        akad_mrb = JenisAkad.objects.get(kode='AKD-MRB')

        kasus = [
            (
                'PMB-INV-A',
                Decimal('10000000.00'),
                Decimal('1.00'),
                7,
                Decimal('1528571.43'),
                Decimal('1528571.42'),
                Decimal('10700000.00'),
            ),
            (
                'PMB-INV-B',
                Decimal('70000000.00'),
                Decimal('1.00'),
                72,
                Decimal('1672222.22'),
                Decimal('1672222.38'),
                Decimal('120400000.00'),
            ),
            (
                'PMB-INV-C',
                Decimal('25000000.00'),
                Decimal('1.00'),
                11,
                None,
                None,
                Decimal('27750000.00'),
            ),
            (
                'PMB-INV-D',
                Decimal('5000000.00'),
                Decimal('0.00'),
                10,
                Decimal('500000.00'),
                Decimal('500000.00'),
                Decimal('5000000.00'),
            ),
        ]

        for idx, (kode, pokok, margin, tenor, reg_exp, akhir_exp, total_exp) in enumerate(kasus, start=1):
            rincian = Pembiayaan.hitungRincianAngsuran(pokok, margin, tenor)
            self.assertEqual(len(rincian), tenor)
            self.assertEqual(sum(r[0] for r in rincian), pokok)
            self.assertEqual(sum(r[2] for r in rincian), total_exp)
            if reg_exp is not None:
                for _, _, jumlah_ke in rincian[:-1]:
                    self.assertEqual(jumlah_ke, reg_exp)
            if akhir_exp is not None:
                self.assertEqual(rincian[-1][2], akhir_exp)

            pmb = Pembiayaan.simpanPengajuanBaru({
                'no_pembiayaan': kode,
                'anggota_id': self.anggota.id,
                'jenis_akad_id': akad_mrb.id,
                'tanggal_pengajuan': date(2026, 11, 10),
                'harga_pokok': pokok,
                'margin_persen': margin,
                'tenor_bulan': tenor,
                'no_antrean': idx,
                'tujuan_pembiayaan': f'Uji Invarian {kode}',
            })
            self.assertEqual(pmb.total_kewajiban, total_exp)

            jadwal = JadwalAngsuran.generateJadwalAngsuran(
                pembiayaan_id=pmb.id,
                tenor_bulan=pmb.tenor_bulan,
                harga_pokok=pmb.harga_pokok,
                margin_persen=pmb.margin_persen,
                tanggal_mulai=date(2026, 11, 12),
            )
            self.assertEqual(len(jadwal), tenor)
            self.assertEqual(sum(j.porsi_pokok for j in jadwal), pokok)
            self.assertEqual(sum(j.jumlah_angsuran for j in jadwal), pmb.total_kewajiban)
            if akhir_exp is not None:
                self.assertEqual(jadwal[-1].jumlah_angsuran, akhir_exp)

        pmb_pratinjau = Pembiayaan.simpanPengajuanBaru({
            'no_pembiayaan': 'PMB-INV-PRATINJAU',
            'anggota_id': self.anggota.id,
            'jenis_akad_id': akad_mrb.id,
            'tanggal_pengajuan': date(2026, 11, 10),
            'harga_pokok': Decimal('10000000.00'),
            'margin_persen': Decimal('1.00'),
            'tenor_bulan': 7,
            'no_antrean': 99,
            'tujuan_pembiayaan': 'Uji Pratinjau Pembulatan',
        })
        baris_pratinjau = pembiayaan_service.buat_pratinjau_jadwal_angsuran(pmb_pratinjau)
        self.assertEqual(baris_pratinjau[-1]['angsuran_ke'], 7)
        self.assertEqual(baris_pratinjau[-1]['jumlah_angsuran'], Decimal('1528571.42'))

    def test_14_parser_nominal_rupiah_dan_persen(self):
        """Memastikan bersihkan_rupiah dan bersihkan_persen menangani pemisah ribuan & desimal dengan tepat."""
        from koperasi.utils import bersihkan_persen, bersihkan_rupiah

        tabel_rupiah = [
            ('70.000', Decimal('70000.00')),
            ('500.000', Decimal('500000.00')),
            ('1.500.000', Decimal('1500000.00')),
            ('2.500,50', Decimal('2500.50')),
            ('Rp 150.000', Decimal('150000.00')),
            ('1500000', Decimal('1500000.00')),
            ('150000.50', Decimal('150000.50')),
        ]
        for raw, expected in tabel_rupiah:
            with self.subTest(rupiah=raw):
                self.assertEqual(bersihkan_rupiah(raw), expected)

        for invalid in ('1,500,000', 'abc', '1.23.45', 'NaN'):
            with self.subTest(rupiah_invalid=invalid):
                with self.assertRaises(ValidationError):
                    bersihkan_rupiah(invalid)

        self.assertEqual(bersihkan_persen('1.5'), Decimal('1.50'))
        self.assertEqual(bersihkan_persen('1,5'), Decimal('1.50'))
        self.assertEqual(bersihkan_persen('1.500'), Decimal('1.50'))
        with self.assertRaises(ValidationError):
            bersihkan_persen('1.5,0')

        sim = pembiayaan_service.simulasi_pembiayaan(
            harga_pokok='500.000',
            tenor_bulan=10,
            margin_persen='1,5',
        )
        self.assertEqual(sim['harga_pokok'], Decimal('500000.00'))
        self.assertEqual(sim['margin_persen'], Decimal('1.50'))

        shr = JenisSimpanan.objects.get(kode='SHR')
        mutasi = simpanan_service.catat_setor_tarik_simpanan(
            bendahara=self.bendahara,
            data_input={
                'anggota_id': self.anggota.id,
                'jenis_simpanan_id': shr.id,
                'jenis_transaksi': 'SETOR',
                'metode_bayar': 'TUNAI',
                'nominal': '70.000',
            },
        )
        self.assertEqual(mutasi.nominal, Decimal('70000.00'))

    def test_15_ekspor_excel_presisi_numerik_decimal(self):
        """Memastikan ekspor Excel (simpanan, pembiayaan, rekap, laporan) menulis sel numerik akurat dari Decimal."""
        call_command('seed_master', '--with-demo', verbosity=0)

        # 1. Ekspor Simpanan
        buf_smp, _ = simpanan_service.buat_excel_simpanan()
        wb_smp = openpyxl.load_workbook(BytesIO(buf_smp.getvalue()))
        ws_smp = wb_smp.active
        no_kui_row = ws_smp.cell(row=5, column=2).value
        ts_db = TransaksiSimpanan.objects.get(no_kuitansi=no_kui_row)
        cell_nom = ws_smp.cell(row=5, column=9)
        self.assertIsInstance(cell_nom.value, (int, float))
        self.assertEqual(cell_nom.number_format, '#,##0.00')
        self.assertEqual(Decimal(str(cell_nom.value)).quantize(Decimal('0.01')), ts_db.nominal)

        # 2. Ekspor Pembiayaan
        buf_pmb, _ = pembiayaan_service.buat_excel_daftar_pembiayaan()
        wb_pmb = openpyxl.load_workbook(BytesIO(buf_pmb.getvalue()))
        ws_pmb = wb_pmb.active
        no_pmb_row = ws_pmb.cell(row=5, column=2).value
        pmb_db = Pembiayaan.objects.get(no_pembiayaan=no_pmb_row)
        cell_pokok = ws_pmb.cell(row=5, column=8)
        cell_kewajiban = ws_pmb.cell(row=5, column=10)
        self.assertIsInstance(cell_pokok.value, (int, float))
        self.assertEqual(cell_pokok.number_format, '#,##0.00')
        self.assertEqual(Decimal(str(cell_pokok.value)).quantize(Decimal('0.01')), pmb_db.harga_pokok)
        self.assertEqual(Decimal(str(cell_kewajiban.value)).quantize(Decimal('0.01')), pmb_db.total_kewajiban)

        # 3. Ekspor Rekap Potong Gaji
        rekap = RekapPotongGaji.objects.get(periode_bulan='2026-11')
        buf_rkp, _, _ = rekap_notifikasi_service.buat_dokumen_rekap_gaji(rekap.id, 'xlsx')
        wb_rkp = openpyxl.load_workbook(BytesIO(buf_rkp.getvalue()))
        ws_rkp = wb_rkp.active
        cell_total_rkp = ws_rkp.cell(row=ws_rkp.max_row, column=7)
        self.assertIsInstance(cell_total_rkp.value, (int, float))
        self.assertEqual(cell_total_rkp.number_format, '#,##0.00')
        self.assertEqual(Decimal(str(cell_total_rkp.value)).quantize(Decimal('0.01')), rekap.total_tagihan)

        # 4. Ekspor Laporan Keuangan & Sheet Neraca/SHU
        buf_lap, _, _ = laporan_service.ekspor_laporan_keuangan(
            jenis_laporan='KAS_MASUK_KELUAR',
            format_file='xlsx',
            kode_periode='TAHUNAN',
            tahun_buku=2026,
            pengguna=self.bendahara,
        )
        wb_lap = openpyxl.load_workbook(BytesIO(buf_lap.getvalue()))
        ws_lap = wb_lap.worksheets[0]
        cell_saldo_akhir = ws_lap.cell(row=ws_lap.max_row, column=8)
        self.assertIsInstance(cell_saldo_akhir.value, (int, float))
        self.assertEqual(cell_saldo_akhir.number_format, '#,##0.00')

        ws_rat = wb_lap.worksheets[1]
        cell_rat_val = ws_rat.cell(row=4, column=2)
        self.assertIsInstance(cell_rat_val.value, (int, float))
        self.assertEqual(cell_rat_val.number_format, '#,##0.00')

    def test_16_kunci_baris_tolak_pembayaran_dan_aksi_ganda(self):
        """Memastikan pembayaran angsuran, persetujuan kas, dan realisasi ganda ditolak di dalam kunci."""
        akad_mrb = JenisAkad.objects.get(kode='AKD-MRB')
        pmb = Pembiayaan.simpanPengajuanBaru({
            'no_pembiayaan': 'PMB-LOCK-001',
            'anggota_id': self.anggota.id,
            'jenis_akad_id': akad_mrb.id,
            'tanggal_pengajuan': date(2026, 11, 10),
            'harga_pokok': Decimal('6000000.00'),
            'margin_persen': Decimal('1.00'),
            'tenor_bulan': 6,
            'no_antrean': 1,
            'tujuan_pembiayaan': 'Uji Kunci Baris Aksi Ganda',
        })

        pembiayaan_service.setujui_pengeluaran_kas(
            pembiayaan_id=pmb.id,
            pejabat=self.ketua,
            keputusan=KeputusanOtorisasiChoices.DISETUJUI,
        )
        with self.assertRaises(ValidationError):
            pembiayaan_service.setujui_pengeluaran_kas(
                pembiayaan_id=pmb.id,
                pejabat=self.ketua,
                keputusan=KeputusanOtorisasiChoices.DISETUJUI,
            )

        pembiayaan_service.catat_realisasi_pencairan(
            pembiayaan_id=pmb.id,
            bendahara=self.bendahara,
            data_realisasi={
                'tanggal_realisasi': date(2026, 11, 12),
                'metode_pencairan': MetodePencairanChoices.TRANSFER_BANK,
                'nomor_referensi_bank': 'REF-LOCK-001',
                'nominal_cair': '6000000',
            },
        )
        with self.assertRaises(ValidationError):
            pembiayaan_service.catat_realisasi_pencairan(
                pembiayaan_id=pmb.id,
                bendahara=self.bendahara,
                data_realisasi={
                    'tanggal_realisasi': date(2026, 11, 12),
                    'metode_pencairan': MetodePencairanChoices.TRANSFER_BANK,
                    'nomor_referensi_bank': 'REF-LOCK-002',
                    'nominal_cair': '6000000',
                },
            )

        jadwal_1 = JadwalAngsuran.objects.get(pembiayaan=pmb, angsuran_ke=1)
        rekap_notifikasi_service.catat_pembayaran_angsuran(
            jadwal_id=jadwal_1.id,
            bendahara=self.bendahara,
            data_bayar={
                'no_kuitansi': 'KUI-LOCK-001',
                'nominal_bayar': str(jadwal_1.jumlah_angsuran),
                'metode_bayar': MetodeBayarChoices.TUNAI,
            },
        )
        with self.assertRaisesMessage(ValidationError, 'LUNAS'):
            rekap_notifikasi_service.catat_pembayaran_angsuran(
                jadwal_id=jadwal_1.id,
                bendahara=self.bendahara,
                data_bayar={
                    'no_kuitansi': 'KUI-LOCK-002',
                    'nominal_bayar': str(jadwal_1.jumlah_angsuran),
                    'metode_bayar': MetodeBayarChoices.TUNAI,
                },
            )
        with self.assertRaisesMessage(ValidationError, 'LUNAS'):
            PembayaranAngsuran.simpanPembayaranAngsuran(
                jadwal_id=jadwal_1.id,
                data_bayar={
                    'bendahara_id': self.bendahara.id,
                    'no_kuitansi': 'KUI-LOCK-003',
                    'nominal_bayar': jadwal_1.jumlah_angsuran,
                    'metode_bayar': MetodeBayarChoices.TUNAI,
                },
            )
        self.assertEqual(PembayaranAngsuran.objects.filter(jadwal_angsuran=jadwal_1).count(), 1)

    def test_17_kuitansi_pdf_terpisah_dari_template_layar(self):
        """Memastikan PDF kuitansi simpanan & angsuran memuat nomor kuitansi tanpa tombol Cetak/Unduh."""
        call_command('seed_master', '--with-demo', verbosity=0)

        for no_kuitansi in ('KUI-DEMO-001', 'KUI-ANG-2026-001'):
            with self.subTest(no_kuitansi=no_kuitansi):
                buf, _, content_type = laporan_service.buat_pdf_kuitansi(
                    no_kuitansi=no_kuitansi,
                    pengguna=self.bendahara,
                )
                self.assertEqual(content_type, 'application/pdf')

                reader = PdfReader(BytesIO(buf.getvalue()))
                teks_pdf = '\n'.join(page.extract_text() or '' for page in reader.pages)
                self.assertIn(no_kuitansi, teks_pdf)
                self.assertNotIn('Cetak', teks_pdf)
                self.assertNotIn('Unduh', teks_pdf)

    def test_18_konfigurasi_hasher_hanya_pbkdf2(self):
        """Memastikan AUTH_PASSWORD_HASHERS hanya menggunakan PBKDF2PasswordHasher."""
        from django.conf import settings as django_settings

        self.assertEqual(
            django_settings.AUTH_PASSWORD_HASHERS,
            ['django.contrib.auth.hashers.PBKDF2PasswordHasher'],
        )

    def test_19_konfigurasi_debug_dan_secret_key_wajib_env(self):
        """Memastikan DEBUG default False, SECRET_KEY wajib dari env, dan flag HTTPS aktif saat DEBUG=False."""
        from si_kkpris.settings import _resolusi_konfigurasi_keamanan

        with self.assertRaises(ImproperlyConfigured):
            _resolusi_konfigurasi_keamanan(getter=lambda k: None)

        prod_cfg = _resolusi_konfigurasi_keamanan(
            getter=lambda k: {'SECRET_KEY': 'kunci-uji-produksi'}.get(k)
        )
        self.assertFalse(prod_cfg['DEBUG'])
        self.assertTrue(prod_cfg['SESSION_COOKIE_SECURE'])
        self.assertTrue(prod_cfg['CSRF_COOKIE_SECURE'])
        self.assertTrue(prod_cfg['SECURE_SSL_REDIRECT'])

        prod_override = _resolusi_konfigurasi_keamanan(
            getter=lambda k: {
                'SECRET_KEY': 'kunci-uji-produksi',
                'DEBUG': 'False',
                'SECURE_SSL_REDIRECT': 'False',
            }.get(k)
        )
        self.assertFalse(prod_override['SECURE_SSL_REDIRECT'])
        self.assertTrue(prod_override['SESSION_COOKIE_SECURE'])

        dev_cfg = _resolusi_konfigurasi_keamanan(
            getter=lambda k: {'SECRET_KEY': 'kunci-uji-lokal', 'DEBUG': 'True'}.get(k)
        )
        self.assertTrue(dev_cfg['DEBUG'])
        self.assertFalse(dev_cfg['SESSION_COOKIE_SECURE'])
        self.assertFalse(dev_cfg['CSRF_COOKIE_SECURE'])
        self.assertFalse(dev_cfg['SECURE_SSL_REDIRECT'])

    def test_20_ambil_ip_klien_hormati_trusted_proxy(self):
        """Memastikan ambil_ip_klien memakai REMOTE_ADDR kecuali TRUSTED_PROXY=True."""
        rf = RequestFactory()
        req = rf.get(
            '/api/v1/auth/login/',
            REMOTE_ADDR='10.0.0.5',
            HTTP_X_FORWARDED_FOR='203.0.113.9, 10.0.0.1',
        )

        with override_settings(TRUSTED_PROXY=False):
            self.assertEqual(auth_service.ambil_ip_klien(req), '10.0.0.5')

        with override_settings(TRUSTED_PROXY=True):
            self.assertEqual(auth_service.ambil_ip_klien(req), '203.0.113.9')
