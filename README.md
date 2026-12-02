# SI-KKPRIS — Sistem Informasi Pembiayaan & Koperasi Syariah

Aplikasi manajemen koperasi dan pembiayaan syariah untuk **Koperasi Guru & Karyawan (KKPRIS) SMK Negeri 1 Kota Solok**. Proyek ini menggunakan arsitektur **client-server satu origin (tanpa CORS)** dengan backend **Django 5.2 + Django REST Framework (JWT Cookie)** dan frontend **React + Vite + TypeScript + Tailwind CSS v4** yang disajikan melalui **WhiteNoise** pada mode produksi.

> Titik kembali kode MVT lama sebelum migrasi tersimpan pada git tag `mvt-final`.

---

## 1. Spesifikasi Teknis Final

| Komponen               | Teknologi                                             | Keterangan                                                                                                                                         |
| :--------------------- | :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Backend API**        | Python 3.11+ (lokal 3.13.7), Django 5.2 LTS, DRF 3.18 | Autentikasi JWT (`djangorestframework-simplejwt` + `token_blacklist`), dokumentasi OpenAPI 3 (`drf-spectacular`)                                   |
| **Frontend SPA**       | Node.js LTS, React 19, Vite 8, TypeScript (`strict`)  | Tailwind CSS v4 (`@tailwindcss/vite`), React Router, TanStack Query, React Hook Form + Zod, `openapi-typescript` + `openapi-fetch`, `lucide-react` |
| **Database**           | MySQL 8.x (`InnoDB`, `utf8mb4_unicode_ci`)            | Driver `mysqlclient`; skema DDL 16 tabel 3NF di `database/02_DDL_MySQL_SI-KKPRIS.sql`                                                              |
| **Presisi Moneter**    | `DECIMAL(15,2)` / `DecimalField`                      | Seluruh uang di JSON dikirim sebagai string desimal; nol `float()` di backend & nol `parseFloat`/`Number()` di frontend                            |
| **Dokumen & Produksi** | `openpyxl`, `xhtml2pdf`, `reportlab`, `whitenoise`    | Ekspor Excel & PDF dari server; `frontend/dist/` disajikan langsung oleh Django + WhiteNoise                                                            |

---

## 2. Prasyarat & Instalasi

1. **Prasyarat:**
   - Python **3.11+** (direkomendasikan 3.13)
   - Node.js **LTS** terbaru (`node -v`, `npm -v`)
   - MySQL **8.x** berjalan (mis. Laragon MySQL 8.4) dengan database `si_kkpris` (`utf8mb4_unicode_ci`)

2. **Instalasi Backend (`backend/`):**

   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

3. **Instalasi Frontend (`frontend/`):**
   ```powershell
   cd frontend
   npm install
   ```

---

## 3. Konfigurasi Environment (`backend/.env`)

Salin `backend/.env.example` menjadi `backend/.env` dan sesuaikan nilainya (jangan pernah men-commit berkas `.env`):

| Variabel                                                                                    | Keterangan                                                                           | Nilai Contoh / Default                |
| :------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------- | :------------------------------------ |
| `DEBUG`                                                                                     | Mode pengembangan (`True`) atau produksi (`False`)                                   | `True` (dev) / `False` (prod)         |
| `SECRET_KEY`                                                                                | Kunci kriptografi Django (wajib diisi)                                               | string acak minimal 50 karakter       |
| `ALLOWED_HOSTS`                                                                             | Daftar host yang diizinkan (dipisah koma)                                            | `127.0.0.1,localhost`                 |
| `DB_ENGINE`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`                      | Koneksi MySQL 8.x                                                                    | `si_kkpris`, `root`, `127.0.0.1:3306` |
| `MARGIN_PERSEN_SEMENTARA`                                                                   | Margin flat sementara per bulan (`PND-01`)                                           | `1.00`                                |
| `SEED_PASSWORD`                                                                             | Kata sandi akun dummy untuk `seed_master` (wajib ada saat menjalankan `seed_master`) | —                                     |
| `API_DOCS_ENABLED`                                                                          | Aktifkan `/api/schema/` & `/api/docs/` (`False` di produksi)                         | `True` (dev) / `False` (prod)         |
| `TRUSTED_PROXY`                                                                             | Set `True` hanya jika di belakang reverse proxy tepercaya                            | `False`                               |
| `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `SECURE_SSL_REDIRECT`, `SECURE_HSTS_SECONDS` | Flag HTTPS produksi (cookie secure & SSL redirect otomatis aktif saat `DEBUG=False`) | Sesuaikan saat HTTPS aktif            |

---

