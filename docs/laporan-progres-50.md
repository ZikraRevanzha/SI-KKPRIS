# LAPORAN PROGRES PROYEK (CAPAIAN FASE 50%)

---

## Identitas Proyek & Penyusun

| Atribut                         | Keterangan                                                                                                 |
| :------------------------------ | :--------------------------------------------------------------------------------------------------------- |
| **Judul Proyek**                | Sistem Informasi Pembiayaan dan Koperasi Syariah (**SI-KKPRIS**)                                           |
| **Mitra / Studi Kasus**         | Koperasi Guru & Karyawan (**KKPRIS**) SMK Negeri 1 Kota Solok                                              |
| **Narasumber Mitra**            | Eni Mailiza, S.ST, M.Pd.E (Bendahara Koperasi KKPRIS)                                                      |
| **Nama Mahasiswa**              | Zikra Revanzha                                                                                             |
| **NIM**                         | `2411082025`                                                                                               |
| **Program Studi / Jurusan**     | D4 Teknologi Rekayasa Perangkat Lunak — Jurusan Teknologi Informasi, Politeknik Negeri Padang (Semester 5) |
| **Mata Kuliah**                 | `Proyek`                                                                                                   |
| **Dosen Pengampu / Pembimbing** | `Dwiny Meidelfi, S.Kom., M.Cs / Rahmi Putri Kurnia, S.Kom., M.Kom`                                         |
| **Kelas / Kelompok**            | `TRPL 3C`                                                                                                  |
| **Tanggal / Periode Laporan**   | `28/11/2026`                                                                                               |
| **Repositori Kode**             | `https://github.com/ZikraRevanzha/SI-KKPRIS`                                                               |
| **Status Capaian Progres**      | **52% dari Total Bobot Proyek** _(Memenuhi Target Evaluasi Progres 50%)_                                   |

---

## BAB 1 — Pendahuluan & Ringkasan Eksekutif

### 1.1 Latar Belakang Masalah

Koperasi KKPRIS SMK Negeri 1 Kota Solok mengelola layanan simpanan multi-skema serta pembiayaan syariah (Murabahah, Ijarah, dan Hawalah) bagi guru dan karyawan sekolah. Pengelolaan secara manual menimbulkan risiko selisih pencatatan saldo simpanan, kesulitan memantau aturan penarikan simpanan wajib/pokok/khusus yang terkunci, kesalahan kalkulasi kliring saat anggota mengundurkan diri/pensiun, serta kurangnya pemisahan jejak otorisasi keuangan antara Bendahara dan Ketua Koperasi (_Two-Man Rule_).

### 1.2 Keputusan Arsitektur Sistem (`PND-11`)

Untuk memenuhi standar arsitektur _client-server_ modern dan kebutuhan pemeliharaan jangka panjang, proyek ini dibangun menggunakan arsitektur **REST API terpisah dengan SPA satu origin (tanpa CORS)**:

- **Backend API:** Python 3.13, **Django 5.2 LTS**, **Django REST Framework 3.18**, autentikasi JWT (`djangorestframework-simplejwt` + _token blacklist_ pada cookie `httpOnly`), serta dokumentasi kontrak **OpenAPI 3** (`drf-spectacular`).
- **Frontend SPA:** Node.js LTS, **React 19**, **Vite 8**, **TypeScript (`strict`)**, **Tailwind CSS v4** (`@tailwindcss/vite`), React Router, TanStack Query, React Hook Form + Zod, dan pembangkit tipe otomatis dari OpenAPI (`openapi-typescript` + `openapi-fetch`).
- **Basis Data:** **MySQL 8.x** (`InnoDB`, `utf8mb4_unicode_ci`) dengan skema 16 tabel 3NF dan presisi moneter `DECIMAL(15,2)`.

### 1.3 Ringkasan Capaian Fase 50%

Hingga batas evaluasi **50% (selesai Tahap 11 — Modul Simpanan)**, seluruh lapisan fondasi teknis proyek dan tiga modul fungsional inti telah selesai dibangun dan lulus pengujian otomatis, yaitu:

