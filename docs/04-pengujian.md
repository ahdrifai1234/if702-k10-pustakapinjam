# 04. Rencana & Laporan Pengujian – PustakaPinjam

> **Versi Dokumen:** 1.0\
> **Proyek:** PustakaPinjam (PPPTIK Kelompok 10 | IF702 – Universitas Siber Asia)\
> **Penanggung Jawab QA / Dokumentasi:** Ahmad Rifai (`240401010260`)\
> **Acuan:** `docs/01-analisis-kebutuhan.md` & `docs/03-api-spec.md`\
> **Folder Bukti Tangkapan Layar:** `docs/screenshots/`

---

## 1. Lingkungan & Data Uji

| Komponen | Konfigurasi Uji Lokal | Konfigurasi Uji Produksi |
| --- | --- | --- |
| **Runtime** | Node.js `v26.13.1` (Windows) | Node.js `26.x` LTS (Vercel Fluid compute) |
| **Database** | MySQL 8 lokal (`DB_SSL=false`) | TiDB Cloud Starter (`DB_SSL=true`, port `4000`) |
| **Tools Uji** | Postman, cURL/PowerShell, Browser, DBeaver/MySQL Workbench | Browser, Postman |
| **Data Buku Khusus** | `BK-001` (`stok_tersedia = 5`), `BK-019` (`stok_tersedia = 0`) | Sama dari `database/seed.sql` |

### Akun Uji Standar (`database/seed-users.js`)

Password default seluruh akun uji: `Pustaka123!` *(atau nilai `SEED_DEFAULT_PASSWORD` di `.env`)*.

| Peran | NIM / NIP | Nama | Email |
| --- | --- | --- | --- |
| `admin` | `ADM-001` | Admin Perpustakaan | `admin@pustakapinjam.local` |
| `petugas` | `PTG-001` | Petugas Perpustakaan | `petugas@pustakapinjam.local` |
| `peminjam` | `240401010260` | Ahmad Rifai | `ahmad@pustakapinjam.local` |
| `peminjam` | `240401010258` | Agung Firdaus | `agung@pustakapinjam.local` |

### Prosedur Reset Data Sebelum Pengujian

```powershell
# Pastikan schema.sql dan seed.sql sudah di-import ke database pustakapinjam
npm run seed:users
npm run dev
```

---

## 2. Traceability Matrix (Kebutuhan → Test Case)

| Kode Kebutuhan | Deskripsi Singkat | Test Case Terkait |
| --- | --- | --- |
| **KF-01** | Autentikasi & RBAC | `TC-01`, `TC-02`, `TC-08` |
| **KF-02** | Katalog & pencarian buku | `TC-03` |
| **KF-03** | Peminjaman, serah-terima & pengembalian (stok otomatis) | `TC-04`, `TC-05`, `TC-07`, `TC-09`, `TC-10` |
| **KF-04** | Perhitungan denda otomatis & riwayat transaksi | `TC-06`, `TC-07`, `TC-11` |
| **KF-05** | Dasbor laporan & ekspor PDF/CSV | `TC-12` |
| **NF-01** | Stabilitas deployment Vercel + TLS DB | `TC-13` |

---

## 3. Daftar Test Case Lengkap

### A. Autentikasi & Katalog (MVP 1)

#### `TC-01` — Registrasi Peminjam & Anti Eskalasi Role

* **Prasyarat:** Email `uji@pustakapinjam.local` belum terdaftar.
* **Langkah:** Kirim `POST /api/auth/register` dengan payload:

  ```json
  {
    "nim_nip": "240401999001",
    "nama": "User Uji",
    "email": "uji@pustakapinjam.local",
    "password": "Password123!",
    "role": "admin"
  }
  ```
* **Ekspektasi:** HTTP `201 Created`; field `data.role` **wajib tetap `"peminjam"`** (nilai `"admin"` dari klien diabaikan).
* **Verifikasi SQL:**

  ```sql
  SELECT id, email, role, LEFT(password_hash, 4) AS hash_prefix
  FROM users WHERE email = 'uji@pustakapinjam.local';
  ```

  *(Pastikan `role = 'peminjam'` dan `hash_prefix` berawalan `$2a$` atau `$2b$`.)*
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-01-register-rbac.png`

#### `TC-02` — Login Berhasil, Gagal & Rate Limiting

* **Langkah:**
  1. `POST /api/auth/login` dengan `ahmad@pustakapinjam.local` + password benar → ekspektasi `200 OK` + cookie `token` (`HttpOnly`) & field `data.token`.
  2. `POST /api/auth/login` dengan password salah sebanyak > 10 kali dalam 15 menit dari IP sama.
* **Ekspektasi:** Percobaan awal salah menghasilkan `401 Unauthorized`; percobaan ke-11+ menghasilkan `429 Too Many Requests`.
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-02-login-ratelimit.png`

