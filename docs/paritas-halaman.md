# Paritas 22 Halaman Wireframe & Rencana Penghapusan MVT (Tahap 14B)

Dokumen ini memetakan seluruh **22 berkas wireframe final (`docs/wireframe/*.png`)** ditambah halaman pengawasan **Audit Trail Log (Ketua)** ke aplikasi React (`web/`) dan endpoint REST API v1 (`/api/v1/`).

## 1. Tabel Paritas 22 Halaman Wireframe + Audit Trail Log

| No | Wireframe (`docs/wireframe/`) | Halaman / Dialog React (`web/`) | Rute React | Peran | Endpoint REST API v1 | Status |
| :---: | --- | --- | --- | --- | --- | :---: |
| 1 | `Login.png` | `LoginPage` (`features/auth/pages/LoginPage.tsx`) | `/login` | Publik (Belum login) | `POST /api/v1/auth/login/`, `POST /api/v1/auth/refresh/`, `POST /api/v1/auth/logout/`, `GET /api/v1/auth/me/` | ✅ Terpenuhi |
| 2 | `Dashboard.png` | `DashboardPengurusPage` (`features/dashboard/pages/DashboardPengurusPage.tsx`) | `/dashboard` | Bendahara, Ketua | `GET /api/v1/dashboard/ringkasan/` | ✅ Terpenuhi |
| 3 | `Beranda Anggota.png` | `BerandaAnggotaPage` (`features/dashboard/pages/BerandaAnggotaPage.tsx`) | `/beranda` | Anggota | `GET /api/v1/anggota/saya/ringkasan/` | ✅ Terpenuhi |
| 4 | `Data Anggota.png` | `DataAnggotaPage`, `DetailAnggotaDialog`, `EditAnggotaDialog` (`features/anggota/`) | `/anggota` | Bendahara, Ketua | `GET /api/v1/anggota/ringkasan/`, `GET /api/v1/anggota/`, `GET/PATCH /api/v1/anggota/{id}/`, `POST /api/v1/anggota/{id}/nonaktifkan/` | ✅ Terpenuhi |
| 5 | `Form Anggota Baru.png` | `FormAnggotaBaruDialog` di `/anggota` (`features/anggota/components/FormAnggotaBaruDialog.tsx`) | `/anggota` (Modal) | Bendahara | `POST /api/v1/anggota/` | ✅ Terpenuhi |
| 6 | `Ajukan Pengunduran Diri.png` | `AjukanPengunduranDiriPage` (`features/anggota/pages/AjukanPengunduranDiriPage.tsx`) | `/pengunduran-diri` | Anggota | `GET/POST /api/v1/pengunduran-diri/saya/`, `GET /api/v1/pengunduran-diri/{id}/berkas/` | ✅ Terpenuhi |
| 7 | `Verifikasi Pengunduran Diri.png` | `VerifikasiPengunduranDiriPage` (`features/anggota/pages/VerifikasiPengunduranDiriPage.tsx`) | `/anggota/verifikasi-resign` | Bendahara, Ketua | `GET /api/v1/pengunduran-diri/`, `GET /api/v1/pengunduran-diri/{id}/`, `POST /api/v1/pengunduran-diri/{id}/proses/`, `GET /api/v1/pengunduran-diri/{id}/berkas/` | ✅ Terpenuhi |
| 8 | `Kelola Simpanan.png` | `KelolaSimpananPage` (`/simpanan`) & `SimpananSayaPage` (`/simpanan-saya`) (`features/simpanan/`) | `/simpanan`, `/simpanan-saya` | Bendahara, Ketua, Anggota | `GET /api/v1/simpanan/ringkasan/`, `GET /api/v1/simpanan/`, `GET /api/v1/simpanan/ekspor/`, `GET /api/v1/simpanan/{id}/`, `GET /api/v1/simpanan/saya/ringkasan/`, `GET /api/v1/simpanan/saya/` | ✅ Terpenuhi |
| 9 | `Transaksi Baru.png` | `FormTransaksiSimpananDialog` di `/simpanan` (`features/simpanan/components/FormTransaksiSimpananDialog.tsx`) | `/simpanan` (Modal) | Bendahara | `POST /api/v1/simpanan/`, `GET /api/v1/simpanan/anggota/{anggota_id}/saldo/` | ✅ Terpenuhi |
| 10 | `Ajukan Pembiayaan — Pilih Akad.png` | `AjukanPembiayaanPage` — `StepPilihAkad` (`features/pembiayaan/`) | `/pembiayaan/ajukan` (Langkah 1) | Anggota | `GET /api/v1/pembiayaan/referensi-pengajuan/` | ✅ Terpenuhi |
| 11 | `Ajukan Pembiayaan — Nominal & Tenor.png` | `AjukanPembiayaanPage` — `StepNominalTenor` (`features/pembiayaan/`) | `/pembiayaan/ajukan` (Langkah 2) | Anggota | `POST /api/v1/pembiayaan/simulasi/` | ✅ Terpenuhi |
| 12 | `Ajukan Pembiayaan — Agunan.png` | `AjukanPembiayaanPage` — `StepAgunan` (`features/pembiayaan/`) | `/pembiayaan/ajukan` (Langkah 3) | Anggota | `POST /api/v1/pembiayaan/ajukan/`, `GET /api/v1/pembiayaan/agunan/{agunan_id}/berkas/` | ✅ Terpenuhi |
| 13 | `Daftar Pembiayaan.png` | `DaftarPembiayaanPage` (`/pembiayaan`) & `PembiayaanSayaPage` (`/pembiayaan-saya`) (`features/pembiayaan/`) | `/pembiayaan`, `/pembiayaan-saya` | Bendahara, Ketua, Anggota | `GET /api/v1/pembiayaan/ringkasan/`, `GET /api/v1/pembiayaan/`, `GET /api/v1/pembiayaan/ekspor/`, `GET /api/v1/pembiayaan/saya/ringkasan/`, `GET /api/v1/pembiayaan/saya/` | ✅ Terpenuhi |
| 14 | `Detail Pembiayaan.png` | `DetailPembiayaanPage` (`features/pembiayaan/pages/DetailPembiayaanPage.tsx`) | `/pembiayaan/:pembiayaanId` | Bendahara, Ketua, Anggota (milik sendiri) | `GET /api/v1/pembiayaan/{id}/`, `POST /api/v1/pembiayaan/{id}/verifikasi/`, `POST /api/v1/pembiayaan/{id}/realisasi/`, `GET /api/v1/pembiayaan/{id}/realisasi/bukti/` | ✅ Terpenuhi |
| 15 | `Persetujuan Kas.png` | `PersetujuanKasPage` (`features/pembiayaan/pages/PersetujuanKasPage.tsx`) | `/persetujuan-kas` | Ketua | `GET /api/v1/pembiayaan/persetujuan-kas/ringkasan/`, `GET /api/v1/pembiayaan/persetujuan-kas/` | ✅ Terpenuhi |
| 16 | `Konfirmasi Persetujuan.png` | `KonfirmasiPersetujuanDialog` di `/persetujuan-kas` (`features/pembiayaan/components/`) | `/persetujuan-kas` (Modal) | Ketua | `POST /api/v1/pembiayaan/{id}/persetujuan-kas/` | ✅ Terpenuhi |
| 17 | `Kelola Angsuran.png` | `KelolaAngsuranPage` (`features/angsuran/pages/KelolaAngsuranPage.tsx`) | `/angsuran` | Bendahara | `GET /api/v1/angsuran/ringkasan/`, `GET /api/v1/angsuran/jadwal/`, `POST /api/v1/angsuran/jadwal/{jadwal_id}/bayar/` | ✅ Terpenuhi |
| 18 | `Rekap Potong Gaji.png` | `RekapPotongGajiPage` (`features/angsuran/pages/RekapPotongGajiPage.tsx`) | `/rekap-gaji` | Bendahara, Ketua | `GET /api/v1/rekap-gaji/`, `GET /api/v1/rekap-gaji/{rekap_id}/rincian/`, `POST /api/v1/rekap-gaji/generate/`, `PATCH /api/v1/rekap-gaji/detail/{detail_id}/potongan-toko/`, `POST /api/v1/rekap-gaji/{rekap_id}/konfirmasi-lunas/`, `GET /api/v1/rekap-gaji/{rekap_id}/ekspor/` | ✅ Terpenuhi |
| 19 | `Notifikasi Tagihan.png` | `NotifikasiTagihanPage` (`features/angsuran/pages/NotifikasiTagihanPage.tsx`) | `/notifikasi` | Bendahara | `GET /api/v1/notifikasi-tagihan/penerima/`, `GET /api/v1/notifikasi-tagihan/riwayat/`, `POST /api/v1/notifikasi-tagihan/kirim/` | ✅ Terpenuhi |
| 20 | `Cetak Bukti Transaksi.png` | `CetakKuitansiDialog` & `DetailTransaksiDialog` (`features/laporan/`, `features/simpanan/`) | `/simpanan`, `/simpanan-saya`, `/laporan` (Modal) | Bendahara, Ketua, Anggota (milik sendiri) | `GET /api/v1/kuitansi/{no_kuitansi}/`, `GET /api/v1/kuitansi/{no_kuitansi}/pdf/` | ✅ Terpenuhi |
| 21 | `Cetak Bukti Pembayaran.png` | `BuktiPembayaranDetailDialog` & `CetakKuitansiDialog` (`features/angsuran/`, `features/laporan/`) | `/angsuran`, `/laporan` (Modal) | Bendahara, Ketua, Anggota (milik sendiri) | `GET /api/v1/kuitansi/{no_kuitansi}/`, `GET /api/v1/kuitansi/{no_kuitansi}/pdf/` | ✅ Terpenuhi |
| 22 | `Laporan Keuangan.png` | `LaporanKeuanganPage` (`features/laporan/pages/LaporanKeuanganPage.tsx`) | `/laporan` | Bendahara, Ketua | `GET /api/v1/laporan-keuangan/`, `GET /api/v1/laporan-keuangan/jurnal/`, `GET /api/v1/laporan-keuangan/ekspor/` | ✅ Terpenuhi |
| + | _(Tambahan Tahap 7 / 14A)_ | `AuditTrailPage` (`features/laporan/pages/AuditTrailPage.tsx`) | `/audit-trail` | Ketua | `GET /api/v1/audit-trail/referensi/`, `GET /api/v1/audit-trail/` | ✅ Terpenuhi |

