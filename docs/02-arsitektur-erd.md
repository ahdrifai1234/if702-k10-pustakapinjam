# 02. Arsitektur Sistem, Diagram & Entity Relationship Diagram (ERD)

> **Versi Dokumen:** 1.0\
> **Proyek:** PustakaPinjam – Sistem Peminjaman Buku Perpustakaan Berbasis Web\
> **Tim / Kelas:** Kelompok 10 | IF702 | Informatika PJJ S1 – Universitas Siber Asia\
> **Acuan Teknis:** `database/schema.sql` & `docs/03-api-spec.md`\
> **Catatan:** Seluruh diagram menggunakan **Mermaid** sehingga otomatis dirender oleh GitHub.

---

## 1. Arsitektur Deployment & Runtime

PustakaPinjam menggunakan pola **Monolith Modular** dalam satu repositori (`if702-k10-pustakapinjam`). Front-end statis (`public/`) dan REST API (`src/server.js`) dideploy bersama ke **Vercel** (_Node.js `26.x` LTS, Fluid compute_), sedangkan basis data **MySQL** dipisah ke layanan cloud _managed_ (**TiDB Cloud Starter** melalui TLS port `4000`).

```mermaid
flowchart LR
    U["Browser Pengguna<br/>(Peminjam / Petugas / Admin)"] -->|"HTTPS (Cookie JWT / REST)"| V["Vercel Edge & Fluid Compute<br/>(Node.js 26.x LTS)"]

    subgraph APP["1 Repo: if702-k10-pustakapinjam"]
        FE["public/<br/>(HTML, CSS, JS - Bootstrap/Tailwind)"]
        API["src/server.js<br/>(Express.js REST API)"]
        MW["Middlewares<br/>(Helmet, Rate Limit, JWT, RBAC)"]
        SVC["Modules & Services<br/>(auth, books, loans, fines, reports, settings)"]
        API --> MW --> SVC
    end

    V --> FE
    V --> API
    SVC -->|"TLS Port 4000<br/>mysql2/promise pool (max 5 conn)"| TIDB[("TiDB Cloud Starter<br/>(Produksi, MySQL-compatible)")]
    SVC -.->|"Dev & Cadangan Demo"| LOCAL[("MySQL 8.x Lokal<br/>(Port 3306)")]
```

### Keputusan Arsitektur Utama (ADR Ringkas)

| Keputusan                | Pilihan                                         | Alasan Teknis                                                                                                                                                            |
| ------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Gaya Arsitektur**      | Monolith Modular (1 repo)                       | Mudah dirawat tim 3 orang, bebas masalah CORS lintas domain, cukup 1 deployment di Vercel.                                                                               |
| **Platform Hosting App** | Vercel (Node.js `26.x`)                         | Zero-config Express di _Fluid compute_, cocok 100% dengan runtime lokal (`v26.13.1`), _auto-deploy_ dari GitHub.                                                         |
| **Database Terpisah**    | TiDB Cloud Starter (+ cadangan MySQL lokal)     | Vercel _stateless_ dan tidak menjalankan `mysqld`. Free tier TiDB menyediakan 5 GiB + TLS tanpa kartu kredit (Aiven & PlanetScale sudah tidak memiliki free tier MySQL). |
| **Logika Transaksi**     | SQL Transaction di Node.js _(tanpa Trigger/SP)_ | Menjaga kompatibilitas 100% dengan TiDB Cloud Starter sekaligus mencegah _race condition_ stok lewat _conditional update_ atomik.                                        |
| **Autentikasi**          | JWT Stateless (`HttpOnly` cookie / Bearer)      | Aman untuk serverless Vercel (tidak bergantung pada _in-memory session_ yang dapat ter-reset).                                                                           |
| **Password Hashing**     | `bcryptjs` (cost `10`)                          | Murni JavaScript, format hash bcrypt standar (`$2a$`/`$2b$`), bebas error compile _native addon_ di Windows maupun Vercel Linux Node `26.x`.                             |
| **Ekspor Laporan**       | Stream langsung dari memori (`pdfkit` / CSV)    | Filesystem Vercel bersifat _read-only_, sehingga file tidak boleh ditulis ke disk lokal server.                                                                          |

