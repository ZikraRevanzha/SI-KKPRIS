"""
Suite Pengujian REST API v1 — Modul Simpanan (Tahap 11).
Mencakup 200/201, 401, 403 (RBAC 3 peran), 400 (validasi, simpanan terkunci, saldo tidak cukup,
parser rupiah, float ditolak, duplikat idempotency_key), 404, ekspor Excel Decimal,
AuditTrailLog, serta seluruh 5 Skenario Uji Tahap 11.
"""

from decimal import Decimal
from io import BytesIO
import openpyxl
from django.core.cache import cache
from django.core.management import call_command
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase
from koperasi.models import (
    Anggota,
    AuditTrailLog,
    JenisSimpanan,
    StatusAnggotaChoices,
    TransaksiSimpanan,
)


@override_settings(SEED_PASSWORD='dummy-test-pass-11')
class SimpananAPITestCase(APITestCase):
    TEST_PASSWORD = 'dummy-test-pass-11'
    URL_LOGIN = '/api/v1/auth/login/'
    URL_RINGKASAN = '/api/v1/simpanan/ringkasan/'
    URL_SIMPANAN = '/api/v1/simpanan/'
    URL_EKSPOR = '/api/v1/simpanan/ekspor/'
    URL_SAYA_RINGKASAN = '/api/v1/simpanan/saya/ringkasan/'
    URL_SAYA_LIST = '/api/v1/simpanan/saya/'

    def setUp(self):
        cache.clear()
        call_command('seed_master', '--with-demo', verbosity=0)

    def tearDown(self):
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
        mutasi_pertama = TransaksiSimpanan.objects.first()

        endpoint_get = [
            self.URL_RINGKASAN,
            self.URL_SIMPANAN,
            self.URL_EKSPOR,
            self.URL_SAYA_RINGKASAN,
            self.URL_SAYA_LIST,
            f'/api/v1/simpanan/anggota/{anggota_pertama.id}/saldo/',
            f'/api/v1/simpanan/{mutasi_pertama.id}/',
        ]
        for url in endpoint_get:
            with self.subTest(method='GET', url=url):
                resp = self.client.get(url)
                self._assert_format_galat(resp, status.HTTP_401_UNAUTHORIZED, 'AUTENTIKASI_DIPERLUKAN')

        resp_post = self.client.post(self.URL_SIMPANAN, {}, format='json')
        self._assert_format_galat(resp_post, status.HTTP_401_UNAUTHORIZED, 'AUTENTIKASI_DIPERLUKAN')

    def test_02_rbac_peran_anggota_ketua_bendahara(self):
        anggota_1 = Anggota.objects.get(no_anggota='KKP-2026-001')
        anggota_2 = Anggota.objects.get(no_anggota='KKP-2026-002')
        js_shr = JenisSimpanan.objects.get(kode='SHR')

        # 1. Anggota tidak boleh mengakses endpoint pengurus
        self._autentikasi_sebagai('anggota01')
        for url in (
            self.URL_RINGKASAN,
            self.URL_SIMPANAN,
            self.URL_EKSPOR,
            f'/api/v1/simpanan/anggota/{anggota_1.id}/saldo/',
        ):
            with self.subTest(peran='ANGGOTA', url=url):
                resp = self.client.get(url)
                self._assert_format_galat(resp, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')

        resp_post_anggota = self.client.post(
            self.URL_SIMPANAN,
            {
                'anggota_id': anggota_1.id,
                'jenis_simpanan_id': js_shr.id,
                'jenis_transaksi': 'SETOR',
                'nominal': '100000.00',
            },
            format='json',
        )
        self._assert_format_galat(resp_post_anggota, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')

        # Anggota tidak boleh melihat detail mutasi milik anggota lain
        mutasi_anggota_2 = TransaksiSimpanan.objects.filter(anggota=anggota_2).first()
        self.assertIsNotNone(mutasi_anggota_2)
        resp_detail_lain = self.client.get(f'/api/v1/simpanan/{mutasi_anggota_2.id}/')
        self._assert_format_galat(resp_detail_lain, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')

        # Anggota boleh melihat detail mutasi miliknya sendiri
        mutasi_anggota_1 = TransaksiSimpanan.objects.filter(anggota=anggota_1).first()
        resp_detail_sendiri = self.client.get(f'/api/v1/simpanan/{mutasi_anggota_1.id}/')
        self.assertEqual(resp_detail_sendiri.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_detail_sendiri.json()['anggota_id'], anggota_1.id)

        # 2. Ketua boleh membaca ringkasan, daftar, saldo anggota, detail, & ekspor, tapi TIDAK boleh POST transaksi
        self._autentikasi_sebagai('ketua01')
        self.assertEqual(self.client.get(self.URL_RINGKASAN).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(self.URL_SIMPANAN).status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.get(f'/api/v1/simpanan/anggota/{anggota_1.id}/saldo/').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(self.client.get(self.URL_EKSPOR).status_code, status.HTTP_200_OK)

        resp_post_ketua = self.client.post(
            self.URL_SIMPANAN,
            {
                'anggota_id': anggota_1.id,
                'jenis_simpanan_id': js_shr.id,
                'jenis_transaksi': 'SETOR',
                'nominal': '100000.00',
            },
            format='json',
        )
        self._assert_format_galat(resp_post_ketua, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')

        # Ketua & Bendahara tidak boleh mengakses endpoint /saya/
        for peran_user in ('ketua01', 'bendahara01'):
            self._autentikasi_sebagai(peran_user)
            for url_saya in (self.URL_SAYA_RINGKASAN, self.URL_SAYA_LIST):
                resp_saya = self.client.get(url_saya)
                self._assert_format_galat(resp_saya, status.HTTP_403_FORBIDDEN, 'AKSES_DITOLAK')

    def test_03_skenario_1_dan_2_setor_lima_jenis_dan_tarik_sukarela(self):
        """Skenario Uji #1 (setor ke tiap 5 jenis simpanan) & #2 (tarik simpanan sukarela)."""
        self._autentikasi_sebagai('bendahara01')
        anggota = Anggota.objects.get(no_anggota='KKP-2026-001')

        # Skenario #1: setor ke seluruh 5 jenis simpanan memakai format string desimal & parser rupiah
        rencana_setor = [
            ('SPK', '50000.00', Decimal('50000.00')),
            ('SWJ', '150.000', Decimal('150000.00')),
            ('SKH', 'Rp 100.000', Decimal('100000.00')),
            ('SHR', '250.000,50', Decimal('250000.50')),
            ('SBR', '300000.00', Decimal('300000.00')),
        ]
        for kode, nominal_input, nominal_harapan in rencana_setor:
            js = JenisSimpanan.objects.get(kode=kode)
            saldo_sebelum_db = TransaksiSimpanan.hitungSaldoBerjalan(anggota.id, js.id)

            resp = self.client.post(
                self.URL_SIMPANAN,
                {
                    'anggota_id': anggota.id,
                    'jenis_simpanan_id': js.id,
                    'jenis_transaksi': 'SETOR',
                    'metode_bayar': 'TUNAI',
                    'nominal': nominal_input,
                    'keterangan': f'Setor uji {kode}',
                },
                format='json',
            )
            self.assertEqual(resp.status_code, status.HTTP_201_CREATED, msg=resp.content)
            body = resp.json()
            self.assertEqual(body['jenis_simpanan_kode'], kode)
            self.assertEqual(body['jenis_transaksi'], 'SETOR')
            self.assertEqual(self._assert_uang_string(body['nominal']), nominal_harapan)
            self.assertEqual(self._assert_uang_string(body['saldo_sebelum']), saldo_sebelum_db)
            self.assertEqual(
                self._assert_uang_string(body['saldo_sesudah']),
                saldo_sebelum_db + nominal_harapan,
            )
            self.assertTrue(
                AuditTrailLog.objects.filter(
                    aksi='SETOR_SIMPANAN',
                    nama_tabel='transaksi_simpanan',
                    record_id=body['id'],
                ).exists()
            )

        # Skenario #2: tarik simpanan sukarela (SHR dan SBR)
        for kode, nominal_tarik, nominal_harapan in (
            ('SHR', '100000.50', Decimal('100000.50')),
            ('SBR', '125.000', Decimal('125000.00')),
        ):
            js = JenisSimpanan.objects.get(kode=kode)
            saldo_sebelum_db = TransaksiSimpanan.hitungSaldoBerjalan(anggota.id, js.id)

            resp_tarik = self.client.post(
                self.URL_SIMPANAN,
                {
                    'anggota_id': anggota.id,
                    'jenis_simpanan_id': js.id,
                    'jenis_transaksi': 'TARIK',
                    'metode_bayar': 'TRANSFER',
                    'nominal': nominal_tarik,
                    'keterangan': f'Tarik uji {kode}',
                },
                format='json',
            )
            self.assertEqual(resp_tarik.status_code, status.HTTP_201_CREATED, msg=resp_tarik.content)
            body = resp_tarik.json()
            self.assertEqual(body['jenis_transaksi'], 'TARIK')
            self.assertEqual(self._assert_uang_string(body['nominal']), nominal_harapan)
            self.assertEqual(self._assert_uang_string(body['saldo_sebelum']), saldo_sebelum_db)
            self.assertEqual(
                self._assert_uang_string(body['saldo_sesudah']),
                saldo_sebelum_db - nominal_harapan,
            )
            self.assertTrue(
                AuditTrailLog.objects.filter(
                    aksi='TARIK_SIMPANAN',
                    nama_tabel='transaksi_simpanan',
                    record_id=body['id'],
                ).exists()
            )

    def test_04_skenario_3_dan_4_tarik_terkunci_dan_melebihi_saldo_ditolak(self):
        """Skenario Uji #3 (tarik simpanan terkunci ditolak) & #4 (tarik melebihi saldo ditolak)."""
        self._autentikasi_sebagai('bendahara01')
        anggota = Anggota.objects.get(no_anggota='KKP-2026-001')

        # Skenario #3: SPK, SWJ, SKH wajib ditolak saat TARIK
        for kode_terkunci in ('SPK', 'SWJ', 'SKH'):
            js = JenisSimpanan.objects.get(kode=kode_terkunci)
            saldo_awal = TransaksiSimpanan.hitungSaldoBerjalan(anggota.id, js.id)
            resp = self.client.post(
                self.URL_SIMPANAN,
                {
                    'anggota_id': anggota.id,
                    'jenis_simpanan_id': js.id,
                    'jenis_transaksi': 'TARIK',
                    'nominal': '10000.00',
                },
                format='json',
            )
            body = self._assert_format_galat(resp, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')
            self.assertIn('jenis_transaksi', body['detail'])
            self.assertIn('terkunci', body['detail']['jenis_transaksi'][0].lower())
            self.assertEqual(TransaksiSimpanan.hitungSaldoBerjalan(anggota.id, js.id), saldo_awal)

        # Skenario #4: tarik sukarela melebihi saldo ditolak
        js_shr = JenisSimpanan.objects.get(kode='SHR')
        saldo_shr = TransaksiSimpanan.hitungSaldoBerjalan(anggota.id, js_shr.id)
        nominal_berlebih = str(saldo_shr + Decimal('1000.00'))

        resp_lebih = self.client.post(
            self.URL_SIMPANAN,
            {
                'anggota_id': anggota.id,
                'jenis_simpanan_id': js_shr.id,
                'jenis_transaksi': 'TARIK',
                'nominal': nominal_berlebih,
            },
            format='json',
        )
        body_lebih = self._assert_format_galat(resp_lebih, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')
        self.assertIn('nominal', body_lebih['detail'])
        self.assertIn('melebihi saldo', body_lebih['detail']['nominal'][0].lower())
        self.assertEqual(TransaksiSimpanan.hitungSaldoBerjalan(anggota.id, js_shr.id), saldo_shr)

        # Validasi tambahan: nominal float, nol, negatif, format rusak, anggota non-aktif
        for payload_buruk in (
            {
                'anggota_id': anggota.id,
                'jenis_simpanan_id': js_shr.id,
                'jenis_transaksi': 'SETOR',
                'nominal': 150000.5,
            },
            {
                'anggota_id': anggota.id,
                'jenis_simpanan_id': js_shr.id,
                'jenis_transaksi': 'SETOR',
                'nominal': '0.00',
            },
            {
                'anggota_id': anggota.id,
                'jenis_simpanan_id': js_shr.id,
                'jenis_transaksi': 'SETOR',
                'nominal': 'abc',
            },
        ):
            resp_bad = self.client.post(self.URL_SIMPANAN, payload_buruk, format='json')
            self._assert_format_galat(resp_bad, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

        anggota_nonaktif = Anggota.objects.get(no_anggota='KKP-2026-003')
        anggota_nonaktif.status = StatusAnggotaChoices.NON_AKTIF_KELUAR
        anggota_nonaktif.save(update_fields=['status'])
        resp_nonaktif = self.client.post(
            self.URL_SIMPANAN,
            {
                'anggota_id': anggota_nonaktif.id,
                'jenis_simpanan_id': js_shr.id,
                'jenis_transaksi': 'SETOR',
                'nominal': '50000.00',
            },
            format='json',
        )
        self._assert_format_galat(resp_nonaktif, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

    def test_05_skenario_5_klik_ganda_cepat_ditolak_idempotency(self):
        """Skenario Uji #5: pengiriman ganda dengan idempotency_key (body & header) tidak membuat transaksi ganda."""
        self._autentikasi_sebagai('bendahara01')
        anggota = Anggota.objects.get(no_anggota='KKP-2026-001')
        js_sbr = JenisSimpanan.objects.get(kode='SBR')

        jumlah_awal = TransaksiSimpanan.objects.filter(anggota=anggota, jenis_simpanan=js_sbr).count()
        saldo_awal = TransaksiSimpanan.hitungSaldoBerjalan(anggota.id, js_sbr.id)

        payload_1 = {
            'anggota_id': anggota.id,
            'jenis_simpanan_id': js_sbr.id,
            'jenis_transaksi': 'SETOR',
            'metode_bayar': 'TUNAI',
            'nominal': '75000.00',
            'keterangan': 'Uji klik ganda body',
            'idempotency_key': 'idem-simpanan-body-001',
        }
        resp_1 = self.client.post(self.URL_SIMPANAN, payload_1, format='json')
        self.assertEqual(resp_1.status_code, status.HTTP_201_CREATED)

        # Permintaan kedua dengan kunci yang sama wajib ditolak (400) dan tidak menambah mutasi
        resp_1_dup = self.client.post(self.URL_SIMPANAN, payload_1, format='json')
        self._assert_format_galat(resp_1_dup, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

        self.assertEqual(
            TransaksiSimpanan.objects.filter(anggota=anggota, jenis_simpanan=js_sbr).count(),
            jumlah_awal + 1,
        )
        self.assertEqual(
            TransaksiSimpanan.hitungSaldoBerjalan(anggota.id, js_sbr.id),
            saldo_awal + Decimal('75000.00'),
        )

        # Uji dukungan header HTTP Idempotency-Key
        payload_2 = {
            'anggota_id': anggota.id,
            'jenis_simpanan_id': js_sbr.id,
            'jenis_transaksi': 'SETOR',
            'nominal': '25000.00',
        }
        resp_2 = self.client.post(
            self.URL_SIMPANAN,
            payload_2,
            format='json',
            HTTP_IDEMPOTENCY_KEY='idem-simpanan-header-002',
        )
        self.assertEqual(resp_2.status_code, status.HTTP_201_CREATED)

        resp_2_dup = self.client.post(
            self.URL_SIMPANAN,
            payload_2,
            format='json',
            HTTP_IDEMPOTENCY_KEY='idem-simpanan-header-002',
        )
        self._assert_format_galat(resp_2_dup, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')
        self.assertEqual(
            TransaksiSimpanan.objects.filter(anggota=anggota, jenis_simpanan=js_sbr).count(),
            jumlah_awal + 2,
        )

    def test_06_ringkasan_daftar_filter_portal_anggota_dan_ekspor_excel(self):
        """Menguji ringkasan, daftar + filter, saldo anggota, portal Anggota /saya/, 404, & ekspor Excel Decimal."""
        self._autentikasi_sebagai('bendahara01')

        # 1. Ringkasan pengurus
        resp_ring = self.client.get(self.URL_RINGKASAN)
        self.assertEqual(resp_ring.status_code, status.HTTP_200_OK)
        data_ring = resp_ring.json()
        for kunci_uang in (
            'total_simpanan',
            'saldo_pokok',
            'saldo_wajib',
            'saldo_khusus',
            'saldo_hari_raya',
            'saldo_berencana',
        ):
            self._assert_uang_string(data_ring[kunci_uang])
        self.assertEqual(len(data_ring['daftar_jenis_simpanan']), 5)
        self.assertGreaterEqual(len(data_ring['daftar_anggota_aktif']), 1)

        # 2. Daftar berpaginasi & filter
        resp_list = self.client.get(self.URL_SIMPANAN, {'jenis_simpanan': 'SHR', 'jenis_transaksi': 'SETOR'})
        self.assertEqual(resp_list.status_code, status.HTTP_200_OK)
        body_list = resp_list.json()
        self.assertIn('results', body_list)
        for item in body_list['results']:
            self.assertEqual(item['jenis_simpanan_kode'], 'SHR')
            self.assertEqual(item['jenis_transaksi'], 'SETOR')
            self._assert_uang_string(item['nominal'])
            self._assert_uang_string(item['saldo_sebelum'])
            self._assert_uang_string(item['saldo_sesudah'])

        # Parameter anggota_id invalid -> 400
        resp_bad_param = self.client.get(self.URL_SIMPANAN, {'anggota_id': 'bukan-angka'})
        self._assert_format_galat(resp_bad_param, status.HTTP_400_BAD_REQUEST, 'VALIDASI_GAGAL')

        # 3. 404 untuk transaksi & anggota yang tidak ada
        self._assert_format_galat(
            self.client.get('/api/v1/simpanan/999999/'),
            status.HTTP_404_NOT_FOUND,
            'TIDAK_DITEMUKAN',
        )
        self._assert_format_galat(
            self.client.get('/api/v1/simpanan/anggota/999999/saldo/'),
            status.HTTP_404_NOT_FOUND,
            'TIDAK_DITEMUKAN',
        )

        # 4. Ekspor Excel (.xlsx) via FileResponse dengan Content-Disposition & presisi Decimal
        resp_excel = self.client.get(self.URL_EKSPOR)
        self.assertEqual(resp_excel.status_code, status.HTTP_200_OK)
        self.assertEqual(
            resp_excel['Content-Type'],
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        self.assertIn('attachment; filename="Mutasi_Simpanan_SI-KKPRIS_', resp_excel['Content-Disposition'])
        konten_excel = b''.join(resp_excel.streaming_content)
        wb = openpyxl.load_workbook(BytesIO(konten_excel))
        ws = wb.active
        no_kui_baris_1 = ws.cell(row=5, column=2).value
        ts_db = TransaksiSimpanan.objects.get(no_kuitansi=no_kui_baris_1)
        sel_nominal = ws.cell(row=5, column=9)
        self.assertEqual(sel_nominal.number_format, '#,##0.00')
        self.assertEqual(Decimal(str(sel_nominal.value)).quantize(Decimal('0.01')), ts_db.nominal)

        # 5. Portal mandiri Anggota (/saya/ringkasan/ & /saya/)
        self._autentikasi_sebagai('anggota01')
        anggota_1 = Anggota.objects.get(no_anggota='KKP-2026-001')

        resp_saya_ring = self.client.get(self.URL_SAYA_RINGKASAN)
        self.assertEqual(resp_saya_ring.status_code, status.HTTP_200_OK)
        data_saya = resp_saya_ring.json()
        self.assertEqual(data_saya['anggota_id'], anggota_1.id)
        self.assertEqual(len(data_saya['rincian_saldo']), 5)
        total_terkunci = self._assert_uang_string(data_saya['total_terkunci'])
        total_sukarela = self._assert_uang_string(data_saya['total_sukarela'])
        total_keseluruhan = self._assert_uang_string(data_saya['total_keseluruhan'])
        self.assertEqual(total_terkunci + total_sukarela, total_keseluruhan)

        resp_saya_list = self.client.get(self.URL_SAYA_LIST)
        self.assertEqual(resp_saya_list.status_code, status.HTTP_200_OK)
        for item in resp_saya_list.json()['results']:
            self.assertEqual(item['anggota_id'], anggota_1.id)
