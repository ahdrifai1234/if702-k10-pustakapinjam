# 03. Spesifikasi REST API – PustakaPinjam

> **Versi Dokumen:** 1.1 (diselaraskan dengan Milestones, Issues & `TC-01`–`TC-13` terkini)\
> **Repositori:** `ahdrifai1234/if702-k10-pustakapinjam`\
> **Arsitektur:** Monolith Modular (Node.js `26.x`, Express.js, MySQL 8 / TiDB Cloud Starter port `4000`, Vercel Serverless)\
> **Base URL Lokal:** `http://localhost:3000/api`\
> **Base URL Produksi:** `https://<nama-project>.vercel.app/api`\
> **Format Payload:** `application/json; charset=utf-8` (kecuali ekspor file PDF/CSV)\
> **Zona Waktu Bisnis:** `Asia/Jakarta` (WIB / `UTC+7`) untuk perhitungan tanggal jatuh tempo & keterlambatan\
> **Acuan Terkait:** `docs/01-analisis-kebutuhan.md`, `docs/02-arsitektur-erd.md`, `docs/04-pengujian.md`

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

## 2. Ringkasan Semua Endpoint (Dipetakan ke Issue GitHub)

| Modul          | Method   | Endpoint                 | Akses (RBAC)                  | Issue             | Test Case                 |
| -------------- | -------- | ------------------------ | ----------------------------- | ----------------- | ------------------------- |
| **Health**     | `GET`    | `/health`                | Publik                        | Issue 1 / Issue 5 | `TC-13`                   |
| **Auth**       | `POST`   | `/auth/register`         | Publik                        | Issue 1           | `TC-01`                   |
| **Auth**       | `POST`   | `/auth/login`            | Publik (Rate-limited)         | Issue 1           | `TC-02`                   |
| **Auth**       | `POST`   | `/auth/logout`           | Login                         | Issue 1           | —                         |
| **Auth**       | `GET`    | `/auth/me`               | Login                         | Issue 1           | —                         |
| **Categories** | `GET`    | `/categories`            | Publik                        | Issue 1           | —                         |
| **Categories** | `POST`   | `/categories`            | `petugas`, `admin`            | Issue 1           | —                         |
| **Categories** | `PUT`    | `/categories/:id`        | `petugas`, `admin`            | Issue 1           | —                         |
| **Categories** | `DELETE` | `/categories/:id`        | `petugas`, `admin`            | Issue 1           | —                         |
| **Books**      | `GET`    | `/books`                 | Publik                        | Issue 1           | `TC-03`                   |
| **Books**      | `GET`    | `/books/:id`             | Publik                        | Issue 1           | —                         |
| **Books**      | `POST`   | `/books`                 | `petugas`, `admin`            | Issue 1           | `TC-08`                   |
| **Books**      | `PUT`    | `/books/:id`             | `petugas`, `admin`            | Issue 1           | —                         |
| **Books**      | `DELETE` | `/books/:id`             | `petugas`, `admin`            | Issue 1           | —                         |
| **Loans**      | `POST`   | `/loans`                 | `peminjam`                    | Issue 2           | `TC-04`, `TC-05`, `TC-10` |
| **Loans**      | `GET`    | `/loans/my`              | `peminjam`                    | Issue 2           | —                         |
| **Loans**      | `GET`    | `/loans`                 | `petugas`, `admin`            | Issue 2           | —                         |
| **Loans**      | `GET`    | `/loans/:id`             | Pemilik / `petugas` / `admin` | Issue 2           | —                         |
| **Loans**      | `PATCH`  | `/loans/:id/approve`     | `petugas`, `admin`            | Issue 2           | `TC-04`, `TC-08`          |
| **Loans**      | `PATCH`  | `/loans/:id/reject`      | `petugas`, `admin`            | Issue 2           | —                         |
| **Loans**      | `PATCH`  | `/loans/:id/return`      | `petugas`, `admin`            | Issue 2           | `TC-06`, `TC-07`, `TC-09` |
| **Fines**      | `GET`    | `/fines/my`              | `peminjam`                    | Issue 2           | `TC-11`                   |
| **Fines**      | `GET`    | `/fines`                 | `petugas`, `admin`            | Issue 2           | —                         |
| **Fines**      | `PATCH`  | `/fines/:id/pay`         | `petugas`, `admin`            | Issue 2           | `TC-11`                   |
| **Reports**    | `GET`    | `/reports/summary`       | `petugas`, `admin`            | Issue 3           | `TC-08`                   |
| **Reports**    | `GET`    | `/reports/popular-books` | `petugas`, `admin`            | Issue 3           | —                         |
| **Reports**    | `GET`    | `/reports/overdue`       | `petugas`, `admin`            | Issue 3           | —                         |
| **Reports**    | `GET`    | `/reports/export`        | `admin`                       | Issue 3           | `TC-12`                   |
| **Settings**   | `GET`    | `/settings`              | `admin`                       | Issue 3           | —                         |
| **Settings**   | `PUT`    | `/settings`              | `admin`                       | Issue 3           | `TC-08`                   |
| **Users**      | `GET`    | `/users`                 | `admin`                       | Issue 3           | —                         |
| **Users**      | `PATCH`  | `/users/:id/status`      | `admin`                       | Issue 3           | —                         |