---

## 2. Use Case Diagram

```mermaid
flowchart LR
    P(("Peminjam"))
    T(("Petugas"))
    A(("Admin"))

    subgraph SYS["Sistem PustakaPinjam"]
        UC1["Registrasi & Login"]
        UC2["Cari & Lihat Katalog Buku"]
        UC3["Ajukan Peminjaman Buku"]
        UC4["Lihat Riwayat Pinjam & Denda Saya"]
        UC5["Kelola Kategori & Buku (CRUD)"]
        UC6["Verifikasi Serah-Terima (Approve / Reject)"]
        UC7["Catat Pengembalian & Denda Otomatis"]
        UC8["Catat Pelunasan Denda Manual"]
        UC9["Lihat Dasbor & Laporan"]
        UC10["Ekspor Laporan (PDF / CSV)"]
        UC11["Kelola Pengaturan Sistem"]
        UC12["Kelola Akun & Peran Pengguna"]
    end

    P --> UC1
    P --> UC2
    P --> UC3
    P --> UC4

    T --> UC1
    T --> UC2
    T --> UC5
    T --> UC6
    T --> UC7
    T --> UC8
    T --> UC9

    A --> UC1
    A --> UC2
    A --> UC5
    A --> UC6
    A --> UC7
    A --> UC8
    A --> UC9
    A --> UC10
    A --> UC11
    A --> UC12
```

---

## 3. Entity Relationship Diagram (ERD)

Selaras 100% dengan `database/schema.sql` (`ENGINE=InnoDB`, `utf8mb4_unicode_ci`).

```mermaid
erDiagram
    USERS ||--o{ LOANS : "mengajukan (user_id)"
    USERS ||--o{ LOANS : "menyerahkan (petugas_serah_id)"
    USERS ||--o{ LOANS : "menerima kembali (petugas_kembali_id)"
    USERS ||--o{ FINES : "memiliki (user_id)"
    CATEGORIES ||--o{ BOOKS : "mengelompokkan (category_id)"
    BOOKS ||--o{ LOANS : "dipinjam (book_id)"
    LOANS ||--o| FINES : "menghasilkan (loan_id)"

    USERS {
        int_unsigned id PK
        varchar_30 nim_nip UK
        varchar_100 nama
        varchar_120 email UK
        varchar_255 password_hash
        enum role "peminjam|petugas|admin"
        tinyint_1 status_aktif
        timestamp created_at
        timestamp updated_at
    }

    CATEGORIES {
        int_unsigned id PK
        varchar_60 nama
        varchar_70 slug UK
        timestamp created_at
    }

    BOOKS {
        int_unsigned id PK
        varchar_30 kode_buku UK
        varchar_20 isbn
        varchar_180 judul
        varchar_120 penulis
        varchar_100 penerbit
        smallint_unsigned tahun_terbit
        int_unsigned category_id FK
        int_unsigned stok_total
        int_unsigned stok_tersedia
        varchar_40 lokasi_rak
        text deskripsi
        timestamp created_at
        timestamp updated_at
    }

    SETTINGS {
        varchar_50 setting_key PK
        varchar_100 setting_value
        varchar_200 keterangan
        timestamp updated_at
    }

    LOANS {
        int_unsigned id PK
        varchar_30 kode_transaksi UK
        int_unsigned user_id FK
        int_unsigned book_id FK
        int_unsigned petugas_serah_id FK
        int_unsigned petugas_kembali_id FK
        enum status "pending|dipinjam|dikembalikan|ditolak"
        datetime tanggal_aju
        date tanggal_pinjam
        date tanggal_jatuh_tempo
        date tanggal_kembali
        varchar_255 catatan
        timestamp created_at
        timestamp updated_at
    }

    FINES {
        int_unsigned id PK
        int_unsigned loan_id UK_FK
        int_unsigned user_id FK
        int_unsigned hari_terlambat
        int_unsigned tarif_per_hari
        int_unsigned total_denda
        enum status "belum_lunas|lunas"
        datetime tanggal_catat
        datetime tanggal_lunas
    }
```

