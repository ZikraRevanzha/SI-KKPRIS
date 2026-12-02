# Panduan Pengujian Manual Menyeluruh — SI-KKPRIS

**Nama Sistem:** Sistem Informasi Pembiayaan dan Koperasi Syariah (SI-KKPRIS)  
**Mitra Studi Kasus:** Koperasi Guru & Karyawan (KKPRIS) SMK Negeri 1 Kota Solok  
**Arsitektur:** Backend Django 5.2 + DRF (`/api/v1/`, JWT Cookie) · Frontend React 19 + Vite + TypeScript + Tailwind CSS v4 (`frontend/`) · MySQL 8.x  
**Lingkup Dokumen:** Panduan langkah demi langkah pengujian manual fungsional (*positive & negative testing*) untuk seluruh **22 halaman wireframe + Audit Trail Log**, verifikasi unduhan **PDF/Excel**, uji responsif (**375 / 768 / 1280 px**) & aksesibilitas keyboard, serta pengujian kontrak REST API melalui **Swagger UI** dan **Postman**.

> **Dokumen Terkait:**
> - Skenario ringkas serah terima mitra: [`docs/UAT.md`](./UAT.md) (`UC-01` s.d. `UC-15`)
> - Pemetaan 22 wireframe & rute: [`docs/paritas-halaman.md`](./paritas-halaman.md)
> - Standar visual & aksesibilitas: [`docs/design-system.md`](./design-system.md)
> - Koleksi & environment Postman: [`docs/postman/README.md`](./postman/README.md)
> - Daftar aturan bisnis yang belum dikonfirmasi mitra: [`PENDING_KONFIRMASI.md`](../PENDING_KONFIRMASI.md)

---

## 1. Persiapan Lingkungan & Data Dummy

### 1.1 Prasyarat

1. **Python 3.11+** (lingkungan proyek memakai 3.13.7) dengan virtual environment aktif di `backend/.venv`.
2. **Node.js LTS** (`node -v`, `npm -v`) dan dependensi di `frontend/node_modules/` terpasang (`npm install`).
3. **MySQL 8.x** berjalan (mis. Laragon MySQL 8.4) dengan database `si_kkpris` (`utf8mb4_unicode_ci`).
4. Berkas **`backend/.env`** sudah ada (disalin dari `backend/.env.example`) dan minimal memuat:
   - `DEBUG=True` (untuk mode pengembangan)
   - `SECRET_KEY` (string acak)
   - Kredensial `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`
   - `MARGIN_PERSEN_SEMENTARA=1.00` (`PND-01`)
   - `SEED_PASSWORD` (kata sandi akun dummy pilihan Anda; **tidak pernah ditulis di repositori**)
   - `API_DOCS_ENABLED=True` (diperlukan agar `/api/docs/` dan `/api/schema/` aktif saat uji API)

### 1.2 Inisialisasi Database & Data Demo

Jalankan perintah berikut dari folder `backend/` dengan `.venv` aktif:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python manage.py check
python manage.py migrate
python manage.py seed_master --with-demo
```

> **Catatan:** Perintah `seed_master --with-demo` membaca kata sandi dari variabel `SEED_PASSWORD` pada `backend/.env`. Bila `SEED_PASSWORD` belum diisi, perintah akan berhenti dengan galat demi keamanan.

### 1.3 Cara Menjalankan Aplikasi

Terdapat dua mode yang keduanya wajib dipastikan berjalan baik:

#### A. Mode Pengembangan (Proxy Vite → Django, 2 Terminal)
- **Terminal 1 (Backend Django di `:8000`):**
  ```powershell
  cd backend
  .\.venv\Scripts\Activate.ps1
  python manage.py runserver 127.0.0.1:8000
  ```
- **Terminal 2 (Frontend Vite di `:5173`):**
  ```powershell
  cd frontend
  npm run dev
  ```
- Buka aplikasi pada **`http://localhost:5173`** (permintaan `/api/*` dan `/media/*` otomatis diteruskan oleh proxy Vite tanpa CORS).

#### B. Mode Produksi Satu Origin (Django + WhiteNoise, 1 Server)
```powershell
cd frontend
npm run build
cd ..\backend
.\.venv\Scripts\python.exe manage.py collectstatic --noinput
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```
- Buka aplikasi langsung di **`http://127.0.0.1:8000`** (memverifikasi SPA catch-all dan aset statis WhiteNoise).

### 1.4 Daftar Akun Uji & Data Demo Bawaan (`seed_master --with-demo`)

Seluruh akun memakai kata sandi yang Anda tetapkan di `SEED_PASSWORD` pada `backend/.env`.

| Username | Peran | No. Anggota / Status | Data Demo Bawaan untuk Skenario Uji |
| :--- | :--- | :--- | :--- |
| `ketua01` | **Ketua** (`KETUA`) | — | Pejabat Level 2 (*Two-Man Rule*), akses Dashboard, Persetujuan Kas, Laporan RAT, & Audit Trail Log |
| `bendahara01` | **Bendahara** (`BENDAHARA`) | — | Admin operasional: Anggota, Resign, Simpanan, Verifikasi/Realisasi Pembiayaan, Angsuran, Rekap Gaji, Notifikasi, Laporan |
| `anggota01` | **Anggota** (`ANGGOTA`) | `KKP-2026-001` (PNS, Aktif) | 5 simpanan (`KUI-DEMO-001` s.d. `005`: SPK Rp350 rb, SKH Rp500 rb, SWJ Rp1,8 jt, SHR Rp750 rb, SBR Rp1,2 jt); kontrak `PMB-2026-001` (Murabahah Rp24.000.000, 12 bln, `AKTIF`; angsuran 1–4 `LUNAS` `KUI-ANG-2026-001..004`, ke-5 s.d. 12 `BELUM_LUNAS`); masuk `RKP-202611` + 1 log notifikasi WA |
| `anggota02` | **Anggota** (`ANGGOTA`) | `KKP-2026-002` (PPPK, Aktif) | Simpanan `KUI-DEMO-201..204`; kontrak `PMB-2026-002` (Ijarah Rp18.000.000, `MENUNGGU_PERSETUJUAN_KETUA` — siap uji **Persetujuan Kas Ketua**); kontrak `PMB-2026-003` (Murabahah Rp75.000.000 + agunan `BPKB_MOBIL` `BPKB-DUMMY-0002`, `DISETUJUI_KETUA` — siap uji **Realisasi Pencairan**); masuk `RKP-202611` |
| `anggota03` | **Anggota** (`ANGGOTA`) | `KKP-2026-003` (Pensiunan, Aktif) | Simpanan `KUI-DEMO-301..304` (total Rp8.750.000); punya permohonan **Pengunduran Diri** (`MENUNGGU`) siap uji **Verifikasi Kliring Resign** |

