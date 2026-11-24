"""
Suite Pengujian REST API v1 — Modul Anggota & Kliring Pengunduran Diri (Tahap 10).
Mencakup 200/201, 401, 403 (RBAC per peran), 400 (validasi & aksi ganda), 404,
format uang string desimal, unduhan FileResponse, AuditTrailLog, serta 5 Skenario Uji Tahap 10.
"""

import shutil
import tempfile
from datetime import date
from decimal import Decimal
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase
from koperasi.models import (
    Anggota,
    AuditTrailLog,
    JadwalAngsuran,
    JenisAkad,
    JenisSimpanan,
    JenisTransaksiSimpananChoices,
    Pembiayaan,
    Pengguna,
    PengunduranDiri,
    StatusAnggotaChoices,
    StatusBayarAngsuranChoices,
    StatusKliringResignChoices,
    StatusPembiayaanChoices,
    StatusPengajuanResignChoices,
    TransaksiSimpanan,
)


@override_settings(SEED_PASSWORD='dummy-test-pass-10')
class AnggotaDanResignAPITestCase(APITestCase):
    TEST_PASSWORD = 'dummy-test-pass-10'
    URL_LOGIN = '/api/v1/auth/login/'
    URL_RINGKASAN = '/api/v1/anggota/ringkasan/'
    URL_ANGGOTA = '/api/v1/anggota/'
    URL_ANGGOTA_SAYA = '/api/v1/anggota/saya/'
    URL_RESIGN_SAYA = '/api/v1/pengunduran-diri/saya/'
    URL_RESIGN_LIST = '/api/v1/pengunduran-diri/'

    def setUp(self):
        cache.clear()
        self._temp_media_dir = tempfile.mkdtemp(prefix='kkpris_test_media_10_')
        self._media_override = override_settings(MEDIA_ROOT=self._temp_media_dir)
        self._media_override.enable()
        call_command('seed_master', '--with-demo', verbosity=0)

    def tearDown(self):
        self._media_override.disable()
        shutil.rmtree(self._temp_media_dir, ignore_errors=True)
        cache.clear()

    def _autentikasi_sebagai(self, username: str) -> None:
        resp = self.client.post(
            self.URL_LOGIN,
            {'username': username, 'password': self.TEST_PASSWORD},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.json()['access']}")

    def _hapus_kredensial(self) -> None:
        self.client.credentials()

    def _assert_uang_string(self, nilai) -> Decimal:
        self.assertIsInstance(nilai, str)
        self.assertRegex(nilai, r'^-?\d+\.\d{2}$')
        return Decimal(nilai)

    def _assert_format_galat(self, resp, status_diharapkan: int, kode_diharapkan: str | None = None):
        self.assertEqual(resp.status_code, status_diharapkan)
        body = resp.json()
        self.assertIn('kode', body)
        self.assertIn('pesan', body)
        self.assertIn('detail', body)
        if kode_diharapkan:
            self.assertEqual(body['kode'], kode_diharapkan)
        return body

    def test_01_endpoint_menolak_401_tanpa_token(self):
        anggota_pertama = Anggota.objects.first()
        resign_pertama = PengunduranDiri.objects.first()

        endpoint_get = [
            self.URL_RINGKASAN,
            self.URL_ANGGOTA,
            f'{self.URL_ANGGOTA}{anggota_pertama.id}/',
            self.URL_ANGGOTA_SAYA,
            self.URL_RESIGN_SAYA,
            self.URL_RESIGN_LIST,
        ]
        if resign_pertama:
            endpoint_get.append(f'{self.URL_RESIGN_LIST}{resign_pertama.id}/')
            endpoint_get.append(f'{self.URL_RESIGN_LIST}{resign_pertama.id}/berkas/')

        for url in endpoint_get:
            with self.subTest(url=url):
                resp = self.client.get(url)
                self._assert_format_galat(resp, status.HTTP_401_UNAUTHORIZED, 'AUTENTIKASI_DIPERLUKAN')

        resp_post = self.client.post(self.URL_ANGGOTA, {}, format='json')
        self._assert_format_galat(resp_post, status.HTTP_401_UNAUTHORIZED, 'AUTENTIKASI_DIPERLUKAN')

    def test_02_rbac_ketua_dan_anggota_tidak_bisa_melanggar_batas_izin(self):
        anggota_satu = Anggota.objects.get(no_anggota='KKP-2026-001')
        anggota_dua = Anggota.objects.get(no_anggota='KKP-2026-002')
        resign_demo = PengunduranDiri.objects.first()

        # Skenario Uji #5: Anggota tidak bisa membuka data anggota lain / daftar pengurus
        self._autentikasi_sebagai('anggota01')
        for url in (
            self.URL_RINGKASAN,
            self.URL_ANGGOTA,
            f'{self.URL_ANGGOTA}{anggota_dua.id}/',
            f'{self.URL_ANGGOTA}{anggota_satu.id}/',
            self.URL_RESIGN_LIST,
        ):
            with self.subTest(peran='ANGGOTA', url=url):
                resp = self.client.get(url)
                self._assert_format_galat(resp, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')

        resp_buat = self.client.post(self.URL_ANGGOTA, {'nama': 'X'}, format='json')
        self._assert_format_galat(resp_buat, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')
        resp_patch = self.client.patch(f'{self.URL_ANGGOTA}{anggota_dua.id}/', {'nama': 'X'}, format='json')
        self._assert_format_galat(resp_patch, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')
        resp_nonaktif = self.client.post(f'{self.URL_ANGGOTA}{anggota_dua.id}/nonaktifkan/', {}, format='json')
        self._assert_format_galat(resp_nonaktif, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')

        # Anggota BOLEH mengakses profil sendiri (/anggota/saya/)
        resp_saya = self.client.get(self.URL_ANGGOTA_SAYA)
        self.assertEqual(resp_saya.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_saya.json()['no_anggota'], 'KKP-2026-001')
        self._assert_uang_string(resp_saya.json()['total_simpanan'])

        # Ketua BOLEH baca daftar/detail anggota & resign, tetapi DITOLAK untuk aksi tulis & endpoint /saya/
        self._autentikasi_sebagai('ketua01')
        self.assertEqual(self.client.get(self.URL_RINGKASAN).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(self.URL_ANGGOTA).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(f'{self.URL_ANGGOTA}{anggota_satu.id}/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(self.URL_RESIGN_LIST).status_code, status.HTTP_200_OK)

        self._assert_format_galat(
            self.client.post(self.URL_ANGGOTA, {'nama': 'Test'}, format='json'),
            status.HTTP_403_FORBIDDEN,
            'AKSES_DITOLAK',
        )
        self._assert_format_galat(
            self.client.patch(f'{self.URL_ANGGOTA}{anggota_satu.id}/', {'nama': 'Test'}, format='json'),
            status.HTTP_403_FORBIDDEN,
            'AKSES_DITOLAK',
        )
        self._assert_format_galat(
            self.client.post(f'{self.URL_ANGGOTA}{anggota_satu.id}/nonaktifkan/', {}, format='json'),
            status.HTTP_403_FORBIDDEN,
            'AKSES_DITOLAK',
        )
        if resign_demo:
            self._assert_format_galat(
                self.client.post(
                    f'{self.URL_RESIGN_LIST}{resign_demo.id}/proses/',
                    {'keputusan': 'VERIFIKASI'},
                    format='json',
                ),
                status.HTTP_403_FORBIDDEN,
                'AKSES_DITOLAK',
            )
        self._assert_format_galat(self.client.get(self.URL_ANGGOTA_SAYA), status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')
        self._assert_format_galat(self.client.get(self.URL_RESIGN_SAYA), status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')

        # Bendahara ditolak pada endpoint khusus Anggota (/saya/)
        self._autentikasi_sebagai('bendahara01')
        self._assert_format_galat(self.client.get(self.URL_ANGGOTA_SAYA), status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')
        self._assert_format_galat(self.client.get(self.URL_RESIGN_SAYA), status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')
        self._assert_format_galat(
            self.client.post(self.URL_RESIGN_SAYA, {'alasan': 'Lainnya'}, format='json'),
            status.HTTP_403_FORBIDDEN,
            'AKSES_DITOLAK',
        )

    def test_03_skenario_1_bendahara_buat_anggota_baru_nomor_otomatis_dan_filter(self):
        self._autentikasi_sebagai('bendahara01')

        # Cek ringkasan & preview nomor anggota
        resp_ringkasan = self.client.get(self.URL_RINGKASAN)
        self.assertEqual(resp_ringkasan.status_code, status.HTTP_200_OK)
        data_ringkasan = resp_ringkasan.json()
        self.assertTrue(data_ringkasan['no_anggota_berikutnya'].startswith('KKP-'))
        self.assertEqual(len(data_ringkasan['daftar_jenis_simpanan']), 5)

        # Buat anggota baru dengan unggahan KTP multipart, nomor anggota otomatis di server
        berkas_ktp = SimpleUploadedFile('ktp_baru.pdf', b'%PDF-1.4 dummy ktp', content_type='application/pdf')
        resp_buat = self.client.post(
            self.URL_ANGGOTA,
            {
                'nama': 'Anggota API Baru Satu',
                'nik': '0000000000001001',
                'status_kepegawaian': 'PPPK',
                'masa_dinas_tahun': 4,
                'no_hp': '080000001001',
                'tanggal_masuk': '2026-11-24',
                'cicilan_simpanan_pokok': 'LUNAS_AWAL',
                'cicilan_simpanan_khusus': 'CICIL_2X',
                'berkas_ktp': berkas_ktp,
            },
            format='multipart',
        )
        self.assertEqual(resp_buat.status_code, status.HTTP_201_CREATED)
        data = resp_buat.json()
        self.assertRegex(data['no_anggota'], r'^KKP-2026-\d{3}$')
        self.assertEqual(data['nama'], 'Anggota API Baru Satu')
        self.assertEqual(data['status'], StatusAnggotaChoices.AKTIF)
        # Simpanan Pokok Lunas (350.000) + Simpanan Khusus Cicil 2x (250.000) = 600.000
        self.assertEqual(self._assert_uang_string(data['total_simpanan']), Decimal('600000.00'))
        self.assertEqual(self._assert_uang_string(data['sisa_pembiayaan']), Decimal('0.00'))
        self.assertEqual(len(data['rincian_simpanan']), 5)

        # Pastikan audit trail tercatat
        self.assertTrue(
            AuditTrailLog.objects.filter(aksi='TAMBAH_ANGGOTA_BARU', record_id=data['id']).exists()
        )

        # Validasi 400: NIK duplikat ditolak
        resp_dup = self.client.post(
            self.URL_ANGGOTA,
            {
                'nama': 'Anggota Duplikat',
                'nik': '0000000000001001',
                'status_kepegawaian': 'PNS',
                'masa_dinas_tahun': 2,
                'no_hp': '080000001002',
            },
            format='json',
        )
        body_dup = self._assert_format_galat(resp_dup, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')
        self.assertIn('nik', body_dup['detail'])

        # Validasi 400: ekstensi berkas KTP terlarang ditolak
        berkas_buruk = SimpleUploadedFile('virus.exe', b'MZ', content_type='application/octet-stream')
        resp_exe = self.client.post(
            self.URL_ANGGOTA,
            {
                'nama': 'Anggota Berkas Buruk',
                'nik': '0000000000001002',
                'status_kepegawaian': 'PNS',
                'masa_dinas_tahun': 2,
                'no_hp': '080000001002',
                'berkas_ktp': berkas_buruk,
            },
            format='multipart',
        )
        body_exe = self._assert_format_galat(resp_exe, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')
        self.assertIn('berkas_ktp', body_exe['detail'])

        # Filter daftar anggota: pencarian q, status, dan jenis_simpanan
        resp_filter = self.client.get(
            f"{self.URL_ANGGOTA}?q=Anggota API Baru Satu&status=AKTIF&jenis_simpanan=SPK"
        )
        self.assertEqual(resp_filter.status_code, status.HTTP_200_OK)
        hasil = resp_filter.json()
        self.assertEqual(hasil['count'], 1)
        self.assertEqual(hasil['results'][0]['no_anggota'], data['no_anggota'])
        # Saat filter jenis_simpanan=SPK, total_simpanan menampilkan saldo SPK (350.000)
        self.assertEqual(self._assert_uang_string(hasil['results'][0]['total_simpanan']), Decimal('350000.00'))

    def test_04_skenario_2_edit_dan_nonaktifkan_anggota(self):
        self._autentikasi_sebagai('bendahara01')

        resp_buat = self.client.post(
            self.URL_ANGGOTA,
            {
                'nama': 'Anggota Edit Uji',
                'nik': '0000000000002001',
                'status_kepegawaian': 'HONORER',
                'masa_dinas_tahun': 3,
                'no_hp': '080000002001',
                'cicilan_simpanan_pokok': 'BELUM_SETOR',
                'cicilan_simpanan_khusus': 'BELUM_SETOR',
            },
            format='json',
        )
        self.assertEqual(resp_buat.status_code, status.HTTP_201_CREATED)
        anggota_id = resp_buat.json()['id']

        # Edit profil anggota
        resp_patch = self.client.patch(
            f'{self.URL_ANGGOTA}{anggota_id}/',
            {
                'nama': 'Anggota Edit Uji Diperbarui',
                'status_kepegawaian': 'PNS',
                'masa_dinas_tahun': 7,
                'no_hp': '080000002099',
            },
            format='json',
        )
        self.assertEqual(resp_patch.status_code, status.HTTP_200_OK)
        data_edit = resp_patch.json()
        self.assertEqual(data_edit['nama'], 'Anggota Edit Uji Diperbarui')
        self.assertEqual(data_edit['status_kepegawaian'], 'PNS')
        self.assertEqual(data_edit['masa_dinas_tahun'], 7)
        self.assertEqual(data_edit['no_hp'], '080000002099')

        anggota_db = Anggota.objects.select_related('pengguna').get(pk=anggota_id)
        self.assertEqual(anggota_db.pengguna.nama_lengkap, 'Anggota Edit Uji Diperbarui')
        self.assertTrue(
            AuditTrailLog.objects.filter(aksi='UPDATE_PROFIL_ANGGOTA', record_id=anggota_id).exists()
        )

        # Edit dengan NIK milik anggota lain -> 400
        nik_lain = Anggota.objects.get(no_anggota='KKP-2026-001').nik
        resp_nik_dup = self.client.patch(
            f'{self.URL_ANGGOTA}{anggota_id}/',
            {'nik': nik_lain},
            format='json',
        )
        self._assert_format_galat(resp_nik_dup, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

        # Nonaktifkan anggota -> status NON_AKTIF_KELUAR, tanggal_keluar terisi, akun is_aktif=False
        resp_nonaktif = self.client.post(
            f'{self.URL_ANGGOTA}{anggota_id}/nonaktifkan/',
            {'alasan': 'Mutasi luar daerah'},
            format='json',
        )
        self.assertEqual(resp_nonaktif.status_code, status.HTTP_200_OK)
        data_nonaktif = resp_nonaktif.json()
        self.assertEqual(data_nonaktif['status'], StatusAnggotaChoices.NON_AKTIF_KELUAR)
        self.assertFalse(data_nonaktif['is_akun_aktif'])
        self.assertIsNotNone(data_nonaktif['tanggal_keluar'])
        self.assertTrue(
            AuditTrailLog.objects.filter(aksi='NONAKTIFKAN_ANGGOTA', record_id=anggota_id).exists()
        )

        # Tolak penonaktifan ganda -> 400
        resp_nonaktif_lagi = self.client.post(
            f'{self.URL_ANGGOTA}{anggota_id}/nonaktifkan/',
            {},
            format='json',
        )
        self._assert_format_galat(resp_nonaktif_lagi, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

        # Anggota tidak ditemukan -> 404
        resp_404 = self.client.get(f'{self.URL_ANGGOTA}999999/')
        self._assert_format_galat(resp_404, status.HTTP_404_NOT_FOUND, 'TIDAK_DITEMUKAN')

    def test_05_skenario_3_dan_4_resign_selisih_positif_tolak_dan_verifikasi_ganda(self):
        # Buat anggota baru dengan simpanan Rp850.000, tanpa pembiayaan (selisih positif)
        self._autentikasi_sebagai('bendahara01')
        resp_buat = self.client.post(
            self.URL_ANGGOTA,
            {
                'nama': 'Anggota Resign Positif',
                'nik': '0000000000003001',
                'status_kepegawaian': 'PNS',
                'masa_dinas_tahun': 10,
                'no_hp': '080000003001',
                'cicilan_simpanan_pokok': 'LUNAS_AWAL',
                'cicilan_simpanan_khusus': 'LUNAS_AWAL',
                'password': self.TEST_PASSWORD,
            },
            format='json',
        )
        self.assertEqual(resp_buat.status_code, status.HTTP_201_CREATED)
        anggota_data = resp_buat.json()
        no_anggota = anggota_data['no_anggota']

        # Login sebagai Anggota tersebut & cek estimasi kliring
        self._autentikasi_sebagai(no_anggota)
        resp_status = self.client.get(self.URL_RESIGN_SAYA)
        self.assertEqual(resp_status.status_code, status.HTTP_200_OK)
        st = resp_status.json()
        self.assertEqual(self._assert_uang_string(st['estimasi_simpanan']), Decimal('850000.00'))
        self.assertEqual(self._assert_uang_string(st['estimasi_kewajiban']), Decimal('0.00'))
        self.assertEqual(self._assert_uang_string(st['estimasi_selisih']), Decimal('850000.00'))
        self.assertEqual(st['estimasi_status_kliring'], StatusKliringResignChoices.HAK_PENGEMBALIAN)

        # Validasi 400 bila alasan kosong
        resp_kosong = self.client.post(self.URL_RESIGN_SAYA, {'alasan': ''}, format='json')
        self._assert_format_galat(resp_kosong, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

        # Skenario Uji #3: Ajukan pengunduran diri dengan surat PDF
        surat_pdf = SimpleUploadedFile('surat_resign.pdf', b'%PDF-1.4 surat resign', content_type='application/pdf')
        resp_ajukan = self.client.post(
            self.URL_RESIGN_SAYA,
            {
                'alasan': 'Pindah Tugas / Mutasi Sekolah',
                'keterangan': 'Mutasi ke sekolah lain per Januari 2027',
                'surat_pengunduran_diri': surat_pdf,
            },
            format='multipart',
        )
        self.assertEqual(resp_ajukan.status_code, status.HTTP_201_CREATED)
        resign_1 = resp_ajukan.json()
        self.assertEqual(resign_1['status_pengajuan'], StatusPengajuanResignChoices.MENUNGGU_VERIFIKASI)
        self.assertEqual(resign_1['status_kliring'], StatusKliringResignChoices.HAK_PENGEMBALIAN)
        self.assertEqual(self._assert_uang_string(resign_1['selisih_akhir']), Decimal('850000.00'))
        self.assertTrue(resign_1['surat_tersedia'])

        # Tolak pengajuan ganda saat masih MENUNGGU_VERIFIKASI
        resp_ganda = self.client.post(
            self.URL_RESIGN_SAYA,
            {'alasan': 'Keinginan Sendiri'},
            format='json',
        )
        self._assert_format_galat(resp_ganda, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

        # Anggota pemilik BOLEH mengunduh surat pengajuannya sendiri
        resp_unduh_sendiri = self.client.get(f"{self.URL_RESIGN_LIST}{resign_1['id']}/berkas/?jenis=surat")
        self.assertEqual(resp_unduh_sendiri.status_code, status.HTTP_200_OK)
        self.assertIn('attachment;', resp_unduh_sendiri['Content-Disposition'])
        isi_surat = b''.join(resp_unduh_sendiri.streaming_content)
        self.assertEqual(isi_surat, b'%PDF-1.4 surat resign')
        if getattr(resp_unduh_sendiri, 'file_to_stream', None):
            resp_unduh_sendiri.file_to_stream.close()

        # Anggota LAIN (anggota01) DITOLAK mengunduh berkas surat milik orang lain (403)
        self._autentikasi_sebagai('anggota01')
        resp_unduh_orang_lain = self.client.get(f"{self.URL_RESIGN_LIST}{resign_1['id']}/berkas/?jenis=surat")
        self._assert_format_galat(resp_unduh_orang_lain, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')

        # Bendahara meninjau detail, melakukan HITUNG_ULANG lalu TOLAK -> anggota kembali AKTIF
        self._autentikasi_sebagai('bendahara01')
        resp_detail = self.client.get(f"{self.URL_RESIGN_LIST}{resign_1['id']}/")
        self.assertEqual(resp_detail.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp_detail.json()['rincian_simpanan']), 5)

        resp_hitung = self.client.post(
            f"{self.URL_RESIGN_LIST}{resign_1['id']}/proses/",
            {'keputusan': 'HITUNG_ULANG'},
            format='json',
        )
        self.assertEqual(resp_hitung.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_hitung.json()['status_pengajuan'], StatusPengajuanResignChoices.MENUNGGU_VERIFIKASI)

        resp_tolak = self.client.post(
            f"{self.URL_RESIGN_LIST}{resign_1['id']}/proses/",
            {'keputusan': 'TOLAK', 'catatan': 'Lengkapi tanda tangan kepala sekolah'},
            format='json',
        )
        self.assertEqual(resp_tolak.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_tolak.json()['status_pengajuan'], StatusPengajuanResignChoices.DITOLAK)
        self.assertEqual(
            Anggota.objects.get(pk=anggota_data['id']).status,
            StatusAnggotaChoices.AKTIF,
        )

        # Proses ulang atas pengajuan yang sudah DITOLAK wajib ditolak (400)
        resp_proses_lagi = self.client.post(
            f"{self.URL_RESIGN_LIST}{resign_1['id']}/proses/",
            {'keputusan': 'VERIFIKASI'},
            format='json',
        )
        self._assert_format_galat(resp_proses_lagi, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

        # Anggota mengajukan ulang -> lalu Bendahara VERIFIKASI dengan Berita Acara PDF
        self._autentikasi_sebagai(no_anggota)
        resp_ajukan_2 = self.client.post(
            self.URL_RESIGN_SAYA,
            {'alasan': 'Pensiun / Purna Tugas', 'keterangan': 'SK Pensiun terlampir'},
            format='json',
        )
        self.assertEqual(resp_ajukan_2.status_code, status.HTTP_201_CREATED)
        resign_2_id = resp_ajukan_2.json()['id']

        self._autentikasi_sebagai('bendahara01')
        ba_pdf = SimpleUploadedFile('ba_kliring.pdf', b'%PDF-1.4 berita acara', content_type='application/pdf')
        resp_verif = self.client.post(
            f'{self.URL_RESIGN_LIST}{resign_2_id}/proses/',
            {'keputusan': 'VERIFIKASI', 'berita_acara': ba_pdf},
            format='multipart',
        )
        self.assertEqual(resp_verif.status_code, status.HTTP_200_OK)
        verif_data = resp_verif.json()
        self.assertEqual(verif_data['status_pengajuan'], StatusPengajuanResignChoices.DISETUJUI_KELUAR)
        self.assertEqual(verif_data['status_kliring'], StatusKliringResignChoices.SELESAI_KLIRING)
        self.assertEqual(self._assert_uang_string(verif_data['total_hak_simpanan']), Decimal('850000.00'))
        self.assertEqual(self._assert_uang_string(verif_data['total_kewajiban_pembiayaan']), Decimal('0.00'))
        self.assertEqual(self._assert_uang_string(verif_data['selisih_akhir']), Decimal('850000.00'))
        self.assertTrue(verif_data['berita_acara_tersedia'])

        # Unduh Berita Acara PDF oleh Bendahara -> FileResponse dengan Content-Disposition
        resp_ba = self.client.get(f'{self.URL_RESIGN_LIST}{resign_2_id}/berkas/?jenis=berita_acara')
        self.assertEqual(resp_ba.status_code, status.HTTP_200_OK)
        self.assertIn('attachment;', resp_ba['Content-Disposition'])
        isi_ba = b''.join(resp_ba.streaming_content)
        self.assertEqual(isi_ba, b'%PDF-1.4 berita acara')
        if getattr(resp_ba, 'file_to_stream', None):
            resp_ba.file_to_stream.close()

        # Pastikan anggota & akun dinonaktifkan
        anggota_final = Anggota.objects.select_related('pengguna').get(pk=anggota_data['id'])
        self.assertEqual(anggota_final.status, StatusAnggotaChoices.NON_AKTIF_KELUAR)
        self.assertFalse(anggota_final.pengguna.is_aktif)

        # Aksi ganda VERIFIKASI kedua kali ditolak 400
        resp_verif_ganda = self.client.post(
            f'{self.URL_RESIGN_LIST}{resign_2_id}/proses/',
            {'keputusan': 'VERIFIKASI'},
            format='json',
        )
        self._assert_format_galat(resp_verif_ganda, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

    def test_06_skenario_4_resign_selisih_negatif_wajib_setor_pelunasan(self):
        # Buat anggota dengan simpanan Rp850.000 dan sisa kewajiban pembiayaan Rp3.000.000 -> selisih -2.150.000
        self._autentikasi_sebagai('bendahara01')
        resp_buat = self.client.post(
            self.URL_ANGGOTA,
            {
                'nama': 'Anggota Resign Negatif',
                'nik': '0000000000004001',
                'status_kepegawaian': 'PNS',
                'masa_dinas_tahun': 12,
                'no_hp': '080000004001',
                'cicilan_simpanan_pokok': 'LUNAS_AWAL',
                'cicilan_simpanan_khusus': 'LUNAS_AWAL',
                'password': self.TEST_PASSWORD,
            },
            format='json',
        )
        self.assertEqual(resp_buat.status_code, status.HTTP_201_CREATED)
        anggota_id = resp_buat.json()['id']
        no_anggota = resp_buat.json()['no_anggota']

        akad_mrb = JenisAkad.objects.get(kode='AKD-MRB')
        pmb = Pembiayaan.objects.create(
            anggota_id=anggota_id,
            jenis_akad=akad_mrb,
            no_pembiayaan='PMB-2026-NEG-001',
            tanggal_pengajuan=date(2026, 11, 10),
            harga_pokok=Decimal('2700000.00'),
            margin_persen=Decimal('1.00'),
            total_margin=Decimal('300000.00'),
            total_kewajiban=Decimal('3000000.00'),
            tenor_bulan=3,
            angsuran_bulanan=Decimal('1000000.00'),
            tujuan_pembiayaan='Uji Kliring Negatif',
            no_antrean=1,
            status=StatusPembiayaanChoices.AKTIF,
        )
        for ke in range(1, 4):
            JadwalAngsuran.objects.create(
                pembiayaan=pmb,
                angsuran_ke=ke,
                jatuh_tempo=date(2026, 12, 24),
                porsi_pokok=Decimal('900000.00'),
                porsi_margin=Decimal('100000.00'),
                jumlah_angsuran=Decimal('1000000.00'),
                status_bayar=StatusBayarAngsuranChoices.BELUM_LUNAS,
            )

        # Anggota mengajukan resign -> selisih negatif (-2150000.00) & status WAJIB_SETOR_PELUNASAN
        self._autentikasi_sebagai(no_anggota)
        resp_ajukan = self.client.post(
            self.URL_RESIGN_SAYA,
            {'alasan': 'Keinginan Sendiri', 'keterangan': 'Berhenti dari keanggotaan'},
            format='json',
        )
        self.assertEqual(resp_ajukan.status_code, status.HTTP_201_CREATED)
        resign_data = resp_ajukan.json()
        self.assertEqual(self._assert_uang_string(resign_data['total_hak_simpanan']), Decimal('850000.00'))
        self.assertEqual(
            self._assert_uang_string(resign_data['total_kewajiban_pembiayaan']),
            Decimal('3000000.00'),
        )
        self.assertEqual(self._assert_uang_string(resign_data['selisih_akhir']), Decimal('-2150000.00'))
        self.assertEqual(
            resign_data['status_kliring'],
            StatusKliringResignChoices.WAJIB_SETOR_PELUNASAN,
        )

        # Tambah setoran simpanan sukarela Rp150.000 sebelum verifikasi -> selisih terkini harus jadi -2.000.000
        shr = JenisSimpanan.objects.get(kode='SHR')
        bendahara = Pengguna.objects.get(username='bendahara01')
        TransaksiSimpanan.simpanMutasiSimpanan({
            'anggota_id': anggota_id,
            'jenis_simpanan_id': shr.id,
            'bendahara_id': bendahara.id,
            'no_kuitansi': 'KUI-TEST-NEG-001',
            'jenis_transaksi': JenisTransaksiSimpananChoices.SETOR,
            'nominal': Decimal('150000.00'),
            'keterangan': 'Setor tambahan sebelum kliring',
        })

        # Bendahara melihat detail -> sinkron otomatis ke -2.000.000, lalu VERIFIKASI
        self._autentikasi_sebagai('bendahara01')
        resp_det = self.client.get(f"{self.URL_RESIGN_LIST}{resign_data['id']}/")
        self.assertEqual(resp_det.status_code, status.HTTP_200_OK)
        self.assertEqual(self._assert_uang_string(resp_det.json()['total_hak_simpanan']), Decimal('1000000.00'))
        self.assertEqual(self._assert_uang_string(resp_det.json()['selisih_akhir']), Decimal('-2000000.00'))
        self.assertEqual(
            resp_det.json()['status_kliring'],
            StatusKliringResignChoices.WAJIB_SETOR_PELUNASAN,
        )

        resp_verif = self.client.post(
            f"{self.URL_RESIGN_LIST}{resign_data['id']}/proses/",
            {'keputusan': 'VERIFIKASI'},
            format='json',
        )
        self.assertEqual(resp_verif.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_verif.json()['status_pengajuan'], StatusPengajuanResignChoices.DISETUJUI_KELUAR)
        self.assertEqual(resp_verif.json()['status_kliring'], StatusKliringResignChoices.SELESAI_KLIRING)
        self.assertEqual(self._assert_uang_string(resp_verif.json()['selisih_akhir']), Decimal('-2000000.00'))

        # Berkas surat yang tidak diunggah fisik -> 404 dengan format galat seragam
        resp_berkas_404 = self.client.get(f"{self.URL_RESIGN_LIST}{resign_data['id']}/berkas/?jenis=surat")
        self._assert_format_galat(resp_berkas_404, status.HTTP_404_NOT_FOUND, 'TIDAK_DITEMUKAN')
