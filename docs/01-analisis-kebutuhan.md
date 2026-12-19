# 01. Analisis Kebutuhan Sistem – PustakaPinjam

> **Versi Dokumen:** 1.1 (diselaraskan dengan arsitektur Node `26.x`, Milestones & Issues terkini)\
> **Repositori:** `ahdrifai1234/if702-k10-pustakapinjam`\
> **Slogan:** Pinjam buku, tanpa antre, tanpa ribet\
> **Mata Kuliah:** PPPTIK | Semester Ganjil 2026/2027\
> **Kelas / Kelompok:** IF702 – Kelompok 10 | Informatika PJJ S1 – Universitas Siber Asia\
> **Acuan Terkait:** `docs/02-arsitektur-erd.md`, `docs/03-api-spec.md`, `docs/04-pengujian.md`

---

## 1. Identitas & Latar Belakang Masalah

| Atribut             | Detail                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| **Judul Proyek**    | Pengembangan Sistem Peminjaman Buku Perpustakaan Berbasis Web                                    |
| **Nama Produk**     | PustakaPinjam                                                                                    |
| **Kategori**        | Aplikasi Web (Monolith Modular)                                                                  |
| **Target Pengguna** | Mahasiswa/anggota (`peminjam`), pustakawan/petugas (`petugas`), dan admin perpustakaan (`admin`) |

### Permasalahan

Banyak perpustakaan kampus masih mencatat peminjaman secara manual atau menggunakan spreadsheet terpisah. Akibatnya:

- Status ketersediaan buku sering tidak akurat dan tidak _real-time_.
- Pencatatan tanggal jatuh tempo dan denda keterlambatan rawan salah hitung.
- Mahasiswa harus datang langsung ke lokasi hanya untuk mengecek stok buku.
- Pustakawan terbebani pekerjaan administratif dan rekap laporan manual.

### Tujuan & Urgensi Produk

Menyediakan sistem web terpusat yang mencatat pencarian, peminjaman, pengembalian, dan denda keterlambatan secara akurat dan _real-time_, sehingga layanan lebih cepat, data koleksi tertib, serta buku tidak hilang tanpa jejak.

---

## 2. Pemangku Kepentingan & Hak Akses (RBAC)

| Peran (`role`) | Deskripsi                          | Hak Akses Utama                                                                                                                                                                               |
| -------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`peminjam`** | Mahasiswa / anggota perpustakaan   | Registrasi mandiri, login/logout, cari katalog & cek stok _real-time_, ajukan peminjaman, lihat riwayat pinjam & denda milik sendiri.                                                         |
| **`petugas`**  | Pustakawan / pengelola operasional | Semua akses lihat katalog, CRUD kategori & buku, verifikasi serah-terima (`approve`/`reject`), catat pengembalian, catat pelunasan denda manual, lihat seluruh transaksi & ringkasan laporan. |
| **`admin`**    | Pengelola utama perpustakaan       | Semua akses `petugas`, ekspor laporan PDF/CSV, kelola akun & peran pengguna, serta ubah pengaturan sistem (`tarif_denda_per_hari`, `maks_hari_pinjam`, `maks_buku_aktif`).                    |

---

## 3. Kebutuhan Fungsional (MVP 1–4)

| Kode      | Prioritas | Deskripsi Kebutuhan                                                                                                              | Indikator Selesai                                                                   | Issue & Verifikasi                                        |
| --------- | --------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------- |
| **KF-01** | **MVP 1** | Autentikasi pengguna (`register` khusus `peminjam`, `login`, `logout`, `me`) & pembatasan akses berbasis peran (RBAC)            | Tiap peran masuk dengan hak akses berbeda; akses lintas peran ditolak `403`         | Issue 1 & 4 · `TC-01`, `TC-02`, `TC-08`                   |
| **KF-02** | **MVP 1** | Manajemen kategori & katalog buku (tambah, ubah, hapus, cari judul/penulis/kategori, filter tersedia, paginasi)                  | Pencarian menampilkan hasil sesuai filter & stok _real-time_                        | Issue 1 & 4 · `TC-03`                                     |
| **KF-03** | **MVP 2** | Peminjaman & pengembalian buku dengan verifikasi serah-terima, stok otomatis berbasis SQL Transaction, dan tanggal jatuh tempo   | Stok berkurang/bertambah otomatis; stok `0` ditolak; batas maksimal pinjam berjalan | Issue 2 & 4 · `TC-04`, `TC-05`, `TC-07`, `TC-09`, `TC-10` |
| **KF-04** | **MVP 3** | Perhitungan denda keterlambatan otomatis, riwayat transaksi per anggota, dan pencatatan pelunasan manual                         | Denda sesuai `hari_terlambat × tarif_per_hari`; riwayat tampil per anggota          | Issue 2 & 4 · `TC-06`, `TC-11`                            |
| **KF-05** | **MVP 4** | Dasbor laporan (ringkasan, buku terpopuler, peminjaman aktif, keterlambatan), pengaturan sistem, manajemen user & ekspor PDF/CSV | Laporan akurat dan dapat diunduh sebagai PDF/CSV tanpa menulis ke disk server       | Issue 3 & 4 · `TC-12`                                     |

---

## 4. Kebutuhan Non-Fungsional & Keamanan

