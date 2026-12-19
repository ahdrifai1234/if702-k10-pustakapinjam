INSERT INTO settings (setting_key, setting_value, keterangan) VALUES
  ('tarif_denda_per_hari', '2000', 'Tarif denda keterlambatan per hari (Rupiah)'),
  ('maks_hari_pinjam', '7', 'Durasi peminjaman standar (hari)'),
  ('maks_buku_aktif', '3', 'Batas maksimal buku dipinjam bersamaan per anggota')
ON DUPLICATE KEY UPDATE keterangan = VALUES(keterangan);

INSERT INTO categories (nama, slug) VALUES
  ('Teknologi Informasi', 'teknologi-informasi'),
  ('Basis Data', 'basis-data'),
  ('Rekayasa Perangkat Lunak', 'rekayasa-perangkat-lunak'),
  ('Jaringan & Keamanan', 'jaringan-keamanan'),
  ('Manajemen & Bisnis', 'manajemen-bisnis'),
  ('Fiksi & Umum', 'fiksi-umum')
ON DUPLICATE KEY UPDATE nama = VALUES(nama);

INSERT INTO books
  (kode_buku, isbn, judul, penulis, penerbit, tahun_terbit, category_id, stok_total, stok_tersedia, lokasi_rak, deskripsi)
VALUES
  ('BK-001', '978-602-0001-01', 'Pemrograman Web Modern dengan Node.js', 'Budi Santoso', 'Pustaka Informatika', 2024, 1, 5, 5, 'R1-A1', 'Panduan praktis membangun REST API dan aplikasi web.'),
  ('BK-002', '978-602-0001-02', 'Arsitektur Microservices Praktis', 'Andi Pratama', 'Media Kode', 2023, 3, 4, 4, 'R1-A2', 'Pola desain sistem terdistribusi untuk aplikasi modern.'),
  ('BK-003', '978-602-0001-03', 'Pengantar Basis Data Relasional', 'Rina Wijaya', 'Gramedia Edu', 2022, 2, 6, 6, 'R2-B1', 'Konsep ERD, normalisasi, dan SQL dasar hingga lanjut.'),
  ('BK-004', '978-602-0001-04', 'Optimasi Query MySQL untuk Produksi', 'Dedi Kurniawan', 'Tekno Press', 2024, 2, 3, 3, 'R2-B2', 'Indexing, execution plan, dan transaksi bebas race condition.'),
  ('BK-005', '978-602-0001-05', 'Algoritma dan Struktur Data', 'Siti Rahmawati', 'Pustaka Informatika', 2021, 1, 7, 7, 'R1-A3', 'Pembahasan array, linked list, tree, graph, dan Big-O.'),
  ('BK-006', '978-602-0001-06', 'Clean Code di JavaScript', 'Hendra Gunawan', 'Media Kode', 2023, 3, 4, 4, 'R1-B1', 'Praktik menulis kode yang mudah dibaca dan dirawat.'),
  ('BK-007', '978-602-0001-07', 'Keamanan Aplikasi Web (OWASP)', 'Taufik Hidayat', 'Siber Nusantara', 2024, 4, 4, 4, 'R3-A1', 'Mitigasi SQL injection, XSS, CSRF, dan manajemen sesi.'),
  ('BK-008', '978-602-0001-08', 'Jaringan Komputer Dasar', 'Nadia Putri', 'Tekno Press', 2022, 4, 5, 5, 'R3-A2', 'Model OSI, TCP/IP, subnetting, dan routing dasar.'),
  ('BK-009', '978-602-0001-09', 'Manajemen Proyek Perangkat Lunak', 'Fajar Nugroho', 'Gramedia Edu', 2023, 3, 3, 3, 'R1-B2', 'Agile, Scrum, estimasi waktu, dan manajemen risiko.'),
  ('BK-010', '978-602-0001-10', 'Dasar-Dasar UI/UX Design', 'Lestari Dewi', 'Kreatif Digital', 2024, 1, 5, 5, 'R1-C1', 'Riset pengguna, wireframing, prototyping, dan usability.'),
  ('BK-011', '978-602-0001-11', 'Pengantar Kecerdasan Buatan', 'Rizal Mahendra', 'Pustaka Informatika', 2025, 1, 4, 4, 'R1-C2', 'Konsep ML, neural network, dan etika AI.'),
  ('BK-012', '978-602-0001-12', 'Sistem Operasi Modern', 'Agus Salim', 'Tekno Press', 2021, 1, 4, 4, 'R1-A4', 'Manajemen proses, memori, sistem berkas, dan konkurensi.'),
  ('BK-013', '978-602-0001-13', 'Desain API RESTful yang Konsisten', 'Maya Sari', 'Media Kode', 2024, 3, 3, 3, 'R1-B3', 'Konvensi HTTP, paginasi, autentikasi JWT, dan dokumentasi.'),
  ('BK-014', '978-602-0001-14', 'Pengantar Administrasi Linux', 'Bagas Saputra', 'Siber Nusantara', 2023, 4, 4, 4, 'R3-B1', 'Perintah shell, permission, systemd, dan keamanan server.'),
  ('BK-015', '978-602-0001-15', 'Manajemen Bisnis Digital', 'Citra Kirana', 'Bisnis Kampus', 2022, 5, 3, 3, 'R4-A1', 'Strategi produk digital, analisis pasar, dan metrik bisnis.'),
  ('BK-016', '978-602-0001-16', 'Akuntansi Dasar untuk Startup', 'Eko Prasetyo', 'Bisnis Kampus', 2023, 5, 2, 2, 'R4-A2', 'Arus kas, laporan laba rugi, dan penganggaran sederhana.'),
  ('BK-017', '978-602-0001-17', 'Filosofi Kerja Cerdas', 'Dimas Aditya', 'Nusantara Buku', 2022, 6, 4, 4, 'R5-A1', 'Fokus mendalam, kebiasaan belajar, dan manajemen waktu.'),
  ('BK-018', '978-602-0001-18', 'Catatan Mahasiswa PJJ', 'Karina Amalia', 'Nusantara Buku', 2024, 6, 3, 3, 'R5-A2', 'Strategi kuliah daring efektif sambil bekerja penuh waktu.'),
  ('BK-019', '978-602-0001-19', 'Panduan Docker & Deployment Cloud', 'Wahyu Setiawan', 'Media Kode', 2025, 4, 1, 0, 'R3-B2', 'Stok tersedia 0 — khusus pengujian penolakan pinjam.'),
  ('BK-020', '978-602-0001-20', 'Data Warehousing & Analitik SQL', 'Indah Permata', 'Tekno Press', 2024, 2, 2, 0, 'R2-B3', 'Stok tersedia 0 — khusus pengujian penolakan pinjam.')
ON DUPLICATE KEY UPDATE judul = VALUES(judul);
