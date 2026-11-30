# Inventaris API Modul Pembiayaan Syariah (Tahap 12A & Tahap 12B)

Dokumen pemetaan sumber tunggal logika bisnis dari controller MVT lama (`backend/koperasi/controllers/pembiayaan_controller.py`) ke service (`backend/koperasi/services/pembiayaan_service.py`) dan endpoint REST API v1 (`backend/koperasi/api/v1/`).

## 1. Pemetaan Fungsi Lama → Service → Endpoint (Tahap 12A — Simulasi, Pengajuan, Agunan)

| No | Fungsi / View Lama (`pembiayaan_controller.py`) | Template MVT Terkait | Fungsi Service (`pembiayaan_service.py`) | Endpoint REST API v1 | `operation_id` | Hak Akses |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | `PembiayaanController.ambilMarginSementara` | `pembiayaan/ajukan_pembiayaan.html` | `ambil_margin_sementara()` | Tersedia di `referensi-pengajuan` & `simulasi` (`PND-01`) | — | Internal service |
| 2 | `PembiayaanController.generateNoPembiayaan`, `PembiayaanController.hitungNoAntrean` | `pembiayaan/ajukan_pembiayaan.html` | `generate_no_pembiayaan()`, `hitung_no_antrean()` | Otomatis di `POST /api/v1/pembiayaan/ajukan/` | — | Internal service |
| 3 | `ajukan_pembiayaan_view` (`GET`: daftar 3 akad, status periode tanggal 1–20, estimasi antrean, margin sementara, pilihan tenor & jenis agunan) | `pembiayaan/ajukan_pembiayaan.html` (WD-19, WD-20, WD-21) | `ambil_referensi_pengajuan()` | `GET /api/v1/pembiayaan/referensi-pengajuan/` | `pembiayaan_referensi_pengajuan` | `IsAnggota` |
| 4 | `PembiayaanController.simulasiPembiayaan` | `pembiayaan/ajukan_pembiayaan.html` (WD-20 — Pratinjau Angsuran) | `simulasi_pembiayaan()` | `POST /api/v1/pembiayaan/simulasi/` | `pembiayaan_simulasi` | `IsAnggota` |
| 5 | `PembiayaanController.ajukanPembiayaan`, `PembiayaanController.inputAgunan`, `ajukan_pembiayaan_view` (`POST`) | `pembiayaan/ajukan_pembiayaan.html` (WD-19 s.d. WD-21) | `ajukan_pembiayaan()`, `input_agunan()` | `POST /api/v1/pembiayaan/ajukan/` | `pembiayaan_ajukan` | `IsAnggota` |
| 6 | Akses berkas dokumen agunan terotorisasi | `pembiayaan/detail_pembiayaan.html` | `ambil_berkas_agunan()` | `GET /api/v1/pembiayaan/agunan/{agunan_id}/berkas/` | `pembiayaan_agunan_berkas` | `IsBendaharaAtauKetua` atau Anggota pemilik pembiayaan |

## 2. Pemetaan Fungsi Lama → Service → Endpoint (Tahap 12B — Daftar, Detail, Persetujuan Kas, Realisasi)

