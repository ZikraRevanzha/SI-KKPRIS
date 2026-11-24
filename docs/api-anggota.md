# Inventaris API Modul Anggota & Kliring Pengunduran Diri (Tahap 10)

Dokumen pemetaan sumber tunggal logika bisnis dari controller MVT lama (`backend/koperasi/controllers/anggota_controller.py`) ke service (`backend/koperasi/services/anggota_service.py`) dan endpoint REST API v1 (`backend/koperasi/api/v1/`).

## 1. Pemetaan Fungsi Lama → Service → Endpoint

| No | Fungsi / View Lama (`anggota_controller.py`) | Template MVT Terkait | Fungsi Service (`anggota_service.py`) | Endpoint REST API v1 | `operation_id` | Hak Akses |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | `AnggotaController.generateNoAnggota` | `anggota/data_anggota.html` | `generate_no_anggota()` | Otomatis di `POST /api/v1/anggota/` & pratinjau di `GET /api/v1/anggota/ringkasan/` | — | `BENDAHARA` / `KETUA` (pratinjau), `BENDAHARA` (buat) |
| 2 | `data_anggota_view` (kartu statistik & referensi filter) | `anggota/data_anggota.html` | `ambil_ringkasan_anggota()` | `GET /api/v1/anggota/ringkasan/` | `anggota_ringkasan` | `IsBendaharaAtauKetua` |
| 3 | `data_anggota_view` (daftar paginasi + filter `q`, `status`, `jenis_simpanan`) | `anggota/data_anggota.html` | `ambil_queryset_anggota()`, `susun_baris_anggota()` | `GET /api/v1/anggota/` | `anggota_list` | `IsBendaharaAtauKetua` |
| 4 | `AnggotaController.kelolaDataAnggota`, `tambah_anggota_view` | `anggota/data_anggota.html` (Modal Form Anggota Baru) | `buat_anggota_baru()` | `POST /api/v1/anggota/` | `anggota_create` | `IsBendahara` |
| 5 | Modal Detail Anggota pada `data_anggota_view` | `anggota/data_anggota.html` (Modal Detail) | `ambil_detail_anggota()` | `GET /api/v1/anggota/{anggota_id}/` | `anggota_detail` | `IsBendaharaAtauKetua` |
| 6 | `AnggotaController.perbaruiDataAnggota`, `edit_anggota_view` | `anggota/data_anggota.html` (Modal Edit) | `perbarui_data_anggota()` | `PATCH /api/v1/anggota/{anggota_id}/` | `anggota_update` | `IsBendahara` |
| 7 | `Anggota.ubahStatusAnggota` (penonaktifan anggota — Skenario Uji #2) | — | `nonaktifkan_anggota()` | `POST /api/v1/anggota/{anggota_id}/nonaktifkan/` | `anggota_nonaktifkan` | `IsBendahara` |
| 8 | Profil mandiri anggota (`request.pengguna.profil_anggota`) | `anggota/ajukan_pengunduran_diri.html` | `ambil_profil_anggota_saya()` | `GET /api/v1/anggota/saya/` | `anggota_saya_detail` | `IsAnggota` |
| 9 | `ajukan_pengunduran_diri_view` (`GET`) | `anggota/ajukan_pengunduran_diri.html` | `ambil_status_resign_anggota()` | `GET /api/v1/pengunduran-diri/saya/` | `pengunduran_diri_saya_list` | `IsAnggota` |
| 10 | `AnggotaController.ajukanPengunduranDiri`, `ajukan_pengunduran_diri_view` (`POST`) | `anggota/ajukan_pengunduran_diri.html` | `ajukan_pengunduran_diri()` | `POST /api/v1/pengunduran-diri/saya/` | `pengunduran_diri_saya_create` | `IsAnggota` |
| 11 | `verifikasi_pengunduran_diri_view` (daftar paginasi) | `anggota/verifikasi_pengunduran_diri.html` | `ambil_queryset_pengunduran_diri()`, `hitung_resign_menunggu()` | `GET /api/v1/pengunduran-diri/` | `pengunduran_diri_list` | `IsBendaharaAtauKetua` |
| 12 | `verifikasi_pengunduran_diri_view` (panel kanan Perhitungan + rincian 5 simpanan) | `anggota/verifikasi_pengunduran_diri.html` | `ambil_detail_pengunduran_diri()` | `GET /api/v1/pengunduran-diri/{pengunduran_id}/` | `pengunduran_diri_detail` | `IsBendaharaAtauKetua` |
| 13 | `AnggotaController.verifikasiPengunduranDiri`, `proses_verifikasi_resign_view` | `anggota/verifikasi_pengunduran_diri.html` | `verifikasi_pengunduran_diri()` | `POST /api/v1/pengunduran-diri/{pengunduran_id}/proses/` | `pengunduran_diri_proses` | `IsBendahara` |
| 14 | Unduh berkas surat permohonan / berita acara | `anggota/verifikasi_pengunduran_diri.html` | `ambil_berkas_pengunduran_diri()` | `GET /api/v1/pengunduran-diri/{pengunduran_id}/berkas/` | `pengunduran_diri_berkas_unduh` | `IsBendaharaAtauKetua` atau Anggota pemilik pengajuan |

## 2. Catatan Aturan Bisnis & Konsistensi

1. **Nomor Anggota di Server:** `generate_no_anggota()` menghasilkan format `KKP-YYYY-NNN` di server secara otomatis apabila input `no_anggota` kosong.
2. **Simpanan Awal Anggota Baru:** Mendukung skema `LUNAS_AWAL`, `CICIL_2X`, `CICIL_5X`, dan `BELUM_SETOR` untuk Simpanan Pokok (`SPK`, Rp350.000) dan Simpanan Khusus (`SKH`, Rp500.000) sesuai aturan terkonfirmasi.
3. **Presisi Finansial:** Seluruh nominal (`total_simpanan`, `sisa_pembiayaan`, `total_hak_simpanan`, `total_kewajiban_pembiayaan`, `selisih_akhir`, saldo 5 skema simpanan) dihitung di server memakai `Decimal` (`ROUND_HALF_UP`, 2 desimal) dan diserialisasi sebagai string desimal JSON.
4. **Kunci Baris & Tolak Aksi Ganda:**
   - `buat_anggota_baru`, `perbarui_data_anggota`, `nonaktifkan_anggota`, `ajukan_pengunduran_diri`, dan `verifikasi_pengunduran_diri` dijalankan di dalam `transaction.atomic()`.
   - `nonaktifkan_anggota` mengunci baris `Anggota` dengan `select_for_update()` dan menolak apabila sudah `NON_AKTIF_KELUAR`.
   - `ajukan_pengunduran_diri` mengunci baris `Anggota` dengan `select_for_update()` dan menolak pengajuan baru bila status sudah `NON_AKTIF_KELUAR` atau masih ada pengajuan berstatus `MENUNGGU_VERIFIKASI`.
   - `verifikasi_pengunduran_diri` mengunci baris `PengunduranDiri` dan `Anggota` dengan `select_for_update()`, serta memeriksa `status_pengajuan == MENUNGGU_VERIFIKASI` di dalam kunci sehingga aksi ganda (`VERIFIKASI` / `TOLAK` / `HITUNG_ULANG` setelah diputus) ditolak dengan galat `400`.
5. **Audit Trail:** Seluruh operasi tulis (`TAMBAH_ANGGOTA_BARU`, `UPDATE_PROFIL_ANGGOTA`, `NONAKTIFKAN_ANGGOTA`, `AJUKAN_PENGUNDURAN_DIRI`, `HITUNG_KLIRING_RESIGN`, `TOLAK_PENGUNDURAN_DIRI`, `VERIFIKASI_KLIRING_RESIGN`) tercatat pada `AuditTrailLog`.
