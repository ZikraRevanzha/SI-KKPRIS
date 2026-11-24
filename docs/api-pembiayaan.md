# Inventaris API Modul Pembiayaan Syariah (Tahap 12A — Pengajuan, Simulasi, Agunan)

Dokumen pemetaan sumber tunggal logika bisnis dari controller MVT lama (`backend/koperasi/controllers/pembiayaan_controller.py`) ke service (`backend/koperasi/services/pembiayaan_service.py`) dan endpoint REST API v1 (`backend/koperasi/api/v1/`).

## 1. Pemetaan Fungsi Lama → Service → Endpoint (Tahap 12A)

| No | Fungsi / View Lama (`pembiayaan_controller.py`) | Template MVT Terkait | Fungsi Service (`pembiayaan_service.py`) | Endpoint REST API v1 | `operation_id` | Hak Akses |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | `PembiayaanController.ambilMarginSementara` | `pembiayaan/ajukan_pembiayaan.html` | `ambil_margin_sementara()` | Tersedia di `referensi-pengajuan` & `simulasi` (`PND-01`) | — | Internal service |
| 2 | `PembiayaanController.generateNoPembiayaan`, `PembiayaanController.hitungNoAntrean` | `pembiayaan/ajukan_pembiayaan.html` | `generate_no_pembiayaan()`, `hitung_no_antrean()` | Otomatis di `POST /api/v1/pembiayaan/ajukan/` | — | Internal service |
| 3 | `ajukan_pembiayaan_view` (`GET`: daftar 3 akad, status periode tanggal 1–20, estimasi antrean, margin sementara, pilihan tenor & jenis agunan) | `pembiayaan/ajukan_pembiayaan.html` (WD-19, WD-20, WD-21) | `ambil_referensi_pengajuan()` | `GET /api/v1/pembiayaan/referensi-pengajuan/` | `pembiayaan_referensi_pengajuan` | `IsAnggota` |
| 4 | `PembiayaanController.simulasiPembiayaan` | `pembiayaan/ajukan_pembiayaan.html` (WD-20 — Pratinjau Angsuran) | `simulasi_pembiayaan()` | `POST /api/v1/pembiayaan/simulasi/` | `pembiayaan_simulasi` | `IsAnggota` |
| 5 | `PembiayaanController.ajukanPembiayaan`, `PembiayaanController.inputAgunan`, `ajukan_pembiayaan_view` (`POST`) | `pembiayaan/ajukan_pembiayaan.html` (WD-19 s.d. WD-21) | `ajukan_pembiayaan()`, `input_agunan()` | `POST /api/v1/pembiayaan/ajukan/` | `pembiayaan_ajukan` | `IsAnggota` |
| 6 | Akses berkas dokumen agunan terotorisasi | `pembiayaan/detail_pembiayaan.html` | `ambil_berkas_agunan()` | `GET /api/v1/pembiayaan/agunan/{agunan_id}/berkas/` | `pembiayaan_agunan_berkas` | `IsBendaharaAtauKetua` atau Anggota pemilik pembiayaan |

## 2. Bagian yang Dijadwalkan pada Tahap 12B & Tahap 13

| No | Fungsi / View Lama (`pembiayaan_controller.py`) | Template MVT Terkait | Tahap Target |
| :---: | --- | --- | :---: |
| 7 | `daftar_pembiayaan_pengurus_view`, `ekspor_pembiayaan_excel_view` | `pembiayaan/daftar_pembiayaan.html` (WD-08) | Tahap 12B |
| 8 | `pembiayaan_saya_anggota_view` | `pembiayaan/pembiayaan_saya.html` | Tahap 12B |
| 9 | `detail_pembiayaan_view` | `pembiayaan/detail_pembiayaan.html` (WD-09) | Tahap 12B |
| 10 | `PembiayaanController.verifikasiBendahara`, `verifikasi_bendahara_view` | `pembiayaan/detail_pembiayaan.html` | Tahap 12B |
| 11 | `PembiayaanController.setujuiPengeluaranKas`, `persetujuan_kas_view`, `proses_persetujuan_kas_view` | `pembiayaan/persetujuan_kas.html` (WD-18 & Konfirmasi Persetujuan) | Tahap 12B |
| 12 | `PembiayaanController.catatRealisasiPencairan`, `catat_realisasi_pencairan_view` | `pembiayaan/detail_pembiayaan.html` | Tahap 12B |
| 13 | `PembiayaanController.catatPembayaranAngsuran`, `PembiayaanController.konfirmasiPelunasanBatch` | `angsuran/kelola_angsuran.html`, `angsuran/rekap_potong_gaji.html` | Tahap 13 |

## 3. Catatan Aturan Bisnis, PENDING & Konsistensi

1. **Periode Pengajuan (`BR-01`):** Pengajuan hanya dibuka tanggal **1 s.d. 20** setiap bulan. Tanggal pengajuan pada API selalu ditentukan server (`ambil_tanggal_hari_ini()`), bukan dari input klien. Pengajuan di luar tanggal 1–20 ditolak dengan HTTP `400`.
2. **Simulasi Margin Flat (`FR-FIN-02`, `BR-02`, `PND-01`, `PND-02`, `PND-06`):**
   - Seluruh perhitungan simulasi dilakukan di server melalui `Pembiayaan.hitungSimulasiMarginFlat` / `hitungRincianAngsuran` berpresisi `Decimal(15,2)` `ROUND_HALF_UP` (angsuran terakhir menyerap sisa pembulatan pokok). Frontend dilarang menghitung ulang nominal di browser.
   - Tenor wajib `1` s.d. `72` bulan (`tenor_maks_bulan` pada `JenisAkad`).
   - Margin default dibaca dari `settings.MARGIN_PERSEN_SEMENTARA` dan diekspos bersama penanda eksplisit **`PND-01`** (*Margin sementara — belum dikonfirmasi koperasi*).
   - Akad **Hawalah** tetap memakai rumus margin flat yang sama dengan Murabahah/Ijarah dan diekspos bersama penanda **`PND-02`**.
3. **Agunan Wajib > Rp70.000.000 (`FR-FIN-03`, `BR-03`, `PND-05`):**
   - Nominal tepat `Rp70.000.000,00` (`harga_pokok <= plafon_tanpa_agunan`) lolos tanpa agunan.
   - Nominal `> Rp70.000.000,00` (mis. `Rp70.000.001,00`) wajib melampirkan data agunan (`jenis_agunan`, `no_registrasi`, dan berkas unggahan `berkas_agunan` pada API).
   - Validasi berkas agunan: hanya ekstensi `.pdf`, `.jpg`, `.jpeg`, `.png`, tidak kosong, ukuran maksimal **5 MB**.
4. **Kunci Baris & Pencegahan Pengajuan Ganda (`AGENTS.md` 4.F):**
   - `ajukan_pembiayaan()` membungkus proses di dalam `transaction.atomic()` + `Anggota.objects.select_for_update().get(pk=anggota.id)`, memverifikasi ulang status `AKTIF` di dalam kunci, membangkitkan nomor pembiayaan & antrean secara aman, dan mendukung `idempotency_key` (body/header `Idempotency-Key`) agar pengiriman ganda cepat ditolak.
5. **Audit Trail:** Setiap pengajuan dan lampiran agunan dicatat ke `AuditTrailLog` (`AJUKAN_PEMBIAYAAN` & `INPUT_AGUNAN`).
