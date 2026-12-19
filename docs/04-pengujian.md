# 04. Rencana & Laporan Pengujian – PustakaPinjam

> **Versi Dokumen:** 1.1 (diselaraskan dengan struktur Milestones & Issues terkini)\
> **Repositori:** `ahdrifai1234/if702-k10-pustakapinjam`\
> **Penanggung Jawab QA / Dokumentasi:** Ahmad Rifai (`240401010260`)\
> **Acuan:** `docs/01-analisis-kebutuhan.md`, `docs/02-arsitektur-erd.md`, `docs/03-api-spec.md`\
> **Folder Bukti Tangkapan Layar:** `docs/screenshots/`

---

## 1. Lingkungan & Data Uji Terkini

| Komponen             | Konfigurasi Uji Lokal                                          | Konfigurasi Uji Produksi                           |
| -------------------- | -------------------------------------------------------------- | -------------------------------------------------- |
| **Runtime**          | Node.js `v26.13.1` (Windows)                                   | Node.js `26.x` LTS (Vercel Fluid compute)          |
| **Password Hash**    | `bcryptjs` (cost `10`)                                         | `bcryptjs` (cost `10`)                             |
| **Database**         | MySQL 8 lokal (`DB_PORT=3306`, `DB_SSL=false`)                 | TiDB Cloud Starter (`DB_PORT=4000`, `DB_SSL=true`) |
| **Tools Uji**        | Postman, PowerShell/cURL, Browser, DBeaver                     | Browser, Postman                                   |
| **Data Buku Khusus** | `BK-001` (`stok_tersedia = 5`), `BK-019` (`stok_tersedia = 0`) | Sama dari `database/seed.sql`                      |

### Akun Uji Standar (`database/seed-users.js`)

Password default seluruh akun uji: `Pustaka123!` _(atau nilai `SEED_DEFAULT_PASSWORD` di `.env`)_.

| Peran      | NIM / NIP      | Nama                 | Email                         |
| ---------- | -------------- | -------------------- | ----------------------------- |
| `admin`    | `ADM-001`      | Admin Perpustakaan   | `admin@pustakapinjam.local`   |
| `petugas`  | `PTG-001`      | Petugas Perpustakaan | `petugas@pustakapinjam.local` |
| `peminjam` | `240401010260` | Ahmad Rifai          | `ahmad@pustakapinjam.local`   |
| `peminjam` | `240401010258` | Agung Firdaus        | `agung@pustakapinjam.local`   |

### Prosedur Reset Data Sebelum Pengujian

```powershell
# Pastikan schema.sql dan seed.sql sudah di-import ke database pustakapinjam
npm run seed:users
npm run dev
```

---

## 2. Traceability Matrix (Kebutuhan → Milestone → Issue → Test Case)

Diselaraskan langsung dengan struktur GitHub aktif (**2 Milestones, 5 Issues, 4 Labels**):

| Milestone              | Issue Terkait                                                    | Label          | Kebutuhan        | Test Case                                                     |
| ---------------------- | ---------------------------------------------------------------- | -------------- | ---------------- | ------------------------------------------------------------- |
| **Core App (MVP 1–4)** | **Issue 1:** Database, Auth & Katalog Buku (MVP 1)               | `backend`      | KF-01, KF-02     | `TC-01`, `TC-02`, `TC-03`                                     |
| **Core App (MVP 1–4)** | **Issue 2:** Peminjaman, Pengembalian & Denda (MVP 2–3)          | `backend`      | KF-03, KF-04     | `TC-04`, `TC-05`, `TC-06`, `TC-07`, `TC-09`, `TC-10`, `TC-11` |
| **Core App (MVP 1–4)** | **Issue 3:** Dasbor Laporan, Ekspor PDF/CSV & Pengaturan (MVP 4) | `backend`      | KF-05, RBAC      | `TC-08`, `TC-12`                                              |
| **Core App (MVP 1–4)** | **Issue 4:** UI Web Lengkap (Peminjam, Petugas, Admin)           | `frontend`     | KF-01 s.d. KF-05 | Verifikasi UI pada `TC-03`, `TC-04`, `TC-05`, `TC-08`         |
| **Uji, Deploy & UAS**  | **Issue 5:** Uji Wajib, Deploy Vercel & Demo UAS                 | `qa`, `deploy` | NF-01, Wajib UAS | `TC-13` + rekap bukti semua skenario wajib                    |

