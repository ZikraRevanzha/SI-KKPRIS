# Inventaris API Modul Laporan Keuangan, Kuitansi PDF & Audit Trail (Tahap 14A)

Dokumen pemetaan sumber tunggal logika bisnis dari controller MVT lama (`backend/koperasi/controllers/laporan_bukti_controller.py`, serta tampilan cetak kuitansi di `simpanan_controller.py` & `rekap_notifikasi_controller.py`) ke service (`backend/koperasi/services/laporan_service.py`) dan endpoint REST API v1 (`backend/koperasi/api/v1/`).

## 1. Pemetaan Fungsi Lama → Service → Endpoint (Tahap 14A)

| No | Fungsi / View Lama | Template MVT Terkait | Fungsi Service (`laporan_service.py`) | Endpoint REST API v1 | `operation_id` | Hak Akses |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | `cetak_kuitansi_simpanan_view` (`simpanan_controller.py`), `cetak_kuitansi_angsuran_view` (`rekap_notifikasi_controller.py`) | `simpanan/kuitansi_simpanan_print.html`, `angsuran/kuitansi_angsuran_print.html` (WD-07, WD-11) | `cari_dan_otorisasi_kuitansi()`, `ambil_detail_kuitansi()` | `GET /api/v1/kuitansi/{no_kuitansi}/` | `kuitansi_detail` | `IsAuthenticated` (Anggota hanya milik sendiri; Bendahara/Ketua semua) |
| 2 | `LaporanKeuangan.generatePdfKuitansi`, `LaporanBuktiController.cetakBuktiTransaksi`, `unduh_kuitansi_pdf_view` | `simpanan/kuitansi_simpanan_pdf.html`, `angsuran/kuitansi_angsuran_pdf.html` (WD-07, WD-11) | `cari_dan_otorisasi_kuitansi()`, `buat_pdf_kuitansi()` | `GET /api/v1/kuitansi/{no_kuitansi}/pdf/` | `kuitansi_pdf` | `IsAuthenticated` (`FileResponse` `application/pdf`; Anggota hanya milik sendiri) |
| 3 | `_rentang_tanggal_periode`, `LaporanKeuangan.kompilasiArusKasDanRealisasi`, `LaporanKeuangan.hitungNeracaDanSHU`, `LaporanBuktiController.lihatLaporanKeuangan`, `laporan_keuangan_view` (ringkasan & grafik RAT) | `laporan/laporan_keuangan.html` (WD-14) | `rentang_tanggal_periode()`, `kompilasi_arus_kas_dan_realisasi()`, `hitung_neraca_dan_shu()`, `lihat_laporan_keuangan()` | `GET /api/v1/laporan-keuangan/` | `laporan_keuangan_ringkasan` | `IsBendaharaAtauKetua` |
| 4 | `laporan_keuangan_view` (tabel jurnal buku besar berpaginasi) | `laporan/laporan_keuangan.html` (WD-14) | `lihat_laporan_keuangan()` (diambil `baris_jurnal` lalu dipaginasi DRF) | `GET /api/v1/laporan-keuangan/jurnal/` | `laporan_keuangan_jurnal` | `IsBendaharaAtauKetua` |
| 5 | `LaporanKeuangan.renderDokumenLaporan`, `LaporanBuktiController.eksporLaporan`, `ekspor_laporan_keuangan_view` | `laporan/laporan_keuangan_pdf.html` (WD-14) | `buat_dokumen_laporan()`, `ekspor_laporan_keuangan()` | `GET /api/v1/laporan-keuangan/ekspor/` | `laporan_keuangan_ekspor` | `IsBendaharaAtauKetua` (`FileResponse` `.pdf`/`.xlsx` via `format_file`) |
| 6 | `audit_trail_log_view` (opsi dropdown filter pengguna, aksi, peran, total log) | `laporan/audit_trail_log.html` | `ambil_referensi_filter_audit()` | `GET /api/v1/audit-trail/referensi/` | `audit_trail_referensi` | `IsKetua` |
| 7 | `audit_trail_log_view` (daftar jejak audit berfilter & berpaginasi) | `laporan/audit_trail_log.html` | `ambil_queryset_audit_trail()` | `GET /api/v1/audit-trail/` | `audit_trail_list` | `IsKetua` |

## 2. Catatan Hak Akses, Presisi Finansial & PENDING

1. **Kebijakan Hak Akses Audit Trail (`IsKetua`):**
   - Sesuai Parameter dan Skenario Uji Tahap 14A (`docs/prompt_antigravity_v2.md` butir #3–#4: *"Anggota dan Bendahara tidak bisa membuka audit trail; Ketua melihat audit trail dan filter bekerja"*), seluruh endpoint Audit Trail API (`/api/v1/audit-trail/` dan `/api/v1/audit-trail/referensi/`) dibatasi ketat untuk peran **`KETUA` (`IsKetua`)**.
   - View MVT lama `audit_trail_log_view` pada `laporan_bukti_controller.py` dibekukan apa adanya sampai dihapus pada Tahap 14B.
2. **Template PDF Kuitansi Terpisah (Tahap 8B):**
   - Endpoint `GET /api/v1/kuitansi/{no_kuitansi}/pdf/` merender template PDF terpisah hasil Tahap 8B (`simpanan/kuitansi_simpanan_pdf.html` dan `angsuran/kuitansi_angsuran_pdf.html`) tanpa tombol `Cetak`/`Unduh` dan tanpa emoji.
3. **Presisi Finansial & Ekspor Excel (`AGENTS.md` 4.E):**
   - Seluruh kalkulasi arus kas, neraca, dan SHU memakai `Decimal` dengan `ROUND_HALF_UP` (2 desimal), tanpa konversi `float()`.
   - Ekspor `.xlsx` menulis objek `Decimal` langsung ke sel `openpyxl` dengan `number_format = '#,##0.00'`. Parameter query format pada API ekspor menggunakan `format_file` (`pdf`/`xlsx`) agar tidak bentrok dengan `URL_FORMAT_OVERRIDE` bawaan DRF (`?format=`).
4. **Aturan `PENDING` (`PND-08`, `PND-09`):**
   - **`PND-09`:** Rumus pembagian SHU (40% / 25% / 20% / 15%), struktur neraca, dan daftar akun RAT di `hitung_neraca_dan_shu()` masih bersifat sementara dan belum dikonfirmasi mitra koperasi. Kode ditandai `# PENDING PND-09` dan respons API serta UI menampilkannya sebagai **"Format sementara (PND-09)"** tanpa menambah rumus baru.
   - **`PND-08`:** Pengurang pendapatan margin dari `PembayaranAngsuran.potongan_margin` (*muqashah*) dipertahankan apa adanya dan ditandai `# PENDING PND-08`.