**Data Master & Transaksi Tambahan:**
- 3 Jenis Akad: `AKD-MRB` (Murabahah), `AKD-IJR` (Ijarah), `AKD-HWL` (Hawalah), masing-masing maks. 72 bulan, plafon tanpa agunan Rp70.000.000.
- 5 Jenis Simpanan: `SPK` (Pokok Rp350.000, terkunci), `SKH` (Khusus Rp500.000, terkunci), `SWJ` (Wajib Rp150.000/bln, terkunci), `SHR` (Hari Raya, dapat ditarik), `SBR` (Berencana, dapat ditarik).
- 1 Rekap Potong Gaji demo: `RKP-202611` (`2026-11`, status `DRAFT`).

> **Catatan Penting Aturan Tanggal 1–20 Pengajuan Pembiayaan:**
> Pengajuan pembiayaan baru hanya diperbolehkan pada tanggal **1 s.d. 20** setiap bulan.
> - Jika Anda menguji secara manual pada **tanggal 21–31**, skenario negatif penolakan tanggal > 20 akan langsung terbukti di UI pada langkah akhir pengajuan.
> - Untuk menguji jalur sukses pengajuan pembiayaan (`POST /api/v1/pembiayaan/ajukan/`) ketika kalender lokal berada di tanggal 21–31, jalankan suite otomatis ber-mock waktu: `python manage.py test koperasi.test_api_pembiayaan` di folder `backend/`.

---

## 2. Matriks Rute & Hak Akses 3 Peran

Acuan kode: `frontend/src/app/routes.tsx` dan `frontend/src/components/layout/navigation.ts`.