1. **100% Fondasi Basis Data & Pengerasan Teknis:** 16 tabel 3NF MySQL, presisi moneter `Decimal` (`ROUND_HALF_UP`, nol `float()`), penguncian baris transaksi (`select_for_update`), dan konvensi keamanan (PBKDF2, `SECRET_KEY` via `.env`).
2. **100% Fondasi Backend REST API & Keamanan JWT:** Custom user `Pengguna`, 5 endpoint autentikasi JWT Cookie (`httpOnly`, `SameSite=Strict`, rotasi & blacklist), permission berbasis 3 peran (`ANGGOTA`, `BENDAHARA`, `KETUA`), serta skema OpenAPI / Swagger UI.
3. **100% Fondasi Frontend React & Design System 60-30-10:** Kerangka aplikasi SPA (`AppShell`, navigasi responsif per peran), pustaka komponen UI aksesibel, serta utilitas format rupiah berbasis string murni (nol `parseFloat`/`Number()`).
4. **3 Modul Fungsional Inti (9 dari 22 Layar Wireframe / 24 Endpoint API v1):** Autentikasi + Dashboard Pengurus + Beranda Anggota, Manajemen Anggota + Kliring Pengunduran Diri, serta Transaksi Multi-Simpanan + Portal Simpanan Saya.

---

## BAB 2 — Perbandingan Rencana vs Realisasi (Peta Jalan Proyek)

Pembagian bobot kerja (_Work Breakdown Structure_ / WBS) diukur berdasarkan kompleksitas basis data, logika layanan bisnis (`services/`), endpoint REST API, antarmuka pengguna React, dan verifikasi pengujian.

### 2.1 Tabel Rencana vs Realisasi Proyek

|   No   | Tahap / Paket Pekerjaan                      | Lingkup Utama                                                                                                                                                                                             |  Bobot   |     Status Saat Ini     | Realisasi |
| :----: | :------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: | :---------------------: | :-------: |
| **1**  | **Inisialisasi DB & 16 Model 3NF**           | Skema DDL MySQL 8.x (`InnoDB`), 16 model `Decimal(15,2)`, seeder master data                                                                                                                              |    8%    |       ✅ Selesai        |  **8%**   |
| **2**  | **Tahap 8A–8B: Pengerasan Teknis**           | Penandaan aturan `PND-xx`, penyerapan pembulatan angsuran akhir, parser rupiah/persen, `select_for_update`, hapus `float()`, keamanan PBKDF2                                                              |    7%    |       ✅ Selesai        |  **7%**   |
| **3**  | **Tahap 9A: Fondasi REST API v1**            | `Pengguna` custom `AbstractBaseUser`, DRF, JWT cookie `httpOnly` + rotasi/blacklist, 5 endpoint Auth, permission RBAC, Swagger/OpenAPI                                                                    |    9%    |       ✅ Selesai        |  **9%**   |
| **4**  | **Tahap 9B–9C: Fondasi SPA & Layar Utama**   | Scaffold Vite + React + TS + Tailwind v4, klien `openapi-fetch`, Design System 60-30-10, 2 endpoint ringkasan, **3 halaman** (Login, Dashboard, Beranda Anggota)                                          |   10%    |       ✅ Selesai        |  **10%**  |
| **5**  | **Tahap 10: Anggota & Kliring Resign**       | `anggota_service.py`, 10 endpoint API, unggah berkas 5 MB + `ProgressBar`, kalkulasi kliring resign, **4 halaman** (Data Anggota, Form Anggota Baru, Ajukan Resign, Verifikasi Resign)                    |    9%    |       ✅ Selesai        |  **9%**   |
| **6**  | **Tahap 11: Multi-Simpanan**                 | `simpanan_service.py`, 7 endpoint API, proteksi `BR-08` (simpanan terkunci), `idempotency_key`, ekspor `.xlsx`, komponen `CurrencyInput`, **2 halaman** (Kelola Simpanan, Transaksi Baru) + Simpanan Saya |    9%    |       ✅ Selesai        |  **9%**   |
|        | **Subtotal Capaian Fase 50% (Tahap 1–11)**   | **Fondasi Lengkap + 9/22 Layar Wireframe + 24 Endpoint API**                                                                                                                                              | **52%**  |     **✅ Selesai**      |  **52%**  |
| **7**  | **Tahap 12A: Pengajuan Pembiayaan**          | Simulasi margin flat di server, wizard 3 langkah, syarat agunan > Rp70 juta, batas tanggal 1–20 (**3 halaman**)                                                                                           |   10%    | ⏳ Rencana Tahap Lanjut |    0%     |
| **8**  | **Tahap 12B: Persetujuan & Realisasi**       | Daftar & Detail pembiayaan, Persetujuan Kas Ketua (_Two-Man Rule_), realisasi _off-system_ & generate jadwal (**4 halaman**)                                                                              |   10%    | ⏳ Rencana Tahap Lanjut |    0%     |
| **9**  | **Tahap 13: Angsuran, Rekap & Notifikasi**   | Pembayaran cicilan, generator Rekap Potong Gaji Tgl 24 (`.xlsx`/`.pdf`), lunas kolektif, log Notifikasi Tgl 10 (**3 halaman**)                                                                            |   10%    | ⏳ Rencana Tahap Lanjut |    0%     |
| **10** | **Tahap 14A: Kuitansi PDF, Laporan & Audit** | Kuitansi digital PDF, Laporan Keuangan Triwulanan/RAT (`.xlsx`/`.pdf`), Audit Trail Log khusus Ketua (**3 halaman + Audit Trail**)                                                                        |   10%    | ⏳ Rencana Tahap Lanjut |    0%     |
| **11** | **Tahap 14B: Finalisasi & UAT Mitra**        | Penyajian produksi satu origin (WhiteNoise), koleksi Postman, pengujian manual menyeluruh, UAT bersama mitra, & penyesuaian jawaban `PND-xx`                                                              |    8%    | ⏳ Rencana Tahap Lanjut |    0%     |
|        | **Subtotal Rencana Fase 50% Berikutnya**     | **13/22 Layar Wireframe + Audit Trail + Finalisasi & UAT**                                                                                                                                                | **48%**  |     **⏳ Rencana**      |  **0%**   |
|        | **TOTAL KESELURUHAN PROYEK**                 | **16 Tabel + 22 Halaman Wireframe + Audit Trail + UAT**                                                                                                                                                   | **100%** |            —            |  **52%**  |