## 4. Menjalankan Aplikasi

### A. Inisialisasi Database & Data Dummy

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python manage.py check
python manage.py migrate
python manage.py seed_master --with-demo   # wajib mengisi SEED_PASSWORD di backend/.env
```

### B. Mode Pengembangan (2 Terminal: Proxy Vite → Django)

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
  Buka `http://localhost:5173`. Seluruh permintaan `/api/*` otomatis diteruskan oleh proxy Vite ke `http://127.0.0.1:8000`.

### C. Mode Produksi Satu Origin (Satu Perintah Menjalankan)

Build frontend terlebih dahulu lalu sajikan langsung melalui Django + WhiteNoise tanpa CORS:

```powershell
cd frontend && npm run build && cd ..\backend && .\.venv\Scripts\python.exe manage.py collectstatic --noinput && .\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

_(Pada server produksi sesungguhnya, ganti `runserver` dengan server WSGI seperti Gunicorn/Waitress yang mengarah ke `si_kkpris.wsgi:application`, dengan `DEBUG=False` dan `API_DOCS_ENABLED=False`.)_

---

## 5. Pengujian, Linting & Sinkronisasi Kontrak OpenAPI

1. **Backend (`backend/`, `.venv` aktif):**

   ```powershell
   python manage.py check
   python manage.py makemigrations --check --dry-run
   python manage.py spectacular --file docs/openapi.yaml --validate --fail-on-warn
   python manage.py test koperasi
   ```

   Untuk audit produksi (pastikan `DEBUG=False` & `SECRET_KEY` produksi):

   ```powershell
   python manage.py check --deploy
   ```

2. **Frontend (`frontend/`):**

   ```powershell
   npm run gen:api     # regenerasi src/api/schema.d.ts dari backend/docs/openapi.yaml
   npm run lint
   npm run typecheck
   npm run test
   npm run build
   ```

3. **Dokumentasi & Pengujian API / UAT:**
   - **Swagger UI (saat `API_DOCS_ENABLED=True`):** `http://127.0.0.1:8000/api/docs/`
   - **Skema OpenAPI:** `backend/docs/openapi.yaml`
   - **Koleksi Postman:** `docs/postman/SI-KKPRIS.postman_collection.json` & `SI-KKPRIS.local.postman_environment.json` (lihat `docs/postman/README.md`)
   - **UAT, Panduan Uji & Paritas:** `docs/UAT.md` (`UC-01` s.d. `UC-15`), `docs/panduan-pengujian-manual.md`, dan `docs/paritas-halaman.md` (arsip 22 wireframe PNG tersimpan di riwayat Git)
   - **Design System:** `docs/design-system.md`

---

## 6. Struktur Folder Final

```text
SI-KKPRIS/
├── backend/
│   ├── docs/openapi.yaml                # Kontrak OpenAPI 3 hasil drf-spectacular
│   ├── koperasi/
│   │   ├── api/v1/                      # Serializer, views tipis, permissions, exceptions, URL
│   │   ├── management/commands/         # seed_master.py
│   │   ├── migrations/                  # Skema migrasi Django
│   │   ├── services/                    # Sumber tunggal seluruh logika bisnis
│   │   ├── templates/                   # 6 template khusus generator PDF (kuitansi, rekap, laporan)
│   │   ├── templatetags/kkpris_tags.py  # Filter rupiah Decimal untuk template PDF
│   │   ├── models.py                    # 16 model 3NF + custom Pengguna
│   │   └── test_api_*.py, tests.py      # Suite pengujian backend
│   ├── media/                           # Berkas unggahan pengguna (tidak di-commit)
│   ├── si_kkpris/                       # settings.py, urls.py, spa.py, wsgi.py, asgi.py
│   ├── .env.example
│   ├── manage.py
│   └── requirements.txt
├── database/
│   └── 02_DDL_MySQL_SI-KKPRIS.sql       # DDL MySQL 8.x (16 tabel)
├── docs/
│   ├── postman/                         # Koleksi Postman v2.1.0 & environment lokal
│   ├── api-*.md                         # Inventaris pemetaan API per modul
│   ├── design-system.md                 # Token 60-30-10 & rasio kontras WCAG AA
│   ├── laporan-progres-50.md            # Laporan progres proyek fase 50%
│   ├── panduan-pengujian-manual.md      # Panduan pengujian manual rinci (UI & API)
│   ├── paritas-halaman.md               # Paritas 22 wireframe + Audit Trail
│   └── UAT.md                           # Skenario UAT UC-01 s.d. UC-15
├── frontend/
│   ├── src/
│   │   ├── api/                         # client.ts, queryClient.ts, queryKeys.ts, schema.d.ts
│   │   ├── app/                         # AuthProvider, guards, routes, providers
│   │   ├── components/                  # ui/ & layout/ (AppShell, Sidebar, Topbar)
│   │   ├── features/                    # auth, dashboard, anggota, simpanan, pembiayaan, angsuran, laporan, system
│   │   ├── lib/                         # format.ts (manipulasi string rupiah & tanggal), cn.ts
│   │   └── test/                        # Suite Vitest + Testing Library
│   └── package.json
├── AGENTS.md
├── PENDING_KONFIRMASI.md
├── ROADMAP_PENGERJAAN.md
├── log_pengerjaan.md
└── README.md
```