#### `TC-03` — Pencarian & Filter Katalog Buku

* **Langkah:**
  1. `GET /api/books?q=Node.js`
  2. `GET /api/books?available=true`
* **Ekspektasi:**
  1. Mengembalikan `BK-001` ("Pemrograman Web Modern dengan Node.js").
  2. Buku `BK-019` dan `BK-020` (yang stoknya `0`) **tidak muncul**.
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-03-search-books.png`

---

### B. Skenario Wajib Proposal (MVP 2 & 3)

#### `TC-04` *(Skenario Proposal 1a)* — Peminjaman Buku Stok Tersedia (> 0)

* **Akun:** `peminjam` (`ahmad@pustakapinjam.local`) → `petugas` (`petugas@pustakapinjam.local`)
* **Prasyarat:** `BK-001` (`id = 1`) memiliki `stok_tersedia = 5`.
* **Langkah:**
  1. Login sebagai `peminjam`, kirim `POST /api/loans` dengan `{ "book_id": 1 }`.
  2. Cek DB: `stok_tersedia` `BK-001` masih `5` karena status masih `pending`.
  3. Login sebagai `petugas`, kirim `PATCH /api/loans/<id>/approve`.
* **Ekspektasi:**
  * Langkah 1: HTTP `201 Created`, `status = "pending"`.
  * Langkah 3: HTTP `200 OK`, `status = "dipinjam"`, `tanggal_jatuh_tempo = tanggal_pinjam + 7 hari`, dan `stok_tersedia` berkurang menjadi **`4`**.
* **Verifikasi SQL:**

  ```sql
  SELECT kode_buku, stok_total, stok_tersedia FROM books WHERE kode_buku = 'BK-001';
  SELECT kode_transaksi, status, tanggal_pinjam, tanggal_jatuh_tempo FROM loans WHERE id = <id>;
  ```
* **Hasil Aktual:** *(isi saat pengujian)*
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-04-pinjam-berhasil.png`

#### `TC-05` *(Skenario Proposal 1b)* — Penolakan Peminjaman Buku Stok 0

* **Akun:** `peminjam` (`ahmad@pustakapinjam.local`)
* **Prasyarat:** `BK-019` (`id = 19`) memiliki `stok_tersedia = 0`.
* **Langkah:** Kirim `POST /api/loans` dengan `{ "book_id": 19 }`.
* **Ekspektasi:** HTTP `409 Conflict` dengan pesan jelas `"Stok buku sedang habis (tersedia: 0)"`. Tidak ada baris baru di tabel `loans`.
* **Verifikasi SQL:**

  ```sql
  SELECT COUNT(*) AS jumlah_transaksi_bk019
  FROM loans l JOIN books b ON b.id = l.book_id
  WHERE b.kode_buku = 'BK-019';
  ```

  *(Nilai harus `0`.)*
* **Hasil Aktual:** *(isi saat pengujian)*
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-05-pinjam-stok-0.png`

#### `TC-06` *(Skenario Proposal 2)* — Pengembalian Terlambat 3 Hari & Perhitungan Denda Otomatis

* **Akun:** `petugas` (`petugas@pustakapinjam.local`)
* **Prasyarat:** Terdapat transaksi aktif (`status = 'dipinjam'`) dari `TC-04` dan `tarif_denda_per_hari = 2000`.
* **Langkah:**
  1. Simulasikan keterlambatan 3 hari di DB uji:

     ```sql
     UPDATE loans
     SET tanggal_pinjam = DATE_SUB(CURDATE(), INTERVAL 10 DAY),
         tanggal_jatuh_tempo = DATE_SUB(CURDATE(), INTERVAL 3 DAY)
     WHERE id = <id_tc04>;
     ```
  2. Kirim `PATCH /api/loans/<id_tc04>/return`.
* **Ekspektasi:**
  * HTTP `200 OK`, `status = "dikembalikan"`.
  * `stok_tersedia` `BK-001` naik kembali dari `4` → **`5`**.
  * `data.denda`: `hari_terlambat = 3`, `tarif_per_hari = 2000`, `total_denda = 6000`, `status = "belum_lunas"`.
  * Perbandingan manual: `3 hari × Rp2.000 = Rp6.000` (Cocok!).
* **Verifikasi SQL:**

  ```sql
  SELECT l.status, l.tanggal_jatuh_tempo, l.tanggal_kembali, f.hari_terlambat, f.tarif_per_hari, f.total_denda, f.status AS status_denda
  FROM loans l LEFT JOIN fines f ON f.loan_id = l.id
  WHERE l.id = <id_tc04>;
  ```
* **Hasil Aktual:** *(isi saat pengujian)*
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-06-denda-3-hari.png`