### 2.2 Ringkasan Kuantitatif Posisi 50%

- **Bobot Pekerjaan Terselesaikan:** **52%** (melampaui target minimal 50%).
- **Fondasi Arsitektur (DB, JWT API, React SPA, Design System):** **100%** selesai dan stabil.
- **Layar Wireframe Selesai:** **9 dari 22 layar** (`40,9%` antarmuka, ditambah portal mandiri _Simpanan Saya_).
- **Kontrak REST API v1 Terimplementasi:** **24 endpoint** (seluruhnya terdokumentasi di `backend/docs/openapi.yaml` dan disinkronkan ke `web/src/api/schema.d.ts`).

---

## BAB 3 — Rincian Capaian Teknis & Fungsional (Fase 50%)

### 3.1 Basis Data & Skema 3NF

Basis data `si_kkpris` menggunakan MySQL 8.x dengan 16 tabel ternormalisasi 3NF (`database/02_DDL_MySQL_SI-KKPRIS.sql` dan `backend/koperasi/models.py`):

1. **Inti & Keanggotaan:** `pengguna` (custom `AbstractBaseUser + PermissionsMixin`), `anggota`, `pengunduran_diri`, `audit_trail_log` (_append-only_).
2. **Simpanan:** `jenis_simpanan` (5 skema: `SPK`, `SKH`, `SWJ`, `SHR`, `SBR`), `transaksi_simpanan`.
3. **Pembiayaan & Angsuran (skema siap pakai tahap berikutnya):** `jenis_akad` (`Murabahah`, `Ijarah`, `Hawalah`), `pembiayaan`, `agunan`, `persetujuan_pembiayaan`, `realisasi_pencairan`, `jadwal_angsuran`, `pembayaran_angsuran`.
4. **Rekap & Notifikasi (skema siap pakai tahap berikutnya):** `rekap_potong_gaji`, `detail_rekap_potong_gaji`, `notifikasi_tagihan`.

### 3.2 Arsitektur API, Keamanan & Presisi Finansial