---

## 3. Daftar Test Case Lengkap

### A. Issue 1 — Database, Auth & Katalog Buku (MVP 1)

#### `TC-01` — Registrasi Peminjam & Anti Eskalasi Role

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 1 (`backend`)
- **Prasyarat:** Email `uji@pustakapinjam.local` belum terdaftar.
- **Langkah:** Kirim `POST /api/auth/register` dengan payload:

  ```json
  {
    "nim_nip": "240401999001",
    "nama": "User Uji",
    "email": "uji@pustakapinjam.local",
    "password": "Password123!",
    "role": "admin"
  }
  ```

- **Ekspektasi:** HTTP `201 Created`; field `data.role` **wajib tetap `"peminjam"`** (nilai `"admin"` dari klien diabaikan).
- **Verifikasi SQL:**

  ```sql
  SELECT id, email, role, LEFT(password_hash, 4) AS hash_prefix
  FROM users WHERE email = 'uji@pustakapinjam.local';
  ```

  _(Pastikan `role = 'peminjam'` dan `hash_prefix` berawalan `$2a$` atau `$2b$` hasil `bcryptjs`.)_

- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-01-register-rbac.png`

#### `TC-02` — Login Berhasil, Gagal & Rate Limiting

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 1 (`backend`)
- **Langkah:**
  1. `POST /api/auth/login` dengan `ahmad@pustakapinjam.local` + password benar → ekspektasi `200 OK` + cookie `token` (`HttpOnly`) & field `data.token`.
  2. `POST /api/auth/login` dengan password salah sebanyak > 10 kali dalam 15 menit dari IP sama.
- **Ekspektasi:** Percobaan awal salah menghasilkan `401 Unauthorized`; percobaan ke-11+ menghasilkan `429 Too Many Requests`.
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-02-login-ratelimit.png`

#### `TC-03` — Pencarian & Filter Katalog Buku (API + UI)

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 1 (`backend`), Issue 4 (`frontend`)
- **Langkah:**
  1. `GET /api/books?q=Node.js`
  2. `GET /api/books?available=true`
- **Ekspektasi:**
  1. Mengembalikan `BK-001` ("Pemrograman Web Modern dengan Node.js").
  2. Buku `BK-019` dan `BK-020` (stok `0`) **tidak muncul**.
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-03-search-books.png`

---

### B. Issue 2 — Peminjaman, Pengembalian & Denda (MVP 2–3)

#### `TC-04` _(Skenario Wajib Proposal 1a)_ — Peminjaman Buku Stok Tersedia (> 0)

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 2 (`backend`), Issue 4 (`frontend`)
- **Akun:** `peminjam` (`ahmad@pustakapinjam.local`) → `petugas` (`petugas@pustakapinjam.local`)
- **Prasyarat:** `BK-001` (`id = 1`) memiliki `stok_tersedia = 5`.
- **Langkah:**
  1. Login sebagai `peminjam`, kirim `POST /api/loans` dengan `{ "book_id": 1 }`.
  2. Cek DB: `stok_tersedia` `BK-001` masih `5` karena status masih `pending`.
  3. Login sebagai `petugas`, kirim `PATCH /api/loans/<id>/approve`.
- **Ekspektasi:**
  - Langkah 1: HTTP `201 Created`, `status = "pending"`.
  - Langkah 3: HTTP `200 OK`, `status = "dipinjam"`, `tanggal_jatuh_tempo = tanggal_pinjam + 7 hari`, dan `stok_tersedia` berkurang menjadi **`4`**.
- **Verifikasi SQL:**

  ```sql
  SELECT kode_buku, stok_total, stok_tersedia FROM books WHERE kode_buku = 'BK-001';
  SELECT kode_transaksi, status, tanggal_pinjam, tanggal_jatuh_tempo FROM loans WHERE id = <id>;
  ```

- **Hasil Aktual:** _(isi saat pengujian)_
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-04-pinjam-berhasil.png`

