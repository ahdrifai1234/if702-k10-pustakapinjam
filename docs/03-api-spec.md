# 03. Spesifikasi REST API – PustakaPinjam

> **Versi Dokumen:** 1.0\
> **Proyek:** PustakaPinjam – Sistem Peminjaman Buku Perpustakaan Berbasis Web (PPPTIK Kelompok 10 | IF702 – UNSIA)\
> **Arsitektur:** Monolith Modular (Node.js `26.x`, Express.js, MySQL 8 / TiDB Cloud Starter, Vercel Serverless)\
> **Base URL Lokal:** `http://localhost:3000/api`\
> **Base URL Produksi:** `https://<nama-project>.vercel.app/api`\
> **Format Payload:** `application/json; charset=utf-8` (kecuali ekspor file PDF/CSV)\
> **Zona Waktu Bisnis:** `Asia/Jakarta` (WIB / `UTC+7`) untuk perhitungan tanggal jatuh tempo & keterlambatan

---

## 1. Standar Umum & Keamanan

### 1.1 Mekanisme Autentikasi

Aplikasi menggunakan **JWT stateless** (wajib untuk lingkungan Vercel serverless):

1. **Browser (disarankan):** Token dikirim otomatis via `HttpOnly; SameSite=Lax; Secure` cookie bernama `token` (flag `Secure` aktif otomatis saat `NODE_ENV=production`).
2. **API Client (Postman / cURL):** Token dapat dikirim melalui header:

   ```http
   Authorization: Bearer <jwt_token>
   ```

Urutan pembacaan token di server: cek cookie `token` terlebih dahulu, lalu fallback ke header `Authorization`.

### 1.2 Standar Format Response

**Response Sukses (Single Resource / Action):**

```json
{
  "success": true,
  "message": "Pesan singkat hasil operasi",
  "data": {}
}
```

**Response Sukses (List dengan Paginasi):**

```json
{
  "success": true,
  "message": "Daftar data berhasil diambil",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 10,
    "total_items": 20,
    "total_pages": 2
  }
}
```

**Response Error:**

```json
{
  "success": false,
  "message": "Pesan error yang aman ditampilkan ke pengguna",
  "errors": [
    {
      "field": "email",
      "message": "Format email tidak valid"
    }
  ]
}
```

### 1.3 Kode Status HTTP

| Kode  | Arti                  | Penggunaan di PustakaPinjam                                                               |
| ----- | --------------------- | ----------------------------------------------------------------------------------------- |
| `200` | OK                    | Request GET, PUT, PATCH, DELETE berhasil                                                  |
| `201` | Created               | Resource baru berhasil dibuat (register, buku, kategori, ajukan pinjam)                   |
| `400` | Bad Request           | Input tidak lengkap, tipe data salah, atau gagal validasi regex                           |
| `401` | Unauthorized          | Belum login, cookie/Bearer token tidak ada, rusak, atau kedaluwarsa                       |
| `403` | Forbidden             | Sudah login, tetapi `role` tidak diizinkan atau akun nonaktif                             |
| `404` | Not Found             | ID buku/kategori/transaksi/denda atau route tidak ditemukan                               |
| `409` | Conflict              | Konflik aturan bisnis (email/NIM ganda, stok `0`, batas pinjam terlampaui, double-return) |
| `429` | Too Many Requests     | Melebihi batas percobaan login (_rate limit_: maks 10 req / 15 menit per IP)              |
| `500` | Internal Server Error | Error tak terduga (detail _stack trace_ disembunyikan saat produksi)                      |

### 1.4 Aturan Validasi Input Utama (Anti-SQLi & XSS)

- Semua query SQL wajib menggunakan **parameterized queries** (`?` placeholder di `mysql2/promise`).
- `nim_nip`: string alfanumerik/tanda hubung `^[A-Za-z0-9-]{4,30}$`.
- `kode_buku`: string `^[A-Z0-9-]{3,30}$`.
- `email`: format email valid, dinormalisasi ke huruf kecil.
- `password`: minimal 8 karakter, disimpan hanya dalam bentuk hash `bcryptjs` (cost `10`).
- `slug`: huruf kecil, angka, dan tanda hubung `^[a-z0-9-]+$`.

---

## 2. Ringkasan Semua Endpoint