- **Pemisahan Lapisan (_Service Layer_):** Seluruh aturan bisnis ditempatkan di `backend/koperasi/services/` (`auth_service.py`, `dashboard_service.py`, `anggota_service.py`, `simpanan_service.py`), sementara _view_ DRF di `backend/koperasi/api/v1/views/` tetap tipis.
- **Autentikasi JWT Cookie & RBAC:**
  - _Access token_ berumur singkat (10 menit) disimpan hanya di memori JavaScript (nol penyimpanan token di `localStorage`/`sessionStorage`).
  - _Refresh token_ (30 menit) disimpan di cookie `httpOnly`, `SameSite=Strict`, `Path=/api/v1/auth/`, menggunakan rotasi otomatis dan _blacklist_ saat refresh/logout.
  - Hashing kata sandi memakai `PBKDF2PasswordHasher`; percobaan login dibatasi (`LoginRateThrottle` `10/min`); seluruh login, gagal login, dan logout terekam di `AuditTrailLog`.
  - Otorisasi dipisahkan dengan permission class khusus peran (`IsAnggota`, `IsBendahara`, `IsKetua`, `IsBendaharaAtauKetua`).
- **Presisi Moneter & Konsistensi Transaksi:**
  - Seluruh nilai uang di database memakai `DecimalField(max_digits=15, decimal_places=2)` dengan pembulatan `ROUND_HALF_UP`, dikirim sebagai **string desimal** di JSON, dan diparsing oleh fungsi terpisah `bersihkan_rupiah()` dan `bersihkan_persen()`.
  - Perubahan saldo simpanan dan proses kliring resign dibungkus dalam `transaction.atomic()` + `select_for_update()` serta mendukung `idempotency_key` untuk mencegah pengiriman ganda (_double submit_).
  - Di sisi frontend, komponen `CurrencyInput` dan `formatRupiah()` bekerja 100% menggunakan manipulasi string tanpa `parseFloat` maupun `Number()`.

### 3.3 Rincian Modul & 9 Halaman Wireframe Selesai (24 Endpoint API v1)

| Modul                                     | Layar Wireframe & Rute React                                                                                                                                                                              | Peran                            | Ringkasan Fungsionalitas & Endpoint API (`24 Endpoint`)                                                                                                                                                                                                                                |
| :---------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Autentikasi & Sesi** _(Tahap 9A–9C)_    | 1. `Login.png` (`/login`)                                                                                                                                                                                 | Publik                           | Login via username atau nomor anggota (`KKP-YYYY-NNN`), _single-flight_ refresh `401`, ganti password, logout + blacklist (`5 endpoint`: `/auth/login/`, `/refresh/`, `/logout/`, `/me/`, `/ganti-password/`).                                                                         |
| **Dashboard & Beranda** _(Tahap 9C)_      | 2. `Dashboard.png` (`/dashboard`)<br>3. `Beranda Anggota.png` (`/beranda`)                                                                                                                                | Bendahara, Ketua, Anggota        | KPI koperasi untuk pengurus dan ringkasan saldo/status pribadi untuk anggota dengan 4 keadaan UI (`2 endpoint`: `/dashboard/ringkasan/`, `/anggota/saya/ringkasan/`).                                                                                                                  |
| **Anggota & Kliring Resign** _(Tahap 10)_ | 4. `Data Anggota.png` (`/anggota`)<br>5. `Form Anggota Baru.png` (Modal)<br>6. `Ajukan Pengunduran Diri.png` (`/pengunduran-diri`)<br>7. `Verifikasi Pengunduran Diri.png` (`/anggota/verifikasi-resign`) | Bendahara, Ketua (baca), Anggota | Pendaftaran anggota (auto-generate `KKP-YYYY-NNN`, setoran awal SPK/SKH), edit/nonaktifkan anggota, pengajuan resign + unggah surat (maks. 5 MB), serta kalkulasi kliring otomatis $\sum\text{Simpanan} - \sum\text{Kewajiban}$ (`10 endpoint`: `/anggota/*` & `/pengunduran-diri/*`). |
| **Multi-Simpanan** _(Tahap 11)_           | 8. `Kelola Simpanan.png` (`/simpanan`, `/simpanan-saya`)<br>9. `Transaksi Baru.png` (Modal)                                                                                                               | Bendahara, Ketua (baca), Anggota | Pencatatan setor/tarik 5 jenis simpanan, penegakan aturan `BR-08` (SPK/SWJ/SKH terkunci `dapat_ditarik=0`, SHR/SBR dapat ditarik ≤ saldo), nomor kuitansi unik, portal mandiri _Simpanan Saya_, dan ekspor Excel `Decimal` (`7 endpoint`: `/simpanan/*`).                              |

### 3.4 Design System & Responsivitas Frontend