| No | Fungsi / View Lama (`pembiayaan_controller.py`) | Template MVT Terkait | Fungsi Service (`pembiayaan_service.py`) | Endpoint REST API v1 | `operation_id` | Hak Akses |
| :---: | --- | --- | --- | --- | --- | --- |
| 7 | `_rakit_baris_pembiayaan` | `daftar_pembiayaan.html`, `pembiayaan_saya.html`, `persetujuan_kas.html` | `rakit_baris_pembiayaan()` | Dipakai internal pada seluruh endpoint daftar | — | Internal service |
| 8 | `daftar_pembiayaan_pengurus_view` (4 kartu statistik) | `pembiayaan/daftar_pembiayaan.html` (WD-08) | `ambil_ringkasan_daftar_pembiayaan()` | `GET /api/v1/pembiayaan/ringkasan/` | `pembiayaan_ringkasan` | `IsBendaharaAtauKetua` |
| 9 | `daftar_pembiayaan_pengurus_view` (daftar berfilter `q`, `akad`, `status`, berpaginasi) | `pembiayaan/daftar_pembiayaan.html` (WD-08) | `ambil_queryset_pembiayaan()` | `GET /api/v1/pembiayaan/` | `pembiayaan_list` | `IsBendaharaAtauKetua` |
| 10 | `ekspor_pembiayaan_excel_view` | `pembiayaan/daftar_pembiayaan.html` (WD-08) | `buat_excel_daftar_pembiayaan()` | `GET /api/v1/pembiayaan/ekspor/` | `pembiayaan_ekspor` | `IsBendaharaAtauKetua` (`FileResponse` `.xlsx`) |
| 11 | `pembiayaan_saya_anggota_view` (ringkasan pribadi anggota) | `pembiayaan/pembiayaan_saya.html` | `ambil_ringkasan_pembiayaan_saya()` | `GET /api/v1/pembiayaan/saya/ringkasan/` | `pembiayaan_saya_ringkasan` | `IsAnggota` |
| 12 | `pembiayaan_saya_anggota_view` (daftar kontrak pribadi) | `pembiayaan/pembiayaan_saya.html` | `ambil_queryset_pembiayaan_saya()` | `GET /api/v1/pembiayaan/saya/` | `pembiayaan_saya_list` | `IsAnggota` |
| 13 | `detail_pembiayaan_view` (ringkasan akad, jadwal/pratinjau angsuran, agunan, stepper persetujuan, realisasi) | `pembiayaan/detail_pembiayaan.html` (WD-09) | `ambil_detail_pembiayaan()` | `GET /api/v1/pembiayaan/{pembiayaan_id}/` | `pembiayaan_detail` | `IsBendaharaAtauKetua` atau Anggota pemilik pembiayaan |
| 14 | `PembiayaanController.verifikasiBendahara`, `verifikasi_bendahara_view` | `pembiayaan/detail_pembiayaan.html` (WD-09) | `verifikasi_bendahara()` | `POST /api/v1/pembiayaan/{pembiayaan_id}/verifikasi/` | `pembiayaan_verifikasi` | `IsBendahara` |
| 15 | `persetujuan_kas_view` (3 kartu statistik) | `pembiayaan/persetujuan_kas.html` (WD-18) | `ambil_ringkasan_persetujuan_kas()` | `GET /api/v1/pembiayaan/persetujuan-kas/ringkasan/` | `pembiayaan_persetujuan_kas_ringkasan` | `IsBendaharaAtauKetua` |
| 16 | `persetujuan_kas_view` (daftar prioritas persetujuan kas) | `pembiayaan/persetujuan_kas.html` (WD-18) | `ambil_daftar_persetujuan_kas()` | `GET /api/v1/pembiayaan/persetujuan-kas/` | `pembiayaan_persetujuan_kas_list` | `IsBendaharaAtauKetua` |
| 17 | `PembiayaanController.setujuiPengeluaranKas`, `proses_persetujuan_kas_view` | `pembiayaan/persetujuan_kas.html` (WD-18 & Konfirmasi Persetujuan) | `setujui_pengeluaran_kas()` | `POST /api/v1/pembiayaan/{pembiayaan_id}/persetujuan-kas/` | `pembiayaan_persetujuan_kas_proses` | `IsKetua` |
| 18 | `PembiayaanController.catatRealisasiPencairan`, `catat_realisasi_pencairan_view` | `pembiayaan/detail_pembiayaan.html` (WD-09) | `catat_realisasi_pencairan()` | `POST /api/v1/pembiayaan/{pembiayaan_id}/realisasi/` | `pembiayaan_realisasi` | `IsBendahara` |
| 19 | Akses berkas bukti transfer realisasi pencairan terotorisasi | `pembiayaan/detail_pembiayaan.html` (WD-09) | `ambil_berkas_realisasi()` | `GET /api/v1/pembiayaan/{pembiayaan_id}/realisasi/bukti/` | `pembiayaan_realisasi_bukti` | `IsBendaharaAtauKetua` atau Anggota pemilik pembiayaan |

## 3. Bagian yang Dijadwalkan pada Tahap 13

| No | Fungsi / View Lama (`pembiayaan_controller.py`) | Template MVT Terkait | Tahap Target |
| :---: | --- | --- | :---: |
| 20 | `PembiayaanController.catatPembayaranAngsuran`, `PembiayaanController.konfirmasiPelunasanBatch` | `angsuran/kelola_angsuran.html`, `angsuran/rekap_potong_gaji.html` | Tahap 13 |

## 4. Catatan Aturan Bisnis, PENDING & Konsistensi