| Kode      | Kategori                 | Spesifikasi                                                                                                                                                                                                                                                                                 |
| --------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **NF-01** | **Platform & Runtime**   | Node.js `26.x` LTS (lokal Windows `v26.13.1` & produksi Vercel _Fluid compute_), Express.js, front-end responsif di `public/`.                                                                                                                                                              |
| **NF-02** | **Basis Data**           | MySQL 8 lokal (`DB_SSL=false`) & TiDB Cloud Starter (`DB_SSL=true`, port `4000`) tanpa trigger/stored procedure.                                                                                                                                                                            |
| **NF-03** | **Keamanan**             | Password di-hash menggunakan `bcryptjs` (cost `10`), JWT _stateless_ (`HttpOnly; SameSite=Lax; Secure` cookie / Bearer), RBAC di server, _parameterized queries_ (anti-SQL injection), validasi input whitelist (anti-XSS), `helmet`, dan _rate limiting_ login (`10 req / 15 menit / IP`). |
| **NF-04** | **Integritas Transaksi** | Pembaruan stok dilakukan secara atomik di dalam _SQL Transaction_ untuk mencegah _race condition_ dan _double-return_.                                                                                                                                                                      |
| **NF-05** | **Etika & Privasi Data** | Seluruh data buku dan pengguna bersifat sintetis (_dummy_) tanpa data pribadi asli; kredensial hanya disimpan di `.env` (tidak pernah di-commit ke GitHub).                                                                                                                                 |

---

## 5. Aturan Bisnis Utama

1. **Alur Stok:** `stok_tersedia` **belum dikurangi** saat status `pending`. Pengurangan terjadi secara atomik saat petugas melakukan `approve` serah-terima (`WHERE id = ? AND stok_tersedia > 0`).
2. **Batas Peminjaman:** Default maksimal **3 buku aktif** (`dipinjam`) per anggota (dapat diubah `admin` melalui `settings`).
3. **Durasi & Denda:** Default masa pinjam **7 hari** dan tarif denda **Rp2.000/hari** keterlambatan (berbasis tanggal kalender WIB / `Asia/Jakarta`).
4. **Anti Double-Return:** Transaksi hanya dapat dikembalikan dari status `dipinjam` ke `dikembalikan` satu kali; denda memiliki relasi unik 1-to-1 per transaksi.
5. **Anti Eskalasi Peran:** Registrasi publik selalu memaksa `role = 'peminjam'` dan mengabaikan parameter `role` dari klien.
6. **Integritas Katalog:** Kategori yang masih dipakai buku dan buku yang masih memiliki transaksi `pending`/`dipinjam` tidak dapat dihapus (`409 Conflict`).

---

## 6. Batasan Awal (Di Luar Scope MVP)

- Belum mencakup pembayaran denda online (_payment gateway_).
- Belum mencakup pemindaian barcode/QR.
- Belum mencakup integrasi dengan sistem akademik kampus (SIAKAD).

---

## 7. Tim, Pembagian Peran & Peta Eksekusi GitHub

### Tim Pengembang

| No  | Nama Mahasiswa    | NIM            | Tanggung Jawab Utama                                                |
| --- | ----------------- | -------------- | ------------------------------------------------------------------- |
| 1   | **Ahmad Rifai**   | `240401010260` | Ketua, analisis kebutuhan, dokumentasi, koordinasi, QA & deployment |
| 2   | **Agung Firdaus** | `240401010258` | Perancangan basis data & pengembangan back-end (REST API)           |
| 3   | **Saifin Nuha**   | `240401010257` | Perancangan UI/UX & pengembangan front-end                          |

### Peta Eksekusi Ramping (Sesuai GitHub Aktif)

| Milestone              | Issue   | Label          | Cakupan                                                                      |
| ---------------------- | ------- | -------------- | ---------------------------------------------------------------------------- |
| **Core App (MVP 1–4)** | Issue 1 | `backend`      | Database (`schema.sql`, `seed.sql`, `seed-users.js`), Auth & Katalog Buku    |
| **Core App (MVP 1–4)** | Issue 2 | `backend`      | Peminjaman, Pengembalian, Stok Atomik & Denda Otomatis                       |
| **Core App (MVP 1–4)** | Issue 3 | `backend`      | Dasbor Laporan, Ekspor PDF/CSV, Pengaturan & Manajemen User                  |
| **Core App (MVP 1–4)** | Issue 4 | `frontend`     | UI Web Lengkap (`public/`: Login, Katalog, Peminjam, Petugas, Admin)         |
| **Uji, Deploy & UAS**  | Issue 5 | `qa`, `deploy` | Uji 13 skenario (`TC-01`–`TC-13`), Deploy Vercel + TiDB, Poster & Video Demo |

---

## 8. Risiko & Mitigasi

| Risiko                                      | Dampak                   | Mitigasi                                                                                                        |
| ------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Keterbatasan waktu tim PJJ                  | Progres molor            | Scope dikunci di 5 Issue ramping & kontrak API jelas (`03-api-spec.md`) agar back-end & front-end jalan paralel |
| Data asli perpustakaan tidak tersedia       | Tidak bisa uji realistis | Menggunakan 20 buku sintetis & akun demo (`database/seed.sql` + `seed-users.js`), termasuk buku stok `0`        |
| Batasan hosting gratis / jaringan saat demo | Demo gagal               | Produksi di Vercel + TiDB Cloud Starter dengan **cadangan MySQL 8 lokal**                                       |
| Konflik kode saat kolaborasi                | Error merge              | Gunakan branch per fitur + Pull Request + `.gitignore` (blokir `.env` & `node_modules/`)                        |

_Diperbarui:_ `19 Desember 2026`