Standar visual didokumentasikan pada [`docs/design-system.md`](./design-system.md) dengan penerapan nyata pada `web/src/styles/index.css`:

- **Aturan Warna 60-30-10:** 60% latar krem hangat (`#F6F2EA`) & permukaan putih (`#FFFFFF`), 30% hijau tua identitas koperasi (`#14452F`), dan 10% aksen emas/amber (`#D99A1E`) berteks gelap (`#1F2A24`).
- **Aksesibilitas WCAG 2.1 AA:** Seluruh pasangan warna diuji rasio kontrasnya (≥ 4,5:1 teks normal; ≥ 3,0:1 UI), badge status selalu memakai ikon SVG `lucide-react` + teks, modal memakai `<dialog>` native, serta dukungan `prefers-reduced-motion`.
- **Responsif _Mobile-First_:** Tata letak diadaptasi untuk `375 px` (drawer navigasi `<dialog>` dan tabel menjadi kartu bertumpuk), `768 px`, dan `1280 px` (sidebar tetap), dengan tinggi kontrol sentuh minimal 44 px dan angka rupiah rata kanan `tabular-nums`.

---

## BAB 4 — Bukti Teknis & Hasil Verifikasi Otomatis (Hingga Tahap 11)

Seluruh pemeriksaan otomatis di bawah ini dijalankan dan dicatat lulus pada penutupan **Tahap 11** (`log_pengerjaan.md`, 25 November 2026):

### 4.1 Hasil Verifikasi Backend (MySQL 8.4)

| Perintah / Pemeriksaan                                                            |         Hasil          | Cakupan yang Diuji                                                                                                                                                                                  |
| :-------------------------------------------------------------------------------- | :--------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `python manage.py check`                                                          |   **Lulus (0 isu)**    | Integritas konfigurasi proyek Django & model                                                                                                                                                        |
| `python manage.py makemigrations --check --dry-run`                               |   **Lulus (bersih)**   | Tidak ada perubahan model yang belum dimigrasikan                                                                                                                                                   |
| `python manage.py spectacular --file docs/openapi.yaml --validate --fail-on-warn` | **Lulus (0 warning)**  | Validitas penuh spesifikasi OpenAPI 3                                                                                                                                                               |
| `python manage.py test koperasi`                                                  | **52 Test Lulus (OK)** | 20 tes domain/pembulatan/RBAC/keamanan + 13 tes API Auth JWT + 7 tes API Dashboard + 6 suite tes API Anggota/Resign + 6 suite tes API Simpanan (`BR-08`, `idempotency_key`, ekspor Excel `Decimal`) |
| Pemeriksaan `float(` pada logika uang                                             |      **0 temuan**      | Seluruh aritmetika & ekspor Excel memakai `Decimal` murni                                                                                                                                           |

### 4.2 Hasil Verifikasi Frontend (`web/`) & Integrasi Proxy