#### `TC-05` _(Skenario Wajib Proposal 1b)_ — Penolakan Peminjaman Buku Stok 0

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 2 (`backend`), Issue 4 (`frontend`)
- **Akun:** `peminjam` (`ahmad@pustakapinjam.local`)
- **Prasyarat:** `BK-019` (`id = 19`) memiliki `stok_tersedia = 0`.
- **Langkah:** Kirim `POST /api/loans` dengan `{ "book_id": 19 }`.
- **Ekspektasi:** HTTP `409 Conflict` dengan pesan jelas `"Stok buku sedang habis (tersedia: 0)"`. Tidak ada baris baru di tabel `loans`.
- **Verifikasi SQL:**

  ```sql
  SELECT COUNT(*) AS jumlah_transaksi_bk019
  FROM loans l JOIN books b ON b.id = l.book_id
  WHERE b.kode_buku = 'BK-019';
  ```

  _(Nilai harus `0`.)_

- **Hasil Aktual:** _(isi saat pengujian)_
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-05-pinjam-stok-0.png`

#### `TC-06` _(Skenario Wajib Proposal 2)_ — Pengembalian Terlambat 3 Hari & Denda Otomatis

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 2 (`backend`)
- **Akun:** `petugas` (`petugas@pustakapinjam.local`)
- **Prasyarat:** Terdapat transaksi aktif (`status = 'dipinjam'`) dari `TC-04` dan `tarif_denda_per_hari = 2000`.
- **Langkah:**
  1. Simulasikan keterlambatan 3 hari di DB uji:

     ```sql
     UPDATE loans
     SET tanggal_pinjam = DATE_SUB(CURDATE(), INTERVAL 10 DAY),
         tanggal_jatuh_tempo = DATE_SUB(CURDATE(), INTERVAL 3 DAY)
     WHERE id = <id_tc04>;
     ```

  2. Kirim `PATCH /api/loans/<id_tc04>/return`.

- **Ekspektasi:**
  - HTTP `200 OK`, `status = "dikembalikan"`.
  - `stok_tersedia` `BK-001` naik kembali dari `4` → **`5`**.
  - `data.denda`: `hari_terlambat = 3`, `tarif_per_hari = 2000`, `total_denda = 6000`, `status = "belum_lunas"`.
  - Perbandingan manual: `3 hari × Rp2.000 = Rp6.000` (Cocok!).
- **Verifikasi SQL:**

  ```sql
  SELECT l.status, l.tanggal_jatuh_tempo, l.tanggal_kembali, f.hari_terlambat, f.tarif_per_hari, f.total_denda, f.status AS status_denda
  FROM loans l LEFT JOIN fines f ON f.loan_id = l.id
  WHERE l.id = <id_tc04>;
  ```

- **Hasil Aktual:** _(isi saat pengujian)_
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-06-denda-3-hari.png`

#### `TC-07` — Pengembalian Tepat Waktu (Tanpa Denda)

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 2 (`backend`)
- **Prasyarat:** Transaksi aktif dengan `tanggal_jatuh_tempo >= CURDATE()`.
- **Langkah:** Petugas menjalankan `PATCH /api/loans/<id>/return`.
- **Ekspektasi:** HTTP `200 OK`, `stok_tersedia` bertambah 1, `data.denda = null`, dan tidak ada baris di tabel `fines`.
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-07-kembali-tepat-waktu.png`

#### `TC-09` — Anti Double-Return (Integritas Stok)

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 2 (`backend`)
- **Langkah:** Panggil `PATCH /api/loans/<id_tc04>/return` untuk kedua kalinya pada transaksi yang sudah `dikembalikan`.
- **Ekspektasi:** HTTP `409 Conflict`; `stok_tersedia` `BK-001` **tetap `5`** (tidak naik menjadi `6`).
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-09-anti-double-return.png`

