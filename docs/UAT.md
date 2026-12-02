# Dokumen User Acceptance Testing (UAT) — SI-KKPRIS

**Nama Sistem:** Sistem Informasi Pembiayaan dan Koperasi Syariah (SI-KKPRIS)  
**Mitra:** Koperasi Syariah KKPRIS SMK Negeri 1 Kota Solok  
**Arsitektur:** Django REST Framework (`/api/v1/`) + React SPA (`frontend/`) + MySQL 8.x  
**Tanggal Pengujian:** `____ / ____ / 2026`

---

## 1. Akun Uji (Data Dummy)

> Password akun dummy diatur pada `backend/.env` (`SEED_PASSWORD`) saat menjalankan `python manage.py seed_master --with-demo`.

| Peran | Username | Nomor Anggota | Lingkup Akses Utama |
| --- | --- | --- | --- |
| **Ketua Koperasi** | `ketua01` | — | Dashboard, Persetujuan Kas (*Two-Man Rule*), Data Anggota, Simpanan (baca), Pembiayaan (baca), Rekap Gaji (baca), Laporan Keuangan, Audit Trail Log |
| **Bendahara** | `bendahara01` | — | Dashboard, Kelola Anggota & Verifikasi Resign, Kelola Simpanan, Verifikasi & Realisasi Pembiayaan, Kelola Angsuran, Rekap Potong Gaji (Tgl 24), Notifikasi Tagihan (Tgl 10), Laporan Keuangan |
| **Anggota** | `anggota01` | `KKP-2026-001` | Beranda Anggota, Simpanan Saya, Pembiayaan Saya, Ajukan Pembiayaan, Ajukan Pengunduran Diri, Unduh Kuitansi Milik Sendiri |

---

## 2. Skenario Pengujian Penerimaan Pengguna (`UC-01` s.d. `UC-15`)