| Perintah / Pemeriksaan                          |             Hasil              | Keterangan                                                                                                                                                                                                                          |
| :---------------------------------------------- | :----------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run gen:api`                               |          **Sinkron**           | `web/src/api/schema.d.ts` dihasilkan bersih dari `openapi.yaml`                                                                                                                                                                     |
| `npm run lint`                                  | **Lulus (0 error, 0 warning)** | Kepatuhan ESLint 10 + `react-hooks` + TypeScript rules                                                                                                                                                                              |
| `npm run typecheck`                             |           **Lulus**            | Pengecekan tipe ketat `tsc --noEmit`                                                                                                                                                                                                |
| `npm run test`                                  |   **9 File / 41 Test Lulus**   | Unit & integration test Vitest + Testing Library (`format.test.ts`, `client.test.ts`, `guards.test.tsx`, `button.test.tsx`, `login.test.tsx`, `navigation.test.tsx`, `dashboard.test.tsx`, `anggota.test.tsx`, `simpanan.test.tsx`) |
| `npm run build`                                 |     **Lulus (`✓ built`)**      | Kompilasi produksi Vite 8 + Tailwind CSS v4 berhasil                                                                                                                                                                                |
| Uji E2E Proxy Vite (`:5173`) → Django (`:8000`) |           **Lulus**            | Verifikasi autentikasi cookie, `/api/docs/`, `/api/schema/`, dan otorisasi antarperan                                                                                                                                               |

### 4.3 Daftar Lampiran Tangkapan Layar yang Disarankan

_(Saat menyusun dokumen cetak/PDF untuk dosen, sisipkan tangkapan layar pada bagian ini:)_

1. Halaman **Login** (`/login`) & bukti _DevTools_ cookie `kkpris_refresh` (`HttpOnly`).
2. **Dashboard Pengurus** (`/dashboard`) & **Beranda Anggota** (`/beranda`).
3. **Data Anggota** (`/anggota`), modal **Form Anggota Baru**, dan **Verifikasi Pengunduran Diri** (`/anggota/verifikasi-resign`).
4. **Kelola Simpanan** (`/simpanan`), modal **Transaksi Baru**, dan **Simpanan Saya** (`/simpanan-saya`).
5. Tampilan **Swagger UI** (`/api/docs/`) serta tangkapan layar terminal hasil `python manage.py test koperasi` (52 test OK) dan `npm run test` (41 test OK).

---

## BAB 5 — Kendala, Mitigasi & Daftar Aturan `PENDING` (`PND-xx`)

### 5.1 Kendala Teknis & Solusi yang Diterapkan

|  No   | Kendala yang Ditemukan                                                                                   | Dampak                                                                    | Solusi & Mitigasi                                                                                                                                                      |
| :---: | :------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1** | Penyesuaian arsitektur dari prototipe Django MVT menjadi _client-server_ REST API + React SPA            | Berpotensi menduplikasi aturan bisnis antara controller lama dan API baru | Mengekstrak seluruh logika bisnis ke `koperasi/services/` sebagai sumber tunggal dan mendelegasikan API v1 maupun kode lama ke service yang sama.                      |
| **2** | Risiko kesalahan pembulatan pecahan uang & artefak tipe `float` saat ekspor Excel                        | Selisih rupiah pada angsuran atau laporan                                 | Menghapus seluruh `float()` di backend dan `parseFloat`/`Number()` di frontend; memakai `Decimal(15,2)` + `ROUND_HALF_UP` serta `CurrencyInput` berbasis string murni. |
| **3** | Risiko _race condition_ atau klik ganda pada transaksi tarik simpanan dan verifikasi resign              | Saldo bisa minus atau status berubah dua kali                             | Menggunakan `transaction.atomic()` + `select_for_update()` pada baris anggota/pengajuan, pengecekan status di dalam kunci, dan `idempotency_key`.                      |
| **4** | Penyesuaian versi pustaka tooling frontend (`create-vite` dengan `typescript@7` vs `openapi-typescript`) | Bentrok peer dependency saat `npm install`                                | Menyelaraskan `typescript@^5.9.3` dan ESLint 10 agar kontrak `openapi-typescript` dan tipe ketat berjalan stabil.                                                      |

### 5.2 Status Aturan Bisnis yang Belum Terkonfirmasi Mitra (`PENDING_KONFIRMASI.md`)

Sesuai standar rekayasa proyek, sistem tidak mengarang angka atau kebijakan koperasi yang belum tertulis resmi pada wawancara maupun SRS v4.0. Seluruh poin tersebut ditandai `# PENDING PND-xx` di kode dan diberi penanda jelas di UI:

