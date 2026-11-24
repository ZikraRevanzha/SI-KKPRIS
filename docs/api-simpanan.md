# Inventaris API Modul Simpanan (Tahap 11)

Dokumen pemetaan sumber tunggal logika bisnis dari controller MVT lama (`backend/koperasi/controllers/simpanan_controller.py`) ke service (`backend/koperasi/services/simpanan_service.py`) dan endpoint REST API v1 (`backend/koperasi/api/v1/`).

## 1. Pemetaan Fungsi Lama → Service → Endpoint

| No | Fungsi / View Lama (`simpanan_controller.py`) | Template MVT Terkait | Fungsi Service (`simpanan_service.py`) | Endpoint REST API v1 | `operation_id` | Hak Akses |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | `_hitung_saldo_sebelum` | `simpanan/kelola_simpanan.html`, `simpanan/simpanan_anggota.html`, `simpanan/kuitansi_simpanan_print.html` | `hitung_saldo_sebelum()` | Terhitung otomatis pada respons transaksi (`saldo_sebelum`) | — | Internal service |
| 2 | `SimpananController.generateNoKuitansiSimpanan` | `simpanan/kelola_simpanan.html` | `generate_no_kuitansi_simpanan()` | Otomatis di `POST /api/v1/simpanan/` | — | `BENDAHARA` |
| 3 | `kelola_simpanan_pengurus_view` (4 kartu statistik, saldo 5 skema, opsi jenis simpanan & anggota aktif) | `simpanan/kelola_simpanan.html` (WD-05) | `ambil_ringkasan_simpanan()` | `GET /api/v1/simpanan/ringkasan/` | `simpanan_ringkasan` | `IsBendaharaAtauKetua` |
| 4 | `kelola_simpanan_pengurus_view` (tabel mutasi paginasi + filter `q`, `jenis_simpanan`, `jenis_transaksi`) | `simpanan/kelola_simpanan.html` (WD-05) | `ambil_queryset_transaksi_simpanan()` | `GET /api/v1/simpanan/` | `simpanan_list` | `IsBendaharaAtauKetua` |
| 5 | `SimpananController.catatSetorTarikSimpanan`, `tambah_transaksi_simpanan_view` | `simpanan/kelola_simpanan.html` (Modal Transaksi Baru — WD-06) | `catat_setor_tarik_simpanan()` | `POST /api/v1/simpanan/` | `simpanan_create` | `IsBendahara` |
| 6 | Detail satu mutasi simpanan | `simpanan/kelola_simpanan.html` | `ambil_detail_transaksi_simpanan()` | `GET /api/v1/simpanan/{transaksi_id}/` | `simpanan_detail` | `IsBendaharaAtauKetua` atau Anggota pemilik mutasi |
| 7 | `SimpananController.lihatSaldoDanStatus` (pratinjau saldo anggota oleh pengurus) | `simpanan/kelola_simpanan.html` | `ambil_saldo_anggota_untuk_pengurus()`, `lihat_saldo_dan_status()` | `GET /api/v1/simpanan/anggota/{anggota_id}/saldo/` | `simpanan_anggota_saldo` | `IsBendaharaAtauKetua` |
| 8 | `simpanan_anggota_view` (5 kartu saldo + ringkasan terkunci vs sukarela) | `simpanan/simpanan_anggota.html` | `ambil_ringkasan_simpanan_saya()`, `lihat_saldo_dan_status()` | `GET /api/v1/simpanan/saya/ringkasan/` | `simpanan_saya_ringkasan` | `IsAnggota` |
| 9 | `simpanan_anggota_view` (tabel riwayat mutasi sendiri + filter) | `simpanan/simpanan_anggota.html` | `ambil_queryset_transaksi_simpanan_saya()` | `GET /api/v1/simpanan/saya/` | `simpanan_saya_list` | `IsAnggota` |
| 10 | `ekspor_simpanan_excel_view` | `simpanan/kelola_simpanan.html` (Tombol Ekspor) | `buat_excel_simpanan()` | `GET /api/v1/simpanan/ekspor/` | `simpanan_ekspor_excel` | `IsBendaharaAtauKetua` |
| 11 | `cetak_kuitansi_simpanan_view` | `simpanan/kuitansi_simpanan_print.html` (WD-07) | — *(dikerjakan di Tahap 14A)* | — *(Tahap 14A)* | — | — |

## 2. Catatan Aturan Bisnis & Konsistensi

1. **Lima Skema Simpanan (`FR-SMP-01`, `BR-08`):**
   - Simpanan Pokok (`SPK`, Rp350.000), Simpanan Wajib (`SWJ`, Rp150.000/bln), dan Simpanan Khusus (`SKH`, Rp500.000) bersifat **terkunci** (`dapat_ditarik = 0`). Permintaan `TARIK` pada ketiga skema ini ditolak server dengan HTTP `400`.
   - Simpanan Hari Raya (`SHR`) dan Simpanan Berencana (`SBR`) bersifat **sukarela** (`dapat_ditarik = 1`). Permintaan `TARIK` diizinkan selama `nominal <= saldo_berjalan`.
2. **Parser Rupiah & Presisi Finansial (`AGENTS.md` 4.E):**
   - Input nominal diparse memakai `bersihkan_rupiah()` dari `koperasi/utils.py` (titik diikuti tepat 3 digit diperlakukan sebagai pemisah ribuan, menolak `float`, kuantisasi `Decimal` 2 desimal `ROUND_HALF_UP`).
   - Seluruh output uang di JSON diserialisasi sebagai string desimal (`DecimalField(max_digits=15, decimal_places=2, coerce_to_string=True)`). Ekspor `.xlsx` menulis `Decimal` langsung ke sel `openpyxl` dengan format `#,##0.00` (tanpa `float()`).
3. **Kunci Baris & Perlindungan Klik Ganda (`AGENTS.md` 4.F):**
   - `catat_setor_tarik_simpanan` berjalan di dalam `transaction.atomic()` dengan `Anggota.objects.select_for_update().get(pk=anggota_id)` sebelum menghitung saldo berjalan dan menulis `saldo_sesudah` berantai.
   - Mendukung kunci idempotensi (`idempotency_key` di body atau header `Idempotency-Key`) yang diperiksa di dalam kunci baris sehingga klik ganda / pengiriman ulang cepat tidak membuat transaksi ganda.
4. **Cetak Kuitansi:** Sesuai parameter Tahap 11, endpoint dan dialog cetak kuitansi PDF dikerjakan pada **Tahap 14A** (`LaporanBuktiController`), bukan pada tahap ini.
5. **Audit Trail:** Setiap transaksi `SETOR` / `TARIK` dicatat ke `AuditTrailLog` (`SETOR_SIMPANAN` / `TARIK_SIMPANAN`).