---

## 4. Kamus Data (Data Dictionary)

### 4.1 Tabel `users`

| Kolom           | Tipe Data      | Constraint                     | Keterangan                                      |
| --------------- | -------------- | ------------------------------ | ----------------------------------------------- |
| `id`            | `INT UNSIGNED` | PK, AUTO_INCREMENT             | Identitas unik pengguna                         |
| `nim_nip`       | `VARCHAR(30)`  | NOT NULL, UNIQUE               | NIM mahasiswa atau NIP petugas/admin            |
| `nama`          | `VARCHAR(100)` | NOT NULL                       | Nama lengkap pengguna                           |
| `email`         | `VARCHAR(120)` | NOT NULL, UNIQUE               | Email login                                     |
| `password_hash` | `VARCHAR(255)` | NOT NULL                       | Hash `bcryptjs` (tidak pernah dikirim ke klien) |
| `role`          | `ENUM`         | NOT NULL, DEFAULT `'peminjam'` | `'peminjam'`, `'petugas'`, `'admin'`            |
| `status_aktif`  | `TINYINT(1)`   | NOT NULL, DEFAULT `1`          | `1` = aktif, `0` = nonaktif                     |

### 4.2 Tabel `categories`

| Kolom  | Tipe Data      | Constraint         | Keterangan                               |
| ------ | -------------- | ------------------ | ---------------------------------------- |
| `id`   | `INT UNSIGNED` | PK, AUTO_INCREMENT | Identitas unik kategori                  |
| `nama` | `VARCHAR(60)`  | NOT NULL           | Nama kategori (mis. Basis Data)          |
| `slug` | `VARCHAR(70)`  | NOT NULL, UNIQUE   | Slug URL huruf kecil (mis. `basis-data`) |

### 4.3 Tabel `books`

| Kolom           | Tipe Data           | Constraint            | Keterangan                            |
| --------------- | ------------------- | --------------------- | ------------------------------------- |
| `id`            | `INT UNSIGNED`      | PK, AUTO_INCREMENT    | Identitas unik buku                   |
| `kode_buku`     | `VARCHAR(30)`       | NOT NULL, UNIQUE      | Kode katalog (mis. `BK-001`)          |
| `isbn`          | `VARCHAR(20)`       | NULL                  | Nomor ISBN (opsional)                 |
| `judul`         | `VARCHAR(180)`      | NOT NULL, INDEX       | Judul buku                            |
| `penulis`       | `VARCHAR(120)`      | NOT NULL, INDEX       | Nama penulis                          |
| `penerbit`      | `VARCHAR(100)`      | NULL                  | Nama penerbit                         |
| `tahun_terbit`  | `SMALLINT UNSIGNED` | NULL                  | Tahun terbit                          |
| `category_id`   | `INT UNSIGNED`      | FK → `categories(id)` | Kategori buku                         |
| `stok_total`    | `INT UNSIGNED`      | NOT NULL, DEFAULT `0` | Total eksemplar yang dimiliki         |
| `stok_tersedia` | `INT UNSIGNED`      | NOT NULL, DEFAULT `0` | Eksemplar siap dipinjam (_real-time_) |
| `lokasi_rak`    | `VARCHAR(40)`       | NULL                  | Kode rak fisik (mis. `R1-A1`)         |
| `deskripsi`     | `TEXT`              | NULL                  | Sinopsis singkat buku                 |