| Modul          | Method   | Endpoint                 | Akses (RBAC)                  | Status Sukses       |
| -------------- | -------- | ------------------------ | ----------------------------- | ------------------- |
| **Health**     | `GET`    | `/health`                | Publik                        | `200`               |
| **Auth**       | `POST`   | `/auth/register`         | Publik                        | `201`               |
| **Auth**       | `POST`   | `/auth/login`            | Publik (Rate-limited)         | `200`               |
| **Auth**       | `POST`   | `/auth/logout`           | Login                         | `200`               |
| **Auth**       | `GET`    | `/auth/me`               | Login                         | `200`               |
| **Categories** | `GET`    | `/categories`            | Publik                        | `200`               |
| **Categories** | `POST`   | `/categories`            | `petugas`, `admin`            | `201`               |
| **Categories** | `PUT`    | `/categories/:id`        | `petugas`, `admin`            | `200`               |
| **Categories** | `DELETE` | `/categories/:id`        | `petugas`, `admin`            | `200`               |
| **Books**      | `GET`    | `/books`                 | Publik                        | `200`               |
| **Books**      | `GET`    | `/books/:id`             | Publik                        | `200`               |
| **Books**      | `POST`   | `/books`                 | `petugas`, `admin`            | `201`               |
| **Books**      | `PUT`    | `/books/:id`             | `petugas`, `admin`            | `200`               |
| **Books**      | `DELETE` | `/books/:id`             | `petugas`, `admin`            | `200`               |
| **Loans**      | `POST`   | `/loans`                 | `peminjam`                    | `201`               |
| **Loans**      | `GET`    | `/loans/my`              | `peminjam`                    | `200`               |
| **Loans**      | `GET`    | `/loans`                 | `petugas`, `admin`            | `200`               |
| **Loans**      | `GET`    | `/loans/:id`             | Pemilik / `petugas` / `admin` | `200`               |
| **Loans**      | `PATCH`  | `/loans/:id/approve`     | `petugas`, `admin`            | `200`               |
| **Loans**      | `PATCH`  | `/loans/:id/reject`      | `petugas`, `admin`            | `200`               |
| **Loans**      | `PATCH`  | `/loans/:id/return`      | `petugas`, `admin`            | `200`               |
| **Fines**      | `GET`    | `/fines/my`              | `peminjam`                    | `200`               |
| **Fines**      | `GET`    | `/fines`                 | `petugas`, `admin`            | `200`               |
| **Fines**      | `PATCH`  | `/fines/:id/pay`         | `petugas`, `admin`            | `200`               |
| **Reports**    | `GET`    | `/reports/summary`       | `petugas`, `admin`            | `200`               |
| **Reports**    | `GET`    | `/reports/popular-books` | `petugas`, `admin`            | `200`               |
| **Reports**    | `GET`    | `/reports/overdue`       | `petugas`, `admin`            | `200`               |
| **Reports**    | `GET`    | `/reports/export`        | `admin`                       | `200` (file stream) |
| **Settings**   | `GET`    | `/settings`              | `admin`                       | `200`               |
| **Settings**   | `PUT`    | `/settings`              | `admin`                       | `200`               |
| **Users**      | `GET`    | `/users`                 | `admin`                       | `200`               |
| **Users**      | `PATCH`  | `/users/:id/status`      | `admin`                       | `200`               |

---

## 3. Detail Kontrak Endpoint

### A. Health Check

#### `GET /api/health`

Mengecek status server Express dan konektivitas ke database (`SELECT 1`).

- **Akses:** Publik
- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Server dan database beroperasi normal",
    "data": {
      "status": "ok",
      "database": "connected",
      "node_version": "v26.13.1",
      "timestamp": "2026-12-19T05:50:00.000Z"
    }
  }
  ```

---

### B. Autentikasi (`/auth`) – MVP 1

#### `POST /api/auth/register`

Mendaftarkan anggota baru. **Keamanan:** field `role` yang dikirim klien selalu diabaikan—server memaksa `role = 'peminjam'` untuk mencegah _privilege escalation_.

- **Akses:** Publik
- **Request Body:**

  ```json
  {
    "nim_nip": "240401019999",
    "nama": "Budi Mahasiswa",
    "email": "budi@pustakapinjam.local",
    "password": "Password123!"
  }
  ```

- **Response `201 Created`:**

  ```json
  {
    "success": true,
    "message": "Registrasi berhasil",
    "data": {
      "id": 6,
      "nim_nip": "240401019999",
      "nama": "Budi Mahasiswa",
      "email": "budi@pustakapinjam.local",
      "role": "peminjam"
    }
  }
  ```

- **Error:** `400` (field kosong / password < 8 karakter), `409` (`email` atau `nim_nip` sudah terdaftar).

#### `POST /api/auth/login`

Autentikasi pengguna dengan `email` dan `password`. Menghasilkan cookie `HttpOnly` `token` **dan** mengembalikan `token` di body JSON untuk kemudahan pengujian Postman.

- **Akses:** Publik (dibatasi _rate limit_: 10 percobaan / 15 menit per IP)
- **Request Body:**

  ```json
  {
    "email": "ahmad@pustakapinjam.local",
    "password": "Password123!"
  }
  ```

- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Login berhasil",
    "data": {
      "token": "<jwt_token>",
      "user": {
        "id": 3,
        "nim_nip": "240401010260",
        "nama": "Ahmad Rifai",
        "email": "ahmad@pustakapinjam.local",
        "role": "peminjam"
      }
    }
  }
  ```