---

## 3. Detail Kontrak Endpoint

### A. Health Check (`Issue 1` / `Issue 5`)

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
      "timestamp": "2026-12-19T11:10:00.000Z"
    }
  }
  ```

---

### B. Autentikasi (`/auth`) — `Issue 1` (`Core App (MVP 1–4)`)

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

- **Error:** `400`, `401` (email atau password salah), `403` (akun nonaktif), `429` (rate limit).

#### `POST /api/auth/logout`

Menghapus cookie `token` dari browser.

- **Akses:** Semua role yang sudah login
- **Response `200 OK`:** `{ "success": true, "message": "Logout berhasil", "data": null }`

#### `GET /api/auth/me`

Mengembalikan profil pengguna dari JWT yang aktif (tanpa `password_hash`).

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

- **Error:** `401`.

---

### C. Kategori Buku (`/categories`) — `Issue 1` (`Core App (MVP 1–4)`)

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
- **Response `201 Created`:** Mengembalikan `{ id, nama, slug }`.
- **Error:** `400`, `401`, `403`, `409` (slug duplikat).

#### `PUT /api/categories/:id`

- **Akses:** `petugas`, `admin`
- **Request Body:** `{ "nama": "AI & Machine Learning" }`
- **Response `200 OK`:** Mengembalikan objek kategori terbaru.
- **Error:** `400`, `401`, `403`, `404`, `409`.

#### `DELETE /api/categories/:id`

- **Akses:** `petugas`, `admin`
- **Response `200 OK`:** `{ "success": true, "message": "Kategori berhasil dihapus", "data": null }`
- **Error:** `404`, `409` (masih digunakan oleh minimal 1 buku).

---

### D. Katalog Buku (`/books`) — `Issue 1` (`Core App (MVP 1–4)`)

#### `GET /api/books`

- **Akses:** Publik
- **Query:** `q`, `category_id`, `available` (`true|false`), `page` (default `1`), `limit` (default `10`, maks `50`)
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
- **Error:** `400`, `404`.

#### `POST /api/books`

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

- **Response `201 Created`:** Mengembalikan objek buku (`stok_tersedia` otomatis di-set sama dengan `stok_total`).
- **Error:** `400`, `401`, `403`, `409` (`kode_buku` duplikat).

#### `PUT /api/books/:id`

- **Akses:** `petugas`, `admin`
- **Validasi stok:** jika `stok_total_baru < (stok_total_lama - stok_tersedia_lama)`, ditolak `409`.
- **Response `200 OK`:** Mengembalikan objek buku dengan `stok_tersedia` yang disinkronkan.

#### `DELETE /api/books/:id`

- **Akses:** `petugas`, `admin`
- **Response `200 OK`:** `{ "success": true, "message": "Buku berhasil dihapus", "data": null }`
- **Error:** `401`, `403`, `404`, `409` (masih ada pinjaman `pending` atau `dipinjam`).

---

### E. Peminjaman & Pengembalian (`/loans`) — `Issue 2` (`Core App (MVP 1–4)`)

#### `POST /api/loans`

Pengajuan peminjaman 1 buku (status awal: `pending`). `stok_tersedia` belum dikurangi, tetapi request ditolak jika stok `0`, duplikat pengajuan aktif buku sama, atau batas `maks_buku_aktif` terlampaui.

- **Akses:** `peminjam`
- **Request Body:** `{ "book_id": 1, "catatan": "Akan diambil hari ini" }`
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
      "tanggal_aju": "2026-12-19T11:10:00.000Z",
      "tanggal_pinjam": null,
      "tanggal_jatuh_tempo": null,
      "tanggal_kembali": null
    }
  }
  ```

- **Error:** `404`, `409` (`"Stok buku sedang habis (tersedia: 0)"`, batas pinjam penuh, atau duplikat pinjam aktif).

#### `GET /api/loans/my`

- **Akses:** `peminjam`
- **Query:** `status` (`pending|dipinjam|dikembalikan|ditolak`), `page`, `limit`
- **Response `200 OK`:** Riwayat transaksi milik sendiri beserta info buku & denda.

#### `GET /api/loans`

- **Akses:** `petugas`, `admin`
- **Query:** `status`, `q`, `page`, `limit`
- **Response `200 OK`:** Semua transaksi dengan `meta` paginasi.

