CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nim_nip       VARCHAR(30)  NOT NULL,
  nama          VARCHAR(100) NOT NULL,
  email         VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('peminjam', 'petugas', 'admin') NOT NULL DEFAULT 'peminjam',
  status_aktif  TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_nim_nip (nim_nip),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nama       VARCHAR(60) NOT NULL,
  slug       VARCHAR(70) NOT NULL,
  created_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS books (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kode_buku     VARCHAR(30)  NOT NULL,
  isbn          VARCHAR(20)  NULL,
  judul         VARCHAR(180) NOT NULL,
  penulis       VARCHAR(120) NOT NULL,
  penerbit      VARCHAR(100) NULL,
  tahun_terbit  SMALLINT UNSIGNED NULL,
  category_id   INT UNSIGNED NOT NULL,
  stok_total    INT UNSIGNED NOT NULL DEFAULT 0,
  stok_tersedia INT UNSIGNED NOT NULL DEFAULT 0,
  lokasi_rak    VARCHAR(40)  NULL,
  deskripsi     TEXT         NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_books_kode (kode_buku),
  KEY idx_books_judul (judul),
  KEY idx_books_penulis (penulis),
  KEY idx_books_category (category_id),
  CONSTRAINT fk_books_category FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  setting_key   VARCHAR(50)  PRIMARY KEY,
  setting_value VARCHAR(100) NOT NULL,
  keterangan    VARCHAR(200) NULL,
  updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loans (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kode_transaksi      VARCHAR(30) NOT NULL,
  user_id             INT UNSIGNED NOT NULL,
  book_id             INT UNSIGNED NOT NULL,
  petugas_serah_id    INT UNSIGNED NULL,
  petugas_kembali_id  INT UNSIGNED NULL,
  status              ENUM('pending', 'dipinjam', 'dikembalikan', 'ditolak') NOT NULL DEFAULT 'pending',
  tanggal_aju         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  tanggal_pinjam      DATE         NULL,
  tanggal_jatuh_tempo DATE         NULL,
  tanggal_kembali     DATE         NULL,
  catatan             VARCHAR(255) NULL,
  created_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_loans_kode (kode_transaksi),
  KEY idx_loans_user_status (user_id, status),
  KEY idx_loans_book (book_id),
  KEY idx_loans_status_tempo (status, tanggal_jatuh_tempo),
  CONSTRAINT fk_loans_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_loans_book FOREIGN KEY (book_id) REFERENCES books(id),
  CONSTRAINT fk_loans_petugas_serah FOREIGN KEY (petugas_serah_id) REFERENCES users(id),
  CONSTRAINT fk_loans_petugas_kembali FOREIGN KEY (petugas_kembali_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fines (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  loan_id        INT UNSIGNED NOT NULL,
  user_id        INT UNSIGNED NOT NULL,
  hari_terlambat INT UNSIGNED NOT NULL,
  tarif_per_hari INT UNSIGNED NOT NULL,
  total_denda    INT UNSIGNED NOT NULL,
  status         ENUM('belum_lunas', 'lunas') NOT NULL DEFAULT 'belum_lunas',
  tanggal_catat  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  tanggal_lunas  DATETIME     NULL,
  UNIQUE KEY uq_fines_loan (loan_id),
  KEY idx_fines_user_status (user_id, status),
  CONSTRAINT fk_fines_loan FOREIGN KEY (loan_id) REFERENCES loans(id),
  CONSTRAINT fk_fines_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