---

## 7. Akun Demo (Data Dummy)

> Seluruh akun seed memakai kata sandi dari variabel `SEED_PASSWORD` pada `backend/.env` (tidak ada password hardcoded di repositori).

| Peran         | Username      | Nomor Anggota  | Akses Utama                                                                                                                                                                        |
| :------------ | :------------ | :------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ketua**     | `ketua01`     | —              | Dashboard, Persetujuan Kas (_Two-Man Rule_), Anggota, Simpanan (baca), Pembiayaan (baca), Rekap Gaji (baca), Laporan Keuangan, Audit Trail Log                                     |
| **Bendahara** | `bendahara01` | —              | Dashboard, Kelola Anggota & Verifikasi Resign, Kelola Simpanan, Verifikasi & Realisasi Pembiayaan, Kelola Angsuran, Rekap Gaji Tgl 24, Notifikasi Tagihan Tgl 10, Laporan Keuangan |
| **Anggota**   | `anggota01`   | `KKP-2026-001` | Beranda Anggota, Simpanan Saya, Pembiayaan Saya, Ajukan Pembiayaan, Ajukan Pengunduran Diri, Unduh Kuitansi Milik Sendiri                                                          |

---

## 8. Daftar Aturan `PENDING` yang Belum Terjawab

Detail lengkap pertanyaan kepada narasumber ada pada [`PENDING_KONFIRMASI.md`](./PENDING_KONFIRMASI.md).

|   Kode   | Topik                                         | Status | Perilaku Sementara di Sistem                                                                                          |
| :------: | --------------------------------------------- | :----: | --------------------------------------------------------------------------------------------------------------------- |
| `PND-01` | Besaran margin & satuannya                    |   ⏳   | Menggunakan `MARGIN_PERSEN_SEMENTARA` dari `.env`, ditandai banner _"Margin sementara (belum dikonfirmasi koperasi)"_ |
| `PND-02` | Perlakuan akad Hawalah                        |   ⏳   | Menggunakan rumus margin flat yang sama dengan Murabahah/Ijarah, ditandai di UI & kode                                |
| `PND-03` | Alur transaksi nyata Murabahah & Ijarah       |   ⏳   | Mengikuti isian `harga_pokok` & `tujuan_pembiayaan`                                                                   |
| `PND-04` | Limit pembiayaan per anggota                  |   ⏳   | Belum ada validasi plafon dinamis / batas pembiayaan aktif per anggota                                                |
| `PND-05` | Jenis & nilai taksiran minimal agunan         |   ⏳   | Agunan wajib bila pokok > Rp70.000.000 (`BPKB_MOTOR`, `BPKB_MOBIL`, `SERTIFIKAT_TANAH_RUMAH`, `LAINNYA`)              |
| `PND-06` | Pembulatan nominal angsuran                   |   ⏳   | Pembulatan 2 desimal `ROUND_HALF_UP`, selisih pembulatan diserap angsuran terakhir                                    |
| `PND-07` | Penentuan tanggal awal angsuran               |   ⏳   | Bulan berikutnya setiap tanggal 24                                                                                    |
| `PND-08` | Potongan pelunasan dipercepat (_muqashah_)    |   ⏳   | Kolom `potongan_margin` tersedia apa adanya tanpa rumus otomatis                                                      |
| `PND-09` | Rumus pembagian SHU & format neraca RAT       |   ⏳   | Persentase contoh 40% / 25% / 20% / 15% ditandai _"Format sementara (PND-09)"_                                        |
| `PND-10` | Kanal & mekanisme kirim notifikasi tanggal 10 |   ⏳   | Pencatatan log internal WA/Email tanpa integrasi gateway eksternal                                                    |
| `PND-12` | Validasi kepatuhan syariah oleh pembimbing    |   ⏳   | Menunggu tinjauan akhir bersama dosen pembimbing                                                                      |