- **Error:** `400` (input tidak valid), `401` (email atau password salah), `403` (akun dinonaktifkan), `429` (terlalu banyak percobaan login).

#### `POST /api/auth/logout`

Menghapus cookie `token` dari browser.

- **Akses:** Semua role yang sudah login
- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Logout berhasil",
    "data": null
  }
  ```

#### `GET /api/auth/me`

Mengembalikan profil pengguna dari JWT yang aktif.

- **Akses:** Semua role yang sudah login
- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Profil pengguna berhasil diambil",
    "data": {
      "id": 3,
      "nim_nip": "240401010260",
      "nama": "Ahmad Rifai",
      "email": "ahmad@pustakapinjam.local",
      "role": "peminjam",
      "status_aktif": 1
    }
  }
  ```

- **Error:** `401` (token tidak ada/tidak valid/expired).

---

### C. Kategori Buku (`/categories`) – MVP 1

#### `GET /api/categories`

- **Akses:** Publik
- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Daftar kategori berhasil diambil",
    "data": [
      {
        "id": 1,
        "nama": "Teknologi Informasi",
        "slug": "teknologi-informasi",
        "jumlah_buku": 5
      },
      { "id": 2, "nama": "Basis Data", "slug": "basis-data", "jumlah_buku": 3 }
    ]
  }
  ```

#### `POST /api/categories`

- **Akses:** `petugas`, `admin`
- **Request Body:** `{ "nama": "Kecerdasan Buatan" }` _(slug dibuat otomatis di server)_
- **Response `201 Created`:**

  ```json
  {
    "success": true,
    "message": "Kategori berhasil ditambahkan",
    "data": {
      "id": 7,
      "nama": "Kecerdasan Buatan",
      "slug": "kecerdasan-buatan"
    }
  }
  ```

- **Error:** `400`, `401`, `403`, `409` (slug sudah ada).

#### `PUT /api/categories/:id`

- **Akses:** `petugas`, `admin`
- **Request Body:** `{ "nama": "AI & Machine Learning" }`
- **Response `200 OK`:** Mengembalikan objek kategori terbaru.
- **Error:** `400`, `401`, `403`, `404`, `409`.

#### `DELETE /api/categories/:id`

- **Akses:** `petugas`, `admin`
- **Response `200 OK`:** `{ "success": true, "message": "Kategori berhasil dihapus", "data": null }`
- **Error:** `404` (tidak ditemukan), `409` (masih digunakan oleh minimal 1 buku).

---

### D. Katalog Buku (`/books`) – MVP 1

#### `GET /api/books`

Daftar dan pencarian buku dengan paginasi.

- **Akses:** Publik
- **Query Parameters:**
  - `q` (string, opsional): cari di `judul`, `penulis`, `kode_buku`, atau `isbn`
  - `category_id` (int, opsional): filter ID kategori
  - `available` (`true` | `false`, opsional): jika `true`, hanya tampilkan `stok_tersedia > 0`
  - `page` (int, default `1`)
  - `limit` (int, default `10`, maks `50`)
- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Daftar buku berhasil diambil",
    "data": [
      {
        "id": 1,
        "kode_buku": "BK-001",
        "isbn": "978-602-0001-01",
        "judul": "Pemrograman Web Modern dengan Node.js",
        "penulis": "Budi Santoso",
        "penerbit": "Pustaka Informatika",
        "tahun_terbit": 2024,
        "category_id": 1,
        "category_nama": "Teknologi Informasi",
        "stok_total": 5,
        "stok_tersedia": 5,
        "lokasi_rak": "R1-A1"
      }
    ],
    "meta": {
      "page": 1,
      "limit": 10,
      "total_items": 20,
      "total_pages": 2
    }
  }
  ```

