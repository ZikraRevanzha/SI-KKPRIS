# Koleksi Postman REST API SI-KKPRIS

Folder ini berisi koleksi dan environment Postman yang dihasilkan dari spesifikasi `backend/docs/openapi.yaml` untuk pengujian endpoint SI-KKPRIS (`/api/v1/`).

## Berkas

- `SI-KKPRIS.postman_collection.json` — Koleksi Postman v2.1.0 berisi seluruh endpoint dari 7 modul (`Autentikasi`, `Dashboard`, `Anggota`, `Simpanan`, `Pembiayaan`, `Angsuran & Rekap`, `Laporan & Audit`).
- `SI-KKPRIS.local.postman_environment.json` — Environment lokal (`http://127.0.0.1:8000`) berisi akun seed dummy (`bendahara01`, `ketua01`, `anggota01`) tanpa password hardcoded.

## Cara Menggunakan

1. Impor kedua berkas JSON di atas ke Postman (`File` → `Import`).
2. Pilih environment **`SI-KKPRIS Local (Dummy)`** di pojok kanan atas Postman.
3. Isi variabel **`seed_password`** (kolom *Current Value*) sesuai `SEED_PASSWORD` pada `backend/.env` Anda.
4. Sesuaikan **`username_aktif`** (`bendahara01`, `ketua01`, atau `anggota01`) sesuai peran skenario uji.
5. Koleksi memiliki skrip *pre-request* otomatis yang akan memanggil `POST /api/v1/auth/login/` ketika `access_token` kosong, atau Anda dapat menjalankan request **Autentikasi → Login** secara manual untuk memperbarui `access_token` dan cookie refresh `httpOnly`.
