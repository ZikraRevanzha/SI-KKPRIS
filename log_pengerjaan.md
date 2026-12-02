# ðŸ“‹ LOG PENGERJAAN HARIAN PROYEK SI-KKPRIS

**Nama Proyek:** Sistem Informasi Pembiayaan dan Koperasi Syariah (SI-KKPRIS)  
**Studi Kasus:** Koperasi KKPRIS SMK Negeri 1 Kota Solok  
**Pengembang:** Zikra Revanzha (NIM: 2411082025) â€” D4 TRPL Politeknik Negeri Padang  
**Repository GitHub:** [https://github.com/ZikraRevanzha/SI-KKPRIS](https://github.com/ZikraRevanzha/SI-KKPRIS)

---

## ðŸ“… 17 November 2026

### ðŸŽ¯ Fokus / Tahapan Pengerjaan
* **Tahap 5:** Implementasi Modul **Pembiayaan Syariah, Agunan, Approval Kas & Realisasi (`PembiayaanController` â€” `UC-03`, `UC-04`, `UC-06`, `UC-07` | `FR-FIN-01` s.d. `FR-FIN-06`, `BR-01` s.d. `BR-05`)** beserta ke-7 rancangan halaman UI Wireframe Final (`Ajukan Pembiayaan â€” Pilih Akad.png`, `Ajukan Pembiayaan â€” Nominal & Tenor.png`, `Ajukan Pembiayaan â€” Agunan.png`, `Daftar Pembiayaan.png`, `Detail Pembiayaan.png`, `Persetujuan Kas.png`, dan `Konfirmasi Persetujuan.png`).
* **Tahap 6:** Implementasi Modul **Rekap Potong Gaji (Tgl 24), Kelola Angsuran & Notifikasi Tagihan (`RekapNotifikasiController` â€” `UC-11`, `UC-12`, `UC-13`, `UC-14` | `FR-ANG-01` s.d. `FR-ANG-03`, `FR-RKP-01` s.d. `FR-RKP-03`, `FR-NTF-01`)** beserta halaman UI `Kelola Angsuran.png`, `Cetak Bukti Pembayaran.png`, `Rekap Potong Gaji.png`, dan `Notifikasi Tagihan.png`.
* **Tahap 7:** Implementasi Modul **Kuitansi Digital PDF, Laporan Keuangan (Triwulanan & RAT) & Final QA (`LaporanKeuangan` & `LaporanBuktiController` â€” `UC-13`, `UC-15` | `FR-RPT-01` s.d. `FR-RPT-04`, `NFR-SEC-03`)** beserta halaman UI `Laporan Keuangan.png`, generator PDF/Excel, dan halaman `Audit Trail Log`.

### ðŸ› ï¸ Rincian Perubahan
1. **Implementasi `PembiayaanController` (`05_Implementasi/backend/koperasi/controllers/pembiayaan_controller.py`):**
   * Membangun class `PembiayaanController` dengan method `generateNoPembiayaan()`, `hitungNoAntrean()`, `simulasiPembiayaan()`, `inputAgunan()`, `ajukanPembiayaan()`, `verifikasiBendahara()`, `setujuiPengeluaranKas()`, `catatRealisasiPencairan()`, `catatPembayaranAngsuran()`, dan `konfirmasiPelunasanBatch()` sesuai `03_Class_Diagram_SI-KKPRIS.mmd`.
   * Menerapkan aturan bisnis **BR-01 s.d. BR-05** secara ketat:
     * Validasi periode pengajuan tanggal 1 s.d. 20 setiap bulan, metode margin flat `Decimal(15,2)`, dan tenor maksimal 72 bulan.
     * Kewajiban unggah dokumen agunan (`BPKB_MOTOR`, `BPKB_MOBIL`, `SERTIFIKAT_TANAH_RUMAH`) apabila nominal pokok pembiayaan $> \text{Rp }70.000.000$.
     * Penomoran antrean (`no_antrean`) otomatis berdasarkan urutan pengajuan pada bulan berjalan.
     * Otorisasi pengeluaran kas berjenjang (*Two-Man Rule*): verifikasi administrasi Level 1 oleh Bendahara dan otorisasi pengeluaran kas Level 2 oleh Ketua Koperasi (`DISETUJUI_KETUA`).
     * Pencatatan realisasi pencairan *off-system* oleh Bendahara (`RealisasiPencairan`) yang otomatis mengaktifkan pembiayaan (`AKTIF`) dan men-generate Kartu `JadwalAngsuran` sejumlah tenor bulan.
2. **Pembangunan 7 Layar Antarmuka Tahap 5 (`05_Implementasi/frontend/templates/pembiayaan/` & `frontend/static/css/style.css`):**
   * `frontend/templates/pembiayaan/ajukan_pembiayaan.html`: Wizard 3 langkah terintegrasi (`Pilih Akad` 3 kartu *Murabahah/Ijarah/Hawalah*, `Nominal & Tenor` dengan kotak **Pratinjau Angsuran** *real-time*, serta `Agunan` dengan validasi otomatis $> \text{Rp }70.000.000$ dan dropzone unggah `BPKB`).
   * `frontend/templates/pembiayaan/daftar_pembiayaan.html`: 4 kartu statistik (`Total Pembiayaan`, `Pembiayaan Aktif`, `Total Angsuran`, `Sisa Pembiayaan`), bilah filter (`Cari`, `Akad`, `Status`), kotak informasi aturan pembiayaan, tabel 9 kolom dengan *progress bar* cicilan, paginasi (`Sebelumnya`/`Berikutnya`), serta fitur ekspor Excel (`.xlsx`).
   * `frontend/templates/pembiayaan/detail_pembiayaan.html`: tata letak 2 kolom yang memuat panel **Ringkasan Akad** (beserta info Agunan), tabel **Jadwal Angsuran** berpaginasi, panel **Status Persetujuan** (*vertical stepper*: `Diajukan` $\rightarrow$ `Disetujui Ketua` $\rightarrow$ `Direalisasikan`), kotak catatan pencairan *off-system*, serta modal **Catat Realisasi Pencairan** dan **Verifikasi Bendahara**.
   * `frontend/templates/pembiayaan/persetujuan_kas.html`: halaman khusus Ketua Koperasi dengan 3 kartu statistik (`Pengajuan Kas`, `Menunggu Persetujuan`, `Disetujui`), tabel antrean persetujuan kas, dan modal **Konfirmasi Persetujuan** ber-stepper horizontal 2 titik (`Bendahara` â€”â€”â€” `Ketua`).
   * `frontend/templates/pembiayaan/pembiayaan_saya.html`: portal mandiri Anggota (`Pembiayaan Saya`) untuk memantau daftar kontrak pembiayaan pribadi, nomor antrean, dan progress pelunasan.
3. **Implementasi Tahap 6: `RekapNotifikasiController` & Layar UI Angsuran, Rekap Gaji, dan Notifikasi (`05_Implementasi/backend/koperasi/controllers/rekap_notifikasi_controller.py`, `frontend/templates/angsuran/`):**
   * Membangun `RekapNotifikasiController` dengan method `generateRekapPotongGaji()`, `perbaruiPotonganTambahanAnggota()`, `konfirmasiPelunasanKolektif()`, `eksporFileRekapGaji()`, dan `kirimNotifikasiTagihan()`.
   * `frontend/templates/angsuran/kelola_angsuran.html` (`Kelola Angsuran.png` & `Cetak Bukti Pembayaran.png`) dan `kuitansi_angsuran_print.html`: filter `Pilih Pembiayaan` (`Anggota` & `Akad`), 3 kartu statistik (`Total Pembiayaan`, `Terbayar`, `Sisa`), tabel jadwal & pembayaran angsuran, modal input **Catat Pembayaran**, serta dialog & lembar cetak **Cetak Bukti Pembayaran**.
   * `frontend/templates/angsuran/rekap_potong_gaji.html` (`Rekap Potong Gaji.png`) dan `rekap_potong_gaji_pdf.html`: *One-Click Generator* `Generate Rekap` tanggal 24, pemilih `Periode`, tabel rincian (`Anggota`, `Simpanan Wajib`, `Angsuran`, `Belanja Toko`, `Total Potongan`, `Aksi`) beserta baris bawah `Total`, ekspor **Excel (`.xlsx`) & PDF (`.pdf`)** untuk Bendahara Gaji Sekolah, serta **Konfirmasi Lunas Kolektif** yang otomatis membukukan Simpanan Wajib & melunasi angsuran secara *batch*.
   * `frontend/templates/angsuran/notifikasi_tagihan.html` (`Notifikasi Tagihan.png`): tata letak 2 kolom (`Daftar Penerima` dengan pencarian & pemilihan anggota, serta `Pengaturan Pesan` dengan pilihan kanal `WhatsApp`/`Email`, jadwal `Setiap tanggal 10`, dan `Pratinjau Pesan`).
4. **Implementasi Tahap 7: `LaporanKeuangan`, `LaporanBuktiController`, Layar Laporan Keuangan RAT & Audit Trail Log (`05_Implementasi/backend/koperasi/controllers/laporan_bukti_controller.py`, `frontend/templates/laporan/`):**
   * Membangun service `LaporanKeuangan` (`kompilasiArusKasDanRealisasi`, `hitungNeracaDanSHU`, `renderDokumenLaporan`, `generatePdfKuitansi`) dan controller `LaporanBuktiController` (`cetakBuktiTransaksi`, `lihatLaporanKeuangan`, `eksporLaporan`) sesuai `03_Class_Diagram_SI-KKPRIS.mmd`.
   * Membangun `frontend/templates/laporan/laporan_keuangan.html` (`Laporan Keuangan.png` â€” `WD-14`): 3 tab laporan (`Simpanan`, `Pembiayaan`, `Kas Masuk/Keluar`), filter `Periode (Triwulan/Tahunan)` & `Tahun`, 3 kartu ringkasan (`Total Debit`, `Total Kredit`, `Saldo`), panel visualisasi grafik arus kas triwulanan & ikhtisar **Neraca + Alokasi SHU RAT**, tabel buku besar 5 kolom (`Tanggal`, `Keterangan`, `Debit`, `Kredit`, `Saldo`), serta tombol **Ekspor PDF/Excel**.
   * Menyediakan unduhan PDF langsung untuk kuitansi simpanan & angsuran (`/kuitansi/<no_kuitansi>/pdf/`) serta halaman pengawasan **Jejak Audit Sistem (`audit_trail_log.html`)**.
5. **Pengujian Akhir (Final QA â€” 10 Test Suites Lulus 100%):**
   * Menambahkan `test_08_pembiayaan_controller_agunan_approval_realisasi_tahap_5`, `test_09_rekap_potong_gaji_kelola_angsuran_dan_notifikasi_tahap_6`, dan `test_10_laporan_keuangan_rat_kuitansi_pdf_dan_audit_trail_tahap_7` pada `backend/koperasi/tests.py` (seluruh 10 skenario pengujian lulus 100% â€” **OK**).

### ðŸ’¬ Pesan Commit Terkait
```text
feat(pembiayaan): tambah modul pembiayaan syariah
feat(rekap): tambah modul rekap gaji dan angsuran
feat(laporan): tambah laporan rat dan kuitansi pdf
```

### ðŸ“Œ Status & Rencana Selanjutnya
* **Status Hari Ini:** Seluruh **7 Tahap Konstruksi SI-KKPRIS (Tahap 1 s.d. Tahap 7 â€” 16 Model 3NF, 6 Controller/Service, dan 22 Rancangan Layar Wireframe Final)** telah selesai 100% dan lulus pengujian akhir (*Final QA*).
* **Rencana Berikutnya:** Pemeliharaan sistem, demonstrasi aplikasi, dan penyusunan dokumentasi laporan akhir proyek.

---

## ðŸ“… 16 November 2026

### ðŸŽ¯ Fokus / Tahapan Pengerjaan
* **Restrukturisasi Folder Implementasi (`05_Implementasi/`):** Memisahkan komponen **Backend** (`backend/`) dan **Frontend** (`frontend/`) agar struktur proyek lebih rapi, modular, dan terstandar tanpa mengganggu *virtual environment* (`venv`) maupun fungsionalitas Django.
* **Tahap 3:** Implementasi Modul **Manajemen Keanggotaan & Kliring Resign (`AnggotaController` â€” `UC-05`, `UC-08`, `UC-09` | `FR-MBR-01` s.d. `FR-MBR-04`)** beserta 4 rancangan halaman UI (`Data Anggota.png`, `Form Anggota Baru.png`, `Ajukan Pengunduran Diri.png`, dan `Verifikasi Pengunduran Diri.png`).
* **Tahap 4:** Implementasi Modul **Transaksi Multi-Simpanan Anggota (`SimpananController` â€” `UC-02`, `UC-10`, `UC-13` | `FR-SMP-01` s.d. `FR-SMP-03`, `BR-08`)** beserta halaman UI `Kelola Simpanan.png`, `Transaksi Baru.png`, `Cetak Bukti Transaksi.png`, dan portal mandiri `Simpanan Saya`.

### ðŸ› ï¸ Rincian Perubahan
1. **Pemisahan Direktori `backend/` dan `frontend/` di `05_Implementasi/`:**
   * Memindahkan komponen backend (`koperasi/`, `si_kkpris/`, `media/`, `manage.py`, `requirements.txt`, `.env`, `.env.example`) ke dalam `05_Implementasi/backend/`.
   * Memindahkan komponen frontend (`templates/` dan `static/`) ke dalam `05_Implementasi/frontend/` serta melengkapi subfolder `frontend/static/js/.gitkeep` dan `frontend/static/img/.gitkeep`.
   * Mempertahankan `database/`, `venv/`, dan `README.md` di level root `05_Implementasi/`.
2. **Penyesuaian Konfigurasi Path Django:**
   * Menambahkan penyesuaian `sys.path` pada `backend/manage.py`, `backend/si_kkpris/wsgi.py`, dan `backend/si_kkpris/asgi.py` agar perintah Django dapat berjalan konsisten dari `backend/` maupun dari root `05_Implementasi/`.
   * Memperbarui `backend/si_kkpris/settings.py` dengan definisi `BACKEND_DIR`, `PROJECT_ROOT`, dan `FRONTEND_DIR` sehingga `TEMPLATES`, `STATICFILES_DIRS`, `STATIC_ROOT`, `MEDIA_ROOT`, dan pemuatan `.env` terarah ke struktur baru.
3. **Implementasi Tahap 3: `AnggotaController` (`backend/koperasi/controllers/anggota_controller.py`):**
   * Membangun class `AnggotaController` dengan method `generateNoAnggota()`, `kelolaDataAnggota()`, `perbaruiDataAnggota()`, `ajukanPengunduranDiri()`, dan `verifikasiPengunduranDiri()`.
   * Mendukung pembuatan akun login anggota otomatis, pencatatan setoran awal Simpanan Pokok (`Rp350.000`) & Simpanan Khusus (`Rp500.000`) sesuai pilihan skema cicilan pada formulir pendaftaran, serta unggah berkas fotokopi KTP dan surat pengunduran diri ke `media/`.
   * Mengimplementasikan kalkulasi kliring otomatis presisi `Decimal(15,2)`: $\text{Selisih Akhir} = \sum \text{Simpanan} - \sum \text{Kewajiban Pembiayaan}$, penguncian status anggota ke `PROSES_RESIGN`, serta penonaktifan akun (`is_aktif = False`) & status `NON_AKTIF_KELUAR` saat kliring diselesaikan oleh Bendahara.
   * Merekam seluruh aksi keanggotaan dan kliring ke tabel `audit_trail_log`.
4. **Pembangunan 4 Layar Antarmuka Tahap 3 (`frontend/templates/anggota/` & `frontend/static/css/style.css`):**
   * `frontend/templates/anggota/data_anggota.html` (`Data Anggota.png` & `Form Anggota Baru.png`): 3 kartu statistik keanggotaan, bilah filter (`Cari`, `Status`, `Jenis Simpanan`), tabel anggota berpaginasi (`Sebelumnya`/`Berikutnya`), modal **Form Anggota Baru**, modal **Detail Profil Anggota**, dan modal **Edit Profil Anggota**.
   * `frontend/templates/anggota/ajukan_pengunduran_diri.html` (`Ajukan Pengunduran Diri.png`): formulir mandiri anggota (dropdown `Alasan`, `Keterangan`, dropzone `Surat pengunduran diri`, kotak informasi estimasi kliring real-time, serta tabel status permohonan).
   * `frontend/templates/anggota/verifikasi_pengunduran_diri.html` (`Verifikasi Pengunduran Diri.png`): tata letak 2 kolom untuk Bendahara & Ketua (tabel daftar pengajuan di sisi kiri dan kartu **Perhitungan** kliring `Total Simpanan`, `Sisa Pembiayaan`, `Selisih`, status `Dikembalikan ke anggota / Disetor anggota`, pratinjau surat, serta tombol `Tolak` & `Verifikasi` di sisi kanan).
5. **Implementasi Tahap 4: `SimpananController` & Layar UI Simpanan (`backend/koperasi/controllers/simpanan_controller.py`, `frontend/templates/simpanan/`):**
   * Membangun `SimpananController` dengan method `generateNoKuitansiSimpanan()`, `lihatSaldoDanStatus()`, dan `catatSetorTarikSimpanan()` berpresisi `Decimal(15,2)`.
   * Menerapkan aturan bisnis **BR-08** secara ketat: mengunci penarikan (`TARIK`) pada Simpanan Pokok (`SPK`), Wajib (`SWJ`), dan Khusus (`SKH`) (`dapat_ditarik = 0`), mengizinkan penarikan hanya pada Simpanan Hari Raya (`SHR`) dan Berencana (`SBR`) (`dapat_ditarik = 1`), serta menolak penarikan jika melebihi saldo tersedia.
   * Membangun `frontend/templates/simpanan/kelola_simpanan.html` (`Kelola Simpanan.png`, `Transaksi Baru.png`, & `Cetak Bukti Transaksi.png`), `frontend/templates/simpanan/simpanan_anggota.html` (portal `Simpanan Saya` untuk Anggota), dan `frontend/templates/simpanan/kuitansi_simpanan_print.html` (lembar cetak kuitansi resmi) beserta fitur ekspor Excel (`.xlsx`).
6. **Pengujian & Pembaruan Seeder / Dokumentasi:**
   * Memperkaya `seed_master --with-demo` dengan data anggota tambahan (`KKP-2026-002` & `KKP-2026-003`) beserta contoh permohonan pengunduran diri untuk pengujian visual.
   * Menambahkan `test_05_integrasi_frontend_templates_dan_static`, `test_06_anggota_controller_dan_kliring_resign_tahap_3`, dan `test_07_simpanan_controller_dan_ui_tahap_4` pada `backend/koperasi/tests.py` (seluruh 7 skenario pengujian lulus 100% â€” **OK**).
   * Memperbarui status peta jalan pada `AGENTS.md` dan `05_Implementasi/README.md`.

### ðŸ’¬ Pesan Commit Terkait
```text
refactor(config): pisahkan folder backend dan frontend
feat(member): tambah manajemen anggota dan kliring resign
feat(simpanan): tambah modul transaksi multi-simpanan anggota
```

### ðŸ“Œ Status & Rencana Selanjutnya
* **Status Hari Ini:** Restrukturisasi direktori `backend/` & `frontend/`, **Tahap 3** (`AnggotaController`), serta **Tahap 4** (`SimpananController` & 5 Skema Simpanan UI) selesai 100% dan lulus seluruh unit test.
* **Rencana Berikutnya (Tahap 5):** Implementasi **Pembiayaan Syariah, Agunan, Approval Kas & Realisasi (`PembiayaanController` â€” `UC-07` s.d. `UC-10`)** beserta 7 layar UI Pembiayaan & Persetujuan Kas Ketua.

---

## ðŸ“… 15 November 2026

### ðŸŽ¯ Fokus / Tahapan Pengerjaan
* **Tahap 1:** Penyiapan *Virtual Environment* (`venv`) Python & `requirements.txt`, pembuatan basis data `si_kkpris` pada MySQL 8.4 Laragon, serta inisialisasi proyek Django `si_kkpris` dan aplikasi `koperasi` beserta ke-16 Model tabel (3NF), seeder master data, dan unit test.
* **Tahap 2:** Implementasi Modul Autentikasi, RBAC, Session Timeout, & Pencatatan `AuditTrailLog` (`AuthController` â€” `UC-01`) beserta **Bentuk Awal UI Utama** (`Login.png`, `Dashboard.png` Bendahara & Ketua, serta `Beranda Anggota.png`).

### ðŸ› ï¸ Rincian Perubahan
1. **Penyiapan Virtual Environment & Pustaka (`05_Implementasi/venv/` & `requirements.txt`):**
   * Membuat *virtual environment* Python 3.13.7 di `05_Implementasi/venv/`.
   * Menginstal dan mengunci versi pustaka utama di `05_Implementasi/requirements.txt`: `Django==5.2.19`, `mysqlclient==2.3.1`, `PyMySQL==1.2.4`, `openpyxl==3.1.5`, `reportlab==5.1.0`, `xhtml2pdf==0.2.28`, `python-dotenv==1.2.4`, dan `Pillow==13.0.0`.
2. **Pembuatan Database `si_kkpris` di MySQL 8.4 Laragon:**
   * Membuat database `si_kkpris` (`CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`) pada MySQL 8.4.3 Laragon.
   * Mengimpor ke-16 tabel DDL (`02_DDL_MySQL_SI-KKPRIS.sql`) dan menyinkronkan migrasi awal Django (`0001_initial.py`).
3. **Inisialisasi Proyek Django `si_kkpris` & 16 Model (`koperasi/models.py`):**
   * Mengonfigurasi `si_kkpris/settings.py` dengan koneksi MySQL 8.4 (`STRICT_TRANS_TABLES`), lokalisasi Bahasa Indonesia (`Asia/Jakarta`), enkripsi password PBKDF2, serta *session timeout* otomatis 30 menit (`FR-AUTH-03`).
   * Mengimplementasikan ke-16 Model beserta seluruh method domain sesuai `03_Class_Diagram_SI-KKPRIS.mmd` dan tipe presisi finansial `DecimalField(max_digits=15, decimal_places=2)`:
     1. `Pengguna` (`pengguna`)
     2. `Anggota` (`anggota`)
     3. `JenisSimpanan` (`jenis_simpanan`)
     4. `TransaksiSimpanan` (`transaksi_simpanan`)
     5. `JenisAkad` (`jenis_akad`)
     6. `Pembiayaan` (`pembiayaan`)
     7. `Agunan` (`agunan`)
     8. `PersetujuanPembiayaan` (`persetujuan_pembiayaan`)
     9. `RealisasiPencairan` (`realisasi_pencairan`)
     10. `JadwalAngsuran` (`jadwal_angsuran`)
     11. `RekapPotongGaji` (`rekap_potong_gaji`)
     12. `DetailRekapPotongGaji` (`detail_rekap_potong_gaji`)
     13. `PembayaranAngsuran` (`pembayaran_angsuran`)
     14. `NotifikasiTagihan` (`notifikasi_tagihan`)
     15. `PengunduranDiri` (`pengunduran_diri`)
     16. `AuditTrailLog` (`audit_trail_log`)
   * Mendaftarkan ke-16 model pada `koperasi/admin.py` dengan proteksi *append-only* pada `AuditTrailLog`.
4. **Pembuatan Seeder Master Data & Unit Test:**
   * Membuat command `python manage.py seed_master` (`koperasi/management/commands/seed_master.py`) untuk menginisialisasi 5 skema simpanan, 3 skema akad syariah (*Murabahah, Ijarah, Hawalah*), dan 3 akun peran utama (`ketua`, `bendahara`, `198205142009012004`) beserta opsi `--with-demo`.
   * Menambahkan dan menjalankan *unit test* terintegrasi di `koperasi/tests.py` (4 skenario pengujian melewati seluruh 16 tabel & RBAC â€” **OK**).
5. **Implementasi Tahap 2: `AuthController`, RBAC & Bentuk Awal UI Utama:**
   * Membangun `koperasi/controllers/auth_controller.py` (`AuthController.login`, `AuthController.logout`, `AuthController.gantiPassword`, dekorator `@login_wajib` & `@peran_wajib`, serta pencatatan otomatis `AuditTrailLog`).
   * Membuat filter pemformatan mata uang Rupiah berbasis `Decimal` di `koperasi/templatetags/kkpris_tags.py`.
   * Membangun *Design System* (`static/css/style.css`), *Base Layout* (`templates/base.html`), dan 3 layar utama sesuai Wireframe Final:
     * `templates/auth/login.html` (`Login.png`)
     * `templates/dashboard/dashboard_pengurus.html` (`Dashboard.png` â€” Bendahara & Ketua)
     * `templates/dashboard/beranda_anggota.html` (`Beranda Anggota.png` â€” Portal Mandiri Anggota)

### ðŸ’¬ Pesan Commit Terkait
```text
feat(db): inisialisasi proyek django dan 16 model
docs(config): simpan peta jalan 7 tahap dan pemetaan ui
feat(auth): tambah modul autentikasi rbac dan dashboard ui
```

### ðŸ“Œ Status & Rencana Selanjutnya
* **Status Hari Ini:** **Tahap 1** (Fondasi & 16 Model) dan **Tahap 2** (`AuthController`, RBAC 3 Peran, & Bentuk Awal UI Login + Dashboard Pengurus + Beranda Anggota) selesai 100%.
* **Rencana Berikutnya (Tahap 3):** Implementasi **Manajemen Keanggotaan & Kliring Resign (`AnggotaController` â€” `UC-02` s.d. `UC-04`)** beserta 4 halaman UI (`Data Anggota.png`, `Form Anggota Baru.png`, `Ajukan Pengunduran Diri.png`, dan `Verifikasi Pengunduran Diri.png`).

---

## ðŸ“… 14 November 2026

### ðŸŽ¯ Fokus / Tahapan Pengerjaan
* Persiapan awal tahap Implementasi, penyusunan aturan kerja agen (`AGENTS.md`), pembuatan log harian (`log_pengerjaan.md`), pembuatan direktori `05_Implementasi/`, serta konfigurasi repository GitHub (Opsi B).

### ðŸ› ï¸ Rincian Perubahan
1. **Pembuatan Aturan Kerja Proyek (`AGENTS.md`):**
   * Menetapkan standar penulisan pesan commit GitHub menggunakan **Conventional Commits** dalam Bahasa Indonesia (`<type>(<scope>): <subject>`).
   * Menetapkan aturan wajib pencatatan ringkasan perubahan harian berdasarkan tanggal di `log_pengerjaan.md`.
   * Menetapkan prosedur *push* ke GitHub saat mengakhiri sesi pengerjaan harian.
2. **Pembuatan Berkas Catatan Harian (`log_pengerjaan.md`):**
   * Membuat dokumen pelacakan riwayat perubahan harian berdasarkan tanggal pengerjaan.
3. **Inisialisasi Direktori `05_Implementasi/` (Sejajar dengan Folder `UTS/`):**
   * Membuat struktur folder `05_Implementasi/` untuk menampung kode program aplikasi.
   * Menyalin skema basis data resmi `02_DDL_MySQL_SI-KKPRIS.sql` (16 tabel 3NF MySQL 8.0+ InnoDB) ke `05_Implementasi/database/02_DDL_MySQL_SI-KKPRIS.sql`.
   * Menambahkan dokumentasi pengantar pada `05_Implementasi/README.md`.
4. **Konfigurasi Git & GitHub (Opsi B):**
   * Membuat berkas `.gitignore` untuk memfokuskan repository GitHub khusus pada kode implementasi (`05_Implementasi/`), skema DDL SQL, aturan agen (`AGENTS.md`), dan catatan harian (`log_pengerjaan.md`).
   * Menghubungkan repository lokal ke remote `https://github.com/ZikraRevanzha/SI-KKPRIS.git`.

### ðŸ’¬ Pesan Commit Terkait
```text
chore(init): tambah struktur awal dan aturan kerja

- Tambah AGENTS.md dan log_pengerjaan.md untuk standarisasi alur kerja harian
- Buat direktori 05_Implementasi beserta skema DDL 16 tabel MySQL 8.0+
- Atur .gitignore khusus kode implementasi dan DDL sesuai opsi B
```

### ðŸ“Œ Status & Rencana Selanjutnya
* **Status Hari Ini:** Inisialisasi struktur implementasi, aturan kerja, dan koneksi GitHub selesai.
* **Rencana Berikutnya:** Setup *Virtual Environment (`venv`)* Python, instalasi Django & pustaka pendukung (`requirements.txt`), konfigurasi koneksi database MySQL 8.4 Laragon, dan pembuatan struktur proyek Django beserta 16 Model sesuai ERD/DDL.

---

## ðŸ“… 18 November 2026

### ðŸŽ¯ Fokus / Modul yang Dikerjakan
Persiapan Langkah 0 roadmap: restrukturisasi repository dan lingkungan kerja.

### ðŸ› ï¸ Rincian Perubahan
* Pindahkan akar repository ke folder `SI-KKPRIS` (`.git` dipindah dari `Proyek/`); `05_Implementasi/*` kini `backend/`, `frontend/`, `database/` di akar.
* Buat ulang virtualenv di `backend/.venv` (menggantikan `venv/` di akar).
* Tambah `.gitignore` sesuai AGENTS.md Bagian 3 (+ `.venv/`).
* Tambah `AGENTS.md` v2, `ROADMAP_PENGERJAAN.md`, `PENDING_KONFIRMASI.md`, `docs/wireframe/` (22 PNG), `docs/prompt_antigravity.md`, `docs/prompt_antigravity_v2.md`.
* Tambah skill proyek di `.agents/` dan `skills-lock.json`.
* Beri tag `mvt-final` pada commit `95fc734` (titik kembali versi MVT).

### ðŸ’¬ Pesan Commit Terkait
`refactor(config): pindahkan akar repo ke SI-KKPRIS`, `docs(config): tambah aturan kerja v2 dan peta jalan`, `chore(config): tambah skill proyek`

### ðŸ”Ž Temuan & PENDING Baru
* Berkas lama `AGENTS.md`, `README.md`, `.gitignore` masih ada di `Proyek/` (di luar repo).
* Roadmap Langkah 0 meminta `ROADMAP_PENGERJAAN.md` di `docs/`, tetapi AGENTS.md meletakkannya di akar; dipakai akar.

### ðŸ“Œ Status & Rencana Selanjutnya
* Langkah 0 selesai; berikutnya Tahap 8A di percakapan baru. PND-01â€“04 dan PND-12 menunggu jawaban mitra.

---

## 📅 21 November 2026

### 🎯 Fokus / Modul yang Dikerjakan
Aturan responsif mobile untuk aplikasi `web/` (belum ada kode; dokumen saja).

### 🛠️ Rincian Perubahan
* `AGENTS.md`: tambah Bagian 7.F (mobile-first, viewport, drawer, tabel menjadi kartu, area sentuh 44 px, formulir, dialog, verifikasi 375/768/1280 px).
* `docs/prompt_antigravity_v2.md`: Prompt 9C butir 5 merujuk 7.F.

### 💬 Pesan Commit Terkait
`docs(design): tambah aturan responsif mobile`

### 🔎 Temuan & PENDING Baru
* Template Django lama (`frontend/`) dibekukan; hanya punya satu media query (1100px). Tidak diubah sesuai keputusan pengguna.

### 📌 Status & Rencana Selanjutnya
* Aturan diterapkan saat Tahap 9B/9C.

---

## 📅 21 November 2026 — Tahap 8A

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 8A:** Penandaan aturan bisnis berstatus `PENDING` (`PND-01` s.d. `PND-10`), pemindahan margin sementara ke konfigurasi environment (`MARGIN_PERSEN_SEMENTARA`), serta penggantian data seed & pengujian ke data dummy dengan password dari env (`SEED_PASSWORD`). Mengikuti Addendum Tahap 8 (template Django lama dibekukan, tidak diubah).

### 🛠️ Rincian Perubahan
1. **Penandaan `# PENDING PND-xx` (`models.py`, `pembiayaan_controller.py`, `laporan_bukti_controller.py`):**
   * Menandai `PND-01` (margin sementara + perjelas docstring `Pembiayaan.hitungSimulasiMarginFlat` menjadi per bulan flat), `PND-02` (Hawalah memakai rumus sama dengan akad lain), `PND-04` (limit per anggota dan batas pembiayaan aktif belum divalidasi), `PND-05` (jenis & syarat agunan), `PND-06` (aturan pembulatan), `PND-07` (awal angsuran bulan berikutnya tanggal 24), `PND-08` (`PembayaranAngsuran.potongan_margin`), `PND-09` (`LaporanKeuangan.hitungNeracaDanSHU` & alokasi SHU), dan `PND-10` (`KanalNotifikasiChoices`).
2. **Pemindahan Margin Sementara ke Environment (`settings.py`, `.env.example`, `pembiayaan_controller.py`, `seed_master.py`, `tests.py`):**
   * Menambahkan `MARGIN_PERSEN_SEMENTARA` di `backend/si_kkpris/settings.py` (dibaca dari env, default `Decimal('1.00')`) dan `backend/.env.example`.
   * Mengganti `PembiayaanController.DEFAULT_MARGIN_PERSEN` menjadi `PembiayaanController.ambilMarginSementara()` yang membaca `settings.MARGIN_PERSEN_SEMENTARA`; `seed_master.py` juga membaca dari `settings.MARGIN_PERSEN_SEMENTARA`.
   * Menambahkan `test_11_simulasi_pakai_margin_sementara_dari_settings` dengan `@override_settings`.
   * Melewati perubahan template `ajukan_pembiayaan.html` dan `detail_pembiayaan.html` sesuai Addendum Tahap 8.
3. **Data Seed Dummy & `SEED_PASSWORD` (`settings.py`, `.env.example`, `seed_master.py`, `tests.py`):**
   * Mengganti seluruh nama asli/mirip nyata, username NIP 18 digit, NIK (`137201...`/`137202...`), dan nomor HP di `seed_master.py` dan `tests.py` menjadi data dummy (`ketua01`, `bendahara01`, `anggota01`–`anggota03`, NIK `0000000000000001`–`0000000000000009`).
   * Membaca password akun seed dari env `SEED_PASSWORD` (`settings.SEED_PASSWORD`), menghapus password hardcoded `'Kkpris2026!'` dari `seed_master.py`, dan menambahkan `SEED_PASSWORD` ke `backend/.env.example`.
   * Menambahkan `test_12_seed_master_wajib_seed_password_dari_env` untuk memastikan `seed_master` menolak berjalan bila `SEED_PASSWORD` kosong.

### 💬 Pesan Commit Terkait
```text
docs(pembiayaan): tandai aturan yang pending
refactor(config): pindah margin sementara ke env
chore(db): ganti data seed dengan data dummy
```

### 🔎 Temuan & PENDING Baru
* **`PND-08` (`PembayaranAngsuran.potongan_margin` / muqashah):** Istilah *pelunasan dipercepat (muqashah)* tercantum di `SRS SI-KKPRIS (Versi 4.0).docx` pada `FR-PMB-07`, namun **tidak tercantum** di catatan wawancara (`Wawancara.txt`) dan belum ada rumus/ketentuan potongan dari mitra. Kolom dipertahankan dan ditandai `# PENDING PND-08`.
* **Password hardcoded sebelumnya di `seed_master.py`:** Sebelumnya `default_pw = make_password('Kkpris2026!')` tertulis langsung di kode (kini sudah dipindahkan ke env `SEED_PASSWORD`).
* **Temuan di luar lingkup Tahap 8A:**
  * Password bawaan `'Kkpris2026!'` masih hardcoded di `backend/koperasi/controllers/anggota_controller.py:125` (untuk pendaftaran anggota baru tanpa input password).
  * Tombol demo di `frontend/templates/auth/login.html` masih memakai username lama (`bendahara`, `ketua`) dan password `'Kkpris2026!'`, serta teks di `frontend/templates/anggota/data_anggota.html:329` masih menyebut `Kkpris2026!` (tidak diubah karena template dibekukan sesuai Addendum Tahap 8).
  * Alokasi SHU `40% / 25% / 20% / 15%` di `LaporanKeuangan.hitungNeracaDanSHU` tidak memiliki sumber di wawancara maupun SRS v4.0 (ditandai `# PENDING PND-09`).
  * `backend/.env` lokal tidak disentuh sesuai aturan; pengguna perlu menambahkan `SEED_PASSWORD` (dan opsional `MARGIN_PERSEN_SEMENTARA`) ke `backend/.env` sebelum menjalankan `python manage.py seed_master`.

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 8A selesai 100% — `check`, `makemigrations --check --dry-run`, dan `test koperasi` (12 test) lulus pada MySQL 8.4 Laragon (`Ran 12 tests in 11.895s — OK`).
* **Rencana Berikutnya:** Mulai **Tahap 8B** (perbaikan teknis backend) di sesi percakapan baru.

---

## 📅 21 November 2026 — Tahap 8B

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 8B:** Perbaikan teknis backend tanpa mengubah aturan bisnis yang berstatus `PENDING`: penyerapan sisa pembulatan di angsuran terakhir, pemisahan parser rupiah & persen, penghapusan `float()` pada ekspor Excel, kunci baris `select_for_update()` untuk saldo/pembayaran/persetujuan/realisasi, pemisahan template PDF kuitansi, pengerasan konfigurasi & keamanan (`PyMySQL`, PBKDF2, `SECRET_KEY`/`DEBUG`, `REMOTE_ADDR`), serta pengujian penuh pada MySQL 8.4 Laragon. Item 6 dilewati sesuai Addendum Tahap 8 (template Django lama dibekukan).

### 🛠️ Rincian Perubahan
1. **Item 1 — Angsuran terakhir menyerap sisa pembulatan (`models.py`, `pembiayaan_controller.py`, `seed_master.py`, `tests.py`):**
   * Membuat fungsi sumber tunggal `Pembiayaan.hitungRincianAngsuran(harga_pokok, margin_persen, tenor_bulan)` dengan angsuran ke-N menyerap sisa pembulatan pokok (`pokok - porsi_pokok_reguler * (N - 1)`).
   * Memakai fungsi tersebut di `Pembiayaan.hitungSimulasiMarginFlat`, `JadwalAngsuran.generateJadwalAngsuran` (menambahkan parameter `harga_pokok` & `margin_persen`), `PembiayaanController.catatRealisasiPencairan`, `_rakit_baris_pembiayaan`, pratinjau jadwal di `detail_pembiayaan_view`, dan `seed_master.py`.
   * Menambahkan `test_13_invarian_pembulatan_angsuran_terakhir` (kasus a: 10 jt / 7 bln, b: 70 jt / 72 bln, c: 25 jt / 11 bln, d: margin 0% 5 jt / 10 bln + pratinjau detail pembiayaan).
2. **Item 2 — Parser nominal rupiah & persen (`utils.py`, `pembiayaan_controller.py`, `simpanan_controller.py`, `rekap_notifikasi_controller.py`, `tests.py`):**
   * Membuat modul `backend/koperasi/utils.py` dengan `bersihkan_rupiah(raw)` (pola ribuan `^\d{1,3}(\.\d{3})+$`, koma sebagai desimal, hapus `Rp` & spasi) dan `bersihkan_persen(raw)` (titik/koma selalu desimal, bukan ribuan).
   * Memindahkan seluruh pemanggil di `pembiayaan_controller.py`, `simpanan_controller.py`, dan `rekap_notifikasi_controller.py` ke utilitas baru, serta menghapus `_bersihkan_decimal`.
   * Menambahkan `test_14_parser_nominal_rupiah_dan_persen` mencakup seluruh tabel uji.
3. **Item 3 — Penghapusan `float()` pada ekspor Excel (`simpanan_controller.py`, `pembiayaan_controller.py`, `rekap_notifikasi_controller.py`, `laporan_bukti_controller.py`, `tests.py`):**
   * Mengganti seluruh `float(...)` pada keempat ekspor `.xlsx` dengan menulis `Decimal` langsung ke sel `openpyxl` beserta `number_format = '#,##0.00'` (termasuk sheet `Neraca & SHU` di `laporan_bukti_controller.py`).
   * Menambahkan `test_15_ekspor_excel_presisi_numerik_decimal` untuk membuka `.xlsx` hasil ekspor dan memverifikasi nilai numerik serta format selnya.
4. **Item 4 — Kunci baris `select_for_update()` (`models.py`, `simpanan_controller.py`, `pembiayaan_controller.py`, `rekap_notifikasi_controller.py`, `tests.py`):**
   * Membungkus transaksi simpanan dengan `transaction.atomic()` + `Anggota.objects.select_for_update().get(...)` sebelum membaca saldo berjalan.
   * Mengunci `JadwalAngsuran` (`select_for_update`) pada `PembayaranAngsuran.simpanPembayaranAngsuran` dan `PembiayaanController.catatPembayaranAngsuran` serta menolak pembayaran ulang bila sudah `LUNAS`.
   * Mengunci `Pembiayaan` pada `verifikasiBendahara`, `setujuiPengeluaranKas`, `catatRealisasiPencairan`, dan `RealisasiPencairan.simpanRealisasiPencairan` serta mengecek status di dalam kunci; mengunci `RekapPotongGaji` pada `konfirmasiPelunasanKolektif`.
   * Menambahkan `test_16_kunci_baris_tolak_pembayaran_dan_aksi_ganda`.
5. **Item 5 — Template PDF kuitansi terpisah (`frontend/templates/simpanan/`, `frontend/templates/angsuran/`, `laporan_bukti_controller.py`, `tests.py`):**
   * Mengekstrak isi kuitansi ke partial `simpanan/_kuitansi_isi.html` dan `angsuran/_kuitansi_isi.html`.
   * Membuat template PDF baru `simpanan/kuitansi_simpanan_pdf.html` dan `angsuran/kuitansi_angsuran_pdf.html` tanpa tombol/emoji mengikuti pola `rekap_potong_gaji_pdf.html`, memperbarui template layar `*_print.html` memakai partial + toolbar, dan mengarahkan `LaporanBuktiController.cetakBuktiTransaksi` ke template `*_pdf.html`.
   * Menambahkan `test_17_kuitansi_pdf_terpisah_dari_template_layar` menggunakan `pypdf.PdfReader`.
6. **Item 6 — Dilewati** sesuai Addendum Tahap 8 (`frontend/templates/` MVT dibekukan).
7. **Item 7 — Konfigurasi & keamanan (`requirements.txt`, `settings.py`, `.env.example`, `auth_controller.py`, `tests.py`):**
   * Menghapus `PyMySQL==1.2.4` dari `backend/requirements.txt` (mempertahankan `mysqlclient==2.3.1`).
   * Menetapkan `AUTH_PASSWORD_HASHERS` hanya `PBKDF2PasswordHasher` (`test_18_konfigurasi_hasher_hanya_pbkdf2`).
   * Mengubah default `DEBUG` menjadi `False`, mewajibkan `SECRET_KEY` dari env (menghapus kunci bawaan di kode), dan mengaktifkan `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `SECURE_SSL_REDIRECT` otomatis saat `DEBUG=False` dengan dukungan override env (`test_19_konfigurasi_debug_dan_secret_key_wajib_env`).
   * Memperbarui `_ambil_ip_klien` di `auth_controller.py` agar memakai `REMOTE_ADDR` dan hanya membaca `X-Forwarded-For` bila `settings.TRUSTED_PROXY=True` (default `False`) (`test_20_ambil_ip_klien_hormati_trusted_proxy`).
   * Memverifikasi `.gitignore` sudah sesuai `AGENTS.md` Bagian 3.
8. **Item 8 — Pengujian penuh di MySQL:**
   * Menjalankan `python manage.py check`, `python manage.py makemigrations --check --dry-run`, dan `python manage.py test koperasi -v 2` pada MySQL 8.4 Laragon (`test_si_kkpris`): seluruh 20 test lulus (`Ran 20 tests in 16.927s — OK`).

### 💬 Pesan Commit Terkait
```text
fix(pembiayaan): serap sisa pembulatan di angsuran akhir
fix(pembiayaan): perbaiki parser nominal rupiah
fix(export): hapus float pada ekspor Excel
fix(simpanan): kunci baris saat hitung saldo
fix(pdf): pisahkan template kuitansi PDF
chore(config): hapus PyMySQL dari requirements
fix(auth): gunakan hasher PBKDF2 saja
chore(config): wajibkan SECRET_KEY dari env
fix(security): percayai IP dari REMOTE_ADDR
docs(config): perbarui log pengerjaan tahap 8b
```

### 🔎 Temuan & PENDING Baru
* `rekap_potong_gaji_pdf.html` dan `laporan_keuangan_pdf.html` masih memunculkan peringatan minor `xhtml2pdf`: `Ignoring CSS properties xhtml2pdf does not implement: border-collapse` (tidak mengganggu hasil PDF, di luar lingkup Item 5 yang berfokus pada kuitansi).
* `backend/koperasi/controllers/anggota_controller.py:125` masih memiliki password bawaan `'Kkpris2026!'` untuk registrasi anggota baru tanpa input password (sudah dicatat pada temuan Tahap 8A; di luar lingkup Tahap 8B).

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 8B selesai 100% — `check`, `makemigrations --check --dry-run`, `grep float(` (kosong), `grep pymysql` (kosong), dan `test koperasi` (20 test) lulus pada MySQL 8.4 Laragon (`Ran 20 tests in 16.927s — OK`).
* **Rencana Berikutnya:** Mulai **Tahap 9A** (Fondasi API: `Pengguna` custom `AbstractBaseUser`, DRF, JWT cookie, Swagger) di sesi percakapan baru (gunakan mode perencanaan sesuai `ROADMAP_PENGERJAAN.md`).

---

## 📅 21 November 2026 — Tahap 9A

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 9A:** Fondasi REST API v1 (`/api/v1/`) dan autentikasi JWT: penambahan DRF, SimpleJWT (`token_blacklist`), dan `drf-spectacular`; konversi model `Pengguna` menjadi `AbstractBaseUser + PermissionsMixin` (`AUTH_USER_MODEL = 'koperasi.Pengguna'`); ekstraksi `koperasi/services/auth_service.py`; permission class per peran; 5 endpoint autentikasi JWT dengan *refresh token* pada cookie `httpOnly` + rotasi + blacklist; exception handler seragam Bahasa Indonesia; Swagger/OpenAPI (`backend/docs/openapi.yaml`); serta suite pengujian API.

### 🛠️ Rincian Perubahan
1. **Dependensi & Konfigurasi (`backend/requirements.txt`, `backend/.env.example`, `backend/si_kkpris/settings.py`):**
   * Memasang dan mengunci versi stabil terbaru yang kompatibel dengan Django 5.2.19: `djangorestframework==3.18.3`, `djangorestframework-simplejwt==5.5.1`, `drf-spectacular==0.30.0`, dan `PyJWT==2.15.1`.
   * Menambahkan `'rest_framework'`, `'rest_framework_simplejwt.token_blacklist'`, dan `'drf_spectacular'` ke `INSTALLED_APPS`.
   * Mengonfigurasi `REST_FRAMEWORK` (JWTAuthentication, `IsAuthenticated`, `JSONRenderer` saja, `handler_galat_seragam`, `StandarPagination` page size 20, throttle `login`, `AutoSchema`, `COERCE_DECIMAL_TO_STRING=True`), `SIMPLE_JWT` (access 10 menit, refresh 30 menit, `ROTATE_REFRESH_TOKENS=True`, `BLACKLIST_AFTER_ROTATION=True`), pengaturan cookie refresh, dan `SPECTACULAR_SETTINGS` (`SI-KKPRIS API` v1.0.0) berbasis env `API_DOCS_ENABLED` (default `False`; ditambahkan ke `.env.example` dan `.env` lokal atas persetujuan pengguna). Tanpa `django-cors-headers`.
2. **Model `Pengguna` Custom, Migrasi, DDL & Service (`models.py`, `0002_pengguna_custom_user.py`, `admin.py`, `seed_master.py`, `database/02_DDL_MySQL_SI-KKPRIS.sql`, `services/auth_service.py`, `controllers/auth_controller.py`):**
   * Mengubah `Pengguna` menjadi `AbstractBaseUser + PermissionsMixin` dengan `PenggunaManager(BaseUserManager)`, `AUTH_USER_MODEL = 'koperasi.Pengguna'`, kolom `password` (migrasi `RenameField` dari `password_hash`), `last_login`, `is_staff`, `is_superuser`, `groups`, `user_permissions`, serta mempertahankan `is_aktif` + properti `is_active`.
   * Mereset database lokal `si_kkpris` atas persetujuan pengguna dan menjalankan `migrate` (seluruh migrasi termasuk `0002_pengguna_custom_user` dan `token_blacklist` berhasil).
   * Menyinkronkan `database/02_DDL_MySQL_SI-KKPRIS.sql`, `admin.py` (`PenggunaAdmin`), dan `seed_master.py`.
   * Mengekstrak logika autentikasi & audit trail ke `backend/koperasi/services/auth_service.py` dan mendelegasikan `AuthController` lama ke service yang sama.
3. **Fondasi API v1, Permission, Endpoint Auth & OpenAPI (`koperasi/api/v1/*`, `si_kkpris/urls.py`, `backend/docs/openapi.yaml`):**
   * Membuat `exceptions.py` (`{kode, pesan, detail}` Bahasa Indonesia), `pagination.py`, `permissions.py` (`IsAnggota`, `IsBendahara`, `IsKetua`, `IsBendaharaAtauKetua`), `throttling.py` (`LoginRateThrottle` berbasis `ambil_ip_klien`), `serializers/auth_serializers.py`, `views/auth_views.py`, dan `urls.py`.
   * Menyediakan 5 endpoint: `POST /api/v1/auth/login/`, `POST /api/v1/auth/refresh/`, `POST /api/v1/auth/logout/`, `GET /api/v1/auth/me/`, dan `POST /api/v1/auth/ganti-password/`.
   * Mendaftarkan `/api/schema/` dan `/api/docs/` hanya saat `API_DOCS_ENABLED=True` dan menghasilkan `backend/docs/openapi.yaml` (`--validate --fail-on-warn` lulus tanpa peringatan).
4. **Pengujian & Dokumentasi (`koperasi/test_api_auth.py`, `README.md`):**
   * Menambahkan 13 test API di `backend/koperasi/test_api_auth.py` mencakup login (username & `no_anggota`), gagal login, atribut cookie (`httpOnly`, `SameSite=Strict`, `Path`, `Secure`), refresh & rotasi, penolakan token lama (blacklist), logout, `/me/`, `/ganti-password/`, 401 tanpa token, 403 peran salah pada keempat permission class, throttle 429, `AuditTrailLog`, dan aktivasi `/api/schema/` + `/api/docs/`.
   * Menambahkan panduan singkat REST API di `README.md`.

### 💬 Pesan Commit Terkait
```text
chore(config): tambah DRF simplejwt dan drf-spectacular
refactor(auth): ubah Pengguna dan ekstrak service
feat(api): tambah fondasi API v1 dan auth JWT
test(api): tambah tes autentikasi JWT dan izin
docs(api): tambah panduan API dan log tahap 9a
```

### 🔎 Temuan & PENDING Baru
* `python manage.py seed_master --with-demo` pada database lokal `si_kkpris` yang baru direset belum selesai karena `SEED_PASSWORD` belum diisi pada `backend/.env` lokal (pengguna perlu menambahkan `SEED_PASSWORD` di `backend/.env` lalu menjalankan `python manage.py seed_master --with-demo`).
* Tidak ada `PND-xx` baru; aturan bisnis tidak diubah.

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 9A selesai 100% — `check` (0 isu), `makemigrations --check --dry-run` (`No changes detected`), `spectacular --file docs/openapi.yaml --validate --fail-on-warn` (lulus), dan `test koperasi` (33 test: 20 lama + 13 API baru) lulus pada MySQL 8.4 Laragon.
* **Rencana Berikutnya:** Mulai **Tahap 9B** (Scaffold aplikasi React `web/`: Vite + TypeScript + Tailwind v4 + API client + auth) di sesi percakapan baru (gunakan mode perencanaan sesuai `ROADMAP_PENGERJAAN.md`).

---

## 📅 21 November 2026 — Tahap 9B

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 9B:** Scaffold aplikasi frontend React SPA di folder `web/` (Vite 8 + React 19 + TypeScript 5.9 `strict` + Tailwind CSS v4 lewat `@tailwindcss/vite`), generasi tipe TypeScript dari `backend/docs/openapi.yaml` (`openapi-typescript`), klien API `openapi-fetch` dengan *access token* hanya di memori + *single-flight* refresh `401` + `downloadFile`, `AuthProvider` + `ProtectedRoute`/`RoleRoute` + React Router 8, `QueryClient`, utilitas `formatRupiah` (manipulasi string murni) & `formatTanggal` (`Asia/Jakarta`), halaman login/beranda sementara tanpa gaya untuk verifikasi E2E, unit test Vitest, dan `web/README.md`.

### 🛠️ Rincian Perubahan
1. **Aturan Kerja (`AGENTS.md`):**
   * Memperbarui Bagian 0.5 dan 0.7 sesuai instruksi pengguna: perubahan berkas `.env` wajib meminta persetujuan pengguna terlebih dahulu beserta alasannya.
2. **Inisialisasi `web/`, Tailwind v4 & Tooling (`web/package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.*.json`, `eslint.config.js`, `.prettierrc`, `index.html`, `src/styles/index.css`):**
   * Membuat proyek `web/` dengan `create-vite` (`react-ts`), menyelaraskan `typescript@^5.9.3` agar kompatibel penuh dengan peer `openapi-typescript@7.13.0` (`^5.x`) dan `typescript-eslint@8.73.0` (`<6.1.0`), serta mengganti `oxlint` bawaan template ke ESLint 10 + `eslint-plugin-react-hooks` + `prettier`.
   * Memasang Tailwind CSS v4.3.5 + `@tailwindcss/vite` di `vite.config.ts` dengan `@import "tailwindcss";` pada `src/styles/index.css` tanpa `tailwind.config.js` maupun `postcss.config.js`.
   * Mengonfigurasi alias `'@' -> src`, proxy dev `'/api' -> http://127.0.0.1:8000` (tanpa CORS), `tsconfig` mode `strict`, dan skrip `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `gen:api`.
3. **Kontrak OpenAPI, Klien API & TanStack Query (`web/src/api/*`):**
   * Menghasilkan `web/src/api/schema.d.ts` melalui `npm run gen:api` dari `backend/docs/openapi.yaml`.
   * Membangun `web/src/api/client.ts` (`openapi-fetch`): *access token* hanya pada variabel memori modul (nol penggunaan `localStorage`/`sessionStorage`), `credentials: 'same-origin'`, `baseUrl` dari `window.location.origin`, middleware penyisip `Authorization`, penyimpanan `request.clone()` di `WeakMap` agar retry `POST`/`PUT`/`PATCH` aman, *single-flight* refresh `401` dengan 1x retry, normalisasi galat `{ kode, pesan, detail }` (`ApiError` dengan `{ cause }`), serta helper `downloadFile(path, namaFile)` berbasis `fetch` + `Authorization` + `blob`.
   * Membangun `web/src/api/queryClient.ts` (`staleTime` 30 detik, `retry: 1` untuk GET kecuali 401/403/404, `retry: false` untuk mutasi) dan `web/src/api/queryKeys.ts`.
4. **Autentikasi, Guard, Router, Utilitas & Halaman Sederhana (`web/src/app/*`, `web/src/lib/*`, `web/src/features/*`):**
   * Membangun `authContext.ts` & `AuthProvider.tsx` (pemulihan sesi awal `refresh -> me` aman terhadap StrictMode, `login()`, `logout()`, `refreshUser()`), `guards.tsx` (`ProtectedRoute` & `RoleRoute`), `routes.tsx` (`/login`, `/`, `/pengurus`, `/ketua`, `/anggota`, `/403`, `*`), dan `providers.tsx`.
   * Membangun `web/src/lib/format.ts` (`formatRupiah` 100% manipulasi string tanpa `parseFloat`/`Number()` dan `formatTanggal` `Intl id-ID` zona `Asia/Jakarta`) serta `web/src/lib/cn.ts`.
   * Membangun halaman sederhana tanpa gaya: `LoginPage.tsx` (React Hook Form + Zod + galat server), `BerandaSementaraPage.tsx`, `ForbiddenPage.tsx`, dan `NotFoundPage.tsx`.
5. **Pengujian Unit & Dokumentasi (`web/src/test/*`, `web/README.md`):**
   * Menambahkan 16 unit test di `format.test.ts` (9 test), `client.test.ts` (4 test termasuk *single-flight* paralel + retry `POST` + gagal refresh), dan `guards.test.tsx` (3 test).
   * Menulis panduan pengembangan di `web/README.md`.

### 💬 Pesan Commit Terkait
```text
docs(config): tambah aturan persetujuan perubahan env
chore(web): inisialisasi proyek Vite React TS dan Tailwind v4
feat(api): tambah klien API openapi-fetch dan skema TS
feat(web): tambah AuthProvider guard router dan util format
test(web): tambah tes unit format klien API dan guard peran
docs(web): tambah dokumentasi web dan log tahap 9b
```

### 🔎 Temuan & PENDING Baru
* `create-vite v9.3.4` memasang `typescript@7.0.2` dan `oxlint` secara bawaan; diselaraskan ke `typescript@^5.9.3` dan `eslint` + `eslint-plugin-react-hooks` agar sesuai Prompt 9B dan kompatibel dengan peer `openapi-typescript@7.13.0` & `typescript-eslint@8.73.0`.
* `python manage.py seed_master --with-demo` telah berhasil dijalankan pada database lokal (akun seed `ketua01`, `bendahara01`, `anggota01` siap).
* Pengujian E2E interaktif melalui subagent browser Chrome tidak dapat terhubung karena *remote debugging* Chrome (`DevToolsActivePort`) tidak aktif; sebagai pengganti, alur proxy live `http://localhost:5173` → `http://127.0.0.1:8000` (`login`, cookie `httpOnly`/`SameSite=Strict`, `/me`, `/refresh` dengan rotasi, `/logout`, `/refresh` 401) telah diverifikasi lewat HTTP client terhadap kedua server yang berjalan, sedangkan verifikasi muat ulang tab di browser disarankan dijalankan langsung oleh pengguna.
* Tidak ada `PND-xx` baru; aturan bisnis dan backend tidak diubah.

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 9B selesai — `npm run gen:api`, `npm run lint` (0 error, 0 warning), `npm run typecheck` (lulus), `npm run test` (3 file, 16 test lulus), `npm run build` (`✓ built`), serta verifikasi proxy live Vite → Django lulus.
* **Rencana Berikutnya:** Mulai **Tahap 9C** (Design system 60-30-10, `docs/design-system.md`, komponen UI, AppShell, Login, Dashboard Pengurus, dan Beranda Anggota + 2 endpoint ringkasan) di sesi percakapan baru.

---

## 📅 21 November 2026 — Tahap 9C

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 9C:** Design System 60-30-10 (`@theme` Tailwind v4 + `docs/design-system.md`), pustaka komponen UI dasar (`web/src/components/ui/`), kerangka tata letak responsif berbasis peran (`AppShell`, `SidebarNav`, `Topbar`, `navigation.ts`), ekstraksi `dashboard_service.py` + 2 endpoint read-only (`GET /api/v1/dashboard/ringkasan/` & `GET /api/v1/anggota/saya/ringkasan/`), regenerasi OpenAPI & `schema.d.ts`, serta implementasi 3 halaman wireframe pertama (**Login**, **Dashboard Pengurus**, dan **Beranda Anggota**).

### 🛠️ Rincian Perubahan
1. **Backend Service & Endpoint Ringkasan (`dashboard_service.py`, `auth_controller.py`, `dashboard_serializers.py`, `dashboard_views.py`, `api/v1/urls.py`, `test_api_dashboard.py`, `docs/openapi.yaml`):**
   * Mengekstrak agregasi Dashboard Pengurus dan Beranda Anggota dari `auth_controller.py` ke `backend/koperasi/services/dashboard_service.py` sebagai sumber tunggal logika tanpa mengubah aturan bisnis maupun template MVT lama.
   * Menambahkan 2 endpoint read-only: `GET /api/v1/dashboard/ringkasan/` (`IsBendaharaAtauKetua`, `operation_id='dashboard_ringkasan'`) dan `GET /api/v1/anggota/saya/ringkasan/` (`IsAnggota`, `operation_id='anggota_saya_ringkasan'`) dengan seluruh field nominal uang sebagai string desimal `DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True)`.
   * Menambahkan 7 test API di `backend/koperasi/test_api_dashboard.py` (200 Bendahara/Ketua/Anggota, 401 tanpa token, 403 peran lain, format uang string, kasus anggota baru kosong).
   * Meregenerasi `backend/docs/openapi.yaml` (`--validate --fail-on-warn`) dan menyinkronkan `web/src/api/schema.d.ts` via `npm run gen:api`.
2. **Design System & Token Tema (`docs/design-system.md`, `web/index.html`, `web/src/styles/index.css`):**
   * Mendefinisikan token `@theme` Tailwind v4 untuk palet 60-30-10 (`#F6F2EA` krem / `#FFFFFF` permukaan 60%, `#14452F` hijau tua 30%, `#D99A1E` aksen emas 10% dengan teks gelap `#1F2A24`), warna status terpisah (sukses, peringatan burnt-orange, bahaya, info), tipografi `IBM Plex Sans`, bayangan tipis tunggal, dan animasi loading CSS murni (`transform`/`opacity`, `prefers-reduced-motion`).
   * Menambahkan `<meta name="text-scale" content="scale" />` di `web/index.html` tanpa override `font-size` pada `:root`/`html`, gaya `<dialog>` modal & drawer native, serta tabel responsif berbasis `@container` query.
   * Menulis dokumentasi lengkap beserta tabel rasio kontras WCAG 2.1 AA terhitung di `docs/design-system.md`.
3. **Komponen UI Dasar & Layout Responsif (`web/src/components/ui/*`, `web/src/components/layout/*`):**
   * Membangun `Button` (loading + `disabled` + `Spinner`), `Field`, `Input`, `Select`, `Textarea`, `Card`, `Badge` (status selalu dengan ikon `lucide-react` + teks), `Table` (responsif kartu bertumpuk di layar sempit, angka rata kanan `tabular-nums`), `Dialog` (`<dialog>` native + fallback light-dismiss koordinat Safari), `ConfirmDialog`, `ToastProvider` + `useToast`, `Skeleton`, `Spinner`, `TopProgress`, `ProgressBar`, `useDelayedLoading` (±200 ms tunda / ±400 ms min tampil), `EmptyState`, `ErrorState`, dan `PageHeader`.
   * Membangun `navigation.ts` (menu per peran `BENDAHARA` 8 item, `KETUA` 7 item, `ANGGOTA` 5 item), `SidebarNav.tsx`, `Topbar.tsx`, dan `AppShell.tsx` (tautan *"Lompat ke konten utama"*, sidebar tetap mulai `lg`, drawer `<dialog>` native di bawah `lg`, indikator menu aktif aksen emas).
4. **3 Halaman Utama & Pengujian Frontend (`web/src/features/*`, `web/src/app/*`, `web/src/test/*`):**
   * Memperbarui `LoginPage.tsx` (+ `LoginIdentitasPanel.tsx`): React Hook Form + Zod, tanpa checkbox *"Ingat saya"* sesuai keputusan pengguna, tombol tampil/sembunyikan kata sandi, dialog bantuan lupa kata sandi, galat server `role="alert"`, dan tombol loading `"Masuk…"`.
   * Membangun `DashboardPengurusPage.tsx` (+ `DashboardPanels.tsx`, `StatCard.tsx`, `DashboardSkeleton.tsx`, `useDashboardRingkasan.ts`) dan `BerandaAnggotaPage.tsx` (+ `StatusPembiayaanCard.tsx`, `useBerandaAnggotaRingkasan.ts`) lengkap dengan 4 keadaan (memuat skeleton, kosong, galat `"Coba lagi"`, dan berhasil).
   * Memperbarui `routes.tsx` (redirect `/` sesuai peran ke `/dashboard` atau `/beranda`, `ModulTerjadwalPage` terproteksi `RoleRoute` untuk modul Tahap 10–14A, penghapusan `BerandaSementaraPage.tsx`), `guards.tsx`, `providers.tsx`, `ForbiddenPage.tsx`, dan `NotFoundPage.tsx`.
   * Menambahkan 13 unit test baru (`button.test.tsx`, `login.test.tsx`, `navigation.test.tsx`, `dashboard.test.tsx`) sehingga total menjadi 7 file / 29 test lulus.

### 💬 Pesan Commit Terkait
```text
refactor(service): ekstrak service ringkasan dashboard
feat(api): tambah endpoint ringkasan dashboard
test(api): tambah tes endpoint dashboard dan beranda
docs(design): tambah panduan design system dan tema
feat(ui): tambah komponen dasar dan AppShell
feat(web): tambah halaman login dashboard dan beranda
test(web): tambah tes form login menu peran dan UI
docs(web): perbarui log pengerjaan tahap 9c
```

### 🔎 Temuan & PENDING Baru
* **Resolusi pertentangan skill vs `AGENTS.md` (Bagian 9.8):** `modern-web-guidance/spinner` menyarankan memperlambat putaran 6 detik pada `prefers-reduced-motion: reduce`, sedangkan `AGENTS.md` 7.D mewajibkan spinner menjadi teks `"Memuat…"` tanpa gerak (yang diikuti: `AGENTS.md` 7.D). `modern-web-guidance/light-dismiss-a-dialog` mencontohkan `backdrop-filter: blur(2px)`, sedangkan `AGENTS.md` 7.B melarang kaca buram (yang diikuti: `AGENTS.md` 7.B).
* **Audit `web-design-guidelines`:** Ditiadakan sesuai keputusan pengguna.
* **Verifikasi browser 375/768/1280 px & keyboard:** Subagent browser Chrome kembali terblokir karena *remote debugging* Chrome (`DevToolsActivePort`) tidak aktif pada lingkungan lokal; verifikasi visual responsif & login langsung di browser perlu dijalankan oleh pengguna.
* **Ukuran bundle produksi:** `vite build` mencatat chunk utama `index-*.js` sebesar `517,89 kB` (gzip `158,41 kB`); dicatat sebagai temuan untuk dipertimbangkan *code-splitting* rute saat modul Tahap 10–14A bertambah.
* Tidak ada `PND-xx` baru; aturan bisnis tidak diubah.

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 9C selesai — Backend: `check` (0 isu), `makemigrations --check --dry-run` (bersih), `spectacular --validate --fail-on-warn` (lulus), `test koperasi` (40 test lulus di MySQL). Frontend: `npm run gen:api` (sinkron), `lint` (0 error/warning), `typecheck` (lulus), `test` (7 file, 29 test lulus), `build` (`✓ built`).
* **Rencana Berikutnya:** Evaluasi **Gerbang 1** sesuai `ROADMAP_PENGERJAAN.md`, lalu lanjut **Tahap 10** (Modul Anggota & Kliring Resign — backend dulu, kemudian frontend) di sesi baru.

---

## 📅 24 November 2026 — Tahap 10

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 10 (Backend & Frontend):** Modul **Manajemen Anggota & Kliring Pengunduran Diri** (`UC-02` s.d. `UC-04` / `FR-MBR-01` s.d. `FR-MBR-04`) mencakup inventaris `docs/api-anggota.md`, ekstraksi sumber tunggal `koperasi/services/anggota_service.py`, 10 rute REST API v1 (`/api/v1/anggota/*` dan `/api/v1/pengunduran-diri/*`) beserta unduhan berkas `FileResponse`, regenerasi `backend/docs/openapi.yaml` & `web/src/api/schema.d.ts`, serta implementasi 4 halaman wireframe React (**Data Anggota**, **Form Anggota Baru**, **Ajukan Pengunduran Diri**, **Verifikasi Pengunduran Diri**) lengkap dengan pengujian backend (MySQL) & frontend (Vitest).

### 🛠️ Rincian Perubahan
1. **Inventaris & Service Tunggal (`docs/api-anggota.md`, `backend/koperasi/services/anggota_service.py`, `backend/koperasi/controllers/anggota_controller.py`):**
   * Menulis pemetaan lengkap fungsi lama → service → endpoint pada `docs/api-anggota.md`.
   * Mengekstrak seluruh logika bisnis ke `anggota_service.py` (auto-generate nomor anggota di server, setoran awal Simpanan Pokok & Khusus, edit profil, `nonaktifkan_anggota`, pengajuan resign, sinkronisasi & verifikasi kliring resign `HITUNG_ULANG`/`TOLAK`/`VERIFIKASI`, validasi berkas 5 MB PDF/JPG/PNG, dan akses berkas terotorisasi).
   * Membungkus operasi tulis dalam `transaction.atomic()` + `select_for_update()` serta mengecek status di dalam kunci untuk menolak aksi ganda (penonaktifan ganda, pengajuan resign ganda, dan verifikasi/penolakan resign ulang).
   * Merefaktor `AnggotaController` dan seluruh `*_view` MVT lama agar mendelegasikan ke `anggota_service` tanpa menyalin logika; seluruh test MVT lama tetap lulus.
2. **REST API v1, Exception Handler, OpenAPI & Pengujian Backend (`anggota_serializers.py`, `anggota_views.py`, `api/v1/urls.py`, `api/v1/exceptions.py`, `settings.py`, `backend/docs/openapi.yaml`, `test_api_anggota.py`):**
   * Membuat serializer input/output terpisah dengan seluruh field uang sebagai `DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True)` (nol `float()`).
   * Menambahkan 10 rute REST API v1 (`GET /anggota/ringkasan/`, `GET/POST /anggota/`, `GET/PATCH /anggota/{id}/`, `POST /anggota/{id}/nonaktifkan/`, `GET /anggota/saya/`, `GET/POST /pengunduran-diri/saya/`, `GET /pengunduran-diri/`, `GET /pengunduran-diri/{id}/`, `POST /pengunduran-diri/{id}/proses/`, `GET /pengunduran-diri/{id}/berkas/` `FileResponse` dengan `Content-Disposition`).
   * Menambahkan penanganan `django.core.exceptions.PermissionDenied` pada `handler_galat_seragam` agar menghasilkan kode `AKSES_DITOLAK` yang konsisten, serta `ENUM_NAME_OVERRIDES` pada `SPECTACULAR_SETTINGS` sehingga `spectacular --validate --fail-on-warn` bersih 0 peringatan.
   * Menambahkan 6 skenario test API menyeluruh di `backend/koperasi/test_api_anggota.py` (401, 403 RBAC ketiga peran, 400 validasi/duplikat/aksi ganda, 404, 5 skenario uji Tahap 10 termasuk kliring selisih positif & negatif, `FileResponse`, dan `AuditTrailLog`). Total test backend: 46 test lulus di MySQL 8.4.
3. **Frontend React Modul Anggota (`web/src/api/*`, `web/src/lib/format.ts`, `web/src/features/anggota/*`, `web/src/app/routes.tsx`, `web/src/test/anggota.test.tsx`):**
   * Menjalankan `npm run gen:api` untuk menyinkronkan `web/src/api/schema.d.ts`, menambahkan helper `uploadFormData` berbasis XHR (`ProgressBar` + retry 401 single-flight) di `client.ts`, query keys terpusat `anggota` & `pengunduranDiri` di `queryKeys.ts`, serta helper string murni `apakahNominalNegatif`/`apakahNominalPositif` di `format.ts` (tanpa `parseFloat`/`Number()`).
   * Membangun `DataAnggotaPage` (+ `AnggotaStatsSection`, `AnggotaFilterBar` dengan `<search>`, `AnggotaTableCard`, `FormAnggotaBaruDialog`, `DetailAnggotaDialog`, `EditAnggotaDialog`, `ConfirmDialog` penonaktifan), `AjukanPengunduranDiriPage` (+ `RiwayatResignCard`), dan `VerifikasiPengunduranDiriPage` (+ `PanelPerhitunganResign`, `KliringRingkasanBox`, `FileDropzone` aksesibel `.sr-only`) dengan 4 keadaan (memuat, kosong, galat, berhasil).
   * Mengaktifkan rute `/anggota`, `/anggota/verifikasi-resign`, dan `/pengunduran-diri` di `routes.tsx` sesuai guard peran.
   * Menambahkan 5 unit test baru di `web/src/test/anggota.test.tsx` (total 8 file / 34 test lulus).

### 💬 Pesan Commit Terkait
```text
docs(api): tambah inventaris API modul anggota
refactor(service): ekstrak service anggota dan kliring resign
feat(api): tambah endpoint modul anggota dan pengunduran diri
test(api): tambah tes API anggota dan kliring resign
feat(web): tambah halaman anggota dan pengunduran diri
test(web): tambah tes modul anggota dan guard peran
docs(web): perbarui log pengerjaan tahap 10
```

### 🔎 Temuan & PENDING Baru
* **Password awal anggota baru (`anggota_service.py`):** Perilaku default `'Kkpris2026!'` bila input `password` tidak disertakan dipertahankan sesuai perilaku `AnggotaController` lama agar kompatibel dengan `test_06` (sudah tercatat sejak Tahap 8A/8B; belum ada kebijakan baru dari mitra).
* **Ukuran chunk produksi `web/`:** `vite build` menghasilkan `index-*.js` sebesar `580,81 kB` (gzip `172,47 kB`); tetap dicatat sebagai kandidat *code-splitting* rute pada tahap berikutnya.
* **Verifikasi visual browser 375/768/1280 px & keyboard:** Verifikasi E2E HTTP penuh terhadap proxy Vite → Django MySQL nyata untuk ketiga peran (`bendahara01`, `ketua01`, `anggota01`) lulus, namun verifikasi visual interaktif di browser Chrome pada lebar 375/768/1280 px belum dapat dijalankan langsung dari sesi ini (disarankan dicek langsung oleh pengguna).
* Tidak ada `PND-xx` baru; aturan bisnis tidak diubah.

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 10 selesai — Backend: `check` (0 isu), `makemigrations --check --dry-run` (bersih), `spectacular --validate --fail-on-warn` (0 warning), `test koperasi` (46 test lulus di MySQL 8.4). Frontend: `npm run gen:api` (sinkron), `lint` (0 error/warning), `typecheck` (lulus), `test` (8 file, 34 test lulus), `build` (`✓ built`), serta verifikasi E2E proxy live Vite → Django lulus.
* **Rencana Berikutnya:** Lanjut **Tahap 11** (Modul Simpanan — 5 skema simpanan, setor/tarik, proteksi simpanan terkunci) di sesi baru.


---

## 📅 25 November 2026 — Tahap 11

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 11 (Backend & Frontend):** Modul **Simpanan** (`UC-05`, `UC-06` / `FR-SMP-01`, `FR-SMP-02`, `BR-08`) mencakup inventaris `docs/api-simpanan.md`, ekstraksi sumber tunggal `koperasi/services/simpanan_service.py`, 7 rute REST API v1 (`/api/v1/simpanan/*`, termasuk ekspor Excel `FileResponse`), regenerasi `backend/docs/openapi.yaml` & `web/src/api/schema.d.ts`, komponen baru `CurrencyInput` (string desimal murni), serta implementasi halaman React **Kelola Simpanan**, modal **Transaksi Baru**, dan portal mandiri **Simpanan Saya** lengkap dengan pengujian backend (MySQL 8.4) & frontend (Vitest). Cetak kuitansi PDF tetap dijadwalkan pada Tahap 14A sesuai parameter Tahap 11.

### 🛠️ Rincian Perubahan
1. **Inventaris & Service Tunggal (`docs/api-simpanan.md`, `backend/koperasi/services/simpanan_service.py`, `backend/koperasi/controllers/simpanan_controller.py`):**
   * Menulis pemetaan lengkap fungsi lama → service → endpoint pada `docs/api-simpanan.md`.
   * Mengekstrak seluruh logika bisnis simpanan ke `simpanan_service.py`: perhitungan `saldo_sebelum` berpresisi `Decimal(0.01)` `ROUND_HALF_UP`, penomoran kuitansi unik `KUI-{KODE}-YYYYMMDD-NNN`, ringkasan saldo 5 skema (`SPK`, `SWJ`, `SKH`, `SHR`, `SBR`), query mutasi berfilter, pencatatan setor/tarik memakai `bersihkan_rupiah()` (Tahap 8B) dengan proteksi `BR-08` (`SPK`/`SWJ`/`SKH` terkunci `dapat_ditarik=0`, penarikan sukarela tidak boleh melebihi saldo), kunci baris `transaction.atomic()` + `Anggota.objects.select_for_update()`, dukungan `idempotency_key` (body/header `Idempotency-Key`) di dalam kunci baris untuk menolak pengiriman ganda, serta generator Excel `.xlsx` `Decimal` (tanpa `float()`).
   * Merefaktor `SimpananController` dan seluruh `*_view` MVT lama agar mendelegasikan ke `simpanan_service` tanpa menyalin logika; seluruh test MVT lama tetap lulus.
2. **REST API v1, OpenAPI & Pengujian Backend (`simpanan_serializers.py`, `simpanan_views.py`, `api/v1/urls.py`, `settings.py`, `backend/docs/openapi.yaml`, `test_api_simpanan.py`):**
   * Membuat serializer input/output terpisah dengan seluruh field nominal memakai `DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True)` dan menolak tipe `float`/`bool` pada input nominal.
   * Menambahkan 7 rute REST API v1 (`GET /simpanan/ringkasan/`, `GET/POST /simpanan/`, `GET /simpanan/{transaksi_id}/`, `GET /simpanan/anggota/{anggota_id}/saldo/`, `GET /simpanan/saya/ringkasan/`, `GET /simpanan/saya/`, dan `GET /simpanan/ekspor/` `FileResponse` `.xlsx`), serta menambahkan `JenisTransaksiSimpananEnum` & `MetodeBayarEnum` pada `SPECTACULAR_SETTINGS['ENUM_NAME_OVERRIDES']`.
   * Menambahkan 6 suite test API di `backend/koperasi/test_api_simpanan.py` mencakup 401, 403 RBAC ketiga peran, 400 (validasi, tarik simpanan terkunci, tarik melebihi saldo, float, anggota non-aktif, pengiriman ganda `idempotency_key` body & header), 404, ekspor Excel `Decimal`, `AuditTrailLog`, dan seluruh 5 Skenario Uji Tahap 11. Total test backend: 52 test lulus di MySQL 8.4.3.
3. **Frontend React Modul Simpanan (`web/src/components/ui/CurrencyInput.tsx`, `web/src/lib/format.ts`, `web/src/api/*`, `web/src/features/simpanan/*`, `web/src/app/routes.tsx`, `web/src/test/*`):**
   * Menjalankan `npm run gen:api` untuk menyinkronkan `web/src/api/schema.d.ts` dan menambahkan query keys terpusat `simpanan` di `queryKeys.ts`.
   * Menambahkan utilitas string murni `olahInputRupiah` & `formatNilaiInputRupiah` di `format.ts` serta komponen `CurrencyInput` (`type="text"`, `inputMode="decimal"`, `aria-invalid` eksplisit, mengirim string desimal `"1500000.00"` tanpa `parseFloat`/`Number()`).
   * Membangun `KelolaSimpananPage` (+ `SimpananStatsSection`, `SimpananFilterBar` dalam `<search>`, `SimpananTableCard`, `FormTransaksiSimpananDialog` + `SaldoAnggotaPreviewBox` + `ConfirmDialog` penarikan + proteksi klik ganda `idempotency_key`, `DetailTransaksiDialog`, `SimpananBadges`) dan `SimpananSayaPage` (5 kartu skema + ringkasan terkunci vs sukarela + riwayat mutasi pribadi), lalu mengaktifkan rute `/simpanan` dan `/simpanan-saya` di `routes.tsx`.
   * Menambahkan 7 unit test baru (`format.test.ts` + `simpanan.test.tsx`) sehingga total menjadi 9 file / 41 test lulus.

### 💬 Pesan Commit Terkait
```text
docs(api): tambah inventaris API modul simpanan
refactor(service): ekstrak service simpanan
feat(api): tambah endpoint modul simpanan
test(api): tambah tes API modul simpanan
feat(ui): tambah komponen CurrencyInput
feat(web): tambah halaman simpanan dan simpanan saya
test(web): tambah tes modul simpanan dan format
docs(web): perbarui log pengerjaan tahap 11
```

### 🔎 Temuan & PENDING Baru
* **Ukuran chunk produksi `web/`:** `vite build` menghasilkan `index-*.js` sebesar `618,54 kB` (gzip `181,19 kB`); tetap dicatat sebagai kandidat *code-splitting* rute pada tahap berikutnya.
* **Verifikasi visual browser 375/768/1280 px & keyboard:** Proxy live Vite → Django (`/simpanan`, `/api/docs/`, `/api/schema/?format=json`, dan 401 `/api/v1/simpanan/ringkasan/`) lulus diverifikasi, namun verifikasi visual interaktif di browser Chrome pada lebar 375/768/1280 px dan navigasi keyboard belum dijalankan langsung dari sesi ini (disarankan dicek langsung oleh pengguna).
* Tidak ada `PND-xx` baru; aturan bisnis tidak diubah.

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 11 selesai — Backend: `check` (0 isu), `makemigrations --check --dry-run` (bersih), `spectacular --validate --fail-on-warn` (0 warning), `test koperasi` (52 test lulus di MySQL 8.4.3). Frontend: `npm run gen:api` (sinkron), `lint` (0 error/warning), `typecheck` (lulus), `test` (9 file, 41 test lulus), `build` (`✓ built`).
* **Rencana Berikutnya:** Lanjut **Tahap 12A** (Modul Pembiayaan: simulasi, pengajuan tanggal 1–20, agunan > Rp70 juta) di sesi baru.


---

## 📅 25 November 2026 — Tahap 12A

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 12A (Backend & Frontend):** Modul **Pembiayaan Syariah — Simulasi, Pengajuan & Agunan** (`UC-07` / `FR-FIN-01` s.d. `FR-FIN-04`, `BR-01` s.d. `BR-03`) mencakup inventaris `docs/api-pembiayaan.md`, ekstraksi sumber tunggal `koperasi/services/pembiayaan_service.py`, 4 rute REST API v1 (`/api/v1/pembiayaan/referensi-pengajuan/`, `/simulasi/`, `/ajukan/`, dan `/agunan/{agunan_id}/berkas/`), regenerasi `backend/docs/openapi.yaml` & `web/src/api/schema.d.ts`, serta implementasi halaman React Wizard 3 Langkah **Ajukan Pembiayaan** (`Pilih Akad`, `Nominal & Tenor` dengan pratinjau simulasi server + penanda `PND-01`/`PND-02`, dan `Agunan` dengan unggah multipart + `ProgressBar` XHR) lengkap dengan pengujian backend (MySQL 8.4.3) & frontend (Vitest).

### 🛠️ Rincian Perubahan
1. **Inventaris & Service Tunggal (`docs/api-pembiayaan.md`, `backend/koperasi/services/pembiayaan_service.py`, `backend/koperasi/controllers/pembiayaan_controller.py`):**
   * Menulis pemetaan lengkap fungsi lama → service → endpoint Tahap 12A (beserta daftar bagian Tahap 12B/13) pada `docs/api-pembiayaan.md`.
   * Mengekstrak logika simulasi margin flat, penomoran pembiayaan & antrean, referensi pengajuan, validasi berkas agunan (PDF/JPG/JPEG/PNG, tidak kosong, maks. 5 MB), pencatatan agunan, pengajuan pembiayaan tanggal 1–20, dan otorisasi akses berkas agunan ke `pembiayaan_service.py`.
   * Membungkus `ajukan_pembiayaan()` dalam `transaction.atomic()` + `Anggota.objects.select_for_update()` untuk mengecek status `AKTIF` di dalam kunci, membangkitkan nomor pembiayaan & antrean secara aman, serta menolak pengiriman ganda via `idempotency_key` (body atau header `Idempotency-Key`).
   * Mengekspos nilai margin sementara dari `settings.MARGIN_PERSEN_SEMENTARA` dengan penanda `PND-01` dan perlakuan Hawalah sementara dengan penanda `PND-02`, tanpa mengubah rumus maupun aturan bisnis.
   * Merefaktor `PembiayaanController` (simulasi, pengajuan, agunan) dan `ajukan_pembiayaan_view` MVT lama agar mendelegasikan ke `pembiayaan_service`; seluruh test MVT lama (`test_08`, `test_11`, dsb.) tetap lulus.
2. **REST API v1, OpenAPI & Pengujian Backend (`pembiayaan_serializers.py`, `pembiayaan_views.py`, `api/v1/urls.py`, `settings.py`, `backend/docs/openapi.yaml`, `test_api_pembiayaan_pengajuan.py`):**
   * Membuat serializer input/output terpisah dengan seluruh field uang memakai `DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True)` dan menolak tipe `float`/`bool` pada nominal dan nilai taksiran.
   * Menambahkan 4 endpoint REST API v1: `GET /api/v1/pembiayaan/referensi-pengajuan/` (`IsAnggota`), `POST /api/v1/pembiayaan/simulasi/` (`IsAnggota`), `POST /api/v1/pembiayaan/ajukan/` (`IsAnggota`, multipart/JSON dengan tanggal pengajuan dikontrol server), dan `GET /api/v1/pembiayaan/agunan/{agunan_id}/berkas/` (`FileResponse` + `Content-Disposition`, `IsBendaharaAtauKetua` atau Anggota pemilik).
   * Menambahkan `NamaAkadEnum`, `MetodeMarginEnum`, `JenisAgunanEnum`, dan `StatusPembiayaanEnum` ke `SPECTACULAR_SETTINGS['ENUM_NAME_OVERRIDES']` dan meregenerasi `backend/docs/openapi.yaml` (`--validate --fail-on-warn` lulus 0 warning).
   * Menambahkan 6 suite test API di `backend/koperasi/test_api_pembiayaan_pengajuan.py` mencakup 401, 403 RBAC ketiga peran, 404, seluruh 5 Skenario Uji Tahap 12A (simulasi 3 akad + pembulatan, tepat Rp70 jt vs Rp70.000.001, tanggal 21 ditolak, tenor 73 ditolak, unggah agunan format/ukuran/kosong ditolak), `idempotency_key`, `FileResponse`, dan `AuditTrailLog`. Total test backend: 58 test lulus di MySQL 8.4.3.
3. **Frontend React Wizard 3 Langkah Ajukan Pembiayaan (`web/src/api/*`, `web/src/styles/index.css`, `web/src/features/pembiayaan/*`, `web/src/app/routes.tsx`, `web/src/test/pembiayaanPengajuan.test.tsx`):**
   * Menjalankan `npm run gen:api` untuk menyinkronkan `web/src/api/schema.d.ts` dan menambahkan query keys terpusat `pembiayaan` di `queryKeys.ts`.
   * Menambahkan gaya kartu radio aksesibel (`accent-color` + fallback `@supports not` dan `:has(input:checked)` + fallback kelas terpilih) pada `web/src/styles/index.css`.
   * Membangun `AjukanPembiayaanPage` beserta komponen modular `PeriodePengajuanBanner`, `WizardStepper`, `StepPilihAkad` (3 kartu akad + penanda `PND-02` Hawalah), `StepNominalTenor` (`CurrencyInput`, tenor maks. 72 bln, pratinjau simulasi 100% dari server + banner `PND-01` *"Margin sementara (belum dikonfirmasi koperasi)"*, nol aritmetika uang di browser), `StepAgunan` (wajib agunan berdasarkan `simulasi.wajib_agunan` server, unggah multipart via `uploadFormData` XHR + `ProgressBar`, validasi tipe/ukuran berkas), dan `PengajuanBerhasilCard` (dengan unduh berkas agunan via `downloadFile`), serta `ConfirmDialog` sebelum kirim final dan pemetaan galat validasi server per field & langkah.
   * Mengaktifkan rute `/pembiayaan/ajukan` (terproteksi `RoleRoute` khusus `ANGGOTA`) di `routes.tsx` dan menambahkan 4 unit test baru di `web/src/test/pembiayaanPengajuan.test.tsx` (total 10 file / 45 test lulus).

### 💬 Pesan Commit Terkait
```text
docs(api): tambah inventaris API pengajuan pembiayaan
refactor(service): ekstrak service pengajuan pembiayaan
feat(api): tambah endpoint simulasi pengajuan dan agunan
test(api): tambah tes API pengajuan pembiayaan 12a
feat(web): tambah wizard ajukan pembiayaan 3 langkah
test(web): tambah tes wizard ajukan pembiayaan
docs(web): perbarui log pengerjaan tahap 12a
```

### 🔎 Temuan & PENDING Baru
* **Ukuran chunk produksi `web/`:** `vite build` menghasilkan `index-*.js` sebesar `659,14 kB` (gzip `190,15 kB`); tetap dicatat sebagai kandidat *code-splitting* rute pada tahap berikutnya.
* **Verifikasi visual browser 375/768/1280 px & keyboard:** Verifikasi unit/integrasi Vitest (45 test) dan seluruh 5 Skenario Uji backend MySQL 8.4.3 (58 test) lulus penuh; verifikasi visual interaktif di browser Chrome pada lebar 375/768/1280 px dan navigasi keyboard langsung tetap disarankan dicek oleh pengguna (dan karena tanggal lokal 25 November 2026 berada di luar rentang tanggal 1–20, pengujian submit live pada tanggal 25 akan menampilkan penolakan periode tanggal 1–20 dari server sesuai aturan `BR-01`).
* Tidak ada `PND-xx` baru; seluruh perilaku `PND-01`, `PND-02`, `PND-04`, `PND-05`, dan `PND-06` tetap dipertahankan apa adanya dan ditandai eksplisit.

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 12A selesai — Backend: `check` (0 isu), `makemigrations --check --dry-run` (bersih), `spectacular --validate --fail-on-warn` (0 warning), `test koperasi` (58 test lulus di MySQL 8.4.3). Frontend: `npm run gen:api` (sinkron), `lint` (0 error/warning), `typecheck` (lulus), `test` (10 file, 45 test lulus), `build` (`✓ built`).
* **Rencana Berikutnya:** Lanjut **Tahap 12B** (Pembiayaan: Daftar Pembiayaan, Detail Pembiayaan, Persetujuan Kas Ketua *Two-Man Rule*, dan Realisasi Pencairan Bendahara) di sesi baru.

---

## 📅 30 November 2026 — Tahap 12B

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 12B (Verifikasi, Log, & Commit Bersih):** Verifikasi penuh modul **Pembiayaan Syariah — Daftar, Detail, Persetujuan Kas Ketua (*Two-Man Rule*), & Realisasi Pencairan Bendahara** (`UC-08` s.d. `UC-10`) serta pembaruan `log_pengerjaan.md` dan commit terpisah per tujuan sebelum memulai Tahap 13.

### 🛠️ Rincian Perubahan
1. **Inventaris & Service Tunggal (`docs/api-pembiayaan.md`, `backend/koperasi/services/pembiayaan_service.py`, `backend/koperasi/controllers/pembiayaan_controller.py`):**
   * Melengkapi pemetaan Bagian 2 pada `docs/api-pembiayaan.md` untuk daftar pembiayaan, ekspor Excel, portal Pembiayaan Saya, detail akad & jadwal angsuran, verifikasi Bendahara Level 1, persetujuan kas Ketua Level 2 (*Two-Man Rule*), realisasi pencairan *off-system*, dan unduhan bukti transfer.
   * Mengekstrak seluruh logika persetujuan kas, realisasi, daftar/detail, serta ekspor Excel `Decimal` ke `pembiayaan_service.py` dengan `transaction.atomic()` + `select_for_update()` dan pengecekan status di dalam kunci baris, serta mendelegasikan `PembiayaanController` lama ke service yang sama.
2. **REST API v1, OpenAPI & Pengujian Backend (`pembiayaan_serializers.py`, `pembiayaan_views.py`, `api/v1/urls.py`, `settings.py`, `backend/docs/openapi.yaml`, `test_api_pembiayaan_persetujuan.py`):**
   * Menambahkan 12 endpoint REST API v1 Tahap 12B (`/api/v1/pembiayaan/ringkasan/`, `/ekspor/`, `/saya/ringkasan/`, `/saya/`, `/persetujuan-kas/ringkasan/`, `/persetujuan-kas/`, `/`, `/{id}/`, `/{id}/verifikasi/`, `/{id}/persetujuan-kas/`, `/{id}/realisasi/`, `/{id}/realisasi/bukti/`).
   * Menambahkan enum `KeputusanOtorisasiEnum`, `MetodePencairanEnum`, `StatusBayarAngsuranEnum`, `StatusJadwalAngsuranItemEnum` di `SPECTACULAR_SETTINGS` dan meregenerasi `backend/docs/openapi.yaml` (`--validate --fail-on-warn` 0 warning).
   * Menambahkan 5 suite test pada `test_api_pembiayaan_persetujuan.py` (memperbaiki pembersihan throttle `cache.clear()` di `setUp()`); seluruh 63 test `koperasi` lulus di MySQL.
3. **Frontend React Modul Pembiayaan 12B (`web/src/api/*`, `web/src/styles/index.css`, `web/src/features/pembiayaan/*`, `web/src/app/routes.tsx`, `web/src/test/pembiayaanPersetujuan.test.tsx`):**
   * Menyinkronkan `schema.d.ts` & `queryKeys.ts`, menambahkan gaya `<progress>` native pada `index.css`.
   * Membangun halaman `DaftarPembiayaanPage`, `PembiayaanSayaPage`, `DetailPembiayaanPage`, dan `PersetujuanKasPage` beserta komponen kartu statistik, filter, tabel, stepper persetujuan, jadwal angsuran, dan dialog konfirmasi verifikasi/persetujuan kas/realisasi.
   * Menambahkan 4 test di `web/src/test/pembiayaanPersetujuan.test.tsx` (total 11 file / 49 test lulus).

### 💬 Pesan Commit Terkait
```text
docs(api): perbarui inventaris API pembiayaan 12b
refactor(service): ekstrak service persetujuan dan realisasi
feat(api): tambah endpoint persetujuan kas dan realisasi
test(api): tambah tes API persetujuan kas dan realisasi
feat(web): tambah halaman daftar persetujuan dan realisasi
test(web): tambah tes modul persetujuan kas dan realisasi
docs(web): perbarui log pengerjaan tahap 12b
```

### 🔎 Temuan & PENDING Baru
* `test_api_pembiayaan_persetujuan.py` sempat terkena batas throttle login (`429`) saat dijalankan penuh karena belum memanggil `cache.clear()` pada `setUp()`; telah diperbaiki agar konsisten dengan `test_api_pembiayaan_pengajuan.py` dan `test_api_simpanan.py`.
* Tidak ada `PND-xx` baru; aturan bisnis tidak diubah.

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 12B terverifikasi & di-commit — Backend: `check` (0 isu), `makemigrations --check --dry-run` (bersih), `spectacular --validate --fail-on-warn` (0 warning), `test koperasi` (63 test lulus di MySQL). Frontend: `lint` (0 error/warning), `typecheck` (lulus), `test` (11 file, 49 test lulus), `build` (`✓ built`).
* **Rencana Berikutnya:** Lanjut **Tahap 13** (Angsuran, Rekap Potong Gaji tanggal 24, dan Notifikasi Tagihan tanggal 10) pada sesi ini.

---

## 📅 30 November 2026 — Tahap 13

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 13 (Backend & Frontend):** Modul **Kelola Angsuran, Rekap Potong Gaji (Tanggal 24), dan Notifikasi Tagihan (Tanggal 10)** (`UC-11`, `UC-12`, `UC-14` | `FR-ANG-01` s.d. `FR-ANG-03`, `FR-RKP-01` s.d. `FR-RKP-03`, `FR-NTF-01`) mencakup inventaris `docs/api-angsuran-rekap.md`, ekstraksi sumber tunggal `koperasi/services/rekap_notifikasi_service.py`, 12 rute REST API v1 (`/api/v1/angsuran/*`, `/api/v1/rekap-gaji/*`, `/api/v1/notifikasi-tagihan/*` beserta unduhan Excel/PDF `FileResponse`), regenerasi `backend/docs/openapi.yaml` & `web/src/api/schema.d.ts`, serta implementasi 3 halaman wireframe React (**Kelola Angsuran**, **Rekap Potong Gaji**, **Notifikasi Tagihan**) lengkap dengan pengujian backend (MySQL), frontend (Vitest), dan verifikasi E2E proxy Vite → Django.

### 🛠️ Rincian Perubahan
1. **Inventaris & Service Tunggal (`docs/api-angsuran-rekap.md`, `backend/koperasi/services/rekap_notifikasi_service.py`, `pembiayaan_controller.py`, `rekap_notifikasi_controller.py`):**
   * Menulis pemetaan lengkap fungsi lama → service → endpoint pada `docs/api-angsuran-rekap.md` (menempatkan `cetak_kuitansi_angsuran_view` sebagai bagian MVT yang PDF API-nya masuk Tahap 14A).
   * Mengekstrak seluruh logika kelola angsuran, pembayaran cicilan (`select_for_update` pada `JadwalAngsuran`, tolak bayar ganda, otomatis melunasi `Pembiayaan`), rekap potong gaji tanggal 24 (`generate_rekap_potong_gaji`, `perbarui_potongan_tambahan_anggota`, `konfirmasi_pelunasan_kolektif` dengan `select_for_update` pada `RekapPotongGaji`, `Anggota`, & `JadwalAngsuran`), ekspor `.xlsx` (`Decimal` murni tanpa `float()`) & `.pdf`, serta log notifikasi tagihan tanggal 10 ke `rekap_notifikasi_service.py`.
   * Merefaktor `PembiayaanController` (`catatPembayaranAngsuran`, `konfirmasiPelunasanBatch`) dan `RekapNotifikasiController` + seluruh `*_view` MVT lama agar mendelegasikan ke service yang sama; seluruh 20 tes MVT lama tetap lulus.
2. **REST API v1, OpenAPI & Pengujian Backend (`rekap_notifikasi_serializers.py`, `rekap_notifikasi_views.py`, `api/v1/urls.py`, `settings.py`, `backend/docs/openapi.yaml`, `test_api_rekap_notifikasi.py`):**
   * Membuat serializer input/output terpisah dengan seluruh field nominal memakai `DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True)` dan menolak input `float`/`bool`.
   * Menambahkan 12 endpoint REST API v1 (`GET /angsuran/ringkasan/`, `GET /angsuran/jadwal/`, `POST /angsuran/jadwal/{jadwal_id}/bayar/`, `GET /rekap-gaji/`, `GET /rekap-gaji/{rekap_id}/rincian/`, `POST /rekap-gaji/generate/`, `PATCH /rekap-gaji/detail/{detail_id}/potongan-toko/`, `POST /rekap-gaji/{rekap_id}/konfirmasi-lunas/`, `GET /rekap-gaji/{rekap_id}/ekspor/?format_file=xlsx|pdf`, `GET /notifikasi-tagihan/penerima/`, `GET /notifikasi-tagihan/riwayat/`, `POST /notifikasi-tagihan/kirim/`).
   * Memakai parameter query `format_file` pada endpoint ekspor agar tidak bentrok dengan `URL_FORMAT_OVERRIDE` (`?format=`) bawaan DRF, menambahkan 4 enum ke `SPECTACULAR_SETTINGS['ENUM_NAME_OVERRIDES']`, dan meregenerasi `backend/docs/openapi.yaml` (`--validate --fail-on-warn` 0 warning).
   * Menambahkan 5 suite test pada `test_api_rekap_notifikasi.py` mencakup 401, 403 RBAC ketiga peran, 400 validasi, 404, ekspor Excel `Decimal` & teks PDF (`pypdf`), `AuditTrailLog`, serta seluruh 5 Skenario Uji Tahap 13. Total test backend: 68 test lulus di MySQL.
3. **Frontend React Modul Angsuran, Rekap & Notifikasi (`web/src/api/*`, `web/src/styles/index.css`, `web/src/features/angsuran/*`, `web/src/app/routes.tsx`, `web/src/test/angsuranRekapNotifikasi.test.tsx`):**
   * Menjalankan `npm run gen:api` untuk menyinkronkan `web/src/api/schema.d.ts`, menambahkan query keys `angsuran`, `rekapGaji`, `notifikasiTagihan` di `queryKeys.ts`, dan menambahkan gaya checkbox aksesibel `.kkpris-checkbox` & `.kkpris-checkbox-label` (`accent-color`, hit target >= 44 px) pada `index.css` sesuai `modern-web-guidance/checkbox`.
   * Membangun `KelolaAngsuranPage` (+ `AngsuranFilterCard`, `AngsuranStatsSection`, `AngsuranTableCard`, `CatatPembayaranDialog` dengan `CurrencyInput` + penanda `PND-08` + `ConfirmDialog`, `BuktiPembayaranDetailDialog`), `RekapPotongGajiPage` (+ `RekapGajiToolbar`, `RekapGajiTableCard` dengan ringkasan Total responsif, `PotonganTokoDialog`, `KonfirmasiLunasKolektifDialog`, unduhan `.xlsx`/`.pdf` via `downloadFile`), dan `NotifikasiTagihanPage` (+ penanda `PND-10`, `DaftarPenerimaCard` dengan checkbox `"Pilih Semua"` `indeterminate`, `PengaturanPesanCard`, `RiwayatNotifikasiCard`, `ConfirmDialog`).
   * Mengaktifkan rute `/angsuran`, `/rekap-gaji`, dan `/notifikasi` di `routes.tsx` serta menambahkan 4 unit test baru di `angsuranRekapNotifikasi.test.tsx` (total 12 file / 53 test lulus).

### 💬 Pesan Commit Terkait
```text
docs(api): tambah inventaris API angsuran rekap notifikasi
refactor(service): ekstrak service angsuran rekap notifikasi
feat(api): tambah endpoint angsuran rekap dan notifikasi
fix(api): ganti parameter ekspor rekap menjadi format_file
test(api): tambah tes API angsuran rekap dan notifikasi
feat(web): tambah halaman angsuran rekap gaji dan notifikasi
test(web): tambah tes halaman angsuran rekap dan notifikasi
docs(web): perbarui log pengerjaan tahap 13
```

### 🔎 Temuan & PENDING Baru
* **Bentrok parameter query `?format=` di DRF:** DRF menggunakan `URL_FORMAT_OVERRIDE = 'format'` secara bawaan sehingga `/api/v1/rekap-gaji/{id}/ekspor/?format=xlsx` mengembalikan `404`; diselesaikan dengan memakai nama parameter `format_file` (`xlsx`/`pdf`).
* **Ukuran chunk produksi `web/`:** `vite build` menghasilkan `index-*.js` sebesar `773,86 kB` (gzip `212,26 kB`); tetap dicatat sebagai kandidat *code-splitting* rute pada tahap berikutnya.
* **Verifikasi visual browser 375/768/1280 px & keyboard:** Verifikasi E2E HTTP melalui proxy Vite (`http://127.0.0.1:5173`) → Django MySQL nyata (`127.0.0.1:8000`) untuk `bendahara01`, `ketua01`, `anggota01` (termasuk unduhan `.xlsx` & `.pdf` `200 OK`, serta penolakan `401`/`403`) telah lulus, namun inspeksi visual browser Chrome pada lebar 375/768/1280 px belum dijalankan langsung dari sesi ini.
* Tidak ada `PND-xx` baru; perilaku `PND-08` dan `PND-10` tetap dipertahankan apa adanya dan ditandai eksplisit di kode maupun UI.

### 📌 Status & Rencana Selanjutnya
* **Status:** Tahap 13 selesai — Backend: `check` (0 isu), `makemigrations --check --dry-run` (bersih), `spectacular --validate --fail-on-warn` (0 warning), `test koperasi` (68 test lulus di MySQL). Frontend: `npm run gen:api` (sinkron), `lint` (0 error/warning), `typecheck` (lulus), `test` (12 file, 53 test lulus), `build` (`✓ built`), serta verifikasi E2E proxy live Vite → Django lulus.
* **Rencana Berikutnya:** Lanjut **Tahap 14A** (Kuitansi Digital PDF, Laporan Keuangan RAT, dan Audit Trail Log) pada sesi baru.

---

## 📅 30 November 2026 — Tahap 14A & Tahap 14B Bagian 1 (Non-Destruktif)

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 14A (Backend & Frontend):** Modul **Kuitansi Digital PDF, Laporan Keuangan Triwulanan & RAT, serta Jejak Audit Sistem (Audit Trail Log)** (`UC-13`, `UC-15` | `FR-RPT-01` s.d. `FR-RPT-04`, `NFR-SEC-03`) mencakup inventaris `docs/api-laporan.md`, ekstraksi sumber tunggal `koperasi/services/laporan_service.py`, 7 endpoint REST API v1 (`/api/v1/kuitansi/*`, `/api/v1/laporan-keuangan/*`, `/api/v1/audit-trail/*`), regenerasi `backend/docs/openapi.yaml` & `web/src/api/schema.d.ts`, integrasi unduh PDF kuitansi di Simpanan & Angsuran, serta halaman React **Laporan Keuangan** dan **Audit Trail Log (Ketua)**.
* **Tahap 14B Bagian 1 (Non-Destruktif):** Penyusunan `docs/paritas-halaman.md` (22 wireframe PNG + Audit Trail Log + daftar rencana penghapusan MVT), generasi koleksi Postman `docs/postman/` dari OpenAPI (7 folder, 63 operasi + environment lokal + skrip pra-permintaan login), dokumen `docs/UAT.md` (`UC-01` s.d. `UC-15`), serta audit keamanan awal (`check --deploy` dan `npm audit`). **Belum menghapus berkas MVT apa pun** sambil menunggu persetujuan pengguna atas tabel paritas dan pilihan penyajian produksi `web/dist/`.

### 🛠️ Rincian Perubahan
1. **Inventaris & Service Tunggal (`docs/api-laporan.md`, `backend/koperasi/services/laporan_service.py`, `backend/koperasi/controllers/laporan_bukti_controller.py`):**
   * Menulis pemetaan lengkap fungsi lama → service → endpoint pada `docs/api-laporan.md`.
   * Mengekstrak seluruh logika kompilasi arus kas (`SIMPANAN`/`PEMBIAYAAN`/`KAS_MASUK_KELUAR`, periode `TAHUNAN`/`TW1`–`TW4`), Neraca & SHU RAT (`PND-09` & `PND-08`), ekspor `.xlsx` (`Decimal` tanpa `float()`, menjaga struktur sheet 2 `Neraca & SHU`) & `.pdf`, detail & PDF kuitansi terpisah (Tahap 8B) dengan cek kepemilikan Anggota, serta query terfilter Audit Trail ke `laporan_service.py`.
   * Merefaktor `LaporanKeuangan`, `LaporanBuktiController`, dan seluruh `*_view` MVT lama agar mendelegasikan ke `laporan_service`; seluruh 20 tes MVT lama tetap lulus.
2. **REST API v1, OpenAPI & Pengujian Backend (`laporan_serializers.py`, `laporan_views.py`, `api/v1/urls.py`, `settings.py`, `backend/docs/openapi.yaml`, `test_api_laporan_audit.py`):**
   * Membuat serializer output dengan seluruh nominal memakai `DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True)` dan menambahkan enum override (`TabLaporanEnum`, `PeriodeLaporanEnum`, `TipeKuitansiEnum`, `TipeKuitansiBarisEnum`, `PeranEnum`) di `settings.py`.
   * Menambahkan 7 endpoint REST API v1 (`GET /kuitansi/{no_kuitansi}/`, `GET /kuitansi/{no_kuitansi}/pdf/` `FileResponse`, `GET /laporan-keuangan/`, `GET /laporan-keuangan/jurnal/`, `GET /laporan-keuangan/ekspor/?format_file=pdf|xlsx` `FileResponse`, `GET /audit-trail/referensi/` `IsKetua`, `GET /audit-trail/` `IsKetua`).
   * Meregenerasi `backend/docs/openapi.yaml` (`--validate --fail-on-warn` 0 warning) dan menambahkan 6 suite test pada `test_api_laporan_audit.py` (401, 403 RBAC termasuk Bendahara ditolak pada Audit Trail & Anggota ditolak pada kuitansi anggota lain, 400/404, PDF kuitansi tanpa tombol `Cetak`/`Unduh`, laporan TW3 & ekspor PDF/Excel, serta filter Audit Trail Ketua). Total test backend: 74 test lulus di MySQL.
3. **Frontend React Modul Kuitansi, Laporan & Audit Trail (`web/src/api/*`, `web/src/styles/index.css`, `web/src/features/laporan/*`, integrasi `simpanan/` & `angsuran/`, `navigation.ts`, `routes.tsx`, `web/src/test/*`):**
   * Menjalankan `npm run gen:api`, menambah query keys `kuitansi`, `laporanKeuangan`, `auditTrail` di `queryKeys.ts`, dan menambahkan gaya tab aksesibel `.kkpris-tablist` & `.kkpris-tab` (`border-block-end`, 1 baris scrollable) sesuai `modern-web-guidance/tabs`.
   * Membangun `CetakKuitansiDialog` (+ `useKuitansiDetail` & `unduhKuitansiPdf`) dan mengintegrasikannya ke `DetailTransaksiDialog`, `SimpananTableCard`, `FormTransaksiSimpananDialog`, `KelolaSimpananPage`, `SimpananSayaPage`, serta `BuktiPembayaranDetailDialog`.
   * Membangun `LaporanKeuanganPage` (`LaporanTabsBar`, `LaporanFilterBar`, `LaporanStatsSection`, `LaporanVisualRatCard` dengan banner *"Format sementara (PND-09)"*, `LaporanJurnalTableCard`, ekspor `.xlsx`/`.pdf` via `downloadFile`) dan `AuditTrailPage` (`AuditTrailFilterBar`, `AuditTrailTableCard`), mendaftarkan rute `/laporan` (`BENDAHARA`/`KETUA`) & `/audit-trail` (`KETUA`), serta menambah menu `Audit Trail Log` khusus `KETUA`.
   * Memperbarui `navigation.test.tsx` dan menambahkan 4 test di `laporanAudit.test.tsx` (total 13 file / 57 test lulus).
4. **Tahap 14B Bagian 1 (Non-Destruktif: `docs/paritas-halaman.md`, `docs/postman/*`, `docs/UAT.md`, Audit Awal):**
   * Membuat `docs/paritas-halaman.md` (paritas 22 wireframe PNG + Audit Trail Log + rencana salin 6 template PDF ke `backend/koperasi/templates/` dan daftar berkas MVT yang akan dihapus setelah persetujuan).
   * Membangun koleksi Postman v2.1.0 `docs/postman/SI-KKPRIS.postman_collection.json` (7 modul, 63 operasi dari `openapi.yaml`, skrip *pre-request* login otomatis, tanpa password hardcoded), `SI-KKPRIS.local.postman_environment.json`, dan `docs/postman/README.md`.
   * Membuat `docs/UAT.md` untuk skenario `UC-01` s.d. `UC-15` per peran lengkap dengan ringkasan `PND-01`–`PND-12` dan lembar tanda tangan mitra.
   * Menjalankan audit awal: `npm audit` (0 kerentanan pada 331 dependensi), `git ls-files` (bersih dari `.env`/rahasia), dan `manage.py check --deploy` dengan env sementara `DEBUG=False` (1 peringatan `security.W004` `SECURE_HSTS_SECONDS`).

### 💬 Pesan Commit Terkait
```text
docs(api): tambah inventaris API laporan dan audit
refactor(service): ekstrak service laporan
feat(api): tambah endpoint kuitansi dan laporan
test(api): tambah tes API laporan dan audit
feat(web): tambah kuitansi laporan dan audit trail
test(web): tambah tes modul laporan dan audit
docs(web): tambah tabel paritas 22 halaman
docs(api): tambah koleksi postman dan dokumen UAT
docs(web): perbarui log tahap 14a dan 14b
```

### 🔎 Temuan & PENDING Baru
* **Nama enum `PeranEnum` di OpenAPI:** Penambahan `'PeranPenggunaEnum'` pada `ENUM_NAME_OVERRIDES` sempat mengganti `PeranEnum` di `schema.d.ts` sehingga mematahkan `authContext.ts`; telah diselaraskan menjadi `'PeranEnum': 'koperasi.models.PeranPenggunaChoices'`.
* **Ukuran chunk produksi `web/`:** `vite build` menghasilkan `index-*.js` sebesar `804,67 kB` (gzip `218,33 kB`) beserta peringatan batas 500 kB Vite (kandidat *code-splitting* `React.lazy` bila disepakati pada tahap akhir).
* **Audit keamanan awal (`check --deploy`):** Dengan `DEBUG=False` pada env proses sementara, hanya tersisa 1 peringatan opsional `security.W004` (`SECURE_HSTS_SECONDS`), dan `npm audit` bersih (0 kerentanan).

### 📌 Status & Rencana Selanjutnya
* **Status:** **Tahap 14A selesai 100%** (Backend 74 test lulus di MySQL, Frontend 57 test + lint + typecheck + build lulus, proxy live Vite → Django terverifikasi) dan **Tahap 14B Bagian 1 (non-destruktif) selesai**.
* **Menunggu Persetujuan Pengguna (Gerbang Tahap 14B):** Persetujuan tabel `docs/paritas-halaman.md` sebelum menghapus berkas MVT lama, serta pilihan cara penyajian build produksi `web/dist/` lewat Django (`whitenoise` vs view statis Django murni).

---

## 📅 30 November 2026 — Tahap 14B Bagian 2 (Finalisasi)

### 🎯 Fokus / Modul yang Dikerjakan
* **Tahap 14B Bagian 2 (Finalisasi):** Setelah pengguna menyetujui tabel paritas 22 halaman dan memilih **Opsi A (WhiteNoise)**, dilaksanakan penyajian build produksi `web/dist/` dalam satu origin lewat Django + WhiteNoise, pemindahan 6 template PDF ke `backend/koperasi/templates/`, penghapusan seluruh berkas MVT lama (`frontend/`, `backend/koperasi/controllers/`, `backend/koperasi/urls.py`), migrasi tes inti `backend/koperasi/tests.py`, pembaruan `README.md` & `AGENTS.md`, serta verifikasi live single-origin dan audit keamanan akhir.

### 🛠️ Rincian Perubahan
1. **Penyajian SPA Produksi Satu Origin (`backend/requirements.txt`, `si_kkpris/settings.py`, `si_kkpris/spa.py`, `si_kkpris/urls.py`, `.env.example`):**
   * Memasang dan mengunci `whitenoise==6.12.0` di `backend/requirements.txt`.
   * Menambahkan `WhiteNoiseMiddleware` pada `MIDDLEWARE`, `WEB_DIST_DIR = PROJECT_ROOT / 'web' / 'dist'`, `WHITENOISE_ROOT`, `STORAGES` (`CompressedStaticFilesStorage`), serta variabel env opsional `SECURE_HSTS_SECONDS` (default `0`, didokumentasikan di `.env.example`).
   * Membuat `backend/si_kkpris/spa.py` (`spa_index_view`) dan mendaftarkan catch-all `re_path(r'^(?!api/|admin/|static/|media/).*$', spa_index_view)` pada `si_kkpris/urls.py`.
2. **Pemindahan Template PDF & Penghapusan MVT (`backend/koperasi/templates/`, penghapusan `frontend/`, `controllers/`, `koperasi/urls.py`):**
   * Memindahkan 6 template PDF (`simpanan/_kuitansi_isi.html`, `simpanan/kuitansi_simpanan_pdf.html`, `angsuran/_kuitansi_isi.html`, `angsuran/kuitansi_angsuran_pdf.html`, `angsuran/rekap_potong_gaji_pdf.html`, `laporan/laporan_keuangan_pdf.html`) ke `backend/koperasi/templates/`.
   * Menghapus seluruh folder `frontend/`, `backend/koperasi/controllers/`, dan `backend/koperasi/urls.py` (titik kembali aman tetap pada git tag `mvt-final`).
3. **Migrasi Suite Tes Inti (`backend/koperasi/tests.py`):**
   * Menghapus tes HTML MVT lama (`test_04`–`test_10` yang telah digantikan penuh oleh `test_api_*.py`), menambahkan `test_04_template_pdf_dan_spa_produksi`, serta memigrasikan `test_11`, `test_13`–`test_17`, dan `test_20` untuk memanggil langsung `services/` (total 68 tes backend lulus di MySQL).
4. **Dokumentasi Akhir (`README.md`, `AGENTS.md`, `docs/paritas-halaman.md`, `log_pengerjaan.md`):**
   * Memperbarui `README.md` secara lengkap (arsitektur final, prasyarat, instalasi, `.env`, cara menjalankan dev & produksi satu perintah, pengujian, struktur folder final, akun demo dummy, daftar `PENDING`).
   * Memperbarui status seluruh tahap (8A s.d. 14B) menjadi ✅ pada `AGENTS.md` Bagian 5 dan menandai penghapusan MVT selesai di `AGENTS.md` 4.A serta `docs/paritas-halaman.md`.

### 💬 Pesan Commit Terkait
```text
chore(config): tambah whitenoise dan saji SPA
refactor(pdf): pindah template PDF dan hapus MVT
test(service): migrasi tes inti ke service dan SPA
docs(config): perbarui README AGENTS dan log 14b
```

### 🔎 Temuan & PENDING Baru
* Tidak ada `PND-xx` baru; seluruh aturan bisnis (`PND-01` s.d. `PND-12`) tetap dipertahankan apa adanya tanpa tebakan.
* `npm audit` bersih (0 kerentanan), `check --deploy` dengan `DEBUG=False` bersih dari isu kritis/cookie (hanya `security.W004` bila `SECURE_HSTS_SECONDS=0` pada uji lokal tanpa HTTPS).

### 📌 Status & Rencana Selanjutnya
* **Status:** **Tahap 14B (Finalisasi) selesai 100%** — seluruh konstruksi SI-KKPRIS (Tahap 8A s.d. Tahap 14B) tuntas, terverifikasi pada MySQL dan SPA single-origin Django + WhiteNoise, siap untuk UAT bersama mitra dan push ke GitHub bila diminta pengguna.


---

## 📅 30 November 2026 — Dokumentasi Pengujian Manual & Laporan Progres 50%

### 🎯 Fokus / Modul yang Dikerjakan
* **Penyusunan Dokumentasi Uji & Pelaporan Akademik:** Membuat panduan pengujian manual menyeluruh ([`docs/panduan-pengujian-manual.md`](./docs/panduan-pengujian-manual.md)) dan laporan progres proyek fase 50% ([`docs/laporan-progres-50.md`](./docs/laporan-progres-50.md)) tanpa mengubah kode program maupun konfigurasi `.env`.

### 🛠️ Rincian Perubahan
1. **Panduan Pengujian Manual Menyeluruh (`docs/panduan-pengujian-manual.md`):**
   * Menuliskan prosedur persiapan lingkungan, database MySQL & `seed_master --with-demo`, dua mode jalankan aplikasi (Dev proxy Vite → Django & Produksi satu origin WhiteNoise), serta daftar akun & data demo bawaan (`ketua01`, `bendahara01`, `anggota01`–`anggota03`, `PMB-2026-001`–`003`, `RKP-202611`).
   * Menyertakan matriks lengkap rute & hak akses 3 peran sesuai `web/src/app/routes.tsx` dan `navigation.ts`.
   * Menyusun **30 skenario pengujian manual rinci (`PM-01` s.d. `PM-30`)** mencakup jalur positif dan negatif untuk seluruh **22 halaman wireframe + Audit Trail Log** (Auth/JWT cookie, RBAC, 4 keadaan UI, Dashboard/Beranda, Anggota & Kliring Resign, Multi-Simpanan & `BR-08`, Pembiayaan & Agunan > Rp70 juta + aturan tgl 1–20, *Two-Man Rule* Persetujuan Kas & Realisasi, Angsuran, Rekap Gaji Tgl 24, Notifikasi Tgl 10, Kuitansi PDF, Laporan Keuangan RAT, dan Audit Trail Log).
   * Menambahkan daftar periksa responsif (`375 / 768 / 1280 px`), navigasi keyboard & `prefers-reduced-motion`, uji REST API via **Swagger UI** & **Postman** (`API-01` s.d. `API-07`), serta format rekap hasil uji dan laporan bug.
2. **Laporan Progres Proyek 50% (`docs/laporan-progres-50.md`):**
   * Menyusun laporan berstruktur akademik D4 TRPL dengan batas potong fase milestone 50% pada penutupan **Tahap 11 (Simpanan)** (**52% bobot proyek**: 100% fondasi DB 16 tabel 3NF, pengerasan presisi moneter, REST API JWT, Design System 60-30-10, serta 9/22 layar wireframe dan 24 endpoint API v1), dan memosisikan Tahap 12A–14B + UAT mitra sebagai rencana 48% berikutnya.
   * Menyertakan bukti hasil verifikasi terukur hingga Tahap 11 (52 tes backend MySQL lulus, 9 file / 41 tes frontend Vitest lulus, `lint`, `typecheck`, `build`, OpenAPI valid), daftar lampiran tangkapan layar yang disarankan, kendala & mitigasi, serta ringkasan aturan `PND-01` s.d. `PND-12`.
3. **Perapian Format Tabel (`README.md`):**
   * Merapikan perataan tabel Markdown pada `README.md` tanpa mengubah isi teknis.

### 💬 Pesan Commit Terkait
```text
style(config): rapikan format tabel README
docs(laporan): tambah panduan uji manual dan laporan 50%
```

### 🔎 Temuan & PENDING Baru
* Tidak ada `PND-xx` baru.
* Pada `docs/laporan-progres-50.md`, terdapat 4 placeholder identitas (`[Isi Nama Mata Kuliah]`, `[Isi Nama Dosen Pengampu / Pembimbing]`, `[Isi Kelas / Kelompok]`, `[Isi Tanggal Laporan]`) yang disiapkan untuk diisi mahasiswa sebelum ekspor/cetak.

### 📌 Status & Rencana Selanjutnya
* **Status:** Kedua dokumen selesai dibuat dan dicatat di `log_pengerjaan.md`.
* **Rencana Berikutnya:** Pelaksanaan pengujian manual oleh pengguna sesuai `docs/panduan-pengujian-manual.md`, pengisian 4 placeholder pada `docs/laporan-progres-50.md` beserta tangkapan layar, serta konfirmasi aturan `PND-01` s.d. `PND-12` bersama mitra dan pembimbing.


---

## 📅 1 Desember 2026 — Pembersihan Wireframe & Berkas Tidak Terpakai

### 🎯 Fokus / Modul yang Dikerjakan
* **Pembersihan Repositori Pasca-Finalisasi:** Menghapus 22 berkas gambar wireframe (`docs/wireframe/`) yang seluruh halamannya telah berparitas penuh pada Tahap 14B, serta membersihkan 6 berkas sampah/yatim hasil *audit dead code* di `web/` dan `backend/`.

### 🛠️ Rincian Perubahan
1. **Penghapusan Wireframe Selesai (`docs/wireframe/`):**
   * Menghapus seluruh **22 berkas PNG** pada `docs/wireframe/` (`0,96 MB`); arsip gambar tetap tersedia pada riwayat Git dan tag `mvt-final`.
2. **Penghapusan 6 Berkas Sampah / Yatim:**
   * `web/src/features/system/pages/ModulTerjadwalPage.tsx` (halaman placeholder sementara Tahap 9C tanpa referensi).
   * `web/public/favicon.svg` beserta direktori kosong `web/public/` (logo bawaan `create-vite` yang tidak dipakai di `web/index.html`).
   * `web/src/components/layout/.gitkeep` dan `web/src/components/ui/.gitkeep` (sisa scaffold Tahap 9B).
   * `backend/koperasi/views.py` (boilerplate kosong bawaan `startapp` tanpa referensi).
   * `backend/koperasi/__pycache__/urls.cpython-313.pyc` (cache bytecode `.pyc` yatim sisa `koperasi/urls.py`).
3. **Pembaruan Referensi Dokumentasi (`README.md`, `docs/paritas-halaman.md`):**
   * Menghapus entri `wireframe/` dari pohon struktur folder dan memperbarui daftar dokumen uji di `README.md`.
   * Menambahkan catatan arsip riwayat Git pada `docs/paritas-halaman.md`.

### 💬 Pesan Commit Terkait
```text
chore(config): hapus wireframe dan berkas tak terpakai
```

### 🔎 Temuan & PENDING Baru
* Dokumen kerja historis Kelompok 3 (`docs/prompt_antigravity.md`, `docs/prompt_antigravity_v2.md`, dan `docs/api-*.md`) serta `backend/media/.gitkeep` tetap dipertahankan sesuai pilihan pengguna.

### 📌 Status & Rencana Selanjutnya
* **Status:** Pembersihan selesai; seluruh pemeriksaan frontend (`lint`, `typecheck`, `test`, `build`) dan `manage.py check` lulus setelah penghapusan.
* **Rencana Berikutnya:** Siap untuk pengujian manual, UAT mitra, atau commit/push ke GitHub bila diminta pengguna.


---

## 📅 1 Desember 2026 — Rename Folder `web` ke `frontend` & Perbaikan Redirect `403` Pasca-Logout

### 🎯 Fokus / Modul yang Dikerjakan
* **Penyelarasan Struktur Direktori (`web/` → `frontend/`):** Mengubah nama folder aplikasi React SPA dari `web/` menjadi `frontend/` dan memperbarui seluruh referensi aktif di backend, konfigurasi paket, serta dokumentasi.
* **Perbaikan Bug Autentikasi & Routing (`auth`, `navigation`, `AppShell`):** Mengatasi munculnya halaman `403 — Akses Ditolak` saat pengguna keluar (*logout*) lalu masuk kembali menggunakan akun dengan peran berbeda (`BENDAHARA` / `KETUA` / `ANGGOTA`).

### 🛠️ Rincian Perubahan
1. **Rename Direktori & Pembaruan Referensi Aktif:**
   * Memindahkan `web/` menjadi `frontend/` melalui `git mv web frontend`.
   * Memperbarui jalur build produksi pada `backend/si_kkpris/settings.py` (`WEB_DIST_DIR = PROJECT_ROOT / 'frontend' / 'dist'`) dan pesan/docstring `backend/si_kkpris/spa.py`.
   * Menyelaraskan nama paket di `frontend/package.json` & `frontend/package-lock.json` (`"name": "frontend"`), serta memperbarui referensi path pada `frontend/README.md`, `README.md`, `AGENTS.md`, `docs/design-system.md`, `docs/panduan-pengujian-manual.md`, `docs/paritas-halaman.md`, dan `docs/UAT.md` (dokumen dan entri log historis dipertahankan apa adanya).
2. **Perbaikan Redirect `403` Saat Logout & Login Ulang Beda Peran:**
   * `frontend/src/components/layout/navigation.ts`: menambahkan `ATURAN_AKSES_RUTE` (dengan `/pembiayaan/ajukan` sebelum `/pembiayaan/:pembiayaanId`) serta fungsi `apakahRuteDiizinkanUntukPeran` dan `tentukanTujuanSetelahLogin` berbasis `matchPath` (`react-router`) agar redirect `location.state.from` hanya diteruskan bila rute tujuan diizinkan untuk peran yang baru login.
   * `frontend/src/app/AuthProvider.tsx`: memperbarui `logout` dan `setSessionExpiredHandler` agar memanggil `navigate('/login', { replace: true, state: null })` lalu membungkus `setUser(null)` di dalam `React.startTransition` sehingga perpindahan rute dan penghapusan sesi terjadi pada *transition lane* yang sama dengan React Router tanpa memicu `ProtectedRoute` membawa `state.from` halaman akun lama.
   * `frontend/src/components/layout/AppShell.tsx`: memastikan `handleLogout` juga menavigasi dengan `state: null`.
   * `frontend/src/features/auth/pages/LoginPage.tsx`: menggunakan `tentukanTujuanSetelahLogin` pada blok redirect awal maupun setelah submit login berhasil.
3. **Penambahan Pengujian Otomatis (`frontend/src/test/navigation.test.tsx`, `frontend/src/test/login.test.tsx`):**
   * Menambahkan unit test validasi rute lintas peran untuk `apakahRuteDiizinkanUntukPeran` dan `tentukanTujuanSetelahLogin`.
   * Menambahkan test `LoginPage` untuk skenario `location.state.from` lintas peran serta test integrasi alur keluar dari `/angsuran` (`BENDAHARA`) lalu login ulang sebagai `ANGGOTA` langsung ke `/beranda` tanpa `403`.

### 💬 Pesan Commit Terkait *(saran, belum di-commit/push)*
```text
chore(config): ubah nama folder web ke frontend
fix(auth): cegah redirect 403 saat ganti peran
```

### 🔎 Temuan & PENDING Baru
* Tidak ada aturan bisnis `PENDING` baru; seluruh perbaikan berada di lapisan konfigurasi direktori dan navigasi autentikasi frontend.

### 📌 Status & Rencana Selanjutnya
* **Status:** Seluruh verifikasi frontend (`lint`, `typecheck`, `62` tes pada `13` berkas, `build`) dan backend (`check`, `makemigrations --check --dry-run`, `68` tes `koperasi`) lulus.
* **Rencana Berikutnya:** Melaksanakan sesi tanya jawab perbaikan frontend bersama pengguna.


---

## 📅 1 Desember 2026 — Perombakan UI/UX Frontend (Inspirasi BankDash + Palet 60-30-10 + Motion)

### 🎯 Fokus / Modul yang Dikerjakan
* **Design System & Shell (`styles`, `layout`, `ui`):** Penyelarasan gaya layout & komponen **BankDash** dengan palet 60-30-10 SI-KKPRIS (`#F6F2EA`, `#14452F`, `#D99A1E`), penambahan `motion` (`motion/react` + `<MotionConfig reducedMotion="user">`), Sidebar putih bersih yang dapat diciutkan (*collapsible* + simpan di `localStorage`), Topbar fungsional dengan pintasan peran, serta peningkatan komponen UI dasar (`Card`, `Table`, `Button`, `Input`, `Select`, `Textarea`, `CurrencyInput`, `Dialog` `sm/md/lg/xl` dengan animasi top-layer).
* **Halaman Inti, Dialog, & Wizard (`dashboard`, `laporan`, `auth`, `pembiayaan`, `anggota`, `simpanan`, `angsuran`):** Peningkatan `StatCard`, grafik batang membulat (*pill bars*) + SVG donut chart murni di Dashboard Pengurus, Kartu Ringkasan Simpanan ala *My Cards* di Beranda Anggota, grafik triwulan RAT, halaman Login modern, pembesaran 9 dialog form/detail (`size="lg"`), dan pembaruan `WizardStepper` + transisi langkah pengajuan pembiayaan.

### 🛠️ Rincian Perubahan
1. **Konfigurasi & Utilitas Animasi:**
   * Memasang paket `motion` di `frontend/package.json`, membungkus `AppProviders` dengan `<MotionConfig reducedMotion="user">`, menambahkan `frontend/src/lib/motion.ts`, serta memperbarui `AGENTS.md` (Bagian 4.B & 7.B) dan `docs/design-system.md`.
2. **Design System & Shell (`frontend/src/styles/index.css`, `components/layout/`):**
   * Menambahkan token `--color-border-soft`, `--radius-xl`, `--radius-2xl`, `--shadow-card-hover`, styling `.kkpris-sidebar-tooltip`, animasi top-layer `.kkpris-modal` (`@starting-style` + `transition-behavior: allow-discrete` + ukuran `data-size`), serta perapian kartu tabel bertumpuk mobile `< 40rem`.
   * Merombak `SidebarNav` menjadi permukaan putih bersih dengan indikator aktif aksen emas + sorotan tint hijau lembut, rel ikon collapsible di desktop (`lg`), dan `Topbar` dengan toggle collapse, judul modul (`getPageTitleByPath`), tanggal singkat, pintasan peran, serta menghapus duplikasi tombol Keluar di Topbar.
3. **Komponen UI Dasar & Dialog (`frontend/src/components/ui/`):**
   * Memperbarui `Card` (`rounded-2xl`), `Table` (header `bg-brand-tint/45 text-brand`), `Button`, `Input`, `Select`, `Textarea`, `CurrencyInput`, `PageHeader`, `EmptyState`, `ErrorState`, `ConfirmDialog`, dan `Dialog` (`size?: 'sm' | 'md' | 'lg' | 'xl'`, header/footer sticky, body scrollable, dan `closeTopLayerDialog`).
4. **Halaman Inti, Dialog Besar, & Wizard:**
   * Memecah visualisasi grafik Dashboard ke `frontend/src/features/dashboard/components/DashboardCharts.tsx` (`TrenSimpananChartCard` & `DistribusiAkadCard` SVG donut chart) dan memperbarui `StatCard`, `DashboardPanels`, `DashboardSkeleton`, `BerandaAnggotaPage`, `StatusPembiayaanCard`, `LaporanVisualRatCard`, `LoginPage`, dan `LoginIdentitasPanel`.
   * Memperbesar 9 dialog form/detail padat ke `size="lg"`, memperbarui `WizardStepper` + transisi langkah pada `AjukanPembiayaanPage`, dan menyelaraskan tombol `Link` ke `rounded-xl`.
5. **Pengujian Otomatis (`frontend/src/test/navigation.test.tsx`, `frontend/src/test/button.test.tsx`):**
   * Menambahkan tes toggle collapse sidebar + persistensi `localStorage` + tombol keluar tunggal, serta tes atribut `data-size` pada `Dialog`.

### 💬 Pesan Commit Terkait *(saran, belum di-commit/push)*
```text
chore(config): pasang motion dan perbarui aturan design system
style(ui): terapkan tata letak bankdash pada shell dan komponen ui
feat(dashboard): tambah visualisasi svg donut dan kartu ringkasan anggota
style(pembiayaan): perbesar dialog form dan perbarui stepper wizard
```

### 🔎 Temuan & PENDING Baru
* Tidak ada aturan bisnis `PENDING` baru.
* Pembuatan **Landing Page** ditunda ke fase tersendiri setelah pengguna menyediakan template Figma-nya.

### 📌 Status & Rencana Selanjutnya
* **Status:** Seluruh verifikasi frontend (`lint`, `typecheck`, `64` tes pada `13` berkas, `build`) lulus 100%.
* **Rencana Berikutnya:** Menunggu peninjauan visual pengguna di browser (lebar `375px`, `768px`, `1280px`) dan template Figma untuk Landing Page.

---

## 📅 2 Desember 2026 — Perbaikan Menyeluruh UI/UX Frontend (Identitas Hijau Dominan, Geometri Tajam, Gridlines & Infinite Scroll Tabel)

### 🎯 Fokus / Modul yang Dikerjakan
* **Identitas Warna 60-30-10 & Geometri Tajam (`styles`, `layout`, `ui`):** Mengembalikan dominasi warna hijau tua koperasi (`#14452F`) pada Sidebar (tetap *collapsible* `248px ↔ 72px`), Drawer mobile, dan Header Tabel (`sticky top-0`), Topbar putih bersih dengan breadcrumb konteks modul, serta menyelaraskan skala sudut ala `STREAMLYTICS-AI` (`4/6/8/12 px`) dan bayangan tipis `0 1px 3px`.
* **Perbaikan Layout Tombol, `StatCard`, & Tabel Keuangan (`ui`, `dashboard`, seluruh 12 daftar terpaginasi):** Memperbaiki bug ikon menumpuk di `Button.tsx`, merombak `StatCard.tsx` menjadi tata letak vertikal lega, menambahkan `SearchInput.tsx`, menambahkan garis pemisah penuh (gridlines) & kolom anti-patah (`whitespace-nowrap`/`flex-nowrap`), serta mengganti tombol `Sebelumnya`/`Berikutnya` di seluruh tabel menjadi kontainer scroll mandiri dengan *infinite scroll* (`useInfiniteQuery` + tombol cadangan `"Muat lainnya"`).

### 🛠️ Rincian Perubahan
1. **Token CSS, Shell Navigasi, & Komponen Dasar UI:**
   * `frontend/src/styles/index.css`: menambahkan `--color-brand-divider: #245B41`, skala radius baru (`--radius-sm: 0.25rem`, `--radius-md: 0.375rem`, `--radius-lg: 0.5rem`, `--radius-xl: 0.75rem`), `--shadow-card: 0 1px 3px rgba(31, 42, 36, 0.06)`, mengembalikan `.kkpris-drawer-panel` ke hijau tua `#14452F`, `.kkpris-modal` radius `12 px`, serta `.kkpris-table-scroll` (`max-block-size: min(34rem, 62dvh)`, `overscroll-behavior: contain`, scrollbar tipis) dan reset `border-right: 0` pada mode kartu `@container`.
   * `AppShell.tsx`, `SidebarNav.tsx`, `Topbar.tsx`: mengembalikan sidebar & drawer hijau tua solid `#14452F` dengan indikator aktif emas `#D99A1E`, mempertahankan mode *collapsible* desktop + tooltip + `localStorage`, serta mengubah Topbar kiri menjadi *breadcrumb* konteks (`SI-KKPRIS / <Judul Modul>`) agar `<h1>` `PageHeader` menjadi fokus tunggal.
   * `Button.tsx`: menghapus `<span>` pembungkus `children` non-flex agar ikon SVG + teks pada `children` selalu sejajar 1 baris horizontal, serta menambahkan `whitespace-nowrap` dan radius `rounded-lg`.
   * `Card.tsx`, `Input.tsx`, `Select.tsx`, `Textarea.tsx`, `CurrencyInput.tsx`, `Badge.tsx`, `Dialog.tsx`, `EmptyState.tsx`, `ErrorState.tsx`, `PageHeader.tsx`, & komponen baru `SearchInput.tsx`: diselaraskan ke skala radius `12/8/6 px` dan standar aksesibilitas.
2. **Tabel Scroll Mandiri, Gridlines Penuh, & Infinite Scroll (`lib/pagination.ts`, `Table.tsx`, 12 modul):**
   * `Table.tsx` & `frontend/src/lib/pagination.ts`: header hijau tua solid Title Case `sticky top-0`, gridlines vertikal & horizontal penuh, zebra striping lembut, `IntersectionObserver` di kontainer scroll tabel, ringkasan `"Menampilkan X dari Y …"`, dan tombol aksesibel `"Muat lainnya"`.
   * Memigrasikan seluruh 12 tabel terpaginasi (`useAnggotaList`, `usePengunduranDiriList`, `useSimpananList`, `useSimpananSayaList`, `usePembiayaanList`, `usePembiayaanSayaList`, `usePersetujuanKasList`, `useAngsuranJadwalList`, `useRekapGajiRincianList`, `useNotifikasiRiwayat`, `useLaporanKeuanganJurnal`, `useAuditTrailList`) ke `useInfiniteQuery` serta menghapus kontrol `Sebelumnya`/`Berikutnya` pada seluruh komponen tabel termasuk `JadwalAngsuranCard.tsx`.
   * Memastikan kolom kode/tanggal/nominal dan kolom aksi (`inline-flex flex-nowrap`, tombol aksi `36 px` di desktop & `44 px` di mobile) tetap satu baris rapi.
3. **`StatCard`, Filter Bar, Chart, Dokumentasi, & Pengujian:**
   * `StatCard.tsx`, `SimpananStatsSection.tsx`, `DaftarPembiayaanStats.tsx`, `PembiayaanSayaPage.tsx`, `PersetujuanKasPage.tsx`, `LaporanStatsSection.tsx`: menyelaraskan kartu statistik vertikal tanpa efek gerak hover statis; bar chart di `DashboardCharts.tsx` & `LaporanVisualRatCard.tsx` memakai `rounded-t-md`; filter bar memakai `SearchInput`.
   * Menyelaraskan `AGENTS.md` (Bagian 7.B `30% kedua`) dan `docs/design-system.md`.
   * Menambahkan tes di `frontend/src/test/button.test.tsx` (render ikon + teks langsung di `Button`, perilaku `Table` tanpa `Sebelumnya`/`Berikutnya` + tombol `Muat lainnya`) dan `frontend/src/test/anggota.test.tsx` (infinite scroll `DataAnggotaPage`).

### 💬 Pesan Commit Terkait *(saran, belum di-commit/push)*
```text
style(ui): kembalikan identitas hijau dan rapikan geometri komponen
feat(ui): ganti paginasi tabel menjadi scroll internal infinite scroll
test(ui): tambah pengujian layout tombol dan infinite scroll tabel
docs(design): selaraskan design system dan aturan palet 60-30-10
```

### 🔎 Temuan & PENDING Baru
* Tidak ada aturan bisnis `PENDING` baru maupun perubahan kontrak API backend.
* Audit browser otomatis melalui MCP `chrome_devtools` terhambat karena Chrome remote debugging (`DevToolsActivePort`) belum aktif di mesin lokal; peninjauan visual langsung pada `http://localhost:5173` perlu dilakukan setelah Chrome remote debugging diaktifkan atau langsung oleh pengguna.

### 📌 Status & Rencana Selanjutnya
* **Status:** Seluruh verifikasi kode frontend (`npm run lint`, `npm run typecheck`, `npm run test` — 67 tes pada 13 berkas, dan `npm run build`) lulus 100%.
* **Rencana Berikutnya:** Preview visual langsung pada `1280px`, `768px`, dan `375px` di browser pengguna, lalu pengerjaan Landing Page setelah template Figma tersedia.

---

### 🔄 Pembaruan Lanjutan (2 Desember 2026 — Unified Split Card Login & Micro-Animations)
1. **Perbaikan Halaman Login (`LoginPage.tsx`, `LoginIdentitasPanel.tsx`):**
   * Menggabungkan kedua kartu menjadi satu **Unified Split Card** (`max-w-5xl rounded-xl border bg-surface`) agar panel hijau tua kiri dan formulir masuk putih kanan memiliki tinggi atas-bawah yang 100% sejajar tanpa celah canggung.
   * Menyederhanakan teks agar tidak ada kalimat ganda maupun duplikasi logo/nama instansi di layar desktop, menata 3 pilar sebagai daftar vertikal lega (`space-y-3`), serta menambahkan ikon `User` & `Lock` pada input login dan animasi *orchestrated reveal* ringan.
2. **Penambahan Micro-Animations (`lib/motion.ts`, `AppShell.tsx`, `SidebarNav.tsx`, `BackToTopButton.tsx`, `LaporanTabsBar.tsx`, `ToastProvider.tsx`, `Field.tsx`, `AjukanPembiayaanPage.tsx`):**
   * Transisi perpindahan halaman *crossfade out-in* (`FrozenOutlet` + `AnimatePresence mode="wait" initial={false}`, `110ms` keluar / `160ms` masuk).
   * Indikator aktif emas meluncur halus (`layoutId`) pada `SidebarNav` desktop (`layoutIdPrefix="desktop"`, terpisah dari mobile drawer) dan garis bawah tab pada `LaporanTabsBar`.
   * Animasi masuk/keluar `ToastProvider`, pesan validasi `Field` & alert login, transisi antar-langkah wizard `AjukanPembiayaanPage`, transisi label saat sidebar diciutkan/diperluas, serta tombol `BackToTopButton` berbasis `IntersectionObserver` (`scroll-position-aware-elements`).
3. **Dokumentasi & Pengujian:**
   * Memperbarui `docs/design-system.md` (Bagian 4 & 5), `frontend/src/test/login.test.tsx`, `frontend/src/test/navigation.test.tsx`, dan `frontend/src/test/pembiayaanPengajuan.test.tsx` (seluruh `69` tes pada `13` berkas, `lint`, `typecheck`, dan `build` lulus 100%).
4. **Pembersihan Dead Code (`frontend/src/api/queryKeys.ts`):**
   * Menghapus properti usang `page?: number` pada 12 antarmuka parameter daftar (`*ListParams` / `*RincianParams` / `*JurnalParams`) yang sudah digantikan oleh `useInfiniteQuery`.

### Daftar Pesan Commit Final
```text
chore(config): ubah nama folder web ke frontend
fix(auth): cegah redirect 403 saat ganti peran
chore(design): pasang motion dan perbarui aturan desain
style(ui): perbarui shell hijau dan komponen ui
feat(ui): tambah grafik svg dashboard dan statcard baru
feat(web): terapkan infinite scroll tabel dan dialog besar
style(auth): ubah halaman login menjadi kartu sejajar
test(web): tambah tes ui, login, navigasi, dan scroll
docs(config): catat log pengerjaan perbaikan frontend
```
