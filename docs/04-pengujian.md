### 2. `docs/04-pengujian.md`

```markdown
# 04. Rencana & Laporan Pengujian – PustakaPinjam

Dokumen ini mencatat skenario pengujian wajib sesuai proposal (PPPTIK Kelompok 10 | IF702) beserta tempat melampirkan bukti tangkapan layar di folder `docs/screenshots/`.

## 1. Lingkungan Pengujian

- **Runtime:** Node.js `26.x` (lokal Windows & produksi Vercel)
- **Database:** MySQL 8 lokal / TiDB Cloud Starter
- **Alat Uji:** Postman, Browser (Chrome/Edge), Query SQL verifikasi
- **Data Uji:** `database/seed.sql` + `database/seed-users.js` (termasuk `BK-019` dan `BK-020` dengan `stok_tersedia = 0`)

## 2. Tabel Skenario Uji Wajib (Sesuai Proposal)

| No     | Skenario                                                    | Akun Uji                  | Langkah Singkat                                                                               | Hasil yang Diharapkan                                                                                                                             | Status            | Bukti                                         |
| ------ | ----------------------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------- |
| **1a** | Peminjam meminjam buku yang tersedia (`BK-001`, stok > 0)   | `peminjam` lalu `petugas` | `POST /api/loans` (`book_id` = BK-001) → `petugas` menjalankan `PATCH /api/loans/:id/approve` | Pengajuan & serah-terima berhasil (`201`/`200`); `stok_tersedia` berkurang 1 di DB                                                                | `[ ] Belum Diuji` | `docs/screenshots/uji-01a-stok-berkurang.png` |
| **1b** | Peminjam mencoba meminjam buku berstok `0` (`BK-019`)       | `peminjam`                | `POST /api/loans` (`book_id` = BK-019)                                                        | Ditolak (`409 Conflict`) dengan pesan jelas bahwa stok habis; tidak ada transaksi baru                                                            | `[ ] Belum Diuji` | `docs/screenshots/uji-01b-stok-habis.png`     |
| **2**  | Buku dikembalikan melewati jatuh tempo (3 hari)             | `petugas`                 | Ubah `tanggal_jatuh_tempo` data uji menjadi H-3 → jalankan `PATCH /api/loans/:id/return`      | Status menjadi `dikembalikan`, `stok_tersedia` bertambah 1, baris `fines` terbuat dengan `hari_terlambat = 3` dan `total_denda = 3 * 2000 = 6000` | `[ ] Belum Diuji` | `docs/screenshots/uji-02-denda-3-hari.png`    |
| **3**  | Peminjam mencoba mengakses endpoint/halaman petugas & admin | `peminjam`                | Akses `POST /api/books`, `GET /api/reports/summary`, dan `PUT /api/settings`                  | Semua akses ditolak dengan HTTP `403 Forbidden`                                                                                                   | `[ ] Belum Diuji` | `docs/screenshots/uji-03-rbac-403.png`        |

## 3. Skenario Uji Tambahan (Keamanan & Edge Case)

| No    | Skenario                    | Langkah                                                                                   | Hasil yang Diharapkan                                                                 | Status            |
| ----- | --------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------- |
| **4** | Anti _double-return_        | Jalankan `PATCH /api/loans/:id/return` dua kali pada ID yang sama                         | Panggilan pertama `200`, panggilan kedua ditolak `409`; stok tidak bertambah dua kali | `[ ] Belum Diuji` |
| **5** | Batas maksimal pinjam aktif | Peminjam sudah memiliki 3 buku `dipinjam`, lalu mengajukan/di-approve buku ke-4           | Ditolak (`409 Conflict`) karena batas `maks_buku_aktif = 3`                           | `[ ] Belum Diuji` |
| **6** | Ekspor laporan PDF & CSV    | Login sebagai `admin`, akses `GET /api/reports/export?type=csv&report=loans` & `type=pdf` | File terunduh valid tanpa menulis ke disk server                                      | `[ ] Belum Diuji` |

## 4. Ringkasan Hasil Pengujian

- **Tanggal uji terakhir:** _(isi saat UTS / Tugas 2)_
- **Penguji:** Ahmad Rifai / Agung Firdaus / Saifin Nuha
- **Catatan temuan / bug:** _(tautkan ke GitHub Issue jika ada)_
```
