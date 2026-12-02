# Paritas 22 Halaman Wireframe & Rencana Penghapusan MVT (Tahap 14B)

Dokumen ini memetakan seluruh **22 berkas wireframe final** ditambah halaman pengawasan **Audit Trail Log (Ketua)** ke aplikasi React (`frontend/`) dan endpoint REST API v1 (`/api/v1/`).

> **Catatan Pembersihan:** Setelah seluruh 22 halaman terbukti berparitas penuh pada Tahap 14B, folder berkas gambar `docs/wireframe/` dihapus dari *working tree* agar repositori ringkas (arsip 22 PNG tetap tersimpan pada riwayat Git sebelum pembersihan dan tag `mvt-final`).

## 1. Tabel Paritas 22 Halaman Wireframe + Audit Trail Log

| No | Wireframe (`docs/wireframe/`) | Halaman / Dialog React (`frontend/`) | Rute React | Peran | Endpoint REST API v1 | Status |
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

## 2. Status Penghapusan MVT Lama (Tahap 14B Bagian 2 — Selesai Dieksekusi)

Setelah tabel paritas di atas disetujui pengguna (30 November 2026), langkah berikut telah dijalankan:

### A. Pemindahan 6 Template PDF ke `backend/koperasi/templates/`
Keenam template PDF (yang dipakai oleh `rekap_notifikasi_service.py` dan `laporan_service.py`) telah dipindahkan ke `backend/koperasi/templates/` (`APP_DIRS=True`):
1. `simpanan/_kuitansi_isi.html`
2. `simpanan/kuitansi_simpanan_pdf.html`
3. `angsuran/_kuitansi_isi.html`
4. `angsuran/kuitansi_angsuran_pdf.html`
5. `angsuran/rekap_potong_gaji_pdf.html`
6. `laporan/laporan_keuangan_pdf.html`

### B. Berkas MVT yang Telah Dihapus
1. Seluruh folder `frontend/` (template layar MVT dan aset statis lama).
2. Seluruh folder `backend/koperasi/controllers/`.
3. `backend/koperasi/urls.py` (digantikan oleh SPA catch-all `si_kkpris/spa.py` + `WhiteNoiseMiddleware`).
4. Tes HTML MVT lama (`test_04`–`test_10`) pada `backend/koperasi/tests.py` (digantikan oleh tes API & service + `test_04_template_pdf_dan_spa_produksi`).

> **Titik kembali aman:** tag git `mvt-final` menyimpan seluruh versi MVT lengkap sebelum migrasi ke DRF + React.