1. **Periode Pengajuan (`BR-01`):** Pengajuan hanya dibuka tanggal **1 s.d. 20** setiap bulan. Tanggal pengajuan pada API selalu ditentukan server (`ambil_tanggal_hari_ini()`), bukan dari input klien. Pengajuan di luar tanggal 1–20 ditolak dengan HTTP `400`.
2. **Simulasi Margin Flat (`FR-FIN-02`, `BR-02`, `PND-01`, `PND-02`, `PND-06`):**
   - Seluruh perhitungan simulasi dan jadwal angsuran dilakukan di server melalui `Pembiayaan.hitungRincianAngsuran` / `hitungSimulasiMarginFlat` berpresisi `Decimal(15,2)` `ROUND_HALF_UP` (angsuran terakhir menyerap sisa pembulatan pokok sehingga `sum(jumlah_angsuran) == total_kewajiban` dan `sum(porsi_pokok) == harga_pokok`). Frontend dilarang menghitung ulang nominal di browser.
   - Tenor wajib `1` s.d. `72` bulan (`tenor_maks_bulan` pada `JenisAkad`).
   - Margin default dibaca dari `settings.MARGIN_PERSEN_SEMENTARA` dan diekspos bersama penanda eksplisit **`PND-01`** (*Margin sementara — belum dikonfirmasi koperasi*).
   - Akad **Hawalah** tetap memakai rumus margin flat yang sama dengan Murabahah/Ijarah dan diekspos bersama penanda **`PND-02`**.
3. **Agunan Wajib > Rp70.000.000 (`FR-FIN-03`, `BR-03`, `PND-05`):**
   - Nominal tepat `Rp70.000.000,00` (`harga_pokok <= plafon_tanpa_agunan`) lolos tanpa agunan.
   - Nominal `> Rp70.000.000,00` (mis. `Rp70.000.001,00`) wajib melampirkan data agunan (`jenis_agunan`, `no_registrasi`, dan berkas unggahan `berkas_agunan` pada API).
   - Validasi berkas agunan & bukti realisasi: hanya ekstensi `.pdf`, `.jpg`, `.jpeg`, `.png`, tidak kosong, ukuran maksimal **5 MB**.
4. **Two-Man Rule, Kunci Baris & Pencegahan Aksi Ganda (`BR-04`, `BR-05`, `AGENTS.md` 4.F):**
   - **Verifikasi Level 1 (Bendahara):** `verifikasi_bendahara()` membungkus perubahan status dalam `transaction.atomic()` + `Pembiayaan.objects.select_for_update()`. Hanya menerima status `MENUNGGU_VERIFIKASI` agar verifikasi ulang/ganda ditolak.
   - **Persetujuan Pengeluaran Kas Level 2 (Ketua):** `setujui_pengeluaran_kas()` hanya dapat dieksekusi peran `KETUA` (Bendahara & Anggota ditolak `403`). Di dalam `transaction.atomic()` + `select_for_update()`, hanya menerima status `MENUNGGU_VERIFIKASI` atau `MENUNGGU_PERSETUJUAN_KETUA`; persetujuan/penolakan ganda ditolak dengan HTTP `400`.
   - **Realisasi Pencairan Off-System (Bendahara):** `catat_realisasi_pencairan()` hanya dapat dieksekusi peran `BENDAHARA` (Ketua & Anggota ditolak `403`). Di dalam `transaction.atomic()` + `select_for_update()`, wajib berstatus `DISETUJUI_KETUA` dan belum memiliki `RealisasiPencairan` (realisasi sebelum persetujuan Ketua atau realisasi ganda ditolak `400`). Setelah tercatat, status berpindah ke `AKTIF` dan kartu `JadwalAngsuran` diterbitkan otomatis (`PND-07`: bulan berikutnya tanggal 24).
5. **Ekspor Excel Tanpa `float()` (`AGENTS.md` 4.E):** `buat_excel_daftar_pembiayaan()` menulis `Decimal` langsung ke sel `openpyxl` dengan `number_format = '#,##0.00'`.
6. **Audit Trail:** Setiap aksi pengajuan (`AJUKAN_PEMBIAYAAN`), lampiran agunan (`INPUT_AGUNAN`), verifikasi Bendahara (`VERIFIKASI_PEMBIAYAAN_BENDAHARA`), persetujuan kas Ketua (`OTORISASI_KAS_KETUA`), dan realisasi pencairan (`REALISASI_PENCAIRAN_PEMBIAYAAN`) dicatat ke `AuditTrailLog`.