|   Kode   | Topik Aturan Bisnis                            | Pihak Konfirmasi | Perilaku Sementara pada Sistem                                              | Status |
| :------: | :--------------------------------------------- | :--------------- | :-------------------------------------------------------------------------- | :----: |
| `PND-01` | Besaran margin & satuannya                     | Mitra (Bu Eni)   | Menggunakan `MARGIN_PERSEN_SEMENTARA` dari `.env` + banner peringatan di UI |   ⏳   |
| `PND-02` | Perlakuan akad Hawalah                         | Mitra (Bu Eni)   | Memakai rumus margin flat sementara, ditandai di kode & UI                  |   ⏳   |
| `PND-03` | Alur nyata transaksi Murabahah & Ijarah        | Mitra (Bu Eni)   | Mengikuti isian `harga_pokok` & `tujuan_pembiayaan`                         |   ⏳   |
| `PND-04` | Rumus limit pembiayaan per anggota             | Mitra (Bu Eni)   | Belum ada pembatasan kuota dinamis antar anggota                            |   ⏳   |
| `PND-05` | Jenis & nilai taksiran minimal agunan          | Mitra (Bu Eni)   | Wajib agunan bila pokok > Rp70.000.000                                      |   ⏳   |
| `PND-06` | Pembulatan nominal angsuran                    | Mitra (Bu Eni)   | Pembulatan 2 desimal `ROUND_HALF_UP`, sisa diserap angsuran terakhir        |   ⏳   |
| `PND-07` | Penentuan tanggal awal angsuran                | Mitra (Bu Eni)   | Bulan berikutnya setiap tanggal 24                                          |   ⏳   |
| `PND-08` | Potongan pelunasan dipercepat (_muqashah_)     | Mitra (Bu Eni)   | Kolom `potongan_margin` tersedia apa adanya tanpa rumus otomatis            |   ⏳   |
| `PND-09` | Rumus pembagian SHU & format neraca RAT        | Mitra (Bu Eni)   | Format contoh sementara ditandai eksplisit di UI & PDF                      |   ⏳   |
| `PND-10` | Kanal & mekanisme kirim notifikasi tanggal 10  | Mitra (Bu Eni)   | Pencatatan log internal WA/Email tanpa integrasi gateway eksternal          |   ⏳   |
| `PND-11` | Arsitektur client-server (DRF + React)         | Pembimbing       | Diputuskan DRF + React + Vite + Tailwind sesuai Charter                     |   ✅   |
| `PND-12` | Validasi kepatuhan syariah rumus margin & akad | Pembimbing       | Menunggu tinjauan akhir bersama dosen pembimbing                            |   ⏳   |

---

## BAB 6 — Rencana Kerja Tahap Selanjutnya (Sisa 48% Menuju 100%)

Pengerjaan sisa proyek dilakukan secara bertahap dan vertikal (_backend service + API + OpenAPI → frontend React + pengujian_) mengikuti urutan roadmap:

|     Tahap     | Target Pekerjaan                          | Hasil yang Ditargetkan                                                                                                                                                                                          | Perkiraan Bobot |
| :-----------: | :---------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------: |
| **Tahap 12A** | Modul Pembiayaan: Pengajuan & Simulasi    | Endpoint simulasi server (`PND-01`), wizard 3 langkah (`Pilih Akad`, `Nominal & Tenor`, `Agunan > Rp70 juta`), validasi tanggal 1–20, unggah berkas agunan                                                      |       10%       |
| **Tahap 12B** | Modul Pembiayaan: Persetujuan & Realisasi | Daftar & Detail Pembiayaan, antrean **Persetujuan Kas Ketua (_Two-Man Rule_)**, pencatatan realisasi _off-system_ Bendahara, dan generate `JadwalAngsuran`                                                      |       10%       |
| **Tahap 13**  | Angsuran, Rekap Potong Gaji & Notifikasi  | Kelola pembayaran angsuran, generator **Rekap Potong Gaji Tgl 24** + edit belanja toko + lunas kolektif + ekspor `.xlsx`/`.pdf`, serta log **Notifikasi Tgl 10**                                                |       10%       |
| **Tahap 14A** | Kuitansi Digital PDF, Laporan & Audit     | Generator PDF kuitansi simpanan/angsuran, **Laporan Keuangan Triwulanan & RAT** (`.xlsx`/`.pdf`), serta halaman **Audit Trail Log** khusus Ketua                                                                |       10%       |
| **Tahap 14B** | Finalisasi Produksi, Postman & UAT Mitra  | Build produksi satu origin lewat WhiteNoise, koleksi Postman lengkap, **Pengujian Manual Menyeluruh**, sesi **UAT bersama Koperasi KKPRIS**, serta penyesuaian akhir berdasarkan jawaban `PND-01` s.d. `PND-12` |       8%        |

---

> **Catatan Pengisian Mahasiswa (hapus blok ini sebelum dicetak/dikumpulkan):**
>
> 1. Ganti 4 placeholder pada tabel identitas (`[Isi Nama Mata Kuliah]`, `[Isi Nama Dosen Pengampu / Pembimbing]`, `[Isi Kelas / Kelompok]`, dan `[Isi Tanggal Laporan]`).
> 2. Bila dosen meminta versi Word (`.docx`) atau PDF, Anda dapat menyalin dokumen ini ke Word / mengekspornya ke PDF dan menempelkan tangkapan layar aplikasi sesuai daftar pada **Subbab 4.3**.