#### `GET /api/loans/:id`

- **Akses:** Pemilik transaksi (`peminjam`), `petugas`, atau `admin` (peminjam lain → `403`).
- **Response `200 OK`:** Detail lengkap transaksi, buku, peminjam, petugas serah/kembali, dan denda.

#### `PATCH /api/loans/:id/approve`

Dijalankan di dalam **SQL Transaction** (`withTransaction`):

1. Cek status transaksi `pending`.
2. Cek ulang pinjaman aktif peminjam `< maks_buku_aktif`.
3. Update atomik: `UPDATE books SET stok_tersedia = stok_tersedia - 1 WHERE id = ? AND stok_tersedia > 0` (`affectedRows === 0` → rollback `409`).
4. Set `status = 'dipinjam'`, `petugas_serah_id`, `tanggal_pinjam`, dan `tanggal_jatuh_tempo` (`+ maks_hari_pinjam`).

- **Akses:** `petugas`, `admin`
- **Request Body:** _(opsional)_ `{ "catatan": "Buku kondisi baik" }`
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

#### `PATCH /api/loans/:id/reject`

- **Akses:** `petugas`, `admin`
- **Request Body:** `{ "catatan": "Buku sedang diperbaiki" }` (wajib)
- **Response `200 OK`:** Status berubah menjadi `ditolak`.

#### `PATCH /api/loans/:id/return`

Dijalankan di dalam **SQL Transaction**:

1. Guard atomik anti _double-return_: `UPDATE loans SET status = 'dikembalikan', tanggal_kembali = ?, petugas_kembali_id = ? WHERE id = ? AND status = 'dipinjam'`.
2. Tambah stok: `UPDATE books SET stok_tersedia = stok_tersedia + 1 WHERE id = ?`.
3. Hitung `hari_terlambat = MAX(0, selisih_hari(tanggal_kembali, tanggal_jatuh_tempo))` berbasis WIB.
4. Jika `hari_terlambat > 0`, insert `fines` dengan `tarif_per_hari` dari `settings`.

- **Akses:** `petugas`, `admin`
- **Response `200 OK` (contoh telat 3 hari):**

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

  _(Jika tepat waktu, `"denda"` bernilai `null`.)_

---

### F. Denda (`/fines`) — `Issue 2` (`Core App (MVP 1–4)`)

#### `GET /api/fines/my`

- **Akses:** `peminjam` | **Query:** `status` (`belum_lunas|lunas`)
- **Response `200 OK`:** Daftar denda milik sendiri beserta `total_belum_lunas`.

#### `GET /api/fines`

- **Akses:** `petugas`, `admin` | **Query:** `status`, `q`, `page`, `limit`
- **Response `200 OK`:** Seluruh denda dengan paginasi.

#### `PATCH /api/fines/:id/pay`

Pelunasan manual di meja perpustakaan (di luar _scope_ payment gateway).

- **Akses:** `petugas`, `admin`
- **Response `200 OK`:** `{ "id": 4, "status": "lunas", "tanggal_lunas": "2026-12-19T11:15:00.000Z" }`
- **Error:** `404`, `409` (sudah lunas).

---

### G. Dasbor Laporan (`/reports`) — `Issue 3` (`Core App (MVP 1–4)`)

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

- **Akses:** `petugas`, `admin` | **Query:** `limit` (default `10`, maks `50`)

#### `GET /api/reports/overdue`

- **Akses:** `petugas`, `admin`
- **Response `200 OK`:** Daftar pinjaman `dipinjam` melewati jatuh tempo beserta `estimasi_hari_terlambat` dan `estimasi_denda`.

#### `GET /api/reports/export`

Stream file langsung dari memori (kompatibel Vercel read-only filesystem).

- **Akses:** `admin`
- **Query:** `type=csv|pdf`, `report=summary|popular|overdue|loans`
- **Headers:** `Content-Type: text/csv; charset=utf-8` atau `application/pdf` + `Content-Disposition: attachment`

---

### H. Pengaturan & Pengguna (`/settings`, `/users`) — `Issue 3` (`Core App (MVP 1–4)`)

#### `GET /api/settings` & `PUT /api/settings`

- **Akses:** `admin`
- **Body `PUT`:** `{ "tarif_denda_per_hari": 2500, "maks_hari_pinjam": 10, "maks_buku_aktif": 3 }`
- **Validasi:** `tarif_denda_per_hari >= 0`, `maks_hari_pinjam` `1..60`, `maks_buku_aktif` `1..10`.

#### `GET /api/users` & `PATCH /api/users/:id/status`

- **Akses:** `admin`
- **Catatan:** `password_hash` tidak pernah dikembalikan; admin tidak boleh menonaktifkan akun sendiri (`409`).

_Diperbarui:_ `19 Desember 2026`