| ID | Use Case | Peran | Prasyarat | Langkah Uji | Hasil Diharapkan | Hasil (Lulus/Gagal) | Catatan |
| :---: | --- | --- | --- | --- | --- | :---: | --- |
| UAT-01 | `UC-01` Login & Session | Semua Peran | Akun seed aktif | 1. Buka `/login`<br>2. Uji password salah<br>3. Login dengan `bendahara01`, `ketua01`, `anggota01`<br>4. Muat ulang halaman (`F5`) | 1. Galat Bahasa Indonesia muncul saat salah<br>2. Dialihkan ke `/dashboard` (pengurus) atau `/beranda` (anggota)<br>3. Sesi tetap pulih lewat cookie refresh `httpOnly` | | |
| UAT-02 | `UC-01` Logout & Proteksi Peran | Semua Peran | Sudah login | 1. Anggota mencoba buka `/anggota` atau `/audit-trail`<br>2. Bendahara mencoba buka `/persetujuan-kas` atau `/audit-trail`<br>3. Klik tombol **Keluar** | 1. Halaman menampilkan **403 Akses Ditolak**<br>2. Setelah keluar, kembali ke `/login` dan refresh cookie terhapus | | |
| UAT-03 | `UC-02` Tambah Anggota Baru | Bendahara | Login `bendahara01` | 1. Buka `/anggota` → klik **+ Anggota Baru**<br>2. Isi NIK 16 digit, nama, status kepegawaian, skema setoran awal<br>3. Simpan | Nomor anggota otomatis (`KKP-YYYY-NNN`), akun login terbuat, setoran awal SPK/SKH tercatat di simpanan | | |
| UAT-04 | `UC-03` Edit & Nonaktifkan Anggota | Bendahara | Ada anggota uji | 1. Pada `/anggota`, klik **Ubah** data anggota<br>2. Klik **Nonaktifkan** pada anggota uji dan konfirmasi dialog | Perubahan tersimpan; anggota non-aktif tidak dapat login atau mengajukan transaksi baru | | |
| UAT-05 | `UC-04` Ajukan Pengunduran Diri | Anggota | Login `anggota01` | 1. Buka `/pengunduran-diri`<br>2. Pilih alasan, isi keterangan, unggah surat (PDF/JPG/PNG ≤ 5 MB)<br>3. Kirim permohonan | Estimasi kliring (total simpanan − total kewajiban) tampil, status permohonan `MENUNGGU` | | |
| UAT-06 | `UC-04` Verifikasi Kliring Resign | Bendahara | Ada pengajuan resign `MENUNGGU` | 1. Buka `/anggota/verifikasi-resign`<br>2. Periksa kalkulasi kliring (selisih lebih/kurang)<br>3. Unduh berkas surat & klik **Verifikasi** (konfirmasi) | Kliring dihitung eksak di server; status anggota terkunci `NON_AKTIF_KELUAR`; klik ganda ditolak | | |
| UAT-07 | `UC-05` Setor & Tarik Simpanan | Bendahara | Login `bendahara01` | 1. Buka `/simpanan` → **+ Transaksi Baru**<br>2. Setor ke Simpanan Hari Raya (`SHR`)<br>3. Tarik dari `SHR` ≤ saldo (konfirmasi)<br>4. Coba tarik Simpanan Pokok/Wajib/Khusus & tarik > saldo | Setor/tarik sukarela sukses dan saldo sesudah benar; tarik simpanan terkunci (`BR-08`) dan tarik melebihi saldo ditolak server | | |
| UAT-08 | `UC-06` Lihat Simpanan Saya | Anggota | Login `anggota01` | Buka `/simpanan-saya` | 5 kartu saldo (Pokok, Wajib, Khusus, Hari Raya, Berencana) + ringkasan terkunci vs sukarela & mutasi pribadi tampil | | |
| UAT-09 | `UC-07` Simulasi & Ajukan Pembiayaan | Anggota | Login `anggota01`, tanggal uji 1–20 | 1. Buka `/pembiayaan/ajukan`<br>2. Pilih akad (catatan `PND-02` untuk Hawalah)<br>3. Uji pokok Rp70.000.000 (tanpa agunan) vs Rp70.000.001 (wajib agunan + unggah berkas)<br>4. Uji tenor > 72 atau tanggal > 20 | Simulasi 100% dari server dengan penanda **`PND-01`**; pokok > Rp70 juta mewajibkan agunan + ProgressBar unggah; tenor > 72 & tanggal 21–31 ditolak | | |
| UAT-10 | `UC-08` Verifikasi Administrasi & Antrean | Bendahara | Ada pengajuan `DIAJUKAN` | Buka `/pembiayaan/:id`, tinjau ringkasan akad & agunan, lakukan verifikasi Level 1 | Status naik ke `MENUNGGU_PERSETUJUAN_KETUA` dan nomor antrean tampil | | |
| UAT-11 | `UC-09` Persetujuan Kas Ketua (*Two-Man Rule*) | Ketua | Login `ketua01`, ada pengajuan menunggu Ketua | 1. Buka `/persetujuan-kas`<br>2. Klik proses & konfirmasi di dialog **Konfirmasi Persetujuan**<br>3. Coba klik setujui dua kali | Status berubah ke `DISETUJUI_KETUA`; Bendahara ditolak jika mencoba mengakses `/persetujuan-kas`; aksi ganda ditolak | | |
| UAT-12 | `UC-10` Realisasi Pencairan *Off-System* | Bendahara | Login `bendahara01` | 1. Coba catat realisasi pada pembiayaan yang belum disetujui Ketua<br>2. Catat realisasi pada pembiayaan `DISETUJUI_KETUA` | Langkah 1 ditolak (*Two-Man Rule*); Langkah 2 mengaktifkan kontrak (`AKTIF`) dan menerbitkan `JadwalAngsuran` (sisa pembulatan di angsuran terakhir) | | |
| UAT-13 | `UC-11` Kelola & Bayar Angsuran | Bendahara | Login `bendahara01`, ada kontrak `AKTIF` | 1. Buka `/angsuran`, filter anggota & akad<br>2. Klik **Catat Pembayaran** pada jadwal `BELUM_LUNAS`<br>3. Konfirmasi & coba bayar jadwal sama ulang | Status jadwal menjadi `LUNAS`, dialog bukti bayar tampil, bayar ulang jadwal lunas ditolak | | |
| UAT-14 | `UC-12` Rekap Potong Gaji Tgl 24 | Bendahara & Ketua | Ada anggota aktif / angsuran jatuh tempo | 1. Buka `/rekap-gaji`, klik **Generate Rekap**<br>2. Ubah Belanja Toko salah satu anggota<br>3. Unduh Excel (`.xlsx`) & PDF (`.pdf`)<br>4. Klik **Konfirmasi Lunas Kolektif** | Total tagihan terhitung tepat (SWJ Rp150.000 + Angsuran + Toko); Excel/PDF sama dengan layar; lunas kolektif membukukan SWJ & melunasi angsuran | | |
| UAT-15 | `UC-13` Cetak & Unduh Kuitansi PDF | Bendahara, Ketua, Anggota | Ada transaksi simpanan/angsuran | 1. Buka dialog detail transaksi simpanan / bukti pembayaran angsuran / ikon cetak<br>2. Klik **Unduh PDF**<br>3. Anggota coba akses URL kuitansi anggota lain | Berkas `Kuitansi_*.pdf` terunduh rapi tanpa tombol cetak/emoji; akses kuitansi milik anggota lain ditolak `403` | | |
| UAT-16 | `UC-14` Notifikasi Tagihan Tgl 10 | Bendahara | Login `bendahara01` | 1. Buka `/notifikasi`<br>2. Pilih penerima, kanal (`WHATSAPP`/`EMAIL`), jadwal tgl 10, pratinjau pesan<br>3. Klik **Kirim Notifikasi** (konfirmasi) | Daftar penerima jatuh tempo & penanda **`PND-10`** tampil; log pengiriman tercatat ke riwayat | | |
| UAT-17 | `UC-15` Laporan Keuangan & RAT | Bendahara & Ketua | Login pengurus | 1. Buka `/laporan`<br>2. Pindah 3 tab (`Simpanan`, `Pembiayaan`, `Kas Masuk/Keluar`) & filter `TW3` / `TAHUNAN`<br>3. Ekspor Excel (`.xlsx`) & PDF (`.pdf`) | 3 kartu Debit/Kredit/Saldo, grafik triwulan, ikhtisar Neraca/SHU berlabel **Format sementara (`PND-09`)**, dan ekspor PDF/Excel berhasil | | |
| UAT-18 | `UC-15` Audit Trail Log (*Append-Only*) | Ketua (uji tolak Bendahara/Anggota) | Login `ketua01`, `bendahara01` | 1. `bendahara01` mencoba buka `/audit-trail`<br>2. `ketua01` buka `/audit-trail`, uji filter kata kunci, pengguna, aksi, peran, tanggal | `bendahara01` ditolak `403`; `ketua01` melihat log lengkap & seluruh filter + paginasi bekerja akurat | | |