#### `GET /api/books/:id`

- **Akses:** Publik
- **Response `200 OK`:** Detail lengkap buku termasuk `deskripsi`.
- **Error:** `400` (ID bukan angka positif), `404` (buku tidak ditemukan).

#### `POST /api/books`

Menambahkan buku baru. Saat dibuat, `stok_tersedia` otomatis di-set sama dengan `stok_total`.

- **Akses:** `petugas`, `admin`
- **Request Body:**

  ```json
  {
    "kode_buku": "BK-021",
    "isbn": "978-602-0001-21",
    "judul": "Arsitektur Perangkat Lunak",
    "penulis": "Budi Raharjo",
    "penerbit": "Pustaka Informatika",
    "tahun_terbit": 2025,
    "category_id": 3,
    "stok_total": 5,
    "lokasi_rak": "R1-D1",
    "deskripsi": "Ringkasan pola arsitektur aplikasi web modern."
  }
  ```

- **Response `201 Created`:** Mengembalikan data buku yang baru disimpan.
- **Error:** `400` (validasi gagal / `stok_total < 0` / kategori tidak valid), `401`, `403`, `409` (`kode_buku` duplikat).

#### `PUT /api/books/:id`

Mengubah informasi buku. **Aturan integritas stok:** jika `stok_total` diubah, sistem menghitung `sedang_dipinjam = stok_total_lama - stok_tersedia_lama`. Jika `stok_total_baru < sedang_dipinjam`, request ditolak (`409`).

- **Akses:** `petugas`, `admin`
- **Request Body:** Sama seperti `POST /api/books` (semua field yang diubah).
- **Response `200 OK`:** Mengembalikan objek buku dengan `stok_tersedia` yang sudah disinkronkan.
- **Error:** `400`, `401`, `403`, `404`, `409`.

#### `DELETE /api/books/:id`

Menghapus buku dari katalog. Ditolak jika buku masih memiliki transaksi berstatus `pending` atau `dipinjam`.

- **Akses:** `petugas`, `admin`
- **Response `200 OK`:** `{ "success": true, "message": "Buku berhasil dihapus", "data": null }`
- **Error:** `401`, `403`, `404`, `409` (masih ada peminjaman aktif).

---

### E. Peminjaman & Pengembalian (`/loans`) – MVP 2

#### `POST /api/loans`

Peminjam mengajukan peminjaman 1 buku (status awal: `pending`).\
**Catatan konsistensi:** `stok_tersedia` **belum dikurangi** saat `pending`, namun server tetap menolak pengajuan jika `stok_tersedia <= 0`, user sudah punya pengajuan/pinjaman aktif untuk buku yang sama, atau jumlah buku `dipinjam` sudah mencapai `maks_buku_aktif`.

- **Akses:** `peminjam`
- **Request Body:**

  ```json
  {
    "book_id": 1,
    "catatan": "Akan diambil di meja perpustakaan hari ini"
  }
  ```

- **Response `201 Created`:**

  ```json
  {
    "success": true,
    "message": "Pengajuan peminjaman berhasil dikirim. Menunggu verifikasi petugas.",
    "data": {
      "id": 10,
      "kode_transaksi": "TRX-20261219-0010",
      "user_id": 3,
      "book_id": 1,
      "judul_buku": "Pemrograman Web Modern dengan Node.js",
      "status": "pending",
      "tanggal_aju": "2026-12-19T05:55:00.000Z",
      "tanggal_pinjam": null,
      "tanggal_jatuh_tempo": null,
      "tanggal_kembali": null
    }
  }
  ```

- **Error:**
  - `404` — Buku tidak ditemukan.
  - `409` — `"Stok buku sedang habis (tersedia: 0)"` / `"Anda sudah mencapai batas maksimal 3 peminjaman aktif"` / `"Anda masih memiliki pengajuan atau pinjaman aktif untuk buku ini"`.

#### `GET /api/loans/my`

Riwayat transaksi peminjaman milik pengguna yang sedang login.

- **Akses:** `peminjam`
- **Query:** `status` (`pending|dipinjam|dikembalikan|ditolak`), `page`, `limit`
- **Response `200 OK`:** Array riwayat transaksi beserta `kode_buku`, `judul_buku`, status, dan informasi denda (jika ada).

#### `GET /api/loans`

Seluruh transaksi peminjaman untuk dashboard petugas dan admin.