#### `TC-07` — Pengembalian Tepat Waktu (Tanpa Denda)

* **Prasyarat:** Transaksi aktif dengan `tanggal_jatuh_tempo >= CURDATE()`.
* **Langkah:** Petugas menjalankan `PATCH /api/loans/<id>/return`.
* **Ekspektasi:** HTTP `200 OK`, `stok_tersedia` bertambah 1, `data.denda = null`, dan tidak ada baris di tabel `fines` untuk `loan_id` tersebut.
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-07-kembali-tepat-waktu.png`

#### `TC-08` *(Skenario Proposal 3)* — Pembatasan Hak Akses Berbasis Peran (RBAC)

* **Akun:** `peminjam` (`ahmad@pustakapinjam.local`)
* **Langkah:** Menggunakan token `peminjam`, akses endpoint berikut:
  1. `POST /api/books`
  2. `PATCH /api/loans/1/approve`
  3. `GET /api/reports/summary`
  4. `PUT /api/settings`
* **Ekspektasi:** Keempat request **ditolak dengan HTTP `403 Forbidden`** dan `success: false`. (Di browser, membuka `/petugas/` atau `/admin/` juga ditolak/diarahkan kembali.)
* **Hasil Aktual:** *(isi saat pengujian)*
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-08-rbac-403.png`

---

### C. Edge Case, Laporan & Deployment (MVP 3 & 4)

#### `TC-09` — Anti Double-Return (Integritas Stok)

* **Langkah:** Panggil `PATCH /api/loans/<id_tc04>/return` untuk kedua kalinya pada transaksi yang sudah `dikembalikan`.
* **Ekspektasi:** HTTP `409 Conflict`; `stok_tersedia` `BK-001` **tidak bertambah menjadi 6** (tetap `5`).
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-09-anti-double-return.png`

#### `TC-10` — Batas Maksimal Pinjam Aktif (`maks_buku_aktif = 3`)

* **Langkah:** Gunakan akun `peminjam` yang sudah memiliki 3 transaksi berstatus `dipinjam`, lalu ajukan buku ke-4.
* **Ekspektasi:** HTTP `409 Conflict` dengan pesan batas maksimal 3 peminjaman aktif tercapai.
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-10-batas-pinjam.png`

#### `TC-11` — Pelunasan Denda Manual & Cek Riwayat Anggota

* **Langkah:**
  1. Sebagai `petugas`, kirim `PATCH /api/fines/<id_denda_tc06>/pay`.
  2. Sebagai `peminjam`, akses `GET /api/fines/my`.
* **Ekspektasi:** Status denda berubah menjadi `"lunas"`, `tanggal_lunas` terisi, dan tampil di riwayat peminjam. Memanggil `/pay` lagi menghasilkan `409`.
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-11-lunas-denda.png`

#### `TC-12` — Ekspor Laporan PDF & CSV (Stream Memori)

* **Akun:** `admin` (`admin@pustakapinjam.local`)
* **Langkah:**
  1. `GET /api/reports/export?type=csv&report=loans`
  2. `GET /api/reports/export?type=pdf&report=popular`
* **Ekspektasi:** HTTP `200 OK`, header `Content-Type` (`text/csv` / `application/pdf`) dan `Content-Disposition: attachment` sesuai; file terbuka rapi tanpa corrupt.
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-12-export-laporan.png`

#### `TC-13` — Smoke Test Produksi Vercel + TiDB Cloud

* **Langkah:** Akses `https://<domain-vercel>.vercel.app/api/health` dan ulangi alur login → cari buku → logout di browser.
* **Ekspektasi:** `database: "connected"`, tidak ada error CORS/500 di Runtime Logs Vercel, cookie `Secure` aktif di HTTPS.
* **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-13-vercel-live.png`

---

## 4. Log Temuan Bug

| ID Bug | Test Case | Deskripsi Singkat | Prioritas | GitHub Issue | Status |
| --- | --- | --- | --- | --- | --- |
| *BUG-001* | — | *(diisi saat pengujian ditemukan kendala)* | — | `#` | — |

## 5. Persetujuan / Sign-off Pengujian

| Nama | NIM | Peran | Tanda Tangan / Status |
| --- | --- | --- | --- |
| Ahmad Rifai | 240401010260 | Ketua & QA/Dokumentasi | `[ ] Approved` |
| Agung Firdaus | 240401010258 | Basis Data & Back-end | `[ ] Approved` |
| Saifin Nuha | 240401010257 | UI/UX & Front-end | `[ ] Approved` |

*Tanggal pengujian akhir:* `____ / ____ / 202__`