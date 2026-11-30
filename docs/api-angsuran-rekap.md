# Inventaris API Modul Angsuran, Rekap Potong Gaji & Notifikasi Tagihan (Tahap 13)

Dokumen pemetaan sumber tunggal logika bisnis dari controller MVT lama (`backend/koperasi/controllers/pembiayaan_controller.py` & `backend/koperasi/controllers/rekap_notifikasi_controller.py`) ke service (`backend/koperasi/services/rekap_notifikasi_service.py`) dan endpoint REST API v1 (`backend/koperasi/api/v1/`).

## 1. Pemetaan Fungsi Lama → Service → Endpoint (Tahap 13)

| No | Fungsi / View Lama | Template MVT Terkait | Fungsi Service (`rekap_notifikasi_service.py`) | Endpoint REST API v1 | `operation_id` | Hak Akses |
| :---: | --- | --- | --- | --- | --- | --- |
| 1 | `kelola_angsuran_view` (3 kartu statistik + opsi anggota, akad, pembiayaan, metode bayar) | `angsuran/kelola_angsuran.html` (WD-10) | `ambil_ringkasan_kelola_angsuran()` | `GET /api/v1/angsuran/ringkasan/` | `angsuran_ringkasan` | `IsBendaharaAtauKetua` |
| 2 | `kelola_angsuran_view` (daftar jadwal angsuran berfilter & berpaginasi) | `angsuran/kelola_angsuran.html` (WD-10) | `ambil_queryset_jadwal_angsuran()` | `GET /api/v1/angsuran/jadwal/` | `angsuran_jadwal_list` | `IsBendaharaAtauKetua` |
| 3 | `PembiayaanController.catatPembayaranAngsuran`, `catat_pembayaran_angsuran_view` | `angsuran/kelola_angsuran.html` (WD-10) | `catat_pembayaran_angsuran()` | `POST /api/v1/angsuran/jadwal/{jadwal_id}/bayar/` | `angsuran_jadwal_bayar` | `IsBendahara` |
| 4 | `rekap_potong_gaji_view` (header rekap aktif, pilihan periode, daftar rekap, total belanja toko) | `angsuran/rekap_potong_gaji.html` (WD-12) | `ambil_data_rekap_potong_gaji()` | `GET /api/v1/rekap-gaji/` | `rekap_gaji_list` | `IsBendaharaAtauKetua` |
| 5 | `rekap_potong_gaji_view` (tabel rincian potong gaji berpaginasi per anggota) | `angsuran/rekap_potong_gaji.html` (WD-12) | `ambil_queryset_detail_rekap()` | `GET /api/v1/rekap-gaji/{rekap_id}/rincian/` | `rekap_gaji_rincian_list` | `IsBendaharaAtauKetua` |
| 6 | `RekapNotifikasiController.generateRekapPotongGaji`, `generate_rekap_potong_gaji_view` | `angsuran/rekap_potong_gaji.html` (WD-12) | `generate_rekap_potong_gaji()` | `POST /api/v1/rekap-gaji/generate/` | `rekap_gaji_generate` | `IsBendahara` |
| 7 | `RekapNotifikasiController.perbaruiPotonganTambahanAnggota`, `update_potongan_toko_rekap_view` | `angsuran/rekap_potong_gaji.html` (WD-12) | `perbarui_potongan_tambahan_anggota()` | `PATCH /api/v1/rekap-gaji/detail/{detail_id}/potongan-toko/` | `rekap_gaji_detail_update_toko` | `IsBendahara` |
| 8 | `RekapNotifikasiController.konfirmasiPelunasanKolektif`, `PembiayaanController.konfirmasiPelunasanBatch`, `konfirmasi_lunas_rekap_gaji_view` | `angsuran/rekap_potong_gaji.html` (WD-12) | `konfirmasi_pelunasan_kolektif()`, `konfirmasi_pelunasan_batch()` | `POST /api/v1/rekap-gaji/{rekap_id}/konfirmasi-lunas/` | `rekap_gaji_konfirmasi_lunas` | `IsBendahara` |
| 9 | `RekapNotifikasiController.eksporFileRekapGaji`, `ekspor_rekap_potong_gaji_view` | `angsuran/rekap_potong_gaji_pdf.html` (WD-12) | `buat_dokumen_rekap_gaji()` | `GET /api/v1/rekap-gaji/{rekap_id}/ekspor/` | `rekap_gaji_ekspor` | `IsBendaharaAtauKetua` (`FileResponse` `.xlsx`/`.pdf`) |
| 10 | `notifikasi_tagihan_view` (`GET`: daftar penerima jatuh tempo, kanal, pilihan jadwal, template default) | `angsuran/notifikasi_tagihan.html` (WD-13) | `ambil_daftar_penerima_notifikasi()` | `GET /api/v1/notifikasi-tagihan/penerima/` | `notifikasi_tagihan_penerima` | `IsBendahara` |
| 11 | `notifikasi_tagihan_view` (`GET`: log riwayat notifikasi terkirim) | `angsuran/notifikasi_tagihan.html` (WD-13) | `ambil_queryset_riwayat_notifikasi()` | `GET /api/v1/notifikasi-tagihan/riwayat/` | `notifikasi_tagihan_riwayat` | `IsBendahara` |
| 12 | `RekapNotifikasiController.kirimNotifikasiTagihan`, `notifikasi_tagihan_view` (`POST`) | `angsuran/notifikasi_tagihan.html` (WD-13) | `kirim_notifikasi_tagihan()` | `POST /api/v1/notifikasi-tagihan/kirim/` | `notifikasi_tagihan_kirim` | `IsBendahara` |

