"""
Suite Pengujian REST API v1 Modul Pembiayaan — Tahap 12B
(Daftar, Detail, Verifikasi Bendahara, Persetujuan Kas Two-Man Rule Ketua, Realisasi Pencairan & Ekspor Excel).
Mencakup 401, 403, 400, 404, 200, seluruh 5 Skenario Uji Tahap 12B,
invarian jadwal angsuran, FileResponse bukti realisasi & Excel Decimal, serta AuditTrailLog.
"""

import shutil
import tempfile
from datetime import date
from decimal import Decimal
from io import BytesIO
import openpyxl
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from koperasi.models import (
    Anggota,
    AuditTrailLog,
    JadwalAngsuran,
    JenisAkad,
    KeputusanOtorisasiChoices,
    MetodePencairanChoices,
    Pembiayaan,
    Pengguna,
    PeranPenggunaChoices,
    RealisasiPencairan,
    StatusAnggotaChoices,
    StatusKepegawaianChoices,
    StatusPembiayaanChoices,
)


class PembiayaanPersetujuanRealisasiAPITest(TestCase):
    TEST_PASSWORD = 'PasswordUji123!'

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._temp_media = tempfile.mkdtemp(prefix='kkpris_test_media_12b_')
        cls._media_override = override_settings(MEDIA_ROOT=cls._temp_media)
        cls._media_override.enable()

    @classmethod
    def tearDownClass(cls):
        cls._media_override.disable()
        shutil.rmtree(cls._temp_media, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        cache.clear()
        with override_settings(SEED_PASSWORD=self.TEST_PASSWORD):
            call_command('seed_master', verbosity=0)

        self.api = APIClient()
        self.bendahara = Pengguna.objects.get(username='bendahara01')
        self.ketua = Pengguna.objects.get(username='ketua01')
        self.anggota = Anggota.objects.select_related('pengguna').get(no_anggota='KKP-2026-001')

        pengguna_lain = Pengguna.buatAkunPengguna({
            'username': 'anggota02',
            'password': self.TEST_PASSWORD,
            'nama_lengkap': 'Anggota Uji Dua',
            'peran': PeranPenggunaChoices.ANGGOTA,
            'is_aktif': True,
        })
        self.anggota_lain = Anggota.simpanDataAnggota({
            'pengguna': pengguna_lain,
            'no_anggota': 'KKP-2026-002',
            'nik': '0000000000000022',
            'nama': 'Anggota Uji Dua',
            'status_kepegawaian': StatusKepegawaianChoices.PNS,
            'masa_dinas_tahun': 6,
            'no_hp': '081200000022',
            'tanggal_masuk': date(2024, 1, 10),
            'status': StatusAnggotaChoices.AKTIF,
        })

        self.akad_mrb = JenisAkad.objects.get(kode='AKD-MRB')
        self.akad_ijr = JenisAkad.objects.get(kode='AKD-IJR')
        self.akad_hwl = JenisAkad.objects.get(kode='AKD-HWL')

        # Siapkan 2 pengajuan awal untuk pengujian
        self.pmb_1 = Pembiayaan.simpanPengajuanBaru({
            'no_pembiayaan': 'PMB-2026-701',
            'anggota_id': self.anggota.id,
            'jenis_akad_id': self.akad_mrb.id,
            'tanggal_pengajuan': date(2026, 11, 10),
            'harga_pokok': Decimal('10000000.00'),
            'margin_persen': Decimal('1.00'),
            'tenor_bulan': 7,
            'no_antrean': 1,
            'tujuan_pembiayaan': 'Pengadaan Laptop Kerja Guru',
        })
        self.pmb_2 = Pembiayaan.simpanPengajuanBaru({
            'no_pembiayaan': 'PMB-2026-702',
            'anggota_id': self.anggota_lain.id,
            'jenis_akad_id': self.akad_ijr.id,
            'tanggal_pengajuan': date(2026, 11, 12),
            'harga_pokok': Decimal('12000000.00'),
            'margin_persen': Decimal('1.00'),
            'tenor_bulan': 12,
            'no_antrean': 2,
            'tujuan_pembiayaan': 'Biaya Pendidikan Semester Anak',
        })

    def _login(self, username: str) -> str:
        resp = self.api.post(
            '/api/v1/auth/login/',
            {'username': username, 'password': self.TEST_PASSWORD},
            format='json',
        )
        self.assertEqual(resp.status_code, 200)
        token = resp.data['access']
        self.api.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        return token

    def _berkas_bukti_pdf(self, nama: str = 'bukti_transfer.pdf') -> SimpleUploadedFile:
        return SimpleUploadedFile(
            nama,
            b'%PDF-1.4\n% Bukti Transfer Realisasi Dummy\n%%EOF\n',
            content_type='application/pdf',
        )

    def test_01_auth_401_dan_rbac_403_semua_endpoint_12b(self):
        """Skenario Uji 4 & RBAC: 401 tanpa token dan 403 bagi peran yang tidak berwenang."""
        # 1. Tanpa token -> 401 pada seluruh endpoint 12B
        for url in (
            '/api/v1/pembiayaan/ringkasan/',
            '/api/v1/pembiayaan/',
            '/api/v1/pembiayaan/ekspor/',
            '/api/v1/pembiayaan/saya/ringkasan/',
            '/api/v1/pembiayaan/saya/',
            '/api/v1/pembiayaan/persetujuan-kas/ringkasan/',
            '/api/v1/pembiayaan/persetujuan-kas/',
            f'/api/v1/pembiayaan/{self.pmb_1.id}/',
            f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/bukti/',
        ):
            self.assertEqual(self.api.get(url).status_code, 401, url)

        for url in (
            f'/api/v1/pembiayaan/{self.pmb_1.id}/verifikasi/',
            f'/api/v1/pembiayaan/{self.pmb_1.id}/persetujuan-kas/',
            f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/',
        ):
            self.assertEqual(
                self.api.post(url, {'keputusan': 'DISETUJUI'}, format='json').status_code,
                401,
                url,
            )

        # 2. Bendahara: TIDAK BISA menyetujui kas (Skenario Uji 4) dan tidak bisa akses /saya/
        self._login('bendahara01')
        r_bendahara_kas = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/persetujuan-kas/',
            {'keputusan': 'DISETUJUI', 'catatan': 'Percobaan Bendahara'},
            format='json',
        )
        self.assertEqual(r_bendahara_kas.status_code, 403)
        self.assertEqual(r_bendahara_kas.data['kode'], 'AKSES_DITOLAK')
        self.assertEqual(self.api.get('/api/v1/pembiayaan/saya/').status_code, 403)
        self.assertEqual(self.api.get('/api/v1/pembiayaan/saya/ringkasan/').status_code, 403)

        # 3. Ketua: TIDAK BISA verifikasi Bendahara, realisasi Bendahara, maupun akses /saya/
        self._login('ketua01')
        self.assertEqual(
            self.api.post(
                f'/api/v1/pembiayaan/{self.pmb_1.id}/verifikasi/',
                {'keputusan': 'DISETUJUI'},
                format='json',
            ).status_code,
            403,
        )
        self.assertEqual(
            self.api.post(
                f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/',
                {'metode_pencairan': 'TRANSFER_BANK'},
                format='json',
            ).status_code,
            403,
        )
        self.assertEqual(self.api.get('/api/v1/pembiayaan/saya/').status_code, 403)

        # 4. Anggota: tidak bisa akses endpoint pengurus, tidak bisa akses detail milik anggota lain
        self._login('anggota01')
        for url in (
            '/api/v1/pembiayaan/ringkasan/',
            '/api/v1/pembiayaan/',
            '/api/v1/pembiayaan/ekspor/',
            '/api/v1/pembiayaan/persetujuan-kas/ringkasan/',
            '/api/v1/pembiayaan/persetujuan-kas/',
            f'/api/v1/pembiayaan/{self.pmb_2.id}/',
        ):
            r = self.api.get(url)
            self.assertEqual(r.status_code, 403, url)
            self.assertEqual(r.data['kode'], 'AKSES_DITOLAK')

        for url in (
            f'/api/v1/pembiayaan/{self.pmb_1.id}/verifikasi/',
            f'/api/v1/pembiayaan/{self.pmb_1.id}/persetujuan-kas/',
            f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/',
        ):
            self.assertEqual(
                self.api.post(url, {'keputusan': 'DISETUJUI'}, format='json').status_code,
                403,
                url,
            )

        # Anggota 1 boleh melihat detail miliknya sendiri
        r_own = self.api.get(f'/api/v1/pembiayaan/{self.pmb_1.id}/')
        self.assertEqual(r_own.status_code, 200)
        self.assertEqual(r_own.data['no_pembiayaan'], 'PMB-2026-701')

        # 5. 404 untuk ID tidak ada
        self._login('bendahara01')
        self.assertEqual(self.api.get('/api/v1/pembiayaan/99999/').status_code, 404)
        self.assertEqual(
            self.api.post(
                '/api/v1/pembiayaan/99999/verifikasi/',
                {'keputusan': 'DISETUJUI'},
                format='json',
            ).status_code,
            404,
        )

    def test_02_two_man_rule_ketua_setuju_lalu_bendahara_realisasi_dan_invarian_jadwal(self):
        """
        Skenario Uji 1, 2, 3, & 5:
        - Realisasi sebelum persetujuan Ketua ditolak (Two-Man Rule).
        - Bendahara verifikasi Level 1 (verifikasi kedua ditolak).
        - Ketua menyetujui kas Level 2 (persetujuan kedua ditolak).
        - Bendahara merealisasikan + bukti transfer PDF (realisasi kedua ditolak).
        - Kartu jadwal angsuran terbit: sum(jumlah_angsuran) == total_kewajiban & sum(porsi_pokok) == harga_pokok.
        """
        # 1. Skenario Uji 2: Realisasi sebelum disetujui Ketua -> ditolak 400
        self._login('bendahara01')
        r_dini = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/',
            {
                'tanggal_realisasi': '2026-11-15',
                'metode_pencairan': MetodePencairanChoices.TRANSFER_BANK,
                'nomor_referensi_bank': 'REF-DINI-001',
                'nominal_cair': '10000000.00',
            },
            format='json',
        )
        self.assertEqual(r_dini.status_code, 400)
        self.assertIn('two-man rule', r_dini.data['pesan'].lower())
        self.assertFalse(RealisasiPencairan.objects.filter(pembiayaan=self.pmb_1).exists())

        # 2. Verifikasi Level 1 oleh Bendahara -> status MENUNGGU_PERSETUJUAN_KETUA
        r_verif = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/verifikasi/',
            {
                'keputusan': KeputusanOtorisasiChoices.DISETUJUI,
                'catatan': 'Dokumen lengkap, diteruskan ke Ketua.',
            },
            format='json',
        )
        self.assertEqual(r_verif.status_code, 200)
        self.assertEqual(r_verif.data['status'], StatusPembiayaanChoices.MENUNGGU_PERSETUJUAN_KETUA)
        self.assertIsNotNone(r_verif.data['verifikasi_bendahara'])
        self.assertTrue(
            AuditTrailLog.objects.filter(aksi='VERIFIKASI_PEMBIAYAAN_BENDAHARA').exists()
        )

        # Verifikasi ganda oleh Bendahara -> ditolak 400
        r_verif_ganda = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/verifikasi/',
            {'keputusan': KeputusanOtorisasiChoices.DISETUJUI},
            format='json',
        )
        self.assertEqual(r_verif_ganda.status_code, 400)

        # Realisasi saat baru MENUNGGU_PERSETUJUAN_KETUA (belum disetujui Ketua) -> tetap ditolak 400
        r_dini_2 = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/',
            {'metode_pencairan': MetodePencairanChoices.TRANSFER_BANK},
            format='json',
        )
        self.assertEqual(r_dini_2.status_code, 400)
        self.assertIn('two-man rule', r_dini_2.data['pesan'].lower())

        # 3. Skenario Uji 1: Ketua menyetujui pengeluaran kas -> status DISETUJUI_KETUA
        self._login('ketua01')
        r_ketua = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/persetujuan-kas/',
            {
                'keputusan': KeputusanOtorisasiChoices.DISETUJUI,
                'catatan': 'Disetujui Ketua Koperasi sesuai Two-Man Rule.',
            },
            format='json',
        )
        self.assertEqual(r_ketua.status_code, 200)
        self.assertEqual(r_ketua.data['status'], StatusPembiayaanChoices.DISETUJUI_KETUA)
        self.assertTrue(r_ketua.data['step_ketua_selesai'])
        self.assertFalse(r_ketua.data['step_realisasi_selesai'])
        self.assertIsNotNone(r_ketua.data['persetujuan_ketua'])
        self.assertTrue(AuditTrailLog.objects.filter(aksi='OTORISASI_KAS_KETUA').exists())

        # 4. Skenario Uji 3: Ketua mencoba menyetujui dua kali -> ditolak 400
        r_ketua_ganda = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/persetujuan-kas/',
            {'keputusan': KeputusanOtorisasiChoices.DISETUJUI, 'catatan': 'Ulang'},
            format='json',
        )
        self.assertEqual(r_ketua_ganda.status_code, 400)
        self.assertEqual(r_ketua_ganda.data['kode'], 'VALIDASI_GAGAL')

        # 5. Bendahara mencatat realisasi pencairan + berkas bukti transfer -> AKTIF & jadwal terbit
        self._login('bendahara01')
        r_real = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/',
            {
                'tanggal_realisasi': '2026-11-16',
                'metode_pencairan': MetodePencairanChoices.TRANSFER_BANK,
                'nomor_referensi_bank': 'BNI-SOLOK-701',
                'nominal_cair': '10000000.00',
                'bukti_transfer': self._berkas_bukti_pdf(),
            },
            format='multipart',
        )
        self.assertEqual(r_real.status_code, 200)
        self.assertEqual(r_real.data['status'], StatusPembiayaanChoices.AKTIF)
        self.assertTrue(r_real.data['step_realisasi_selesai'])
        self.assertTrue(r_real.data['jadwal_sudah_terbit'])
        self.assertIsNotNone(r_real.data['realisasi'])
        self.assertEqual(r_real.data['realisasi']['nominal_cair'], '10000000.00')
        self.assertTrue(r_real.data['realisasi']['ada_bukti_fisik'])
        self.assertTrue(
            AuditTrailLog.objects.filter(aksi='REALISASI_PENCAIRAN_PEMBIAYAAN').exists()
        )

        # Realisasi ganda -> ditolak 400
        r_real_ganda = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/',
            {'nomor_referensi_bank': 'BNI-GANDA-701'},
            format='json',
        )
        self.assertEqual(r_real_ganda.status_code, 400)

        # 6. Skenario Uji 5: Invarian jadwal angsuran (10 jt / 7 bln, margin 1% -> total 10.700.000,00)
        jadwal_api = r_real.data['jadwal_angsuran']
        self.assertEqual(len(jadwal_api), 7)
        self.assertEqual(JadwalAngsuran.objects.filter(pembiayaan=self.pmb_1).count(), 7)

        sum_pokok = sum(Decimal(item['porsi_pokok']) for item in jadwal_api)
        sum_margin = sum(Decimal(item['porsi_margin']) for item in jadwal_api)
        sum_angsuran = sum(Decimal(item['jumlah_angsuran']) for item in jadwal_api)
        self.assertEqual(sum_pokok, Decimal('10000000.00'))
        self.assertEqual(sum_margin, Decimal('700000.00'))
        self.assertEqual(sum_angsuran, Decimal(r_real.data['total_kewajiban']))
        self.assertEqual(Decimal(r_real.data['total_angsuran_jadwal']), Decimal('10700000.00'))
        # Angsuran ke-1..6: 1.528.571,43; Angsuran ke-7 menyerap sisa -> 1.528.571,42
        self.assertEqual(jadwal_api[0]['jumlah_angsuran'], '1528571.43')
        self.assertEqual(jadwal_api[-1]['jumlah_angsuran'], '1528571.42')
        self.assertTrue(r_real.data['ada_selisih_pembulatan'])

        # 7. Otorisasi unduh bukti transfer realisasi (Pemilik 200, Anggota lain 403, Pengurus 200)
        url_bukti = f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/bukti/'
        r_bukti_bd = self.api.get(url_bukti)
        self.assertEqual(r_bukti_bd.status_code, 200)
        self.assertIn('attachment;', r_bukti_bd['Content-Disposition'])
        self.assertTrue(b''.join(r_bukti_bd.streaming_content).startswith(b'%PDF-1.4'))
        if getattr(r_bukti_bd, 'file_to_stream', None):
            r_bukti_bd.file_to_stream.close()

        self._login('anggota01')
        r_bukti_own = self.api.get(url_bukti)
        self.assertEqual(r_bukti_own.status_code, 200)
        self.assertTrue(b''.join(r_bukti_own.streaming_content).startswith(b'%PDF-1.4'))
        if getattr(r_bukti_own, 'file_to_stream', None):
            r_bukti_own.file_to_stream.close()

        self._login('anggota02')
        self.assertEqual(self.api.get(url_bukti).status_code, 403)

    def test_03_penolakan_ketua_dan_validasi_input_realisasi(self):
        """Memastikan penolakan Ketua mengunci status DITOLAK dan validasi input 400 bekerja."""
        # 1. Ketua menolak pmb_2 -> status DITOLAK, tidak bisa diproses ulang maupun direalisasikan
        self._login('ketua01')
        r_tolak = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_2.id}/persetujuan-kas/',
            {
                'keputusan': KeputusanOtorisasiChoices.DITOLAK,
                'catatan': 'Menunggu ketersediaan kas bulan depan.',
            },
            format='json',
        )
        self.assertEqual(r_tolak.status_code, 200)
        self.assertEqual(r_tolak.data['status'], StatusPembiayaanChoices.DITOLAK)

        # Proses ulang setelah DITOLAK -> 400
        self.assertEqual(
            self.api.post(
                f'/api/v1/pembiayaan/{self.pmb_2.id}/persetujuan-kas/',
                {'keputusan': KeputusanOtorisasiChoices.DISETUJUI},
                format='json',
            ).status_code,
            400,
        )

        # Keputusan tidak valid -> 400
        r_bad_kep = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/persetujuan-kas/',
            {'keputusan': 'BATAL'},
            format='json',
        )
        self.assertEqual(r_bad_kep.status_code, 400)
        self.assertIn('keputusan', r_bad_kep.data['detail'])

        # 2. Setujui pmb_1 lalu uji validasi input realisasi (float & ekstensi berkas tidak diizinkan)
        self.assertEqual(
            self.api.post(
                f'/api/v1/pembiayaan/{self.pmb_1.id}/persetujuan-kas/',
                {'keputusan': KeputusanOtorisasiChoices.DISETUJUI},
                format='json',
            ).status_code,
            200,
        )

        self._login('bendahara01')
        r_float = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/',
            {'nominal_cair': 10000000.5},
            format='json',
        )
        self.assertEqual(r_float.status_code, 400)
        self.assertIn('nominal_cair', r_float.data['detail'])

        berkas_txt = SimpleUploadedFile('bukti.txt', b'teks', content_type='text/plain')
        r_file = self.api.post(
            f'/api/v1/pembiayaan/{self.pmb_1.id}/realisasi/',
            {'bukti_transfer': berkas_txt},
            format='multipart',
        )
        self.assertEqual(r_file.status_code, 400)
        self.assertIn('bukti_transfer', r_file.data['detail'])

    def test_04_daftar_ringkasan_filter_persetujuan_kas_dan_pembiayaan_saya(self):
        """Memastikan daftar pengurus, filter, urutan prioritas persetujuan kas, & portal anggota akurat."""
        # Verifikasi pmb_2 agar statusnya MENUNGGU_PERSETUJUAN_KETUA (prioritas 0 di atas pmb_1 prioritas 1)
        self._login('bendahara01')
        self.assertEqual(
            self.api.post(
                f'/api/v1/pembiayaan/{self.pmb_2.id}/verifikasi/',
                {'keputusan': KeputusanOtorisasiChoices.DISETUJUI},
                format='json',
            ).status_code,
            200,
        )

        # 1. Ringkasan Daftar Pembiayaan (uang string desimal)
        r_ring = self.api.get('/api/v1/pembiayaan/ringkasan/')
        self.assertEqual(r_ring.status_code, 200)
        self.assertEqual(r_ring.data['total_pembiayaan'], '22000000.00')
        self.assertEqual(r_ring.data['jumlah_kontrak_total'], 2)
        self.assertEqual(r_ring.data['menunggu_tindakan_count'], 2)

        # 2. Daftar Pembiayaan dengan filter akad & pencarian q
        r_list = self.api.get('/api/v1/pembiayaan/?akad=MURABAHAH&q=Laptop')
        self.assertEqual(r_list.status_code, 200)
        self.assertEqual(r_list.data['count'], 1)
        self.assertEqual(r_list.data['results'][0]['no_pembiayaan'], 'PMB-2026-701')
        self.assertEqual(r_list.data['results'][0]['no_antrean'], 1)

        # 3. Persetujuan Kas: ringkasan & urutan prioritas (MENUNGGU_PERSETUJUAN_KETUA paling atas)
        self._login('ketua01')
        r_kas_ring = self.api.get('/api/v1/pembiayaan/persetujuan-kas/ringkasan/')
        self.assertEqual(r_kas_ring.status_code, 200)
        self.assertEqual(r_kas_ring.data['total_pengajuan_count'], 2)
        self.assertEqual(r_kas_ring.data['menunggu_count'], 2)
        self.assertEqual(r_kas_ring.data['disetujui_count'], 0)

        r_kas_list = self.api.get('/api/v1/pembiayaan/persetujuan-kas/')
        self.assertEqual(r_kas_list.status_code, 200)
        self.assertEqual(r_kas_list.data['results'][0]['no_pembiayaan'], 'PMB-2026-702')
        self.assertEqual(
            r_kas_list.data['results'][0]['status'],
            StatusPembiayaanChoices.MENUNGGU_PERSETUJUAN_KETUA,
        )
        self.assertEqual(r_kas_list.data['results'][1]['no_pembiayaan'], 'PMB-2026-701')

        # 4. Portal Pembiayaan Saya (Anggota 1 hanya melihat PMB-2026-701, bukan PMB-2026-702)
        self._login('anggota01')
        r_saya_ring = self.api.get('/api/v1/pembiayaan/saya/ringkasan/')
        self.assertEqual(r_saya_ring.status_code, 200)
        self.assertEqual(r_saya_ring.data['total_pokok_anggota'], '10000000.00')
        self.assertEqual(r_saya_ring.data['jumlah_kontrak'], 1)

        r_saya_list = self.api.get('/api/v1/pembiayaan/saya/')
        self.assertEqual(r_saya_list.status_code, 200)
        self.assertEqual(r_saya_list.data['count'], 1)
        self.assertEqual(r_saya_list.data['results'][0]['no_pembiayaan'], 'PMB-2026-701')

        # 5. Detail pratinjau jadwal (belum cair) tetap memenuhi invarian sum(jumlah_angsuran) == total_kewajiban
        r_det = self.api.get(f'/api/v1/pembiayaan/{self.pmb_1.id}/')
        self.assertEqual(r_det.status_code, 200)
        self.assertFalse(r_det.data['jadwal_sudah_terbit'])
        self.assertEqual(r_det.data['kode_pending_jadwal'], 'PND-07')
        self.assertEqual(
            sum(Decimal(i['jumlah_angsuran']) for i in r_det.data['jadwal_angsuran']),
            Decimal(r_det.data['total_kewajiban']),
        )

    def test_05_ekspor_excel_pembiayaan_decimal(self):
        """Memastikan endpoint ekspor Excel mengembalikan FileResponse .xlsx presisi Decimal."""
        self._login('bendahara01')
        resp = self.api.get('/api/v1/pembiayaan/ekspor/?akad=MURABAHAH')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(
            resp['Content-Type'],
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        self.assertIn('attachment;', resp['Content-Disposition'])
        konten = b''.join(resp.streaming_content)
        wb = openpyxl.load_workbook(BytesIO(konten))
        ws = wb.active
        self.assertEqual(ws.cell(row=5, column=2).value, 'PMB-2026-701')
        cell_pokok = ws.cell(row=5, column=8)
        self.assertEqual(cell_pokok.number_format, '#,##0.00')
        self.assertEqual(Decimal(str(cell_pokok.value)).quantize(Decimal('0.01')), Decimal('10000000.00'))