---

## 3. Ringkasan Status Aturan Bisnis `PENDING` (Belum Dikonfirmasi Mitra)

| Kode | Topik | Perilaku Sistem Saat Ini | Status |
| --- | --- | --- | :---: |
| `PND-01` | Besaran margin & satuannya | Menggunakan `MARGIN_PERSEN_SEMENTARA` dari konfigurasi (`env`), ditandai banner di UI | ⏳ |
| `PND-02` | Perlakuan akad Hawalah | Menggunakan rumus margin flat yang sama, ditandai di UI | ⏳ |
| `PND-03` | Alur nyata Murabahah & Ijarah | Mengikuti isian `harga_pokok` dan `tujuan_pembiayaan` | ⏳ |
| `PND-04` | Limit pembiayaan per anggota | Belum ada pembatasan kuota/plafon per masa dinas | ⏳ |
| `PND-05` | Jenis & nilai taksiran minimal agunan | Agunan wajib bila pokok > Rp70.000.000 (`BPKB_MOTOR`/`BPKB_MOBIL`/`SERTIFIKAT_TANAH_RUMAH`/`LAINNYA`) | ⏳ |
| `PND-06` | Aturan pembulatan angsuran | Pembulatan 2 desimal `ROUND_HALF_UP`, sisa diserap angsuran terakhir | ⏳ |
| `PND-07` | Awal angsuran setelah pencairan | Bulan berikutnya tanggal 24 | ⏳ |
| `PND-08` | Potongan pelunasan dipercepat (*muqashah*) | Kolom `potongan_margin` tersedia apa adanya tanpa rumus otomatis | ⏳ |
| `PND-09` | Rumus pembagian SHU & format neraca RAT | Persentase contoh 40%/25%/20%/15% ditandai **Format sementara (`PND-09`)** | ⏳ |
| `PND-10` | Kanal & mekanisme kirim notifikasi tanggal 10 | Pencatatan log internal WA/Email tanpa integrasi gateway eksternal | ⏳ |
| `PND-11` | Arsitektur aplikasi (DRF + React + Postman + Swagger) | Diputuskan DRF + React + Vite + Tailwind | ✅ |
| `PND-12` | Validasi kepatuhan syariah oleh pembimbing | Menunggu tinjauan akhir | ⏳ |

---

## 4. Lembar Pengesahan & Tanda Tangan Mitra

Dengan ini kami menyatakan telah menyaksikan, menguji, dan menerima hasil uji fungsi aplikasi **SI-KKPRIS** sesuai skenario di atas, dengan catatan aturan berstatus `PENDING` (`PND-01` s.d. `PND-10`, `PND-12`) dicatat untuk penyesuaian pasca-konfirmasi resmi.

| Peran | Nama | Tanda Tangan | Tanggal |
| --- | --- | --- | --- |
| **Bendahara Koperasi KKPRIS (Mitra)** | Eni Mailiza, S.ST, M.Pd.E | `_________________________` | `____ / ____ / 2026` |
| **Ketua Koperasi KKPRIS** | `_________________________` | `_________________________` | `____ / ____ / 2026` |
| **Pengembang Sistem (Mahasiswa)** | Zikra Revanzha (NIM: 2411082025) | `_________________________` | `____ / ____ / 2026` |