### 4.4 Tabel `settings`

| Kolom           | Tipe Data      | Constraint | Keterangan                                                           |
| --------------- | -------------- | ---------- | -------------------------------------------------------------------- |
| `setting_key`   | `VARCHAR(50)`  | PK         | Kunci: `tarif_denda_per_hari`, `maks_hari_pinjam`, `maks_buku_aktif` |
| `setting_value` | `VARCHAR(100)` | NOT NULL   | Nilai default: `2000`, `7`, `3`                                      |
| `keterangan`    | `VARCHAR(200)` | NULL       | Deskripsi parameter                                                  |

### 4.5 Tabel `loans`

| Kolom                 | Tipe Data      | Constraint                    | Keterangan                                               |
| --------------------- | -------------- | ----------------------------- | -------------------------------------------------------- |
| `id`                  | `INT UNSIGNED` | PK, AUTO_INCREMENT            | Identitas unik transaksi                                 |
| `kode_transaksi`      | `VARCHAR(30)`  | NOT NULL, UNIQUE              | Format `TRX-YYYYMMDD-XXXX`                               |
| `user_id`             | `INT UNSIGNED` | FK → `users(id)`              | Anggota peminjam                                         |
| `book_id`             | `INT UNSIGNED` | FK → `books(id)`              | Buku yang dipinjam                                       |
| `petugas_serah_id`    | `INT UNSIGNED` | NULL, FK → `users(id)`        | Petugas yang menyetujui serah-terima                     |
| `petugas_kembali_id`  | `INT UNSIGNED` | NULL, FK → `users(id)`        | Petugas yang mencatat pengembalian                       |
| `status`              | `ENUM`         | NOT NULL, DEFAULT `'pending'` | `'pending'`, `'dipinjam'`, `'dikembalikan'`, `'ditolak'` |
| `tanggal_aju`         | `DATETIME`     | NOT NULL                      | Waktu pengajuan peminjaman                               |
| `tanggal_pinjam`      | `DATE`         | NULL                          | Tanggal serah-terima aktual                              |
| `tanggal_jatuh_tempo` | `DATE`         | NULL                          | `tanggal_pinjam + maks_hari_pinjam`                      |
| `tanggal_kembali`     | `DATE`         | NULL                          | Tanggal pengembalian aktual                              |
| `catatan`             | `VARCHAR(255)` | NULL                          | Catatan pengajuan/penolakan/kondisi buku                 |

### 4.6 Tabel `fines`

| Kolom            | Tipe Data      | Constraint                        | Keterangan                              |
| ---------------- | -------------- | --------------------------------- | --------------------------------------- |
| `id`             | `INT UNSIGNED` | PK, AUTO_INCREMENT                | Identitas unik denda                    |
| `loan_id`        | `INT UNSIGNED` | UNIQUE, FK → `loans(id)`          | Relasi 1-to-1 (mencegah denda ganda)    |
| `user_id`        | `INT UNSIGNED` | FK → `users(id)`                  | Peminjam yang dikenai denda             |
| `hari_terlambat` | `INT UNSIGNED` | NOT NULL                          | Selisih hari dari jatuh tempo           |
| `tarif_per_hari` | `INT UNSIGNED` | NOT NULL                          | _Snapshot_ tarif saat buku dikembalikan |
| `total_denda`    | `INT UNSIGNED` | NOT NULL                          | `hari_terlambat * tarif_per_hari`       |
| `status`         | `ENUM`         | NOT NULL, DEFAULT `'belum_lunas'` | `'belum_lunas'`, `'lunas'`              |
| `tanggal_catat`  | `DATETIME`     | NOT NULL                          | Waktu denda dibuat                      |
| `tanggal_lunas`  | `DATETIME`     | NULL                              | Waktu petugas menandai lunas            |

---

## 5. State Diagram & Sequence Diagram Transaksi Kritis