> Halaman pendukung sistem lain di React: `/403` (`ForbiddenPage`), `*` (`NotFoundPage`), dan `POST /api/v1/auth/ganti-password/` (endpoint autentikasi tersedia di API & koleksi Postman).

---

## 2. Daftar Rencana Penghapusan MVT Lama (Tahap 14B Bagian 2 — Menunggu Persetujuan Pengguna)

**Belum ada berkas MVT yang dihapus pada tahap ini.** Setelah pengguna menyetujui tabel paritas di atas, langkah bersih pada **Tahap 14B Bagian 2** adalah:

### A. Prasyarat Wajib Sebelum Menghapus `frontend/`
Salin **6 template PDF Django** (yang masih dipakai oleh `rekap_notifikasi_service.py` dan `laporan_service.py` untuk menghasilkan `FileResponse` PDF) ke `backend/koperasi/templates/` (yang otomatis terbaca melalui `APP_DIRS=True` pada `TEMPLATES`):
1. `frontend/templates/simpanan/_kuitansi_isi.html` → `backend/koperasi/templates/simpanan/_kuitansi_isi.html`
2. `frontend/templates/simpanan/kuitansi_simpanan_pdf.html` → `backend/koperasi/templates/simpanan/kuitansi_simpanan_pdf.html`
3. `frontend/templates/angsuran/_kuitansi_isi.html` → `backend/koperasi/templates/angsuran/_kuitansi_isi.html`
4. `frontend/templates/angsuran/kuitansi_angsuran_pdf.html` → `backend/koperasi/templates/angsuran/kuitansi_angsuran_pdf.html`
5. `frontend/templates/angsuran/rekap_potong_gaji_pdf.html` → `backend/koperasi/templates/angsuran/rekap_potong_gaji_pdf.html`
6. `frontend/templates/laporan/laporan_keuangan_pdf.html` → `backend/koperasi/templates/laporan/laporan_keuangan_pdf.html`

