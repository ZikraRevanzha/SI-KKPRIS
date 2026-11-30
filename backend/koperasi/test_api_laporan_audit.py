"""
Suite Pengujian REST API v1 Modul Kuitansi Digital PDF, Laporan Keuangan RAT,
dan Jejak Audit Sistem (Audit Trail Log) — Tahap 14A.

Mencakup 401, 403 (RBAC 3 peran termasuk Bendahara ditolak pada Audit Trail dan
Anggota ditolak pada kuitansi anggota lain), 400 (validasi parameter), 404,
serta seluruh Skenario Uji #1 s.d. #4 Tahap 14A.
"""

from datetime import date, datetime
from decimal import Decimal
from io import BytesIO
import openpyxl
from pypdf import PdfReader
from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from koperasi.models import (
    Anggota,
    AuditTrailLog,
    JenisSimpanan,
    JenisTransaksiSimpananChoices,
    MetodeBayarChoices,
    PembayaranAngsuran,
    Pengguna,
    PeranPenggunaChoices,
    StatusAnggotaChoices,
    StatusKepegawaianChoices,
    TransaksiSimpanan,
)


class LaporanAuditAPITest(TestCase):
    TEST_PASSWORD = 'PasswordUji14A!'

    def setUp(self):
        cache.clear()
        with override_settings(SEED_PASSWORD=self.TEST_PASSWORD):
            call_command('seed_master', '--with-demo', verbosity=0)

        self.api = APIClient()
        self.bendahara = Pengguna.objects.get(username='bendahara01')
        self.ketua = Pengguna.objects.get(username='ketua01')
        self.anggota = Anggota.objects.select_related('pengguna').get(no_anggota='KKP-2026-001')

        # Buat anggota ke-2 beserta transaksi simpanan miliknya untuk uji otorisasi kuitansi
        pengguna_lain = Pengguna.buatAkunPengguna({
            'username': 'anggota_uji_14a',
            'password': self.TEST_PASSWORD,
            'nama_lengkap': 'Anggota Uji Dua',
            'peran': PeranPenggunaChoices.ANGGOTA,
            'is_aktif': True,
        })
        self.anggota_lain = Anggota.simpanDataAnggota({
            'pengguna': pengguna_lain,
            'no_anggota': 'KKP-2026-914',
            'nik': '0000000000000914',
            'nama': 'Anggota Uji Dua',
            'status_kepegawaian': StatusKepegawaianChoices.PNS,
            'masa_dinas_tahun': 5,
            'no_hp': '081200000914',
            'tanggal_masuk': date(2025, 1, 10),
            'status': StatusAnggotaChoices.AKTIF,
        })
        shr = JenisSimpanan.objects.get(kode='SHR')
        self.transaksi_lain = TransaksiSimpanan.simpanMutasiSimpanan({
            'anggota_id': self.anggota_lain.id,
            'jenis_simpanan_id': shr.id,
            'bendahara_id': self.bendahara.id,
            'no_kuitansi': 'KUI-UJI-14A-LAIN',
            'jenis_transaksi': JenisTransaksiSimpananChoices.SETOR,
            'metode_bayar': MetodeBayarChoices.TUNAI,
            'nominal': Decimal('250000.00'),
            'saldo_sesudah': Decimal('250000.00'),
            'keterangan': 'Setoran uji anggota lain TW3',
        })
        self.transaksi_lain.tanggal_transaksi = datetime(2026, 8, 15, 10, 0, 0)
        self.transaksi_lain.save(update_fields=['tanggal_transaksi'])

        # Pastikan ada transaksi kuitansi milik anggota01 (dari seed_master --with-demo)
        self.kuitansi_simpanan_anggota = TransaksiSimpanan.objects.filter(
            anggota=self.anggota
        ).first().no_kuitansi
        self.kuitansi_angsuran_demo = 'KUI-ANG-2026-001'
        self.kuitansi_simpanan_demo = 'KUI-DEMO-001'

    def tearDown(self):
        cache.clear()

    def _login(self, username: str) -> str:
        resp = self.api.post(
            '/api/v1/auth/login/',
            {'username': username, 'password': self.TEST_PASSWORD},
            format='json',
        )
        self.assertEqual(resp.status_code, 200, resp.content)
        return resp.data['access']

    def _auth_as(self, username: str) -> None:
        token = self._login(username)
        self.api.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_01_tanpa_token_401_semua_endpoint(self):
        """Seluruh 7 endpoint Tahap 14A menolak permintaan tanpa token JWT (401)."""
        self.api.credentials()
        urls = [
            f'/api/v1/kuitansi/{self.kuitansi_simpanan_demo}/',
            f'/api/v1/kuitansi/{self.kuitansi_simpanan_demo}/pdf/',
            '/api/v1/laporan-keuangan/',
            '/api/v1/laporan-keuangan/jurnal/',
            '/api/v1/laporan-keuangan/ekspor/',
            '/api/v1/audit-trail/referensi/',
            '/api/v1/audit-trail/',
        ]
        for url in urls:
            with self.subTest(url=url):
                resp = self.api.get(url)
                self.assertEqual(resp.status_code, 401)
                self.assertEqual(resp.data['kode'], 'AUTENTIKASI_DIPERLUKAN')

    def test_02_rbac_403_peran_berbeda_dan_kepemilikan_kuitansi(self):
        """
        Skenario Uji #3:
        - Anggota ditolak (403) pada seluruh endpoint laporan keuangan & audit trail.
        - Bendahara ditolak (403) pada endpoint audit trail (khusus Ketua).
        - Anggota ditolak (403) saat mengakses detail/PDF kuitansi milik anggota lain.
        """
        # 1. Anggota -> 403 laporan & audit trail + kuitansi milik anggota lain
        self._auth_as(self.anggota.pengguna.username)
        for url in [
            '/api/v1/laporan-keuangan/',
            '/api/v1/laporan-keuangan/jurnal/',
            '/api/v1/laporan-keuangan/ekspor/',
            '/api/v1/audit-trail/referensi/',
            '/api/v1/audit-trail/',
            f'/api/v1/kuitansi/{self.transaksi_lain.no_kuitansi}/',
            f'/api/v1/kuitansi/{self.transaksi_lain.no_kuitansi}/pdf/',
        ]:
            with self.subTest(peran='ANGGOTA', url=url):
                resp = self.api.get(url)
                self.assertEqual(resp.status_code, 403)
                self.assertEqual(resp.data['kode'], 'AKSES_DITOLAK')

        # 2. Bendahara -> 403 khusus audit trail (Skenario Uji #3)
        self._auth_as(self.bendahara.username)
        for url in ['/api/v1/audit-trail/referensi/', '/api/v1/audit-trail/']:
            with self.subTest(peran='BENDAHARA', url=url):
                resp = self.api.get(url)
                self.assertEqual(resp.status_code, 403)
                self.assertEqual(resp.data['kode'], 'AKSES_DITOLAK')

    def test_03_validasi_400_dan_404(self):
        """Parameter query tidak valid mengembalikan 400 seragam; kuitansi tidak ada -> 404."""
        self._auth_as(self.ketua.username)

        resp_404 = self.api.get('/api/v1/kuitansi/KUI-TIDAK-ADA-999/')
        self.assertEqual(resp_404.status_code, 404)
        self.assertEqual(resp_404.data['kode'], 'TIDAK_DITEMUKAN')

        resp_pdf_404 = self.api.get('/api/v1/kuitansi/KUI-TIDAK-ADA-999/pdf/')
        self.assertEqual(resp_pdf_404.status_code, 404)

        kasus_400 = [
            '/api/v1/kuitansi/KUI-DEMO-001/?tipe=SALAH',
            '/api/v1/laporan-keuangan/?tab=KAS_SALAH',
            '/api/v1/laporan-keuangan/?periode=TW9',
            '/api/v1/laporan-keuangan/?tahun=abcd',
            '/api/v1/laporan-keuangan/jurnal/?periode=TW9',
            '/api/v1/laporan-keuangan/ekspor/?format_file=csv',
            '/api/v1/audit-trail/?peran=ADMIN',
            '/api/v1/audit-trail/?pengguna_id=abc',
            '/api/v1/audit-trail/?tanggal_mulai=2026-99-99',
            '/api/v1/audit-trail/?tanggal_mulai=2026-11-20&tanggal_selesai=2026-11-01',
        ]
        for url in kasus_400:
            with self.subTest(url=url):
                resp = self.api.get(url)
                self.assertEqual(resp.status_code, 400)
                self.assertEqual(resp.data['kode'], 'VALIDASI_GAGAL')

    def test_04_kuitansi_detail_dan_pdf_simpanan_angsuran_skenario_1(self):
        """
        Skenario Uji #1:
        Unduh kuitansi simpanan & angsuran dalam format PDF (tanpa tombol Cetak/Unduh)
        serta pratinjau detail kuitansi dengan nominal string desimal.
        """
        self._auth_as(self.bendahara.username)

        # 1. Detail kuitansi simpanan
        resp_smp_det = self.api.get(f'/api/v1/kuitansi/{self.kuitansi_simpanan_demo}/')
        self.assertEqual(resp_smp_det.status_code, 200)
        self.assertEqual(resp_smp_det.data['tipe_kuitansi'], 'SIMPANAN')
        self.assertIsInstance(resp_smp_det.data['simpanan']['nominal'], str)
        self.assertIsInstance(resp_smp_det.data['simpanan']['saldo_sebelum'], str)
        self.assertIsInstance(resp_smp_det.data['simpanan']['saldo_sesudah'], str)

        # 2. Detail kuitansi angsuran
        resp_ang_det = self.api.get(f'/api/v1/kuitansi/{self.kuitansi_angsuran_demo}/')
        self.assertEqual(resp_ang_det.status_code, 200)
        self.assertEqual(resp_ang_det.data['tipe_kuitansi'], 'ANGSURAN')
        self.assertIsInstance(resp_ang_det.data['angsuran']['nominal_bayar'], str)

        # 3. Unduh PDF simpanan & angsuran
        for no_kuitansi in (self.kuitansi_simpanan_demo, self.kuitansi_angsuran_demo):
            with self.subTest(no_kuitansi=no_kuitansi):
                resp_pdf = self.api.get(f'/api/v1/kuitansi/{no_kuitansi}/pdf/')
                self.assertEqual(resp_pdf.status_code, 200)
                self.assertEqual(resp_pdf['Content-Type'], 'application/pdf')
                self.assertIn(f'Kuitansi_{no_kuitansi}.pdf', resp_pdf['Content-Disposition'])

                konten = b''.join(resp_pdf.streaming_content)
                reader = PdfReader(BytesIO(konten))
                teks = '\n'.join(page.extract_text() or '' for page in reader.pages)
                self.assertIn(no_kuitansi, teks)
                self.assertNotIn('Cetak', teks)
                self.assertNotIn('Unduh', teks)

        # 4. Anggota mengakses kuitansi miliknya sendiri (200)
        self._auth_as(self.anggota.pengguna.username)
        resp_own = self.api.get(f'/api/v1/kuitansi/{self.kuitansi_simpanan_anggota}/pdf/')
        self.assertEqual(resp_own.status_code, 200)
        self.assertEqual(resp_own['Content-Type'], 'application/pdf')

    def test_05_laporan_keuangan_triwulanan_dan_ekspor_skenario_2(self):
        """
        Skenario Uji #2:
        Laporan triwulanan (TW3) & tahunan tampil untuk Bendahara & Ketua (uang string + PND-09),
        jurnal berpaginasi, serta ekspor PDF dan Excel (.xlsx presisi Decimal) mencatat AuditTrailLog.
        """
        self._auth_as(self.bendahara.username)

        # 1. Ringkasan tahunan tiap tab
        for tab in ('SIMPANAN', 'PEMBIAYAAN', 'KAS_MASUK_KELUAR'):
            with self.subTest(tab=tab):
                resp = self.api.get(f'/api/v1/laporan-keuangan/?tab={tab}&periode=TAHUNAN&tahun=2026')
                self.assertEqual(resp.status_code, 200)
                self.assertEqual(resp.data['tab_aktif'], tab)
                self.assertEqual(resp.data['pnd_09_kode'], 'PND-09')
                self.assertIsInstance(resp.data['total_debit'], str)
                self.assertIsInstance(resp.data['total_kredit'], str)
                self.assertIsInstance(resp.data['saldo_akhir'], str)
                self.assertIsInstance(resp.data['neraca_shu']['shu_bersih'], str)
                self.assertEqual(len(resp.data['neraca_shu']['ringkasan_triwulan']), 4)

        # 2. Ringkasan & Jurnal Triwulan III (TW3 — Juli s.d. September 2026) memuat transaksi_lain
        resp_tw3 = self.api.get('/api/v1/laporan-keuangan/?tab=SIMPANAN&periode=TW3&tahun=2026')
        self.assertEqual(resp_tw3.status_code, 200)
        self.assertEqual(resp_tw3.data['kode_periode'], 'TW3')
        self.assertIn('Triwulan III', resp_tw3.data['label_periode'])
        self.assertEqual(Decimal(resp_tw3.data['total_debit']), Decimal('250000.00'))

        resp_jurnal = self.api.get('/api/v1/laporan-keuangan/jurnal/?tab=SIMPANAN&periode=TW3&tahun=2026&page=1')
        self.assertEqual(resp_jurnal.status_code, 200)
        self.assertEqual(resp_jurnal.data['count'], 1)
        self.assertEqual(resp_jurnal.data['results'][0]['no_referensi'], 'KUI-UJI-14A-LAIN')
        self.assertIsInstance(resp_jurnal.data['results'][0]['debit'], str)

        # 3. Ketua ekspor PDF & Excel (.xlsx)
        self._auth_as(self.ketua.username)
        resp_pdf = self.api.get(
            '/api/v1/laporan-keuangan/ekspor/?tab=KAS_MASUK_KELUAR&periode=TAHUNAN&tahun=2026&format_file=pdf'
        )
        self.assertEqual(resp_pdf.status_code, 200)
        self.assertEqual(resp_pdf['Content-Type'], 'application/pdf')
        pdf_bytes = b''.join(resp_pdf.streaming_content)
        reader = PdfReader(BytesIO(pdf_bytes))
        teks_pdf = '\n'.join(page.extract_text() or '' for page in reader.pages)
        self.assertIn('LAPORAN KEUANGAN', teks_pdf)

        resp_xlsx = self.api.get(
            '/api/v1/laporan-keuangan/ekspor/?tab=KAS_MASUK_KELUAR&periode=TAHUNAN&tahun=2026&format_file=xlsx'
        )
        self.assertEqual(resp_xlsx.status_code, 200)
        self.assertEqual(
            resp_xlsx['Content-Type'],
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        xlsx_bytes = b''.join(resp_xlsx.streaming_content)
        wb = openpyxl.load_workbook(BytesIO(xlsx_bytes))
        self.assertEqual(len(wb.worksheets), 2)
        ws_jurnal, ws_rat = wb.worksheets[0], wb.worksheets[1]
        self.assertEqual(ws_jurnal.cell(row=ws_jurnal.max_row, column=8).number_format, '#,##0.00')
        self.assertEqual(ws_rat.cell(row=4, column=2).number_format, '#,##0.00')

        self.assertTrue(
            AuditTrailLog.objects.filter(
                pengguna=self.ketua,
                aksi='EKSPOR_LAPORAN_KEUANGAN',
            ).exists()
        )

    def test_06_audit_trail_ketua_dan_filter_skenario_4(self):
        """
        Skenario Uji #4:
        Ketua melihat daftar Audit Trail Log beserta referensi filter,
        dan filter tanggal, pengguna, peran, aksi, serta kata kunci bekerja akurat.
        """
        AuditTrailLog.catatLogAudit(
            pengguna_id=self.ketua.id,
            aksi='UJI_AUDIT_FILTER_14A',
            nama_tabel='pembiayaan',
            record_id=77,
            detail='Log uji khusus penyaringan Tahap 14A.',
            ip_address='10.14.0.1',
        )

        self._auth_as(self.ketua.username)

        resp_ref = self.api.get('/api/v1/audit-trail/referensi/')
        self.assertEqual(resp_ref.status_code, 200)
        self.assertGreaterEqual(resp_ref.data['total_logs'], 1)
        self.assertIn('UJI_AUDIT_FILTER_14A', resp_ref.data['daftar_aksi'])

        hari_ini = date.today().isoformat()
        resp_filter = self.api.get(
            f'/api/v1/audit-trail/?q=Tahap%2014A&peran=KETUA&pengguna_id={self.ketua.id}'
            f'&aksi=UJI_AUDIT_FILTER_14A&tanggal_mulai={hari_ini}&tanggal_selesai={hari_ini}'
        )
        self.assertEqual(resp_filter.status_code, 200)
        self.assertEqual(resp_filter.data['count'], 1)
        item = resp_filter.data['results'][0]
        self.assertEqual(item['aksi'], 'UJI_AUDIT_FILTER_14A')
        self.assertEqual(item['pengguna_username'], self.ketua.username)
        self.assertEqual(item['ip_address'], '10.14.0.1')

        # Filter tanggal masa lalu yang kosong mengembalikan count = 0
        resp_kosong = self.api.get(
            '/api/v1/audit-trail/?tanggal_mulai=2020-01-01&tanggal_selesai=2020-01-31'
        )
        self.assertEqual(resp_kosong.status_code, 200)
        self.assertEqual(resp_kosong.data['count'], 0)
        self.assertEqual(resp_kosong.data['results'], [])