### 5.1 Siklus Hidup Status Peminjaman

```mermaid
stateDiagram-v2
    [*] --> pending : "Peminjam ajukan pinjam (stok belum dikurangi)"
    pending --> dipinjam : "Petugas approve (transaksi atomik: stok -1)"
    pending --> ditolak : "Petugas reject (wajib alasan)"
    dipinjam --> dikembalikan : "Petugas catat kembali (stok +1, hitung denda)"
    dikembalikan --> [*]
    ditolak --> [*]
```

### 5.2 Sequence Diagram: Ajukan → Approve → Pengembalian & Denda

```mermaid
sequenceDiagram
    actor M as Peminjam
    actor P as Petugas
    participant API as Express API
    participant DB as MySQL / TiDB

    M->>API: POST /api/loans { book_id }
    API->>DB: Cek stok_tersedia > 0 & jumlah pinjam aktif < maks_buku_aktif
    alt Stok habis atau batas penuh
        API-->>M: 409 Conflict (pesan jelas)
    else Memenuhi syarat
        API->>DB: INSERT loans (status = 'pending')
        API-->>M: 201 Created
    end

    P->>API: PATCH /api/loans/:id/approve
    API->>DB: BEGIN TRANSACTION
    API->>DB: UPDATE books SET stok_tersedia = stok_tersedia - 1 WHERE id=? AND stok_tersedia > 0
    API->>DB: UPDATE loans SET status='dipinjam', tanggal_pinjam, tanggal_jatuh_tempo
    API->>DB: COMMIT
    API-->>P: 200 OK (stok berkurang 1)

    P->>API: PATCH /api/loans/:id/return
    API->>DB: BEGIN TRANSACTION
    API->>DB: UPDATE loans SET status='dikembalikan' WHERE id=? AND status='dipinjam'
    API->>DB: UPDATE books SET stok_tersedia = stok_tersedia + 1 WHERE id=?
    alt Terlambat > 0 hari
        API->>DB: INSERT fines (hari_terlambat, tarif_per_hari, total_denda)
    end
    API->>DB: COMMIT
    API-->>P: 200 OK (stok bertambah 1 + rincian denda jika ada)
```

---

## 6. Struktur Direktori Proyek

```text
if702-k10-pustakapinjam/
├── .env.example                    # Template variabel lingkungan (tanpa kredensial asli)
├── .gitignore                      # Blokir node_modules/, .env, .vercel/
├── .nvmrc                          # Kunci runtime Node.js 26
├── package.json                    # Dependencies & engines.node = "26.x"
├── README.md                       # Panduan utama proyek & link demo
├── database/
│   ├── schema.sql                  # DDL 6 tabel (kompatibel MySQL 8 & TiDB)
│   ├── seed.sql                    # Settings, 6 kategori, 20 buku dummy (incl. stok 0)
│   └── seed-users.js               # Akun demo 3 peran ber-hash bcryptjs
├── docs/
│   ├── 01-analisis-kebutuhan.md    # Scope, aktor, MVP 1–4 & batasan awal
│   ├── 02-arsitektur-erd.md        # Dokumen ini (arsitektur, ERD, kamus data, diagram)
│   ├── 03-api-spec.md              # Kontrak lengkap 32 endpoint REST API
│   ├── 04-pengujian.md             # Traceability matrix & 13 test case (TC-01–TC-13)
│   └── screenshots/                # Bukti tangkapan layar pengujian
├── src/
│   ├── server.js                   # Entry point Express (lokal & Vercel export)
│   ├── config/db.js                # Pool mysql2/promise + helper withTransaction
│   ├── middlewares/                # auth.js, rbac.js, errorHandler.js
│   ├── utils/response.js           # AppError, ok(), fail(), asyncHandler()
│   └── modules/                    # auth, books, loans, fines, reports, settings
└── public/                         # Front-end statis (index, peminjam, petugas, admin)
```
