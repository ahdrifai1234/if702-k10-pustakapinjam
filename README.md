# PustakaPinjam — Sistem Peminjaman Buku Perpustakaan Berbasis Web

> **Pinjam buku, tanpa antre, tanpa ribet.**
>
> Produksi: [if702-k10-pustakapinjam.vercel.app](https://if702-k10-pustakapinjam.vercel.app/)

Proyek akhir mata kuliah PPPTIK — Kelompok 10, IF702, Informatika PJJ S1, Universitas Siber Asia, Semester Ganjil 2026/2027.

---

## Daftar Isi

- [Fitur](#fitur)
- [Tech Stack](#tech-stack)
- [Arsitektur](#arsitektur)
- [Prasyarat](#prasyarat)
- [Instalasi Lokal](#instalasi-lokal)
- [Struktur Proyek](#struktur-proyek)
- [API](#api)
- [Akun Demo](#akun-demo)
- [Pengujian](#pengujian)
- [Deployment](#deployment)
- [Dokumentasi](#dokumentasi)
- [Tim](#tim)

---

## Fitur

### Untuk Peminjam (Mahasiswa / Anggota)
- Registrasi mandiri, login, logout
- Cari katalog & cek stok buku _real-time_
- Ajukan peminjaman buku
- Lihat riwayat pinjam & denda milik sendiri

### Untuk Petugas (Pustakawan)
- CRUD kategori & buku
- Verifikasi serah-terima (approve/reject peminjaman)
- Catat pengembalian buku
- Catat pelunasan denda manual
- Lihat seluruh transaksi & ringkasan laporan

### Untuk Admin
- Semua akses petugas
- Ekspor laporan **PDF** dan **CSV** (in-memory, tanpa tulis disk)
- Kelola akun & peran pengguna
- Ubah pengaturan sistem: tarif denda, maks hari pinjam, maks buku aktif

---

## Tangkapan Layar

### Halaman Publik — Katalog & Login
![Halaman publik PustakaPinjam](docs/screenshots/01-public-home.png)

### Dasbor Peminjam — Riwayat Pinjam & Denda
![Dasbor peminjam](docs/screenshots/02-peminjam-dashboard.png)

### Dasbor Petugas — Kelola Buku, Verifikasi, Pengembalian
![Dasbor petugas](docs/screenshots/03-petugas-dashboard.png)

### Dasbor Admin — Laporan, Ekspor, Pengaturan, Manajemen User
![Dasbor admin](docs/screenshots/04-admin-dashboard.png)

---

## Tech Stack

| Lapisan       | Teknologi                          |
| ------------- | ---------------------------------- |
| Runtime       | Node.js 26.x LTS                   |
| Framework     | Express.js 4.x                     |
| Database      | MySQL 8 (lokal) / TiDB Cloud (produksi) |
| Auth          | JWT stateless (HttpOnly cookie / Bearer) |
| Hashing       | bcryptjs (cost 10)                 |
| Front-end     | HTML, CSS, JavaScript (Bootstrap)  |
| Laporan       | PDFKit (PDF), string builder (CSV) |
| Keamanan      | Helmet, Rate Limiting, RBAC        |
| Deployment    | Vercel (Fluid compute)             |

---

## Arsitektur

**Monolith Modular** — satu repositori berisi REST API (`src/`) dan front-end statis (`public/`), di-deploy bersama ke Vercel. Database dipisah ke TiDB Cloud Starter (MySQL-compatible, TLS port 4000).

```
Browser → Vercel (Express + static files) → TiDB Cloud (MySQL)
         └─ lokal: localhost:3000 ──────────── MySQL 8
```

Lihat [docs/02-arsitektur-erd.md](docs/02-arsitektur-erd.md) untuk diagram deployment, use case, dan ERD lengkap.

---

## Prasyarat

- Node.js **26.x** (lihat `.nvmrc`)
- MySQL 8.x (lokal) atau TiDB Cloud Starter (produksi)
- npm

---

## Instalasi Lokal

```bash
# 1. Clone repositori
git clone https://github.com/ahdrifai1234/if702-k10-pustakapinjam.git
cd if702-k10-pustakapinjam

# 2. Install dependensi
npm install

# 3. Konfigurasi environment
cp .env.example .env
# Edit .env — isi DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET

# 4. Setup database
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
npm run seed:users

# 5. Jalankan server
npm run dev
# → http://localhost:3000
```

---

## Struktur Proyek

```
.
├── database/
│   ├── schema.sql          # DDL (tabel users, categories, books, settings, loans, fines)
│   ├── seed.sql            # Data awal (kategori, buku, settings)
│   └── seed-users.js       # Skrip seed akun demo
├── docs/
│   ├── 01-analisis-kebutuhan.md
│   ├── 02-arsitektur-erd.md
│   ├── 03-api-spec.md
│   └── 04-pengujian.md
├── public/
│   ├── index.html           # Halaman publik (login/katalog)
│   ├── peminjam/index.html  # Dasbor peminjam
│   ├── petugas/index.html   # Dasbor petugas
│   ├── admin/index.html     # Dasbor admin
│   └── assets/
│       ├── css/styles.css
│       └── js/api.js
├── src/
│   ├── server.js            # Entry point Express
│   ├── config/db.js         # Pool koneksi MySQL2
│   ├── middlewares/
│   │   ├── auth.js          # Verifikasi JWT
│   │   ├── rbac.js          # Role-based access control
│   │   └── errorHandler.js  # 404 & 500 handler
│   ├── modules/
│   │   ├── auth/            # Register, login, logout, me
│   │   ├── books/           # CRUD buku & kategori
│   │   ├── loans/           # Peminjaman & pengembalian
│   │   ├── fines/           # Denda & pelunasan
│   │   ├── reports/         # Dasbor laporan, ekspor PDF/CSV
│   │   ├── settings/        # Pengaturan sistem
│   │   └── users/           # Manajemen pengguna (admin)
│   └── utils/
│       ├── date.js          # Helper tanggal WIB
│       └── response.js      # Format response standar
├── tests/http/
│   └── smoke.http           # Smoke test seluruh endpoint
├── .env.example
├── .nvmrc
└── package.json
```

---

## API

**Base URL:** `https://if702-k10-pustakapinjam.vercel.app/api` (produksi) atau `http://localhost:3000/api` (lokal)

| Prefix            | Cakupan                          | Auth         |
| ----------------- | -------------------------------- | ------------ |
| `/api/auth`       | Register, login, logout, profile | Publik + JWT |
| `/api/categories` | CRUD kategori                    | Petugas      |
| `/api/books`      | CRUD + cari katalog buku         | Publik + JWT |
| `/api/loans`      | Ajukan, approve, reject, kembali | Peminjam + Petugas |
| `/api/fines`      | Lihat + lunasi denda             | Peminjam + Petugas |
| `/api/reports`    | Ringkasan, populer, ekspor PDF/CSV | Petugas    |
| `/api/settings`   | Baca & ubah pengaturan           | Admin        |
| `/api/users`      | Kelola akun pengguna             | Admin        |

Spesifikasi lengkap request/response: [docs/03-api-spec.md](docs/03-api-spec.md).

---

## Akun Demo

Jalankan `npm run seed:users` untuk membuat akun berikut:

| Role       | NIM/NIP          | Password       |
| ---------- | ---------------- | -------------- |
| Peminjam   | `240401010001`   | `Pustaka123!`  |
| Peminjam   | `240401010002`   | `Pustaka123!`  |
| Petugas    | `19950101202501` | `Pustaka123!`  |
| Admin      | `19850101201001` | `Pustaka123!`  |

---

## Pengujian

Sebanyak **13 skenario uji** (`TC-01` s.d. `TC-13`) mencakup seluruh KF-01 s.d. KF-05. Detail: [docs/04-pengujian.md](docs/04-pengujian.md).

Smoke test REST API tersedia di [tests/http/smoke.http](tests/http/smoke.http) — dapat dijalankan dengan REST Client (VS Code) atau IntelliJ HTTP Client.

---

## Deployment

Aplikasi di-deploy ke **Vercel** (Node.js 26.x, Fluid compute) dengan database **TiDB Cloud Starter**.

```bash
# Deploy otomatis dari branch main via Vercel GitHub integration.
# Konfigurasi environment variables di Vercel dashboard mengacu ke .env.example,
# dengan DB_SSL=true dan DB_PORT=4000 untuk TiDB.
```

---

## Dokumentasi

| Dokumen | Isi |
| -------- | --- |
| [01-analisis-kebutuhan.md](docs/01-analisis-kebutuhan.md) | Analisis kebutuhan, RBAC, MVP, aturan bisnis, batasan, risiko |
| [02-arsitektur-erd.md](docs/02-arsitektur-erd.md) | Arsitektur deployment, use case diagram, ERD, ADR |
| [03-api-spec.md](docs/03-api-spec.md) | Spesifikasi lengkap REST API (46 endpoint) |
| [04-pengujian.md](docs/04-pengujian.md) | Skenario & hasil pengujian 13 test case |

---

## Tim

| Nama | NIM | Peran |
| ---- | --- | ----- |
| **Ahmad Rifai** | `240401010260` | Ketua, analisis kebutuhan, dokumentasi, QA, deployment |
| **Agung Firdaus** | `240401010258` | Perancangan basis data & pengembangan back-end (REST API) |
| **Saifin Nuha** | `240401010257` | Perancangan UI/UX & pengembangan front-end |

---

## Lisensi

Proyek akademik — Universitas Siber Asia, 2026.