- **Akses:** `petugas`, `admin`
- **Query:** `status`, `q` (cari kode transaksi, nama/NIM peminjam, atau judul buku), `page`, `limit`
- **Response `200 OK`:** Array transaksi dengan `meta` paginasi.

#### `GET /api/loans/:id`

Detail satu transaksi peminjaman.

- **Akses:** Pemilik transaksi (`peminjam`), `petugas`, atau `admin` (peminjam lain → `403`).
- **Response `200 OK`:** Detail lengkap transaksi, info buku, info peminjam, info petugas serah/kembali, dan denda terkait (jika ada).

#### `PATCH /api/loans/:id/approve`

Petugas memverifikasi serah-terima buku. Dijalankan di dalam **SQL Transaction** (`withTransaction`):

1. Cek status transaksi adalah `pending`.
2. Cek ulang jumlah buku `dipinjam` peminjam `< maks_buku_aktif`.
3. Update stok atomik: `UPDATE books SET stok_tersedia = stok_tersedia - 1 WHERE id = ? AND stok_tersedia > 0`. Jika `affectedRows === 0`, rollback → `409`.
4. Set `status = 'dipinjam'`, `petugas_serah_id = req.user.id`, `tanggal_pinjam = hari ini (WIB)`, `tanggal_jatuh_tempo = hari ini + maks_hari_pinjam`.

- **Akses:** `petugas`, `admin`
- **Request Body:** _(kosong atau `{ "catatan": "Buku kondisi baik" }`)_
- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Peminjaman disetujui dan stok buku telah dikurangi",
    "data": {
      "id": 10,
      "kode_transaksi": "TRX-20261219-0010",
      "status": "dipinjam",
      "tanggal_pinjam": "2026-12-19",
      "tanggal_jatuh_tempo": "2026-12-26",
      "stok_tersedia_sekarang": 4
    }
  }
  ```

- **Error:** `404`, `409` (bukan status `pending`, stok habis saat verifikasi, atau batas pinjam terlampaui).

#### `PATCH /api/loans/:id/reject`

Petugas menolak pengajuan berstatus `pending`.

- **Akses:** `petugas`, `admin`
- **Request Body:**

  ```json
  {
    "catatan": "Buku sedang dalam proses perbaikan jilid"
  }
  ```

- **Response `200 OK`:** Status berubah menjadi `ditolak` (stok tidak berubah).
- **Error:** `400` (alasan penolakan kosong), `404`, `409` (status bukan `pending`).

#### `PATCH /api/loans/:id/return`

Petugas mencatat pengembalian buku. Dijalankan di dalam **SQL Transaction**:

1. Guard atomik anti _double-return_: `UPDATE loans SET status = 'dikembalikan', tanggal_kembali = ?, petugas_kembali_id = ? WHERE id = ? AND status = 'dipinjam'`. Jika `affectedRows === 0`, rollback → `409`.
2. Tambah stok: `UPDATE books SET stok_tersedia = stok_tersedia + 1 WHERE id = ?`.
3. Hitung `hari_terlambat = MAX(0, selisih_hari(tanggal_kembali, tanggal_jatuh_tempo))` berbasis tanggal kalender WIB.
4. Jika `hari_terlambat > 0`, ambil `tarif_denda_per_hari` dari `settings`, lalu insert baris baru ke `fines` dengan `total_denda = hari_terlambat * tarif_per_hari`.

- **Akses:** `petugas`, `admin`
- **Request Body:** _(opsional)_

  ```json
  {
    "catatan": "Buku dikembalikan lengkap"
  }
  ```

- **Response `200 OK` (Contoh terlambat 3 hari):**

  ```json
  {
    "success": true,
    "message": "Buku berhasil dikembalikan dengan denda keterlambatan 3 hari",
    "data": {
      "loan_id": 10,
      "status": "dikembalikan",
      "tanggal_jatuh_tempo": "2026-12-16",
      "tanggal_kembali": "2026-12-19",
      "stok_tersedia_sekarang": 5,
      "denda": {
        "id": 4,
        "hari_terlambat": 3,
        "tarif_per_hari": 2000,
        "total_denda": 6000,
        "status": "belum_lunas"
      }
    }
  }
  ```

  _(Jika tepat waktu, field `"denda"` bernilai `null`.)_

- **Error:** `404`, `409` (status bukan `dipinjam` / sudah pernah dikembalikan).

---

### F. Denda (`/fines`) – MVP 3

#### `GET /api/fines/my`

- **Akses:** `peminjam`
- **Query:** `status` (`belum_lunas|lunas`)
- **Response `200 OK`:** Daftar denda milik sendiri beserta ringkasan `total_belum_lunas`.

#### `GET /api/fines`

- **Akses:** `petugas`, `admin`
- **Query:** `status` (`belum_lunas|lunas`), `q`, `page`, `limit`
- **Response `200 OK`:** Daftar seluruh denda dengan data anggota, transaksi, dan paginasi.

#### `PATCH /api/fines/:id/pay`

Mencatat pelunasan denda secara **manual** di meja perpustakaan (pembayaran online berada di luar _scope_ MVP).

- **Akses:** `petugas`, `admin`
- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Denda berhasil ditandai lunas",
    "data": {
      "id": 4,
      "status": "lunas",
      "tanggal_lunas": "2026-12-19T06:05:00.000Z"
    }
  }
  ```

