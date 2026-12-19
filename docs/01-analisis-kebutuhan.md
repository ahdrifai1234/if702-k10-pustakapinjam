# 01. Analisis Kebutuhan Sistem – PustakaPinjam

> **Slogan:** Pinjam buku, tanpa antre, tanpa ribet  
> **Mata Kuliah:** PPPTIK | Semester Ganjil 2026/2027  
> **Kelas / Kelompok:** IF702 – Kelompok 10 | Informatika PJJ S1 – Universitas Siber Asia

## 1. Latar Belakang & Masalah

Pencatatan peminjaman buku secara manual atau menggunakan spreadsheet terpisah menyebabkan status ketersediaan buku tidak akurat, perhitungan jatuh tempo dan denda rawan salah, serta anggota harus datang ke lokasi hanya untuk mengecek stok.

## 2. Tujuan Produk

Menyediakan sistem web terpusat untuk pencarian, peminjaman, pengembalian, dan perhitungan denda keterlambatan secara akurat dan _real-time_.

## 3. Aktor & Hak Akses (RBAC)

| Peran (`role`) | Hak Akses Utama                                                                                                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`peminjam`** | Registrasi/login, mencari katalog buku, melihat stok _real-time_, mengajukan peminjaman, melihat riwayat peminjaman & denda milik sendiri.                                                   |
| **`petugas`**  | Semua akses lihat katalog, CRUD kategori & buku, verifikasi serah-terima peminjaman (`approve`/`reject`), mencatat pengembalian, mencatat pelunasan denda manual, melihat seluruh transaksi. |
| **`admin`**    | Semua akses `petugas`, melihat dasbor laporan & mengekspor PDF/CSV, mengelola akun/role pengguna, serta mengubah pengaturan sistem (tarif denda, durasi pinjam, batas buku aktif).           |

## 4. Kebutuhan Fungsional (MVP 1–4)

| Prioritas | Kode  | Kebutuhan                                                                                    | Indikator Selesai                                                                |
| --------- | ----- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **MVP 1** | KF-01 | Autentikasi pengguna (register peminjam, login, logout, cek profil) dengan `bcryptjs` + JWT  | Tiap peran masuk dengan hak akses berbeda                                        |
| **MVP 1** | KF-02 | Manajemen katalog & kategori buku (tambah, ubah, hapus, cari judul/penulis/kategori)         | Pencarian mengembalikan hasil sesuai filter & stok _real-time_                   |
| **MVP 2** | KF-03 | Pengajuan peminjaman, verifikasi serah-terima, dan pengembalian buku dengan transaksi atomik | Stok berkurang/bertambah otomatis; batas maks pinjam berjalan                    |
| **MVP 3** | KF-04 | Perhitungan denda keterlambatan otomatis dan riwayat transaksi                               | Denda sesuai rumus `hari_terlambat * tarif_per_hari`; riwayat tampil per anggota |
| **MVP 4** | KF-05 | Dasbor laporan (ringkasan, buku terpopuler, peminjaman aktif, keterlambatan)                 | Laporan akurat & dapat diekspor ke PDF/CSV                                       |

## 5. Kebutuhan Non-Fungsional & Keamanan

- **Keamanan:** Hash password `bcryptjs`, JWT _stateless_ (`HttpOnly` cookie / Bearer), RBAC di middleware server, _parameterized queries_ (anti-SQL injection), validasi input ketat (anti-XSS), `helmet`, dan _rate limiting_ pada login.
- **Kompatibilitas:** Berjalan di Node.js `26.x` LTS (lokal Windows & produksi Vercel), responsif untuk desktop maupun ponsel.
- **Etika Data:** Seluruh data buku dan akun menggunakan data sintetis (_dummy_).

## 6. Aturan Bisnis Utama

1. **Stok:** `stok_tersedia` belum dikurangi saat status `pending`. Pengurangan terjadi secara atomik saat petugas melakukan `approve` serah-terima (`WHERE id = ? AND stok_tersedia > 0`).
2. **Batas Pinjam:** Default maksimal **3 buku aktif** (`dipinjam`) per anggota (dapat diubah `admin` melalui `settings`).
3. **Durasi & Denda:** Default masa pinjam **7 hari** dan tarif denda **Rp2.000/hari** keterlambatan.
4. **Anti Double-Return:** Status `dikembalikan` hanya dapat diproses dari status `dipinjam`.

## 7. Batasan Awal (Di Luar Scope)

- Belum mencakup pembayaran denda online (_payment gateway_).
- Belum mencakup pemindaian barcode/QR.
- Belum mencakup integrasi dengan sistem akademik kampus (SIAKAD).

## 8. Tim & Rencana Kerja

| Periode               | Target                                                  | PIC                          |
| --------------------- | ------------------------------------------------------- | ---------------------------- |
| Minggu 2–4            | Analisis kebutuhan, ERD, mockup UI, setup repo          | Ahmad Rifai (240401010260)   |
| Minggu 5–8 (UTS)      | Prototipe: login, katalog/pencarian, pinjam dasar       | Agung Firdaus (240401010258) |
| Minggu 9–12 (Tugas 2) | Produk final (kembali, denda, laporan) + uji 3 skenario | Saifin Nuha (240401010257)   |
| Minggu 13–16 (UAS)    | Perbaikan, poster, video demo, pameran produk           | Semua anggota                |
