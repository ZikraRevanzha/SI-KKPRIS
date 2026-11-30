"""
Suite Pengujian REST API v1 Modul Angsuran, Rekap Potong Gaji (Tgl 24),
dan Notifikasi Tagihan (Tgl 10) — Tahap 13.

Mencakup 401, 403 (RBAC 3 peran), 400 (validasi, float ditolak, aksi ganda, status terkunci),
404, 200/201, seluruh 5 Skenario Uji Tahap 13, ekspor Excel Decimal & PDF, serta AuditTrailLog.
"""

from datetime import date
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
    DetailRekapPotongGaji,
    JadwalAngsuran,
    JenisAkad,
    KeputusanOtorisasiChoices,
    MetodeBayarChoices,
    MetodePencairanChoices,
    NotifikasiTagihan,
    Pembiayaan,
    Pengguna,
    PeranPenggunaChoices,
    PersetujuanPembiayaan,
    RealisasiPencairan,
    RekapPotongGaji,
    StatusAnggotaChoices,
    StatusBayarAngsuranChoices,
    StatusKepegawaianChoices,
    StatusPembiayaanChoices,
    StatusPotonganGajiChoices,
    StatusRekapGajiChoices,
    TransaksiSimpanan,
)


class RekapNotifikasiAPITest(TestCase):
    TEST_PASSWORD = 'PasswordUji13!'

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
            'nik': '0000000000000033',
            'nama': 'Anggota Uji Dua',
            'status_kepegawaian': StatusKepegawaianChoices.PNS,
            'masa_dinas_tahun': 7,
            'no_hp': '081200000033',
            'tanggal_masuk': date(2024, 1, 15),
            'status': StatusAnggotaChoices.AKTIF,
        })

        self.akad_mrb = JenisAkad.objects.get(kode='AKD-MRB')
        self.pmb = self._buat_pembiayaan_aktif(
            no_pembiayaan='PMB-2026-901',
            anggota=self.anggota,
            harga_pokok=Decimal('10000000.00'),
            tenor_bulan=2,
            tanggal_pengajuan=date(2026, 10, 10),
            tanggal_cair=date(2026, 10, 12),
        )
        self.jadwal_1 = JadwalAngsuran.objects.get(pembiayaan=self.pmb, angsuran_ke=1)
        self.jadwal_2 = JadwalAngsuran.objects.get(pembiayaan=self.pmb, angsuran_ke=2)

    def tearDown(self):
        cache.clear()

    def _buat_pembiayaan_aktif(
        self,
        no_pembiayaan: str,
        anggota: Anggota,
        harga_pokok: Decimal,
        tenor_bulan: int,
        tanggal_pengajuan: date,
        tanggal_cair: date,
    ) -> Pembiayaan:
        pmb = Pembiayaan.simpanPengajuanBaru({
            'no_pembiayaan': no_pembiayaan,
            'anggota_id': anggota.id,
            'jenis_akad_id': self.akad_mrb.id,
            'tanggal_pengajuan': tanggal_pengajuan,
            'harga_pokok': harga_pokok,
            'margin_persen': Decimal('1.00'),
            'tenor_bulan': tenor_bulan,
            'no_antrean': 1,
            'tujuan_pembiayaan': 'Kebutuhan Kerja Sekolah',
        })
        PersetujuanPembiayaan.simpanKeputusanOtorisasi(
            pembiayaan_id=pmb.id,
            pejabat_id=self.ketua.id,
            keputusan=KeputusanOtorisasiChoices.DISETUJUI,
            catatan='Disetujui untuk pengujian Tahap 13',
            level_persetujuan=2,
        )
        Pembiayaan.perbaruiStatusPembiayaan(pmb.id, StatusPembiayaanChoices.DISETUJUI_KETUA)
        RealisasiPencairan.simpanRealisasiPencairan(pmb.id, {
            'bendahara_id': self.bendahara.id,
            'tanggal_realisasi': tanggal_cair,
            'metode_pencairan': MetodePencairanChoices.TRANSFER_BANK,
            'nomor_referensi_bank': f'TRF-{no_pembiayaan}',
            'nominal_cair': harga_pokok,
            'bukti_transfer_url': f'media/pencairan/{no_pembiayaan}.pdf',
        })
        Pembiayaan.perbaruiStatusPembiayaan(pmb.id, StatusPembiayaanChoices.AKTIF, tanggal_cair=tanggal_cair)
        JadwalAngsuran.generateJadwalAngsuran(
            pembiayaan_id=pmb.id,
            tenor_bulan=tenor_bulan,
            tanggal_mulai=tanggal_cair,
            harga_pokok=harga_pokok,
            margin_persen=Decimal('1.00'),
        )
        pmb.refresh_from_db()
        return pmb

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

    def test_01_auth_401_dan_rbac_403_semua_endpoint_tahap_13(self):
        """Memastikan 401 tanpa token dan 403 sesuai RBAC untuk semua 12 endpoint Tahap 13."""
        # 1. Tanpa token -> 401
        get_urls = (
            '/api/v1/angsuran/ringkasan/',
            '/api/v1/angsuran/jadwal/',
            '/api/v1/rekap-gaji/',
            '/api/v1/rekap-gaji/1/rincian/',
            '/api/v1/rekap-gaji/1/ekspor/',
            '/api/v1/notifikasi-tagihan/penerima/',
            '/api/v1/notifikasi-tagihan/riwayat/',
        )
        for url in get_urls:
            resp = self.api.get(url)
            self.assertEqual(resp.status_code, 401, f'Harusnya 401 pada GET {url}')

        for url in (
            '/api/v1/angsuran/jadwal/1/bayar/',
            '/api/v1/rekap-gaji/generate/',
            '/api/v1/rekap-gaji/1/konfirmasi-lunas/',
            '/api/v1/notifikasi-tagihan/kirim/',
        ):
            resp = self.api.post(url, {}, format='json')
            self.assertEqual(resp.status_code, 401, f'Harusnya 401 pada POST {url}')

        resp_patch = self.api.patch('/api/v1/rekap-gaji/detail/1/potongan-toko/', {}, format='json')
        self.assertEqual(resp_patch.status_code, 401)

        # 2. Anggota -> ditolak 403 pada seluruh endpoint
        self._login('anggota01')
        for url in get_urls:
            resp = self.api.get(url)
            self.assertEqual(resp.status_code, 403, f'Anggota harus 403 pada GET {url}')
        for url in (
            f'/api/v1/angsuran/jadwal/{self.jadwal_1.id}/bayar/',
            '/api/v1/rekap-gaji/generate/',
            '/api/v1/rekap-gaji/1/konfirmasi-lunas/',
            '/api/v1/notifikasi-tagihan/kirim/',
        ):
            resp = self.api.post(url, {}, format='json')
            self.assertEqual(resp.status_code, 403, f'Anggota harus 403 pada POST {url}')
        self.assertEqual(
            self.api.patch('/api/v1/rekap-gaji/detail/1/potongan-toko/', {}, format='json').status_code,
            403,
        )

        # 3. Ketua -> boleh GET/ekspor angsuran & rekap-gaji, ditolak 403 pada aksi tulis & notifikasi
        self._login('ketua01')
        self.assertEqual(self.api.get('/api/v1/angsuran/ringkasan/').status_code, 200)
        self.assertEqual(self.api.get('/api/v1/angsuran/jadwal/').status_code, 200)
        self.assertEqual(self.api.get('/api/v1/rekap-gaji/').status_code, 200)

        for url in (
            f'/api/v1/angsuran/jadwal/{self.jadwal_1.id}/bayar/',
            '/api/v1/rekap-gaji/generate/',
            '/api/v1/rekap-gaji/1/konfirmasi-lunas/',
            '/api/v1/notifikasi-tagihan/kirim/',
        ):
            resp = self.api.post(url, {}, format='json')
            self.assertEqual(resp.status_code, 403, f'Ketua harus 403 pada POST {url}')
        self.assertEqual(
            self.api.patch('/api/v1/rekap-gaji/detail/1/potongan-toko/', {}, format='json').status_code,
            403,
        )
        self.assertEqual(self.api.get('/api/v1/notifikasi-tagihan/penerima/').status_code, 403)
        self.assertEqual(self.api.get('/api/v1/notifikasi-tagihan/riwayat/').status_code, 403)

    def test_02_bayar_angsuran_pelunasan_dan_tolak_bayar_ganda(self):
        """Skenario Uji 2 & 3: Bayar angsuran, cek saldo & status LUNAS, tolak bayar dua kali."""
        self._login('bendahara01')

        # 1. Cek ringkasan awal (semua uang string desimal)
        resp_ring = self.api.get(f'/api/v1/angsuran/ringkasan/?anggota_id={self.anggota.id}')
        self.assertEqual(resp_ring.status_code, 200)
        self.assertIsInstance(resp_ring.data['total_pembiayaan'], str)
        self.assertEqual(resp_ring.data['total_pembiayaan'], '10200000.00')
        self.assertEqual(resp_ring.data['terbayar_nominal'], '0.00')
        self.assertEqual(resp_ring.data['sisa_nominal'], '10200000.00')
        self.assertEqual(resp_ring.data['pnd_08_kode'], 'PND-08')

        # 2. Validasi input buruk: float ditolak, nominal nol ditolak, 404 jadwal tidak ada
        resp_float = self.api.post(
            f'/api/v1/angsuran/jadwal/{self.jadwal_1.id}/bayar/',
            {'nominal_bayar': 5100000.0, 'metode_bayar': 'TUNAI'},
            format='json',
        )
        self.assertEqual(resp_float.status_code, 400)
        self.assertEqual(resp_float.data['kode'], 'VALIDASI_GAGAL')

        resp_nol = self.api.post(
            f'/api/v1/angsuran/jadwal/{self.jadwal_1.id}/bayar/',
            {'nominal_bayar': '0.00', 'metode_bayar': 'TUNAI'},
            format='json',
        )
        self.assertEqual(resp_nol.status_code, 400)

        resp_404 = self.api.post(
            '/api/v1/angsuran/jadwal/999999/bayar/',
            {'nominal_bayar': '5100000.00', 'metode_bayar': 'TUNAI'},
            format='json',
        )
        self.assertEqual(resp_404.status_code, 404)

        # 3. Bayar angsuran ke-1 -> sukses (201)
        resp_bayar_1 = self.api.post(
            f'/api/v1/angsuran/jadwal/{self.jadwal_1.id}/bayar/',
            {
                'nominal_bayar': '5100000.00',
                'potongan_margin': '0.00',
                'metode_bayar': MetodeBayarChoices.TRANSFER,
                'nomor_referensi': 'TRF-ANG-01',
            },
            format='json',
        )
        self.assertEqual(resp_bayar_1.status_code, 201)
        self.assertEqual(resp_bayar_1.data['pembayaran']['nominal_bayar'], '5100000.00')
        self.assertEqual(resp_bayar_1.data['pembiayaan_status'], StatusPembiayaanChoices.AKTIF)
        self.jadwal_1.refresh_from_db()
        self.assertEqual(self.jadwal_1.status_bayar, StatusBayarAngsuranChoices.LUNAS)
        self.assertTrue(
            AuditTrailLog.objects.filter(aksi='BAYAR_ANGSURAN', record_id=resp_bayar_1.data['pembayaran']['id']).exists()
        )

        # 4. Skenario Uji 3: Bayar angsuran ke-1 dua kali -> ditolak 400
        resp_ganda = self.api.post(
            f'/api/v1/angsuran/jadwal/{self.jadwal_1.id}/bayar/',
            {'nominal_bayar': '5100000.00', 'metode_bayar': 'TUNAI'},
            format='json',
        )
        self.assertEqual(resp_ganda.status_code, 400)
        self.assertIn('LUNAS', resp_ganda.data['pesan'])

        # 5. Bayar angsuran ke-2 (terakhir) -> Pembiayaan berubah jadi LUNAS, sisa = 0.00
        resp_bayar_2 = self.api.post(
            f'/api/v1/angsuran/jadwal/{self.jadwal_2.id}/bayar/',
            {'nominal_bayar': '5100000.00', 'metode_bayar': 'TUNAI', 'nomor_referensi': 'TUNAI-02'},
            format='json',
        )
        self.assertEqual(resp_bayar_2.status_code, 201)
        self.assertEqual(resp_bayar_2.data['pembiayaan_status'], StatusPembiayaanChoices.LUNAS)

        resp_ring_akhir = self.api.get(f'/api/v1/angsuran/ringkasan/?pembiayaan_id={self.pmb.id}')
        self.assertEqual(resp_ring_akhir.status_code, 200)
        self.assertEqual(resp_ring_akhir.data['terbayar_nominal'], '10200000.00')
        self.assertEqual(resp_ring_akhir.data['sisa_nominal'], '0.00')
        self.assertEqual(resp_ring_akhir.data['lunas_count'], 2)
        self.assertEqual(resp_ring_akhir.data['belum_count'], 0)

        resp_jadwal = self.api.get(f'/api/v1/angsuran/jadwal/?pembiayaan_id={self.pmb.id}')
        self.assertEqual(resp_jadwal.status_code, 200)
        self.assertEqual(len(resp_jadwal.data['results']), 2)
        self.assertIsNotNone(resp_jadwal.data['results'][0]['bukti'])

    def test_03_rekap_gaji_generate_belanja_toko_ekspor_excel_pdf_dan_batch_lunas(self):
        """Skenario Uji 1 & 4: Generate tanggal 24, update toko, ekspor Excel & PDF sama dengan layar, & batch lunas."""
        self._login('bendahara01')

        # 1. Validasi format periode salah ditolak 400
        resp_bad_periode = self.api.post(
            '/api/v1/rekap-gaji/generate/',
            {'periode_bulan': '2026-13'},
            format='json',
        )
        self.assertEqual(resp_bad_periode.status_code, 400)

        # 2. Generate rekap tanggal 24 periode 2026-12 (ada 2 anggota aktif, self.anggota punya angsuran Rp5.100.000)
        resp_gen = self.api.post(
            '/api/v1/rekap-gaji/generate/',
            {'periode_bulan': '2026-12'},
            format='json',
        )
        self.assertEqual(resp_gen.status_code, 201)
        rekap_id = resp_gen.data['id']
        self.assertEqual(resp_gen.data['tanggal_cut_off'], '2026-12-24')
        self.assertEqual(resp_gen.data['total_simpanan_wajib'], '300000.00')
        self.assertEqual(resp_gen.data['total_angsuran'], '5100000.00')
        self.assertEqual(resp_gen.data['total_tagihan'], '5400000.00')

        # 3. Ambil rincian & perbarui potongan belanja toko anggota01 -> Rp 85.000
        resp_rincian = self.api.get(f'/api/v1/rekap-gaji/{rekap_id}/rincian/')
        self.assertEqual(resp_rincian.status_code, 200)
        detail_anggota_1 = next(
            item for item in resp_rincian.data['results'] if item['anggota_id'] == self.anggota.id
        )

        # Float pada update toko harus ditolak
        resp_toko_float = self.api.patch(
            f"/api/v1/rekap-gaji/detail/{detail_anggota_1['id']}/potongan-toko/",
            {'nominal_simpanan_sukarela': 85000.0},
            format='json',
        )
        self.assertEqual(resp_toko_float.status_code, 400)

        resp_toko = self.api.patch(
            f"/api/v1/rekap-gaji/detail/{detail_anggota_1['id']}/potongan-toko/",
            {'nominal_simpanan_sukarela': '85000.00'},
            format='json',
        )
        self.assertEqual(resp_toko.status_code, 200)
        self.assertEqual(resp_toko.data['detail']['nominal_simpanan_sukarela'], '85000.00')
        self.assertEqual(resp_toko.data['rekap']['total_belanja_toko'], '85000.00')
        self.assertEqual(resp_toko.data['rekap']['total_tagihan'], '5485000.00')

        # 4. Skenario Uji 1: Ekspor Excel (.xlsx) & PDF (.pdf) konsisten dengan data layar
        # Uji juga bahwa Ketua dapat mengunduh rekap
        self._login('ketua01')
        resp_xlsx = self.api.get(f'/api/v1/rekap-gaji/{rekap_id}/ekspor/?format_file=xlsx')
        self.assertEqual(resp_xlsx.status_code, 200)
        self.assertEqual(
            resp_xlsx['Content-Type'],
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        self.assertIn('attachment; filename="Rekap_Potong_Gaji_', resp_xlsx['Content-Disposition'])
        xlsx_bytes = b''.join(resp_xlsx.streaming_content)
        wb = openpyxl.load_workbook(BytesIO(xlsx_bytes), data_only=False)
        ws = wb.active
        # Baris total ada di row 4 + 2 + 1 = 7
        self.assertEqual(ws.cell(row=7, column=3).value, 'TOTAL KESELURUHAN')
        self.assertEqual(Decimal(str(ws.cell(row=7, column=4).value)), Decimal('300000.00'))
        self.assertEqual(Decimal(str(ws.cell(row=7, column=5).value)), Decimal('5100000.00'))
        self.assertEqual(Decimal(str(ws.cell(row=7, column=6).value)), Decimal('85000.00'))
        self.assertEqual(Decimal(str(ws.cell(row=7, column=7).value)), Decimal('5485000.00'))

        resp_pdf = self.api.get(f'/api/v1/rekap-gaji/{rekap_id}/ekspor/?format_file=pdf')
        self.assertEqual(resp_pdf.status_code, 200)
        self.assertEqual(resp_pdf['Content-Type'], 'application/pdf')
        pdf_bytes = b''.join(resp_pdf.streaming_content)
        teks_pdf = '\n'.join(page.extract_text() or '' for page in PdfReader(BytesIO(pdf_bytes)).pages)
        self.assertIn(resp_gen.data['kode_rekap'], teks_pdf)
        self.assertIn(self.anggota.nama, teks_pdf)
        self.assertIn('5.485.000', teks_pdf)

        resp_bad_fmt = self.api.get(f'/api/v1/rekap-gaji/{rekap_id}/ekspor/?format_file=csv')
        self.assertEqual(resp_bad_fmt.status_code, 400)

        # 5. Skenario Uji 4: Bendahara konfirmasi pelunasan kolektif batch
        self._login('bendahara01')
        resp_lunas = self.api.post(
            f'/api/v1/rekap-gaji/{rekap_id}/konfirmasi-lunas/',
            {'nomor_referensi_transfer': 'TRF-GAJI-202612-OK'},
            format='json',
        )
        self.assertEqual(resp_lunas.status_code, 200)
        self.assertEqual(resp_lunas.data['status_rekap'], StatusRekapGajiChoices.LUNAS_KOLEKTIF)
        self.assertEqual(resp_lunas.data['nomor_referensi_transfer'], 'TRF-GAJI-202612-OK')

        # Verifikasi Simpanan Wajib tercatat dan JadwalAngsuran ke-2 lunas (sehingga Pembiayaan? ke-1 masih belum lunas)
        self.assertEqual(
            TransaksiSimpanan.objects.filter(jenis_simpanan__kode='SWJ', metode_bayar='POTONG_GAJI').count(),
            2,
        )
        self.jadwal_2.refresh_from_db()
        self.assertEqual(self.jadwal_2.status_bayar, StatusBayarAngsuranChoices.LUNAS)
        self.assertTrue(
            DetailRekapPotongGaji.objects.filter(
                rekap_potong_gaji_id=rekap_id,
                status_potongan=StatusPotonganGajiChoices.TERPOTONG_LUNAS,
            ).count()
            == 2
        )

        # 6. Aksi ganda / modifikasi setelah LUNAS_KOLEKTIF ditolak 400
        self.assertEqual(
            self.api.post(
                f'/api/v1/rekap-gaji/{rekap_id}/konfirmasi-lunas/',
                {'nomor_referensi_transfer': 'TRF-ULANG'},
                format='json',
            ).status_code,
            400,
        )
        self.assertEqual(
            self.api.post('/api/v1/rekap-gaji/generate/', {'periode_bulan': '2026-12'}, format='json').status_code,
            400,
        )
        self.assertEqual(
            self.api.patch(
                f"/api/v1/rekap-gaji/detail/{detail_anggota_1['id']}/potongan-toko/",
                {'nominal_simpanan_sukarela': '90000.00'},
                format='json',
            ).status_code,
            400,
        )

    def test_04_notifikasi_tagihan_penerima_validasi_dan_kirim_riwayat(self):
        """Skenario Uji 5: Daftar penerima jatuh tempo, validasi kirim, log riwayat & PND-10."""
        self._login('bendahara01')

        # 1. Ambil daftar penerima
        resp_list = self.api.get('/api/v1/notifikasi-tagihan/penerima/')
        self.assertEqual(resp_list.status_code, 200)
        self.assertEqual(resp_list.data['pnd_10_kode'], 'PND-10')
        self.assertGreaterEqual(resp_list.data['jumlah_penerima'], 1)
        penerima = next(
            p for p in resp_list.data['daftar_penerima'] if p['anggota_id'] == self.anggota.id
        )
        self.assertEqual(penerima['jadwal_id'], self.jadwal_1.id)
        self.assertEqual(penerima['jumlah_angsuran'], '5100000.00')
        self.assertFalse(penerima['sudah_dikirim'])

        # 2. Validasi 400 bila jadwal_ids kosong atau kanal kosong/tidak valid
        self.assertEqual(
            self.api.post(
                '/api/v1/notifikasi-tagihan/kirim/',
                {'jadwal_ids': [], 'kanal': ['WHATSAPP']},
                format='json',
            ).status_code,
            400,
        )
        self.assertEqual(
            self.api.post(
                '/api/v1/notifikasi-tagihan/kirim/',
                {'jadwal_ids': [self.jadwal_1.id], 'kanal': ['SMS']},
                format='json',
            ).status_code,
            400,
        )

        # 3. Kirim notifikasi WhatsApp & Email
        resp_kirim = self.api.post(
            '/api/v1/notifikasi-tagihan/kirim/',
            {
                'jadwal_ids': [self.jadwal_1.id],
                'kanal': ['WHATSAPP', 'EMAIL'],
                'jadwal_pengiriman': 'Setiap tanggal 10',
                'isi_pesan': 'Pengingat {nama} ({no_pembiayaan}) ke-{angsuran_ke}: {nominal}',
            },
            format='json',
        )
        self.assertEqual(resp_kirim.status_code, 201)
        self.assertEqual(resp_kirim.data['jumlah_terkirim'], 2)
        self.assertEqual(resp_kirim.data['pnd_10_kode'], 'PND-10')
        self.assertEqual(NotifikasiTagihan.objects.filter(jadwal_angsuran=self.jadwal_1).count(), 2)
        self.assertTrue(AuditTrailLog.objects.filter(aksi='KIRIM_NOTIFIKASI_TAGIHAN').exists())

        # 4. Verifikasi status sudah_dikirim di penerima & riwayat berpaginasi
        resp_list_after = self.api.get('/api/v1/notifikasi-tagihan/penerima/')
        penerima_after = next(
            p for p in resp_list_after.data['daftar_penerima'] if p['anggota_id'] == self.anggota.id
        )
        self.assertTrue(penerima_after['sudah_dikirim'])

        resp_riwayat = self.api.get('/api/v1/notifikasi-tagihan/riwayat/')
        self.assertEqual(resp_riwayat.status_code, 200)
        self.assertEqual(resp_riwayat.data['count'], 2)

    def test_05_not_found_404_dan_parameter_filter_tidak_valid_400(self):
        """Memastikan respons 404 untuk ID tidak ada dan 400 untuk parameter query non-integer."""
        self._login('bendahara01')
        self.assertEqual(self.api.get('/api/v1/angsuran/ringkasan/?anggota_id=abc').status_code, 400)
        self.assertEqual(self.api.get('/api/v1/angsuran/jadwal/?pembiayaan_id=xyz').status_code, 400)
        self.assertEqual(self.api.get('/api/v1/rekap-gaji/999999/rincian/').status_code, 404)
        self.assertEqual(self.api.get('/api/v1/rekap-gaji/999999/ekspor/').status_code, 404)
        self.assertEqual(
            self.api.post('/api/v1/rekap-gaji/999999/konfirmasi-lunas/', {}, format='json').status_code,
            404,
        )
        self.assertEqual(
            self.api.patch(
                '/api/v1/rekap-gaji/detail/999999/potongan-toko/',
                {'nominal_simpanan_sukarela': '10000.00'},
                format='json',
            ).status_code,
            404,
        )