- **Error:** `404`, `409` (denda sudah berstatus `lunas`).

---

### G. Dasbor Laporan (`/reports`) – MVP 4

#### `GET /api/reports/summary`

- **Akses:** `petugas`, `admin`
- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Ringkasan laporan berhasil diambil",
    "data": {
      "total_judul_buku": 20,
      "total_eksemplar": 78,
      "total_stok_tersedia": 71,
      "peminjaman_pending": 2,
      "peminjaman_aktif": 7,
      "peminjaman_terlambat": 1,
      "total_denda_belum_lunas": 6000,
      "total_denda_lunas": 12000
    }
  }
  ```

#### `GET /api/reports/popular-books`

- **Akses:** `petugas`, `admin`
- **Query:** `limit` (default `10`, maks `50`)
- **Response `200 OK`:** Array buku diurutkan berdasarkan `jumlah_dipinjam DESC`.

#### `GET /api/reports/overdue`

- **Akses:** `petugas`, `admin`
- **Response `200 OK`:** Array peminjaman berstatus `dipinjam` dengan `tanggal_jatuh_tempo < hari ini (WIB)`, dilengkapi kolom `estimasi_hari_terlambat` dan `estimasi_denda`.

#### `GET /api/reports/export`

Menghasilkan file laporan **langsung dari memori** (_streaming_) ke HTTP response tanpa menulis ke disk lokal (kompatibel Vercel read-only filesystem).

- **Akses:** `admin`
- **Query Parameters:**
  - `type`: `csv` atau `pdf` (wajib)
  - `report`: `summary` | `popular` | `overdue` | `loans` (wajib)
- **Response Headers:**
  - CSV: `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="laporan-<report>.csv"`
  - PDF: `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="laporan-<report>.pdf"`
- **Error:** `400` (parameter `type` atau `report` tidak valid), `401`, `403`.

---

### H. Pengaturan & Manajemen Pengguna (`/settings`, `/users`) – MVP 4

#### `GET /api/settings`

- **Akses:** `admin`
- **Response `200 OK`:**

  ```json
  {
    "success": true,
    "message": "Pengaturan sistem berhasil diambil",
    "data": {
      "tarif_denda_per_hari": 2000,
      "maks_hari_pinjam": 7,
      "maks_buku_aktif": 3
    }
  }
  ```

#### `PUT /api/settings`

- **Akses:** `admin`
- **Request Body:**

  ```json
  {
    "tarif_denda_per_hari": 2500,
    "maks_hari_pinjam": 10,
    "maks_buku_aktif": 3
  }
  ```

- **Validasi:** Semua nilai wajib bilangan bulat positif (`tarif_denda_per_hari >= 0`, `maks_hari_pinjam` `1..60`, `maks_buku_aktif` `1..10`).
- **Response `200 OK`:** Mengembalikan objek pengaturan terbaru.

#### `GET /api/users`

- **Akses:** `admin`
- **Query:** `role`, `q`, `page`, `limit`
- **Response `200 OK`:** Daftar pengguna (tanpa pernah menyertakan `password_hash`!).

#### `PATCH /api/users/:id/status`

Mengaktifkan/menonaktifkan akun atau mengubah `role` pengguna. Admin tidak diperbolehkan menonaktifkan dirinya sendiri.

- **Akses:** `admin`
- **Request Body:** `{ "status_aktif": 0 }` atau `{ "role": "petugas" }`
- **Response `200 OK`:** Mengembalikan data pengguna yang diperbarui.
- **Error:** `400`, `401`, `403`, `404`, `409` (mencoba menonaktifkan akun admin sendiri).
