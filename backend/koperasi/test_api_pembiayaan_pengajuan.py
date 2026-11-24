"""
Suite Pengujian REST API v1 Modul Pembiayaan — Tahap 12A (Simulasi, Pengajuan, Agunan).
Mencakup 401, 403, 400, 404, 200/201, seluruh 5 Skenario Uji Tahap 12A,
idempotency_key, FileResponse berkas agunan, dan AuditTrailLog.
"""

import shutil
import tempfile
from datetime import date
from decimal import Decimal
from unittest.mock import patch
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from koperasi.models import (
    Agunan,
    Anggota,
    AuditTrailLog,
    JenisAgunanChoices,
    JenisAkad,
    Pembiayaan,
    Pengguna,
    PeranPenggunaChoices,
    StatusAnggotaChoices,
    StatusKepegawaianChoices,
    StatusPembiayaanChoices,
)


class PembiayaanPengajuanAPITest(TestCase):
    TEST_PASSWORD = 'PasswordUji123!'

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._temp_media = tempfile.mkdtemp(prefix='kkpris_test_media_12a_')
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

        # Buat anggota kedua untuk menguji isolasi akses berkas agunan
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
            'masa_dinas_tahun': 5,
            'no_hp': '081200000022',
            'tanggal_masuk': date(2024, 1, 10),
            'status': StatusAnggotaChoices.AKTIF,
        })

        self.akad_mrb = JenisAkad.objects.get(kode='AKD-MRB')
        self.akad_ijr = JenisAkad.objects.get(kode='AKD-IJR')
        self.akad_hwl = JenisAkad.objects.get(kode='AKD-HWL')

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

    def _berkas_pdf_valid(self, nama: str = 'bpkb_uji.pdf') -> SimpleUploadedFile:
        return SimpleUploadedFile(
            nama,
            b'%PDF-1.4\n% Dokumen BPKB Dummy SI-KKPRIS\n%%EOF\n',
            content_type='application/pdf',
        )

    def test_01_auth_dan_rbac_semua_endpoint_pengajuan(self):
        """Memastikan 401 tanpa token dan 403 bagi Bendahara/Ketua pada endpoint khusus Anggota."""
        # 1. Tanpa token -> 401
        self.assertEqual(self.api.get('/api/v1/pembiayaan/referensi-pengajuan/').status_code, 401)
        self.assertEqual(
            self.api.post(
                '/api/v1/pembiayaan/simulasi/',
                {'harga_pokok': '10000000.00', 'tenor_bulan': 10},
                format='json',
            ).status_code,
            401,
        )
        self.assertEqual(
            self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {'jenis_akad_id': self.akad_mrb.id, 'harga_pokok': '10000000.00', 'tenor_bulan': 10},
                format='json',
            ).status_code,
            401,
        )
        self.assertEqual(self.api.get('/api/v1/pembiayaan/agunan/999/berkas/').status_code, 401)

        # 2. Bendahara & Ketua -> 403 pada referensi, simulasi, dan ajukan
        for uname in ('bendahara01', 'ketua01'):
            self._login(uname)
            r_ref = self.api.get('/api/v1/pembiayaan/referensi-pengajuan/')
            self.assertEqual(r_ref.status_code, 403)
            self.assertEqual(r_ref.data['kode'], 'AKSES_DITOLAK')

            r_sim = self.api.post(
                '/api/v1/pembiayaan/simulasi/',
                {'harga_pokok': '10000000.00', 'tenor_bulan': 10},
                format='json',
            )
            self.assertEqual(r_sim.status_code, 403)

            r_ajk = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {'jenis_akad_id': self.akad_mrb.id, 'harga_pokok': '10000000.00', 'tenor_bulan': 10},
                format='json',
            )
            self.assertEqual(r_ajk.status_code, 403)

    @override_settings(MARGIN_PERSEN_SEMENTARA=Decimal('1.25'))
    def test_02_referensi_pengajuan_dan_simulasi_tiga_akad(self):
        """Skenario Uji 1 & 4: referensi (PND-01/PND-02), simulasi 3 akad, pembulatan, dan tolak tenor 73 / float."""
        self._login('anggota01')

        # 1. Referensi pengajuan saat periode buka (tgl 10) vs tutup (tgl 25)
        with patch('koperasi.services.pembiayaan_service.ambil_tanggal_hari_ini', return_value=date(2026, 11, 10)):
            r_ref = self.api.get('/api/v1/pembiayaan/referensi-pengajuan/')
        self.assertEqual(r_ref.status_code, 200)
        self.assertTrue(r_ref.data['periode_buka'])
        self.assertTrue(r_ref.data['dapat_mengajukan'])
        self.assertEqual(r_ref.data['margin_persen_sementara'], '1.25')
        self.assertTrue(r_ref.data['margin_bersifat_sementara'])
        self.assertEqual(r_ref.data['kode_pending_margin'], 'PND-01')
        self.assertEqual(r_ref.data['batas_agunan'], '70000000.00')
        self.assertEqual(len(r_ref.data['daftar_akad']), 3)
        peta_akad = {item['nama']: item for item in r_ref.data['daftar_akad']}
        self.assertEqual(peta_akad['HAWALAH']['kode_pending'], 'PND-02')
        self.assertIsNone(peta_akad['MURABAHAH']['kode_pending'])

        with patch('koperasi.services.pembiayaan_service.ambil_tanggal_hari_ini', return_value=date(2026, 11, 25)):
            r_ref_tutup = self.api.get('/api/v1/pembiayaan/referensi-pengajuan/')
        self.assertEqual(r_ref_tutup.status_code, 200)
        self.assertFalse(r_ref_tutup.data['periode_buka'])
        self.assertFalse(r_ref_tutup.data['dapat_mengajukan'])

        # 2. Simulasi tiga akad (Murabahah, Ijarah, Hawalah) — semua uang string desimal
        for akad in (self.akad_mrb, self.akad_ijr, self.akad_hwl):
            r_sim = self.api.post(
                '/api/v1/pembiayaan/simulasi/',
                {
                    'jenis_akad_id': akad.id,
                    'harga_pokok': '12000000.00',
                    'tenor_bulan': 12,
                },
                format='json',
            )
            self.assertEqual(r_sim.status_code, 200)
            self.assertEqual(r_sim.data['nama_akad'], akad.nama)
            self.assertEqual(r_sim.data['margin_persen'], '1.25')
            self.assertEqual(r_sim.data['porsi_pokok'], '1000000.00')
            self.assertEqual(r_sim.data['porsi_margin'], '150000.00')
            self.assertEqual(r_sim.data['angsuran_bulanan'], '1150000.00')
            self.assertEqual(r_sim.data['angsuran_terakhir'], '1150000.00')
            self.assertEqual(r_sim.data['total_kewajiban'], '13800000.00')
            self.assertFalse(r_sim.data['wajib_agunan'])
            self.assertTrue(r_sim.data['margin_bersifat_sementara'])
            self.assertEqual(r_sim.data['kode_pending_margin'], 'PND-01')
            if akad.nama == 'HAWALAH':
                self.assertEqual(r_sim.data['kode_pending_akad'], 'PND-02')
            else:
                self.assertIsNone(r_sim.data['kode_pending_akad'])

        # 3. Verifikasi pembulatan angsuran terakhir (10 juta / 7 bulan) & batas agunan
        with override_settings(MARGIN_PERSEN_SEMENTARA=Decimal('1.00')):
            r_bulat = self.api.post(
                '/api/v1/pembiayaan/simulasi/',
                {'jenis_akad_id': self.akad_mrb.id, 'harga_pokok': '10000000.00', 'tenor_bulan': 7},
                format='json',
            )
            self.assertEqual(r_bulat.status_code, 200)
            self.assertEqual(r_bulat.data['angsuran_bulanan'], '1528571.43')
            self.assertEqual(r_bulat.data['angsuran_terakhir'], '1528571.42')
            self.assertTrue(r_bulat.data['ada_selisih_pembulatan'])

        r_tepat_70 = self.api.post(
            '/api/v1/pembiayaan/simulasi/',
            {'jenis_akad_id': self.akad_mrb.id, 'harga_pokok': '70000000.00', 'tenor_bulan': 72},
            format='json',
        )
        self.assertEqual(r_tepat_70.status_code, 200)
        self.assertFalse(r_tepat_70.data['wajib_agunan'])

        r_lebih_70 = self.api.post(
            '/api/v1/pembiayaan/simulasi/',
            {'jenis_akad_id': self.akad_mrb.id, 'harga_pokok': '70000001.00', 'tenor_bulan': 72},
            format='json',
        )
        self.assertEqual(r_lebih_70.status_code, 200)
        self.assertTrue(r_lebih_70.data['wajib_agunan'])

        # 4. Skenario Uji 4: Tenor 73 bulan ditolak (400) & input float ditolak (400)
        r_tenor_73 = self.api.post(
            '/api/v1/pembiayaan/simulasi/',
            {'jenis_akad_id': self.akad_mrb.id, 'harga_pokok': '12000000.00', 'tenor_bulan': 73},
            format='json',
        )
        self.assertEqual(r_tenor_73.status_code, 400)
        self.assertEqual(r_tenor_73.data['kode'], 'VALIDASI_GAGAL')
        self.assertIn('tenor_bulan', r_tenor_73.data['detail'])

        r_float = self.api.post(
            '/api/v1/pembiayaan/simulasi/',
            {'jenis_akad_id': self.akad_mrb.id, 'harga_pokok': 12000000.5, 'tenor_bulan': 12},
            format='json',
        )
        self.assertEqual(r_float.status_code, 400)
        self.assertIn('harga_pokok', r_float.data['detail'])

    def test_03_batas_agunan_70jt_dan_70jt_lebih_1_rupiah(self):
        """Skenario Uji 2: pokok tepat Rp70.000.000 tanpa agunan lolos; Rp70.000.001 wajib agunan."""
        self._login('anggota01')

        with patch('koperasi.services.pembiayaan_service.ambil_tanggal_hari_ini', return_value=date(2026, 11, 15)):
            # 1. Tepat Rp70.000.000 tanpa agunan -> LOLOS (201)
            r_pas = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_ijr.id,
                    'harga_pokok': '70000000.00',
                    'tenor_bulan': 24,
                    'tujuan_pembiayaan': 'Biaya Pendidikan Tepat Batas 70 Juta',
                },
                format='multipart',
            )
            self.assertEqual(r_pas.status_code, 201)
            self.assertEqual(r_pas.data['harga_pokok'], '70000000.00')
            self.assertEqual(r_pas.data['status'], StatusPembiayaanChoices.MENUNGGU_VERIFIKASI)
            self.assertFalse(r_pas.data['wajib_agunan'])
            self.assertEqual(r_pas.data['agunan'], [])
            self.assertTrue(
                AuditTrailLog.objects.filter(
                    aksi='AJUKAN_PEMBIAYAAN',
                    record_id=r_pas.data['id'],
                ).exists()
            )

            # 2. Rp70.000.001 tanpa agunan -> DITOLAK (400)
            r_tanpa = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_mrb.id,
                    'harga_pokok': '70000001.00',
                    'tenor_bulan': 24,
                    'tujuan_pembiayaan': 'Renovasi Rumah Melebihi Batas Tanpa Agunan',
                },
                format='multipart',
            )
            self.assertEqual(r_tanpa.status_code, 400)
            self.assertEqual(r_tanpa.data['kode'], 'VALIDASI_GAGAL')
            self.assertIn('berkas_agunan', r_tanpa.data['detail'])
            self.assertIn('jenis_agunan', r_tanpa.data['detail'])
            self.assertIn('no_registrasi', r_tanpa.data['detail'])
            self.assertFalse(
                Pembiayaan.objects.filter(
                    tujuan_pembiayaan='Renovasi Rumah Melebihi Batas Tanpa Agunan'
                ).exists()
            )

            # 3. Rp70.000.001 dengan agunan lengkap & berkas PDF valid -> LOLOS (201)
            r_lengkap = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_mrb.id,
                    'harga_pokok': '70000001.00',
                    'tenor_bulan': 36,
                    'tujuan_pembiayaan': 'Renovasi Rumah Dengan Agunan BPKB',
                    'jenis_agunan': JenisAgunanChoices.BPKB_MOBIL,
                    'no_registrasi': 'BPKB-BA-1234-SLK',
                    'nilai_taksiran': '120000000.00',
                    'berkas_agunan': self._berkas_pdf_valid(),
                },
                format='multipart',
            )
            self.assertEqual(r_lengkap.status_code, 201)
            self.assertTrue(r_lengkap.data['wajib_agunan'])
            self.assertEqual(len(r_lengkap.data['agunan']), 1)
            agunan_data = r_lengkap.data['agunan'][0]
            self.assertEqual(agunan_data['jenis_agunan'], JenisAgunanChoices.BPKB_MOBIL)
            self.assertEqual(agunan_data['nilai_taksiran'], '120000000.00')
            self.assertTrue(agunan_data['ada_berkas'])
            self.assertTrue(
                AuditTrailLog.objects.filter(
                    aksi='INPUT_AGUNAN',
                    record_id=agunan_data['id'],
                ).exists()
            )

        # 4. Uji otorisasi unduh berkas agunan (Pemilik 200, Anggota lain 403, Bendahara & Ketua 200)
        agunan_id = agunan_data['id']
        url_berkas = f'/api/v1/pembiayaan/agunan/{agunan_id}/berkas/'

        r_own = self.api.get(url_berkas)
        self.assertEqual(r_own.status_code, 200)
        self.assertIn('attachment;', r_own['Content-Disposition'])
        self.assertTrue(b''.join(r_own.streaming_content).startswith(b'%PDF-1.4'))
        if getattr(r_own, 'file_to_stream', None):
            r_own.file_to_stream.close()

        self._login('anggota02')
        r_other = self.api.get(url_berkas)
        self.assertEqual(r_other.status_code, 403)
        self.assertEqual(r_other.data['kode'], 'AKSES_DITOLAK')

        for uname in ('bendahara01', 'ketua01'):
            self._login(uname)
            r_pengurus = self.api.get(url_berkas)
            self.assertEqual(r_pengurus.status_code, 200)
            self.assertIn('attachment;', r_pengurus['Content-Disposition'])
            self.assertTrue(b''.join(r_pengurus.streaming_content).startswith(b'%PDF-1.4'))
            if getattr(r_pengurus, 'file_to_stream', None):
                r_pengurus.file_to_stream.close()

        self.assertEqual(self.api.get('/api/v1/pembiayaan/agunan/99999/berkas/').status_code, 404)

    def test_04_tanggal_21_ditolak_dan_tenor_73_ditolak_saat_ajukan(self):
        """Skenario Uji 3 & 4: pengajuan tanggal 21 ditolak; tanggal 1 & 20 lulus; tenor 73 ditolak."""
        self._login('anggota01')

        # 1. Tanggal 21 -> ditolak 400
        with patch('koperasi.services.pembiayaan_service.ambil_tanggal_hari_ini', return_value=date(2026, 11, 21)):
            r_tgl_21 = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_mrb.id,
                    'harga_pokok': '10000000.00',
                    'tenor_bulan': 12,
                    'tujuan_pembiayaan': 'Pengajuan Tanggal 21',
                },
                format='multipart',
            )
            self.assertEqual(r_tgl_21.status_code, 400)
            self.assertIn('tanggal 1 s.d. 20', r_tgl_21.data['pesan'].lower())

        # 2. Tanggal 15, tenor 73 -> ditolak 400
        with patch('koperasi.services.pembiayaan_service.ambil_tanggal_hari_ini', return_value=date(2026, 11, 15)):
            r_tenor_73 = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_hwl.id,
                    'harga_pokok': '15000000.00',
                    'tenor_bulan': 73,
                    'tujuan_pembiayaan': 'Pengajuan Tenor 73',
                },
                format='multipart',
            )
            self.assertEqual(r_tenor_73.status_code, 400)
            self.assertIn('tenor_bulan', r_tenor_73.data['detail'])

        # 3. Tanggal 20 (batas akhir buka) -> lolos 201
        with patch('koperasi.services.pembiayaan_service.ambil_tanggal_hari_ini', return_value=date(2026, 11, 20)):
            r_tgl_20 = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_hwl.id,
                    'harga_pokok': '15000000.00',
                    'tenor_bulan': 12,
                    'tujuan_pembiayaan': 'Pengajuan Hawalah Tanggal 20',
                },
                format='multipart',
            )
            self.assertEqual(r_tgl_20.status_code, 201)
            self.assertEqual(r_tgl_20.data['jenis_akad_nama'], 'HAWALAH')

    def test_05_validasi_berkas_agunan_ukuran_dan_tipe_ditolak(self):
        """Skenario Uji 5: unggah agunan format salah, kosong, atau ukuran > 5 MB ditolak jelas."""
        self._login('anggota01')

        with patch('koperasi.services.pembiayaan_service.ambil_tanggal_hari_ini', return_value=date(2026, 11, 12)):
            # 1. Format berkas tidak diizinkan (.exe / .txt)
            berkas_salah = SimpleUploadedFile(
                'lampiran.txt',
                b'bukan pdf atau gambar',
                content_type='text/plain',
            )
            r_tipe = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_mrb.id,
                    'harga_pokok': '80000000.00',
                    'tenor_bulan': 24,
                    'jenis_agunan': JenisAgunanChoices.BPKB_MOTOR,
                    'no_registrasi': 'BPKB-001',
                    'berkas_agunan': berkas_salah,
                },
                format='multipart',
            )
            self.assertEqual(r_tipe.status_code, 400)
            self.assertIn('berkas_agunan', r_tipe.data['detail'])

            # 2. Ukuran melebihi 5 MB
            berkas_besar = SimpleUploadedFile(
                'bpkb_besar.pdf',
                b'%PDF-1.4\n' + (b'0' * (5 * 1024 * 1024 + 10)),
                content_type='application/pdf',
            )
            r_ukuran = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_mrb.id,
                    'harga_pokok': '80000000.00',
                    'tenor_bulan': 24,
                    'jenis_agunan': JenisAgunanChoices.BPKB_MOTOR,
                    'no_registrasi': 'BPKB-002',
                    'berkas_agunan': berkas_besar,
                },
                format='multipart',
            )
            self.assertEqual(r_ukuran.status_code, 400)
            self.assertIn('berkas_agunan', r_ukuran.data['detail'])
            self.assertIn('5 MB', r_ukuran.data['detail']['berkas_agunan'][0])

            # 3. Berkas 0 byte
            berkas_kosong = SimpleUploadedFile(
                'kosong.pdf',
                b'',
                content_type='application/pdf',
            )
            r_kosong = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_mrb.id,
                    'harga_pokok': '80000000.00',
                    'tenor_bulan': 24,
                    'jenis_agunan': JenisAgunanChoices.BPKB_MOTOR,
                    'no_registrasi': 'BPKB-003',
                    'berkas_agunan': berkas_kosong,
                },
                format='multipart',
            )
            self.assertEqual(r_kosong.status_code, 400)
            self.assertIn('berkas_agunan', r_kosong.data['detail'])

    def test_06_idempotency_key_dan_proteksi_status_anggota(self):
        """Memastikan pengiriman ganda dengan idempotency_key dan anggota non-aktif ditolak 400."""
        self._login('anggota01')

        with patch('koperasi.services.pembiayaan_service.ambil_tanggal_hari_ini', return_value=date(2026, 11, 14)):
            jumlah_awal = Pembiayaan.objects.filter(anggota=self.anggota).count()
            payload = {
                'jenis_akad_id': self.akad_mrb.id,
                'harga_pokok': '12000000.00',
                'tenor_bulan': 12,
                'tujuan_pembiayaan': 'Uji Idempotensi Pengajuan',
                'idempotency_key': 'ajk-uji-001',
            }
            r1 = self.api.post('/api/v1/pembiayaan/ajukan/', payload, format='multipart')
            self.assertEqual(r1.status_code, 201)

            r2 = self.api.post('/api/v1/pembiayaan/ajukan/', payload, format='multipart')
            self.assertEqual(r2.status_code, 400)
            self.assertIn('idempotency_key', r2.data['detail'])
            self.assertEqual(
                Pembiayaan.objects.filter(anggota=self.anggota).count(),
                jumlah_awal + 1,
            )

            # Uji anggota berstatus PROSES_RESIGN ditolak
            self.anggota.status = StatusAnggotaChoices.PROSES_RESIGN
            self.anggota.save(update_fields=['status'])
            r_resign = self.api.post(
                '/api/v1/pembiayaan/ajukan/',
                {
                    'jenis_akad_id': self.akad_mrb.id,
                    'harga_pokok': '10000000.00',
                    'tenor_bulan': 12,
                    'tujuan_pembiayaan': 'Pengajuan Saat Resign',
                },
                format='multipart',
            )
            self.assertEqual(r_resign.status_code, 400)
            self.assertIn('aktif', r_resign.data['pesan'].lower())