#### `TC-10` — Batas Maksimal Pinjam Aktif (`maks_buku_aktif = 3`)

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 2 (`backend`)
- **Langkah:** Gunakan akun `peminjam` yang sudah memiliki 3 transaksi `dipinjam`, lalu ajukan buku ke-4.
- **Ekspektasi:** HTTP `409 Conflict` dengan pesan batas maksimal 3 peminjaman aktif tercapai.
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-10-batas-pinjam.png`

#### `TC-11` — Pelunasan Denda Manual & Riwayat Anggota

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 2 (`backend`)
- **Langkah:**
  1. Sebagai `petugas`, kirim `PATCH /api/fines/<id_denda_tc06>/pay`.
  2. Sebagai `peminjam`, akses `GET /api/fines/my`.
- **Ekspektasi:** Status denda berubah menjadi `"lunas"`, `tanggal_lunas` terisi, tampil di riwayat peminjam. Panggilan `/pay` ulang menghasilkan `409`.
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-11-lunas-denda.png`

---

### C. Issue 3 & Issue 4 — RBAC, Laporan & UI (MVP 4)

#### `TC-08` _(Skenario Wajib Proposal 3)_ — Pembatasan Hak Akses (RBAC)

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 3 (`backend`), Issue 4 (`frontend`)
- **Akun:** `peminjam` (`ahmad@pustakapinjam.local`)
- **Langkah:** Menggunakan token `peminjam`, akses:
  1. `POST /api/books`
  2. `PATCH /api/loans/1/approve`
  3. `GET /api/reports/summary`
  4. `PUT /api/settings`
- **Ekspektasi:** Keempat request **ditolak dengan HTTP `403 Forbidden`** dan `success: false`. Di browser, akses langsung ke `/petugas/` atau `/admin/` juga ditolak/diarahkan kembali.
- **Hasil Aktual:** _(isi saat pengujian)_
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-08-rbac-403.png`

#### `TC-12` — Ekspor Laporan PDF & CSV (Stream Memori)

- **Milestone:** `Core App (MVP 1–4)` | **Issue:** Issue 3 (`backend`)
- **Akun:** `admin` (`admin@pustakapinjam.local`)
- **Langkah:**
  1. `GET /api/reports/export?type=csv&report=loans`
  2. `GET /api/reports/export?type=pdf&report=popular`
- **Ekspektasi:** HTTP `200 OK`, header `Content-Type` (`text/csv` / `application/pdf`) dan `Content-Disposition: attachment` sesuai; file terbuka rapi tanpa menulis ke disk server.
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-12-export-laporan.png`

---

### D. Issue 5 — Uji Wajib, Deploy Vercel & Demo UAS

#### `TC-13` — Smoke Test Produksi Vercel + TiDB Cloud

- **Milestone:** `Uji, Deploy & UAS` | **Issue:** Issue 5 (`qa`, `deploy`)
- **Langkah:** Akses `https://<domain-vercel>.vercel.app/api/health` dan ulangi alur login → cari buku → logout di browser.
- **Ekspektasi:** `database: "connected"`, `node_version` `v26.x`, tidak ada error 500 di Runtime Logs Vercel, cookie `Secure` aktif di HTTPS.
- **Status:** `[ ] Belum Diuji` | **Bukti:** `docs/screenshots/tc-13-vercel-live.png`

---

## 4. Log Temuan Bug & Sign-off Tim

| ID Bug    | Test Case | Deskripsi Singkat                             | Prioritas | Issue Terkait | Status |
| --------- | --------- | --------------------------------------------- | --------- | ------------- | ------ |
| _BUG-001_ | —         | _(isi jika ditemukan kendala saat pengujian)_ | —         | `#`           | —      |

| Nama          | NIM          | Peran                    | Status         |
| ------------- | ------------ | ------------------------ | -------------- |
| Ahmad Rifai   | 240401010260 | Ketua & QA / Dokumentasi | `[ ] Approved` |
| Agung Firdaus | 240401010258 | Basis Data & Back-end    | `[ ] Approved` |
| Saifin Nuha   | 240401010257 | UI/UX & Front-end        | `[ ] Approved` |

_Diperbarui:_ `19 Desember 2026` | _Tanggal pengujian akhir:_ `____ / ____ / 202__`