## 2. Bagian yang Dijadwalkan pada Tahap 14A

| No | Fungsi / View Lama (`rekap_notifikasi_controller.py`) | Template MVT Terkait | Tahap Target |
| :---: | --- | --- | :---: |
| 13 | `cetak_kuitansi_angsuran_view` (`GET /angsuran/kuitansi/<no_kuitansi>/`) | `angsuran/kuitansi_angsuran_print.html`, `angsuran/kuitansi_angsuran_pdf.html` (WD-11) | Tahap 14A (endpoint PDF kuitansi) |

> Catatan: `cetak_kuitansi_angsuran_view` tetap dipertahankan pada controller/template MVT lama sampai Tahap 14B agar tes MVT lama (`test_09`, `test_17`) tetap lulus.

## 3. Catatan Aturan Bisnis, Kunci Baris & PENDING

1. **Pembayaran Angsuran (`UC-11`, `AGENTS.md` 4.F, `PND-08`):**
   - `catat_pembayaran_angsuran()` membungkus proses dalam `transaction.atomic()` dan mengunci baris `JadwalAngsuran.objects.select_for_update()`. Status `LUNAS` diperiksa **di dalam kunci** untuk menolak pembayaran ganda.
   - Bila seluruh `JadwalAngsuran` pada pembiayaan telah `LUNAS`, status `Pembiayaan` otomatis diperbarui menjadi `LUNAS`.
   - Field `potongan_margin` (*muqashah* / pelunasan dipercepat) dipertahankan apa adanya tanpa rumus baru dan ditandai **`PND-08`**.
2. **Rekap Potong Gaji Tanggal 24 (`UC-12`, `AGENTS.md` 4.E–F):**
   - Cut-off rekap selalu tanggal **24** setiap bulan (`YYYY-MM`).
   - `generate_rekap_potong_gaji()` mengunci header `RekapPotongGaji` jika sudah ada dan menolak *re-generate* bila status sudah `LUNAS_KOLEKTIF`. Simpanan Wajib memakai `JenisSimpanan.ambilJenisSimpananWajib()` (`Rp150.000,00`), sedangkan nilai `nominal_simpanan_sukarela` (Belanja Toko) yang sudah diisi sebelumnya dipertahankan saat *re-generate* ulang pada status `DIKUNCI`.
   - `perbarui_potongan_tambahan_anggota()` dan `konfirmasi_pelunasan_kolektif()` mengunci baris `RekapPotongGaji` (`select_for_update()`) serta mengecek `status_rekap != LUNAS_KOLEKTIF` di dalam kunci.
   - Saat pelunasan kolektif dikonfirmasi, untuk setiap anggota pada rekap: (a) membukukan setoran `SWJ` (`POTONG_GAJI`) secara idempoten dengan `Anggota.objects.select_for_update()`, dan (b) mencatat `PembayaranAngsuran` serta melunasi `JadwalAngsuran` terkait (`LUNAS`, dan `Pembiayaan` menjadi `LUNAS` bila tidak ada jadwal tersisa).
   - Ekspor Excel (`.xlsx`) menulis `Decimal` langsung ke sel `openpyxl` dengan `number_format = '#,##0.00'` (tanpa `float()`). Ekspor PDF memakai template terpisah `angsuran/rekap_potong_gaji_pdf.html`.
3. **Notifikasi Tagihan Tanggal 10 (`UC-14`, `PND-10`):**
   - Kanal pilihan (`WHATSAPP`, `EMAIL`) dan alur pengiriman tanggal 10 berstatus **`PND-10`**. Sistem mencatat log pengiriman internal ke `NotifikasiTagihan` + `AuditTrailLog` tanpa menambah integrasi eksternal baru.