| Rute React | Halaman / Fungsi | `BENDAHARA` | `KETUA` | `ANGGOTA` |
| :--- | :--- | :---: | :---: | :---: |
| `/login` | Halaman Masuk (Publik; jika sudah login dialihkan ke beranda peran) | — | — | — |
| `/dashboard` | Dashboard Pengurus | ✅ (Menu #1) | ✅ (Menu #1) | ❌ (`403`) |
| `/persetujuan-kas` | Persetujuan Kas (*Two-Man Rule*) | ❌ (`403`) | ✅ (Menu #2) | ❌ (`403`) |
| `/anggota` | Data Anggota (+ modal Tambah/Detail/Edit/Nonaktifkan) | ✅ (Menu #2) | ✅ (Menu #3, baca) | ❌ (`403`) |
| `/anggota/verifikasi-resign` | Verifikasi Pengunduran Diri & Kliring *(diakses dari `/anggota`)* | ✅ | ✅ (baca) | ❌ (`403`) |
| `/simpanan` | Kelola Simpanan (+ modal Transaksi Baru & Kuitansi) | ✅ (Menu #3) | ✅ (Menu #4, baca) | ❌ (`403`) |
| `/pembiayaan` | Daftar Pembiayaan | ✅ (Menu #4) | ✅ (Menu #5, baca) | ❌ (`403`) |
| `/angsuran` | Kelola Angsuran (+ modal Catat Pembayaran & Bukti) | ✅ (Menu #5) | ❌ (`403`) | ❌ (`403`) |
| `/rekap-gaji` | Rekap Potong Gaji (Tgl 24) | ✅ (Menu #6) | ✅ (Menu #6, baca) | ❌ (`403`) |
| `/notifikasi` | Notifikasi Tagihan (Tgl 10) | ✅ (Menu #7) | ❌ (`403`) | ❌ (`403`) |
| `/laporan` | Laporan Keuangan & RAT (+ Kuitansi) | ✅ (Menu #8) | ✅ (Menu #7) | ❌ (`403`) |
| `/audit-trail` | Audit Trail Log (*Append-Only*) | ❌ (`403`) | ✅ (Menu #8) | ❌ (`403`) |
| `/beranda` | Beranda Anggota | ❌ (`403`) | ❌ (`403`) | ✅ (Menu #1) |
| `/simpanan-saya` | Simpanan Saya (5 Kartu Skema & Mutasi Pribadi) | ❌ (`403`) | ❌ (`403`) | ✅ (Menu #2) |
| `/pembiayaan-saya` | Pembiayaan Saya | ❌ (`403`) | ❌ (`403`) | ✅ (Menu #3) |
| `/pembiayaan/ajukan` | Wizard Ajukan Pembiayaan (3 Langkah) | ❌ (`403`) | ❌ (`403`) | ✅ (Menu #4) |
| `/pengunduran-diri` | Ajukan Pengunduran Diri | ❌ (`403`) | ❌ (`403`) | ✅ (Menu #5) |
| `/pembiayaan/:pembiayaanId` | Detail Pembiayaan, Verifikasi L1, Realisasi, Jadwal | ✅ | ✅ (baca) | ✅ (hanya milik sendiri; milik orang lain `403`) |
| `/403` & `*` | Halaman `403 Akses Ditolak` & `404 Halaman Tidak Ditemukan` | ✅ | ✅ | ✅ |

---

## 3. Skenario Pengujian Manual Rinci per Modul (`PM-01` s.d. `PM-30`)

> **Petunjuk:** Jalankan skenario secara berurutan. Centang kolom **Status** saat Anda menguji. Jika ada skenario gagal, catat rinciannya pada **Bagian 6**.

### 3.1 Autentikasi, Sesi JWT Cookie & RBAC (`PM-01` s.d. `PM-05`)

| ID | Fokus Uji | Peran & Prasyarat | Langkah Pengujian | Hasil Diharapkan (Positif & Negatif) | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **PM-01** | Validasi Login Gagal | Publik (belum login), pada `/login` | 1. Klik **Masuk** dengan kolom kosong.<br>2. Isi username `bendahara01` dan password salah.<br>3. Klik tombol tampil/sembunyikan kata sandi (ikon mata) dan buka tautan/dialog bantuan lupa kata sandi. | 1. Validasi form Bahasa Indonesia tampil pada field.<br>2. Server menolak (`401`), banner galat (`role="alert"`) tampil dalam Bahasa Indonesia; tombol sempat menampilkan spinner *"Masuk…"* dan `disabled`.<br>3. Kata sandi dapat diintip/disembunyikan dan dialog bantuan tampil. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-02** | Login 3 Peran, Login No. Anggota & Penyimpanan Token | Publik, server aktif | 1. Login `bendahara01` → amati pengalihan rute & menu.<br>2. Buka **Chrome DevTools → Application → Storage** (`Local Storage`, `Session Storage`) dan **Cookies** (`http://localhost:5173` atau `127.0.0.1:8000`).<br>3. Keluar, lalu login `ketua01`.<br>4. Keluar, lalu login memakai nomor anggota `KKP-2026-001` (`anggota01`). | 1. `bendahara01` & `ketua01` diarahkan ke `/dashboard` (8 menu masing-masing); `anggota01` diarahkan ke `/beranda` (5 menu) dan dapat login memakai `no_anggota` maupun `username`.<br>2. **Kritis:** `localStorage` & `sessionStorage` **kosong dari token JWT**. Cookie `kkpris_refresh` tercatat dengan flag **`HttpOnly` = ✓** dan **`SameSite` = `Strict`** pada path `/api/v1/auth/`. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-03** | Persistensi Sesi (`F5`), Single-Origin & Logout | Sudah login (`anggota01`) | 1. Pada `/beranda`, tekan `F5` (muat ulang penuh).<br>2. Klik tombol **Keluar** di Topbar/Sidebar.<br>3. Tekan tombol **Back** browser.<br>4. Ulangi langkah 1 pada mode produksi `http://127.0.0.1:8000`. | 1. Sesi pulih otomatis melalui `/api/v1/auth/refresh/` → `/me/` tanpa diminta login ulang.<br>2. Setelah **Keluar**, pengguna diarahkan ke `/login` dan cookie refresh dihapus.<br>3. Menekan Back tidak menampilkan data terproteksi (tetap di `/login`). | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-04** | Proteksi Rute Lintas Peran (RBAC) & `404` | Uji bergantian per peran | 1. Login `anggota01`, ketik langsung di URL: `/dashboard`, `/anggota`, `/simpanan`, `/persetujuan-kas`, `/audit-trail`.<br>2. Login `bendahara01`, akses `/persetujuan-kas`, `/audit-trail`, `/beranda`.<br>3. Login `ketua01`, akses `/angsuran`, `/notifikasi`, `/beranda`.<br>4. Akses URL acak `/halaman-tidak-ada`. | 1–3. Seluruh rute terlarang menampilkan halaman **403 Akses Ditolak** tanpa memanggil data sensitif.<br>4. URL tidak dikenal menampilkan halaman **404 Tidak Ditemukan** dengan tautan kembali ke beranda peran. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-05** | Rate Limit Login (`429`) & 4 Keadaan UI | Publik / `bendahara01` | 1. Pada `/login`, kirim password salah **> 10 kali dalam 1 menit**.<br>2. (Setelah cooldown 1 menit) login `bendahara01`, buka `/anggota`, matikan sementara server Django (`Ctrl+C`), lalu klik filter/muat ulang data di halaman, kemudian nyalakan kembali Django dan klik **"Coba lagi"**. | 1. Setelah batas `10/min` tercapai, server mengembalikan `429` dengan pesan pembatasan percobaan login Bahasa Indonesia.<br>2. Saat server mati, muncul **ErrorState** dengan tombol **"Coba lagi"**; saat server dinyalakan kembali dan tombol diklik, data tampil normal (keadaan memuat → berhasil). | `[ ] Lulus`<br>`[ ] Gagal` |

---

### 3.2 Dashboard Pengurus & Beranda Anggota (`PM-06` s.d. `PM-07`)

| ID | Fokus Uji | Peran & Prasyarat | Langkah Pengujian | Hasil Diharapkan (Positif & Negatif) | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **PM-06** | Dashboard Pengurus | `bendahara01` & `ketua01` | 1. Login `bendahara01` dan amati `/dashboard`.<br>2. Periksa kartu ringkasan KPI, daftar pengajuan/antrean terbaru, dan format angka rupiah.<br>3. Login `ketua01` dan bandingkan menu sidebar. | 1. Seluruh kartu statistik, panel antrean/aktivitas tampil tanpa error.<br>2. Seluruh nominal berformat `Rp ...` rata kanan/rapi (`tabular-nums`).<br>3. Menu `Persetujuan Kas` & `Audit Trail Log` hanya muncul pada `ketua01`; `Angsuran` & `Notifikasi Tagihan` hanya pada `bendahara01`. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-07** | Beranda Anggota | `anggota01` | 1. Login `anggota01` pada `/beranda`.<br>2. Periksa ringkasan total simpanan, status pembiayaan aktif (`PMB-2026-001`), dan tautan cepat ke Simpanan/Pembiayaan. | 1. Hanya data milik `KKP-2026-001` yang tampil.<br>2. Tidak ada data ringkasan koperasi global atau data anggota lain yang bocor. | `[ ] Lulus`<br>`[ ] Gagal` |

---

### 3.3 Manajemen Anggota & Kliring Pengunduran Diri (`PM-08` s.d. `PM-12`)

| ID | Fokus Uji | Peran & Prasyarat | Langkah Pengujian | Hasil Diharapkan (Positif & Negatif) | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **PM-08** | Tambah Anggota Baru & Validasi Input | `bendahara01` (juga cek read-only `ketua01`) | 1. Buka `/anggota` → klik **+ Anggota Baru**.<br>2. **Uji negatif:** isi NIK kurang dari 16 digit (mis. `12345`) atau pakai NIK yang sudah ada (`0000000000000001`), lalu klik Simpan.<br>3. **Uji positif:** isi data valid (NIK 16 digit baru mis. `9900000000000099`, nama `"Anggota Uji Manual"`, status kepegawaian `PNS`, pilih skema setoran awal Simpanan Pokok & Khusus), klik **Simpan**.<br>4. Cek `/anggota` dengan akun `ketua01`. | 1. Dialog form terbuka.<br>2. Input tidak valid ditolak dengan pesan galat per field Bahasa Indonesia; NIK duplikat ditolak server (`400`).<br>3. Anggota baru muncul dengan nomor otomatis (`KKP-2026-NNN`), dan setoran awal SPK/SKH tercatat di `/simpanan`.<br>4. `ketua01` hanya dapat melihat daftar/detail tanpa tombol tambah/ubah/nonaktifkan. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-09** | Pencarian, Filter, Detail & Edit Profil Anggota | `bendahara01` | 1. Pada `/anggota`, uji kolom pencarian (nama/no anggota), filter status (`AKTIF`/`PROSES_RESIGN`/`NON_AKTIF_KELUAR`), dan filter jenis simpanan.<br>2. Klik **Detail** pada anggota uji baru.<br>3. Klik **Ubah**, ganti nomor HP/status kepegawaian, lalu simpan. | 1. Tabel diperbarui akurat; jika kata kunci tidak cocok, tampil **EmptyState** (bukan crash).<br>2. Profil detail & ringkasan saldo tampil.<br>3. Perubahan tersimpan dan terlihat setelah muat ulang halaman. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-10** | Nonaktifkan Anggota & Blokir Login | `bendahara01` (pada anggota uji dari `PM-08`) | 1. Pada `/anggota`, klik **Nonaktifkan** pada `"Anggota Uji Manual"` → batal dulu di dialog konfirmasi, lalu ulangi dan klik **Konfirmasi**.<br>2. Coba login menggunakan username/no. anggota `"Anggota Uji Manual"`. | 1. Membatalkan dialog tidak mengubah status; setelah konfirmasi, status berubah menjadi nonaktif.<br>2. Akun nonaktif ditolak login (`401`/`403` pesan akun nonaktif). | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-11** | Ajukan Pengunduran Diri & Unggah Berkas | `anggota02` (buat pembiayaan/simpanan tetap; gunakan akun baru atau `anggota02` jika siap diubah ke proses resign) | 1. Login sebagai anggota aktif (disarankan buat akun uji aktif kedua bila tidak ingin mengubah status `anggota02`).<br>2. Buka `/pengunduran-diri` → periksa kotak **Estimasi Kliring** (Total Simpanan − Sisa Kewajiban).<br>3. **Uji negatif:** unggah file `.txt`/`.exe` atau file PDF > 5 MB.<br>4. **Uji positif:** pilih alasan, isi keterangan, unggah berkas PDF/JPG valid ≤ 5 MB (amati `ProgressBar`), kirim permohonan.<br>5. Coba kirim pengajuan kedua saat status masih `MENUNGGU`. | 1–2. Estimasi kliring tampil otomatis.<br>3. File tidak sesuai format atau > 5 MB ditolak dengan pesan jelas.<br>4. Status permohonan tampil `MENUNGGU` dan riwayat pengajuan muncul.<br>5. Pengajuan ganda saat masih ada permohonan `MENUNGGU` ditolak. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-12** | Verifikasi Kliring Resign | `bendahara01` (gunakan data demo `anggota03` / `KKP-2026-003`) | 1. Buka `/anggota/verifikasi-resign`.<br>2. Pilih pengajuan milik `Anggota Dummy Tiga` (`KKP-2026-003`).<br>3. Periksa panel **Perhitungan Kliring** (`Total Simpanan` Rp8.750.000, `Sisa Kewajiban`, `Selisih Akhir`).<br>4. Klik **Hitung Ulang**, coba unduh berkas surat (`media/resign/...` atau surat uji dari `PM-11`).<br>5. Klik **Verifikasi** dan konfirmasi pada `ConfirmDialog`.<br>6. Cek login dengan `anggota03`. | 1–4. Rincian kliring eksak dari server; aksi hitung ulang memperbarui kalkulasi.<br>5. Setelah verifikasi, status pengajuan selesai dan status `anggota03` terkunci **`NON_AKTIF_KELUAR`**; tombol verifikasi ulang tidak lagi memproses ganda.<br>6. `anggota03` tidak dapat login lagi. *(Catatan: berkas dummy seed `media/resign/surat_pensiun_anggota03.pdf` bila belum ada file fisik di disk dapat mengembalikan 404; uji unduh fisik menggunakan berkas hasil unggah nyata pada `PM-11`.)* | `[ ] Lulus`<br>`[ ] Gagal` |

---

### 3.4 Multi-Simpanan & Portal Simpanan Saya (`PM-13` s.d. `PM-16`)

| ID | Fokus Uji | Peran & Prasyarat | Langkah Pengujian | Hasil Diharapkan (Positif & Negatif) | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **PM-13** | Setor Simpanan Sukarela (`SHR`/`SBR`) | `bendahara01` | 1. Buka `/simpanan` → klik **+ Transaksi Baru**.<br>2. Pilih anggota `KKP-2026-001` (`anggota01`), amati **Pratinjau Saldo Anggota**.<br>3. Pilih jenis **Simpanan Hari Raya (`SHR`)**, transaksi **Setor (`SETOR`)**, metode **Tunai**.<br>4. Ketik nominal `250000` di `CurrencyInput`, isi keterangan, klik **Simpan**. | 1–2. Saldo saat ini kelima skema tampil akurat.<br>3–4. Format rupiah tampil rapi tanpa loncatan karakter; mutasi baru dengan nomor `KUI-SHR-...` tampil di tabel teratas dan saldo akhir bertambah Rp250.000,00. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-14** | Tarik Simpanan, Aturan `BR-08` & Anti-Dobel | `bendahara01` | 1. **Uji negatif `BR-08` (Simpanan Terkunci):** buka **+ Transaksi Baru**, pilih `KKP-2026-001`, jenis **`SPK`** / **`SWJ`** / **`SKH`**, transaksi **Tarik (`TARIK`)**, isi nominal `50000`, coba kirim.<br>2. **Uji negatif saldo kurang:** pilih **`SHR`**, transaksi **Tarik**, isi nominal lebih besar dari saldo `SHR` (mis. `99000000`), coba kirim.<br>3. **Uji positif:** pilih **`SHR`**, **Tarik** `Rp100.000`, konfirmasi pada `ConfirmDialog`. | 1. Penarikan `SPK`, `SWJ`, `SKH` dicegah UI dan/atau ditolak keras oleh server (`BR-08`: simpanan wajib/pokok/khusus terkunci).<br>2. Penarikan melebihi saldo ditolak server (`400`).<br>3. Penarikan sukarela berhasil setelah konfirmasi, tombol *disabled* saat proses (`idempotency_key` mencegah kirim ganda), dan saldo berkurang tepat Rp100.000,00. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-15** | Filter Mutasi & Ekspor Excel Simpanan | `bendahara01` & `ketua01` | 1. Uji filter pencarian anggota, jenis simpanan, dan jenis transaksi (`SETOR`/`TARIK`), serta paginasi.<br>2. Klik **Ekspor Excel (`.xlsx`)**.<br>3. Buka berkas `.xlsx` di Excel/LibreOffice Calc. | 1. Daftar mutasi tersaring sesuai kriteria.<br>2. File `.xlsx` terunduh via `fetch` + Bearer token.<br>3. Kolom nominal di Excel bertipe angka presisi 2 desimal (`#,##0.00`) tanpa pembulatan float aneh. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-16** | Portal Mandiri `Simpanan Saya` | `anggota01` | 1. Login `anggota01` → buka `/simpanan-saya`.<br>2. Periksa 5 kartu saldo (`SPK`, `SKH`, `SWJ`, `SHR`, `SBR`), ringkasan total terkunci vs dapat ditarik, dan tabel mutasi pribadi. | 1–2. Kelima kartu saldo, status terkunci/sukarela, dan mutasi mencerminkan transaksi terbaru `PM-13` & `PM-14` hanya untuk `KKP-2026-001`. | `[ ] Lulus`<br>`[ ] Gagal` |

---

### 3.5 Pembiayaan Syariah, Agunan, Persetujuan Kas & Realisasi (`PM-17` s.d. `PM-22`)

| ID | Fokus Uji | Peran & Prasyarat | Langkah Pengujian | Hasil Diharapkan (Positif & Negatif) | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **PM-17** | Wizard Langkah 1–2: Pilih Akad & Simulasi Server | `anggota01`, buka `/pembiayaan/ajukan` | 1. **Langkah 1 (Pilih Akad):** periksa 3 kartu akad (`Murabahah`, `Ijarah`, `Hawalah`) beserta catatan **`PND-02`** pada Hawalah; pilih salah satu akad.<br>2. **Langkah 2 (Nominal & Tenor):** amati banner **`PND-01`** (*Margin sementara*). Uji tenor `73` (melebihi 72) atau pokok `0`.<br>3. Isi pokok `15.000.000`, tenor `12` bulan, lihat kotak **Pratinjau Angsuran**. | 1. Akad terpilih tersorot jelas.<br>2. Tenor > 72 atau pokok ≤ 0 ditolak validasi.<br>3. Pratinjau angsuran dihitung 100% oleh server (`POST /pembiayaan/simulasi/`), menampilkan angsuran per bulan, total margin, total kewajiban, dan catatan pembulatan angsuran terakhir (`PND-06`). | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-18** | Wizard Langkah 3: Agunan > Rp70 Jt & Batas Tgl 1–20 | `anggota01`, lanjutan `PM-17` | 1. Uji dengan pokok tepat **`70.000.000`** pada Langkah 2 → lanjut Langkah 3: pastikan unggah agunan **opsional**.<br>2. Kembali ke Langkah 2, ubah pokok menjadi **`70.000.001`** (atau `75.000.000`) → lanjut Langkah 3.<br>3. Coba kirim tanpa agunan.<br>4. Isi jenis agunan (`BPKB_MOTOR`/`BPKB_MOBIL`/`SERTIFIKAT_TANAH_RUMAH`/`LAINNYA`), no. registrasi, nilai taksiran, unggah berkas PDF/JPG ≤ 5 MB (amati `ProgressBar`), lalu klik **Ajukan Pembiayaan**. | 1–2. Pokok > Rp70.000.000 otomatis memunculkan kewajiban agunan (`PND-05`).<br>3. Kirim tanpa data/berkas agunan saat pokok > Rp70 juta ditolak.<br>4. **Jika diuji tanggal 1–20:** pengajuan sukses, tampil nomor pengajuan & antrean. **Jika diuji tanggal 21–31:** server menolak pengajuan di luar periode tgl 1–20 dengan pesan jelas (jalur sukses diverifikasi lewat test suite `test_api_pembiayaan`). | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-19** | Daftar Pembiayaan, Pembiayaan Saya & Isolasi Detail | `bendahara01`, `ketua01`, `anggota01` | 1. Login `bendahara01` → buka `/pembiayaan`, uji filter pencarian/akad/status dan klik **Ekspor Excel**.<br>2. Login `anggota01` → buka `/pembiayaan-saya` (hanya tampil `PMB-2026-001` miliknya).<br>3. Saat login `anggota01`, buka URL `/pembiayaan/2` atau `/pembiayaan/3` (milik `anggota02`). | 1. Daftar 4 kartu statistik, progress bar cicilan, filter, dan ekspor `.xlsx` berfungsi.<br>2. `anggota01` hanya melihat pembiayaan miliknya.<br>3. Akses detail pembiayaan milik anggota lain ditolak `403`. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-20** | Verifikasi Administrasi Level 1 (Bendahara) | `bendahara01`, ada pengajuan berstatus `DIAJUKAN` | 1. Buka `/pembiayaan` → klik detail pengajuan berstatus `DIAJUKAN`.<br>2. Tinjau **Ringkasan Akad**, **Status Persetujuan** (stepper vertikal), dan berkas agunan (jika ada).<br>3. Klik tombol **Verifikasi Administrasi**, isi catatan, konfirmasi. | 1–3. Status naik ke **`MENUNGGU_PERSETUJUAN_KETUA`**, stepper berpindah, dan pengajuan masuk ke antrean Persetujuan Kas Ketua. Verifikasi ulang oleh Bendahara ditolak. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-21** | Persetujuan Kas Ketua (*Two-Man Rule*) | `ketua01` (gunakan data demo `PMB-2026-002`) | 1. Login `ketua01` → buka `/persetujuan-kas`.<br>2. Periksa 3 kartu statistik dan antrean `PMB-2026-002` (Ijarah Rp18.000.000).<br>3. Klik tombol proses → amati modal **Konfirmasi Persetujuan** (stepper horizontal `Bendahara` — `Ketua`).<br>4. Pilih **Setujui**, isi catatan, klik **Konfirmasi**.<br>5. Coba setujui kembali kontrak yang sama. | 1–4. Status berubah menjadi **`DISETUJUI_KETUA`**, tersimpan catatan & `AuditTrailLog`.<br>5. Aksi ganda ditolak di dalam kunci baris server. *(Ingat dari `PM-04`: `bendahara01` dilarang masuk `/persetujuan-kas`.)* | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-22** | Realisasi Pencairan *Off-System* & Generate Jadwal | `bendahara01` (uji pada `PMB-2026-003` yang berstatus `DISETUJUI_KETUA`) | 1. **Uji negatif *Two-Man Rule*:** buka detail kontrak yang statusnya masih `DIAJUKAN` (jika ada) dan pastikan aksi realisasi tidak tersedia / ditolak server.<br>2. Buka detail **`PMB-2026-003`** (Rp75.000.000 + agunan `BPKB_MOBIL` `BPKB-DUMMY-0002`).<br>3. Klik **Catat Realisasi Pencairan**, isi tanggal realisasi, metode (`TRANSFER_BANK`/`TUNAI`), nomor referensi bank, unggah berkas bukti (PDF/JPG/PNG ≤ 5 MB), dan simpan.<br>4. Periksa tabel **Jadwal Angsuran** yang terbentuk (30 baris) dan jumlah angsuran terakhir vs angsuran 1–29, lalu uji tombol unduh bukti realisasi. | 1. Kontrak tanpa persetujuan Ketua tidak bisa dicairkan (*Two-Man Rule*).<br>2–3. Status berubah menjadi **`AKTIF`**, kotak info realisasi muncul, dan berkas bukti dapat diunduh.<br>4. Terbentuk tepat 30 baris jadwal angsuran dengan tanggal jatuh tempo tiap tanggal 24 bulan berikutnya (`PND-07`), dan angsuran ke-30 menyerap selisih pembulatan (`PND-06`) sehingga total jadwal sama persis dengan total kewajiban. | `[ ] Lulus`<br>`[ ] Gagal` |

---

### 3.6 Angsuran, Rekap Potong Gaji (Tgl 24) & Notifikasi Tagihan (Tgl 10) (`PM-23` s.d. `PM-26`)

| ID | Fokus Uji | Peran & Prasyarat | Langkah Pengujian | Hasil Diharapkan (Positif & Negatif) | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **PM-23** | Kelola & Catat Pembayaran Angsuran | `bendahara01`, pada `/angsuran` | 1. Pilih filter anggota `anggota01` / kontrak `PMB-2026-001`.<br>2. Periksa 3 kartu statistik (`Total Pembiayaan`, `Terbayar`, `Sisa`) dan daftar 12 jadwal (1–4 `LUNAS`, 5–12 `BELUM_LUNAS`).<br>3. Klik **Catat Pembayaran** pada angsuran ke-5.<br>4. Amati catatan **`PND-08`** (*potongan margin*), pilih metode bayar, lalu konfirmasi di `ConfirmDialog`.<br>5. Coba catat pembayaran ulang pada jadwal yang sudah `LUNAS`. | 1–4. Status jadwal ke-5 berubah menjadi **`LUNAS`**, statistik terbayar bertambah, nomor kuitansi baru tampil, dan dialog **Bukti Pembayaran** dapat dibuka.<br>5. Pembayaran ganda pada jadwal yang sudah `LUNAS` ditolak oleh kunci baris server. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-24** | Rekap Potong Gaji (Tgl 24) & Edit Belanja Toko | `bendahara01` & `ketua01`, pada `/rekap-gaji` | 1. Buka `/rekap-gaji`, pilih periode `2026-11` (`RKP-202611`) — atau klik **Generate Rekap** untuk periode bulan baru.<br>2. Klik ubah **Belanja Toko** pada salah satu baris anggota, masukkan nominal baru (mis. `125000`), simpan.<br>3. Login `ketua01` dan buka `/rekap-gaji`. | 1–2. Subtotal potongan anggota (`Simpanan Wajib Rp150.000 + Angsuran + Belanja Toko`) dan baris **Total** di bawah tabel langsung terhitung ulang di server.<br>3. `ketua01` dapat melihat dan mengunduh rekap, namun tidak dapat mengubah belanja toko atau mengonfirmasi lunas. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-25** | Ekspor Rekap (Excel/PDF) & Konfirmasi Lunas Kolektif | `bendahara01`, pada `/rekap-gaji` | 1. Unduh **Ekspor Excel (`.xlsx`)** dan **Ekspor PDF (`.pdf`)** pada rekap `DRAFT`.<br>2. Bandingkan angka pada kedua file dengan layar.<br>3. Klik **Konfirmasi Lunas Kolektif** → konfirmasi pada `ConfirmDialog`.<br>4. Cek efeknya di `/simpanan` (SWJ Rp150.000 masuk) & `/angsuran`. | 1–2. File `.xlsx` dan `.pdf` terunduh rapi dengan angka sama persis.<br>3–4. Status rekap berubah ke `LUNAS`, Simpanan Wajib & angsuran anggota yang ada di rekap otomatis tercatat lunas, dan tombol konfirmasi lunas tidak bisa dijalankan dua kali. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-26** | Notifikasi Tagihan (Tgl 10) | `bendahara01`, pada `/notifikasi` | 1. Periksa banner/penanda **`PND-10`** (*log internal tanpa gateway eksternal*).<br>2. Pada panel **Daftar Penerima**, uji checkbox individual (amati checkbox **"Pilih Semua"** berubah status `indeterminate` / centang sebagian), lalu klik **"Pilih Semua"**.<br>3. Pada panel **Pengaturan Pesan**, pilih kanal (`WHATSAPP` atau `EMAIL`), periksa **Pratinjau Pesan**, klik **Kirim Notifikasi** dan konfirmasi. | 1–2. Checkbox pilih semua / sebagian bekerja normal dan mudah diklik.<br>3. Pengiriman berhasil, toast sukses tampil, dan log pengiriman baru langsung muncul di panel/tabel **Riwayat Notifikasi**. | `[ ] Lulus`<br>`[ ] Gagal` |

---

### 3.7 Kuitansi Digital PDF, Laporan Keuangan RAT & Audit Trail Log (`PM-27` s.d. `PM-30`)

| ID | Fokus Uji | Peran & Prasyarat | Langkah Pengujian | Hasil Diharapkan (Positif & Negatif) | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **PM-27** | Cetak & Unduh Kuitansi Digital PDF + Privasi | `bendahara01`, `ketua01`, `anggota01` | 1. Dari `/simpanan` (atau `/simpanan-saya`), klik detail/cetak pada `KUI-DEMO-001`, lalu klik **Unduh PDF**.<br>2. Dari `/angsuran`, buka bukti bayar `KUI-ANG-2026-001`, lalu klik **Unduh PDF**.<br>3. Buka kedua file PDF hasil unduhan.<br>4. **Uji negatif privasi:** dengan sesi `anggota01`, panggil endpoint PDF milik `anggota02` (`GET /api/v1/kuitansi/KUI-DEMO-201/pdf/` lewat browser/DevTools/Postman). | 1–3. File `Kuitansi_*.pdf` terunduh bersih, rapi, tanpa tombol *Cetak/Unduh* dan tanpa emoji di dalam PDF; nominal uang berformat rupiah benar.<br>4. Akses kuitansi milik anggota lain ditolak server dengan status **`403`**. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-28** | Laporan Keuangan & RAT (3 Tab & Periode) | `bendahara01` & `ketua01`, pada `/laporan` | 1. Buka `/laporan` → uji perpindahan 3 tab: **Simpanan**, **Pembiayaan**, **Kas Masuk/Keluar**.<br>2. Uji filter periode **Tahunan** dan triwulan (**TW1**–**TW4**) serta tahun **2026**.<br>3. Periksa 3 kartu ringkasan (`Total Debit`, `Total Kredit`, `Saldo`), grafik arus kas triwulanan, ikhtisar **Neraca & Alokasi SHU RAT** (cari label **Format sementara (`PND-09`)**), dan tabel jurnal 5 kolom. | 1–3. Ketiga tab dan filter periode memuat data akurat, penanda `PND-09` terlihat jelas pada bagian SHU/Neraca, dan angka di tabel rata kanan (`tabular-nums`). | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-29** | Ekspor Laporan Keuangan (Excel & PDF) | `bendahara01` / `ketua01`, pada `/laporan` | 1. Pilih tab `Kas Masuk/Keluar` dan periode `TAHUNAN`, klik **Ekspor Excel (`.xlsx`)** dan **Ekspor PDF (`.pdf`)**.<br>2. Buka file Excel dan periksa sheet 1 (jurnal) dan sheet 2 (`Neraca & SHU`).<br>3. Buka file PDF dan cocokkan angka dengan layar. | 1–3. Kedua file terunduh tanpa error, sheet `Neraca & SHU` di Excel berisi angka numerik murni (tanpa galat float), dan PDF menampilkan isi serta label `PND-09` secara rapi. | `[ ] Lulus`<br>`[ ] Gagal` |
| **PM-30** | Audit Trail Log (*Append-Only*, Khusus Ketua) | `ketua01` (uji tolak `bendahara01`) | 1. Pastikan `bendahara01` ditolak `403` saat membuka `/audit-trail`.<br>2. Login `ketua01` → buka `/audit-trail`.<br>3. Uji filter: kata kunci pencarian, pengguna, jenis aksi, peran, dan rentang tanggal, serta paginasi.<br>4. Periksa apakah aksi pengujian manual sebelumnya (login, mutasi simpanan, persetujuan kas, realisasi, rekap) tercatat. | 1. Bendahara & Anggota ditolak `403`.<br>2–4. Seluruh filter & paginasi bekerja akurat; log menampilkan jejak lengkap beserta IP klien dan tidak menyediakan tombol edit/hapus (*append-only*). | `[ ] Lulus`<br>`[ ] Gagal` |

---

## 4. Checklist Pengujian Responsif (375 / 768 / 1280 px), Aksesibilitas & Design System

Acuan standar: [`docs/design-system.md`](./design-system.md) dan `AGENTS.md` Bagian 7.

### Cara Menguji di Chrome / Edge DevTools
1. Buka aplikasi di Chrome/Edge → tekan **`F12`** → tekan **`Ctrl+Shift+M`** (*Toggle Device Toolbar*).
2. Atur lebar viewport berturut-turut ke **`375 px` (Mobile)**, **`768 px` (Tablet)**, dan **`1280 px` (Desktop)** pada halaman utama tiap modul (`/login`, `/dashboard`, `/beranda`, `/anggota`, `/simpanan`, `/pembiayaan/ajukan`, `/pembiayaan`, `/persetujuan-kas`, `/angsuran`, `/rekap-gaji`, `/notifikasi`, `/laporan`, `/audit-trail`).
3. Untuk menguji pengurangan gerak (*reduced motion*): di DevTools tekan `Ctrl+Shift+P` → ketik `Show Rendering` → atur **`Emulate CSS media feature prefers-reduced-motion: reduce`**.

### Daftar Periksa Visual, Responsif & Aksesibilitas

| Aspek | Kriteria Lulus | 375 px | 768 px | 1280 px |
| :--- | :--- | :---: | :---: | :---: |
| **Tanpa Gulir Horizontal** | Halaman tidak memiliki scrollbar horizontal di `document.documentElement`; tidak ada teks atau kartu yang terpotong | `[ ]` | `[ ]` | `[ ]` |
| **Navigasi Sidebar / Drawer** | Pada `375` & `768 px`, sidebar tersembunyi di balik tombol menu Topbar dan terbuka sebagai drawer `<dialog>`; pada `1280 px` (`lg+`), sidebar tampil permanen | `[ ]` | `[ ]` | `[ ]` |
| **Tabel Responsif & Angka** | Pada lebar sempit (`375 px`), tabel berubah menjadi kartu bertumpuk berlabel atau gulir terisolasi dalam kontainer; nominal rupiah rata kanan (`tabular-nums`) | `[ ]` | `[ ]` | `[ ]` |
| **Formulir & Target Sentuh** | Formulir 1 kolom di mobile, 2 kolom di `md+`; tinggi tombol/input ≥ 44 px; font input ≥ 16 px; dialog konfirmasi nyaman dijangkau di layar kecil | `[ ]` | `[ ]` | `[ ]` |
| **Navigasi Keyboard Penuh** | Tekan `Tab` dari awal halaman: muncul tautan *"Lompat ke konten utama"*; seluruh tombol, tautan, tab, checkbox, dan modal `<dialog>` fokus jelas (*focus ring*) & dapat ditutup dengan `Esc` | `[ ]` | `[ ]` | `[ ]` |
| **Palet 60-30-10 & Status** | Latar krem `#F6F2EA`, putih `#FFFFFF`, hijau tua `#14452F`, aksen emas `#D99A1E` berteks gelap (hemat ~10%), tanpa gradien ungu/biru atau kaca buram; setiap badge status punya **ikon SVG + teks** (nol emoji) | `[ ]` | `[ ]` | `[ ]` |
| **Animasi Loading & Reduced Motion** | `TopProgress`, `Skeleton`, `Spinner`, `ProgressBar` tampil halus; saat `prefers-reduced-motion: reduce` aktif, shimmer diam dan spinner menampilkan teks `"Memuat…"` | `[ ]` | `[ ]` | `[ ]` |
| **Console Browser Bersih** | Tidak ada uncaught error atau warning React merah di tab **Console** DevTools selama seluruh alur uji | `[ ]` | `[ ]` | `[ ]` |

---

## 5. Pengujian REST API via Swagger UI & Postman

### 5.1 Pengujian Cepat melalui Swagger UI

1. Pastikan `API_DOCS_ENABLED=True` pada `backend/.env` dan server Django berjalan di `http://127.0.0.1:8000`.
2. Buka **`http://127.0.0.1:8000/api/docs/`**.
3. Uji `POST /api/v1/auth/login/` dengan JSON `{"identifier": "ketua01", "password": "<SEED_PASSWORD>"}` → salin nilai `access` token.
4. Klik tombol **Authorize** di kanan atas Swagger UI → masukkan `<access_token>` → coba panggil `GET /api/v1/auth/me/` dan `GET /api/v1/dashboard/ringkasan/`.
5. Pastikan saat `API_DOCS_ENABLED=False` (mode produksi), `/api/docs/` dan `/api/schema/` mengembalikan `404`.

### 5.2 Pengujian Lengkap melalui Koleksi Postman

Ikuti panduan awal di [`docs/postman/README.md`](./postman/README.md):
1. Impor `docs/postman/SI-KKPRIS.postman_collection.json` (7 modul, 63 operasi) dan `docs/postman/SI-KKPRIS.local.postman_environment.json`.
2. Aktifkan environment **`SI-KKPRIS Local (Dummy)`** dan isi **`seed_password`** sesuai `backend/.env`.
3. Jalankan 7 verifikasi kontrak API berikut:

| No | Skenario Uji API | Cara Uji di Postman | Hasil Diharapkan | Status |
| :---: | :--- | :--- | :--- | :---: |
| **API-01** | Login & Cookie Refresh | Jalankan `Autentikasi → Login` dengan `bendahara01`. | `200 OK`, body berisi `access` & profil `pengguna`; tab Cookies menyimpan `kkpris_refresh` (`HttpOnly`, `SameSite=Strict`). | `[ ]` |
| **API-02** | Rotasi & Blacklist Refresh Token | Jalankan `Autentikasi → Refresh Token` (simpan cookie lama sebelum refresh jika perlu), lalu coba pakai lagi cookie lama yang sama. | Pemanggilan pertama `200 OK` dan menerbitkan cookie baru; pemanggilan ulang memakai refresh token lama ditolak **`401`**. | `[ ]` |
| **API-03** | Penolakan Tanpa Token (`401`) | Kosongkan `access_token` (atau hapus header `Authorization`) pada `GET /api/v1/anggota/`. | Status **`401 Unauthorized`** dengan format JSON seragam `{"kode": "...", "pesan": "...", "detail": ...}`. | `[ ]` |
| **API-04** | Pembatasan Peran (`403`) | Ubah `username_aktif` menjadi `anggota01`, login ulang, lalu panggil `GET /api/v1/simpanan/` atau `GET /api/v1/audit-trail/`. | Status **`403 Forbidden`** dengan kode `AKSES_DITOLAK`. | `[ ]` |
| **API-05** | Presisi Moneter: Uang Selalu String & Tolak `float` | Pada `POST /api/v1/simpanan/` (sebagai `bendahara01`), kirim body dengan `"nominal": 150000.5` (angka JSON bukan string), lalu ulangi dengan `"nominal": "150000.00"`. | Angka JSON float ditolak **`400 Bad Request`**; string desimal diterima `201 Created` dan seluruh nominal respons berbentuk string (`"150000.00"`). | `[ ]` |
| **API-06** | Paginasi Standar (20 Data/Halaman) | Panggil `GET /api/v1/simpanan/?page=1` atau `GET /api/v1/audit-trail/?page=1`. | Respons memuat struktur paginasi (`count`, `next`, `previous`, `results`) dengan maksimal 20 item per halaman. | `[ ]` |
| **API-07** | Unduhan Biner `FileResponse` (PDF & Excel) | Panggil `GET /api/v1/kuitansi/KUI-DEMO-001/pdf/` dan `GET /api/v1/laporan-keuangan/ekspor/?format_file=xlsx` memakai tombol *Send and Download*. | Status `200 OK`, header `Content-Type` sesuai (`application/pdf` / `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`), file valid dibuka. | `[ ]` |

---

## 6. Rekap Hasil Uji & Format Laporan Temuan Bug

### 6.1 Tabel Rekap Pelaksanaan Uji Manual

- **Penguji:** `_________________________` · **Tanggal:** `____ / ____ / 2026`
- **Mode Uji:** `[ ] Dev (Vite :5173 → Django :8000)` · `[ ] Produksi Satu Origin (:8000)`

| Kelompok Skenario | Jumlah Uji | Lulus | Gagal | Catatan |
| :--- | :---: | :---: | :---: | :--- |
| 3.1 Autentikasi, JWT Cookie & RBAC (`PM-01`–`PM-05`) | 5 | | | |
| 3.2 Dashboard & Beranda Anggota (`PM-06`–`PM-07`) | 2 | | | |
| 3.3 Anggota & Kliring Resign (`PM-08`–`PM-12`) | 5 | | | |
| 3.4 Multi-Simpanan & Simpanan Saya (`PM-13`–`PM-16`) | 4 | | | |
| 3.5 Pembiayaan, Agunan, Persetujuan & Realisasi (`PM-17`–`PM-22`) | 6 | | | |
| 3.6 Angsuran, Rekap Gaji & Notifikasi (`PM-23`–`PM-26`) | 4 | | | |
| 3.7 Kuitansi PDF, Laporan RAT & Audit Trail (`PM-27`–`PM-30`) | 4 | | | |
| 4. Responsif 375/768/1280 px & Aksesibilitas | 8 kriteria | | | |
| 5. Pengujian Kontrak API (Swagger & Postman) | 7 kasus | | | |
| **Total** | **30 PM + 8 UI + 7 API** | | | |

### 6.2 Template Laporan Temuan Bug

Salin baris ini apabila ditemukan kendala saat pengujian manual:

```markdown
- **ID Skenario:** (mis. PM-14)
- **Peran & Rute:** (mis. BENDAHARA — `/simpanan`)
- **Ukuran Layar / Mode:** (mis. 375 px Chrome / Mode Produksi)
- **Langkah Reproduksi:**
  1. ...
  2. ...
- **Hasil Aktual (Galat / Tampilan):** ...
- **Hasil yang Diharapkan:** ...
- **Bukti (Screenshot / Status HTTP Network / Console Error):** ...
```