> Catatan: `templatetags/kkpris_tags.py` tetap dipertahankan karena dipakai oleh template PDF di atas.

### B. Berkas yang Akan Dihapus Setelah Persetujuan Pengguna
1. **Seluruh folder `frontend/`** (29 template layar MVT termasuk `base.html`, `login.html`, `*_print.html`, serta `frontend/static/`).
2. **Seluruh folder `backend/koperasi/controllers/`**:
   - `__init__.py`
   - `auth_controller.py`
   - `anggota_controller.py`
   - `simpanan_controller.py`
   - `pembiayaan_controller.py`
   - `rekap_notifikasi_controller.py`
   - `laporan_bukti_controller.py`
3. **Routing MVT lama:** `backend/koperasi/urls.py` dan referensi `path('', include('koperasi.urls'))` di `backend/si_kkpris/urls.py` (diganti dengan penyajian SPA produksi `web/dist/`).
4. **Konfigurasi MVT di `backend/si_kkpris/settings.py`:** hapus `FRONTEND_DIR` dari `TEMPLATES['DIRS']` dan `STATICFILES_DIRS` (diarahkan ke aset produksi `web/dist/`).
5. **Tes MVT lama di `backend/koperasi/tests.py`:** tes yang menguji view HTML/redirect MVT lama (`test_04` s.d. `test_10`) akan dihapus/digantikan oleh test API & service yang sudah ada, sedangkan tes model/service murni (`test_01` s.d. `test_03`, `test_11` s.d. `test_20`) dipindahkan/dipertahankan tanpa bergantung pada `controllers/`.

> **Titik kembali aman:** tag git `mvt-final` menyimpan seluruh versi MVT lengkap sebelum migrasi ke DRF + React.
