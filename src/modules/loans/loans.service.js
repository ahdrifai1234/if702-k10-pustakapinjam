const { pool, withTransaction } = require('../../config/db');
const { AppError } = require('../../utils/response');
const { todayWIB, addDays, normalizeDateStr, diffDays } = require('../../utils/date');

function parseId(raw, label = 'transaksi') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, `ID ${label} tidak valid`);
  return id;
}

async function getSettingsMap(conn = pool) {
  const [rows] = await conn.query('SELECT setting_key, setting_value FROM settings');
  const map = { tarif_denda_per_hari: 2000, maks_hari_pinjam: 7, maks_buku_aktif: 3 };
  for (const r of rows) {
    const n = Number(r.setting_value);
    if (Number.isFinite(n)) map[r.setting_key] = n;
  }
  return map;
}

function makeKodeTransaksi() {
  const d = todayWIB().replace(/-/g, '');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `TRX-${d}-${rand}`;
}

async function createLoan(userId, { book_id, catatan }) {
  const bookId = parseId(book_id, 'buku');
  const cleanCatatan = typeof catatan === 'string' ? catatan.trim().slice(0, 255) : null;

  return withTransaction(async (conn) => {
    const [books] = await conn.execute('SELECT id, judul, stok_tersedia FROM books WHERE id = ? LIMIT 1', [bookId]);
    if (books.length === 0) throw new AppError(404, 'Buku tidak ditemukan');
    const book = books[0];
    if (book.stok_tersedia <= 0) {
      throw new AppError(409, `Stok buku sedang habis (tersedia: ${book.stok_tersedia})`);
    }

    const [dup] = await conn.execute(
      "SELECT id FROM loans WHERE user_id = ? AND book_id = ? AND status IN ('pending','dipinjam') LIMIT 1",
      [userId, bookId]
    );
    if (dup.length > 0) {
      throw new AppError(409, 'Anda masih memiliki pengajuan atau pinjaman aktif untuk buku ini');
    }

    const settings = await getSettingsMap(conn);
    const [active] = await conn.execute(
      "SELECT COUNT(*) AS cnt FROM loans WHERE user_id = ? AND status = 'dipinjam'",
      [userId]
    );
    if (Number(active[0].cnt) >= settings.maks_buku_aktif) {
      throw new AppError(409, `Anda sudah mencapai batas maksimal ${settings.maks_buku_aktif} peminjaman aktif`);
    }

    const kode = makeKodeTransaksi();
    const [result] = await conn.execute(
      "INSERT INTO loans (kode_transaksi, user_id, book_id, status, catatan) VALUES (?, ?, ?, 'pending', ?)",
      [kode, userId, bookId, cleanCatatan || null]
    );

    const [created] = await conn.execute(
      `SELECT l.id, l.kode_transaksi, l.user_id, l.book_id, b.judul AS judul_buku,
              l.status, l.tanggal_aju, l.tanggal_pinjam, l.tanggal_jatuh_tempo, l.tanggal_kembali, l.catatan
       FROM loans l JOIN books b ON b.id = l.book_id WHERE l.id = ? LIMIT 1`,
      [result.insertId]
    );
    return created[0];
  });
}

async function listMyLoans(userId, { status, page = 1, limit = 10 }) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;
  const where = ['l.user_id = ?'];
  const params = [userId];

  if (status && ['pending', 'dipinjam', 'dikembalikan', 'ditolak'].includes(status)) {
    where.push('l.status = ?');
    params.push(status);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM loans l ${whereSql}`, params);
  const totalItems = Number(countRows[0].total);

  const [rows] = await pool.execute(
    `SELECT l.id, l.kode_transaksi, l.book_id, b.kode_buku, b.judul AS judul_buku,
            l.status, l.tanggal_aju, l.tanggal_pinjam, l.tanggal_jatuh_tempo, l.tanggal_kembali, l.catatan,
            f.id AS fine_id, f.hari_terlambat, f.total_denda, f.status AS status_denda
     FROM loans l
     JOIN books b ON b.id = l.book_id
     LEFT JOIN fines f ON f.loan_id = l.id
     ${whereSql} ORDER BY l.tanggal_aju DESC LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  return {
    data: rows,
    meta: { page: safePage, limit: safeLimit, total_items: totalItems, total_pages: Math.max(1, Math.ceil(totalItems / safeLimit)) },
  };
}

async function listAllLoans({ status, q, page = 1, limit = 10 }) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;
  const where = [];
  const params = [];

  if (status && ['pending', 'dipinjam', 'dikembalikan', 'ditolak'].includes(status)) {
    where.push('l.status = ?');
    params.push(status);
  }
  if (typeof q === 'string' && q.trim()) {
    const like = `%${q.trim()}%`;
    where.push('(l.kode_transaksi LIKE ? OR u.nama LIKE ? OR u.nim_nip LIKE ? OR b.judul LIKE ?)');
    params.push(like, like, like, like);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM loans l JOIN users u ON u.id = l.user_id JOIN books b ON b.id = l.book_id ${whereSql}`,
    params
  );
  const totalItems = Number(countRows[0].total);

  const [rows] = await pool.execute(
    `SELECT l.id, l.kode_transaksi, l.user_id, u.nim_nip, u.nama AS nama_peminjam,
            l.book_id, b.kode_buku, b.judul AS judul_buku,
            l.status, l.tanggal_aju, l.tanggal_pinjam, l.tanggal_jatuh_tempo, l.tanggal_kembali, l.catatan,
            f.id AS fine_id, f.hari_terlambat, f.total_denda, f.status AS status_denda
     FROM loans l
     JOIN users u ON u.id = l.user_id
     JOIN books b ON b.id = l.book_id
     LEFT JOIN fines f ON f.loan_id = l.id
     ${whereSql} ORDER BY l.tanggal_aju DESC LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  return {
    data: rows,
    meta: { page: safePage, limit: safeLimit, total_items: totalItems, total_pages: Math.max(1, Math.ceil(totalItems / safeLimit)) },
  };
}

async function getLoanById(rawId, currentUser) {
  const id = parseId(rawId);
  const [rows] = await pool.execute(
    `SELECT l.*, u.nim_nip, u.nama AS nama_peminjam, u.email AS email_peminjam,
            b.kode_buku, b.judul AS judul_buku, b.stok_tersedia,
            ps.nama AS petugas_serah_nama, pk.nama AS petugas_kembali_nama,
            f.id AS fine_id, f.hari_terlambat, f.tarif_per_hari, f.total_denda, f.status AS status_denda
     FROM loans l
     JOIN users u ON u.id = l.user_id
     JOIN books b ON b.id = l.book_id
     LEFT JOIN users ps ON ps.id = l.petugas_serah_id
     LEFT JOIN users pk ON pk.id = l.petugas_kembali_id
     LEFT JOIN fines f ON f.loan_id = l.id
     WHERE l.id = ? LIMIT 1`,
    [id]
  );
  if (rows.length === 0) throw new AppError(404, 'Transaksi peminjaman tidak ditemukan');
  const loan = rows[0];
  if (currentUser.role === 'peminjam' && loan.user_id !== currentUser.id) {
    throw new AppError(403, 'Anda tidak memiliki hak akses untuk melihat transaksi ini');
  }
  return loan;
}

async function approveLoan(rawId, petugasId, { catatan } = {}) {
  const id = parseId(rawId);
  return withTransaction(async (conn) => {
    const [loans] = await conn.execute('SELECT * FROM loans WHERE id = ? LIMIT 1', [id]);
    if (loans.length === 0) throw new AppError(404, 'Transaksi peminjaman tidak ditemukan');
    const loan = loans[0];
    if (loan.status !== 'pending') {
      throw new AppError(409, `Transaksi tidak dapat disetujui karena berstatus '${loan.status}'`);
    }

    const settings = await getSettingsMap(conn);
    const [active] = await conn.execute(
      "SELECT COUNT(*) AS cnt FROM loans WHERE user_id = ? AND status = 'dipinjam'",
      [loan.user_id]
    );
    if (Number(active[0].cnt) >= settings.maks_buku_aktif) {
      throw new AppError(409, `Peminjam sudah mencapai batas maksimal ${settings.maks_buku_aktif} pinjaman aktif`);
    }

    // Update stok atomik anti race condition
    const [updBook] = await conn.execute(
      'UPDATE books SET stok_tersedia = stok_tersedia - 1 WHERE id = ? AND stok_tersedia > 0',
      [loan.book_id]
    );
    if (updBook.affectedRows === 0) {
      throw new AppError(409, 'Stok buku sudah habis saat verifikasi');
    }

    const tglPinjam = todayWIB();
    const tglTempo = addDays(tglPinjam, settings.maks_hari_pinjam);
    const nextCatatan = typeof catatan === 'string' && catatan.trim() ? catatan.trim().slice(0, 255) : loan.catatan;

    const [updLoan] = await conn.execute(
      `UPDATE loans
       SET status = 'dipinjam', petugas_serah_id = ?, tanggal_pinjam = ?, tanggal_jatuh_tempo = ?, catatan = ?
       WHERE id = ? AND status = 'pending'`,
      [petugasId, tglPinjam, tglTempo, nextCatatan, id]
    );
    if (updLoan.affectedRows === 0) {
      throw new AppError(409, 'Transaksi sudah diproses oleh petugas lain');
    }

    const [b] = await conn.execute('SELECT stok_tersedia FROM books WHERE id = ? LIMIT 1', [loan.book_id]);
    return {
      id: loan.id,
      kode_transaksi: loan.kode_transaksi,
      status: 'dipinjam',
      tanggal_pinjam: tglPinjam,
      tanggal_jatuh_tempo: tglTempo,
      stok_tersedia_sekarang: b[0].stok_tersedia,
    };
  });
}

async function rejectLoan(rawId, petugasId, { catatan } = {}) {
  const id = parseId(rawId);
  const alasan = typeof catatan === 'string' ? catatan.trim().slice(0, 255) : '';
  if (!alasan) throw new AppError(400, 'Alasan penolakan (catatan) wajib diisi');

  const [existing] = await pool.execute('SELECT id, status FROM loans WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError(404, 'Transaksi peminjaman tidak ditemukan');
  if (existing[0].status !== 'pending') {
    throw new AppError(409, `Transaksi tidak dapat ditolak karena berstatus '${existing[0].status}'`);
  }

  await pool.execute(
    "UPDATE loans SET status = 'ditolak', petugas_serah_id = ?, catatan = ? WHERE id = ? AND status = 'pending'",
    [petugasId, alasan, id]
  );
  return { id, status: 'ditolak', catatan: alasan };
}

async function returnLoan(rawId, petugasId, { catatan } = {}) {
  const id = parseId(rawId);
  return withTransaction(async (conn) => {
    const [loans] = await conn.execute('SELECT * FROM loans WHERE id = ? LIMIT 1', [id]);
    if (loans.length === 0) throw new AppError(404, 'Transaksi peminjaman tidak ditemukan');
    const loan = loans[0];
    if (loan.status !== 'dipinjam') {
      throw new AppError(409, `Buku sudah tidak berstatus 'dipinjam' (status: '${loan.status}')`);
    }

    const tglKembali = todayWIB();
    const nextCatatan = typeof catatan === 'string' && catatan.trim() ? catatan.trim().slice(0, 255) : loan.catatan;

    // Guard atomik anti double-return
    const [updLoan] = await conn.execute(
      `UPDATE loans
       SET status = 'dikembalikan', tanggal_kembali = ?, petugas_kembali_id = ?, catatan = ?
       WHERE id = ? AND status = 'dipinjam'`,
      [tglKembali, petugasId, nextCatatan, id]
    );
    if (updLoan.affectedRows === 0) {
      throw new AppError(409, 'Pengembalian sudah pernah dicatat sebelumnya');
    }

    await conn.execute('UPDATE books SET stok_tersedia = stok_tersedia + 1 WHERE id = ?', [loan.book_id]);
    const [b] = await conn.execute('SELECT stok_tersedia FROM books WHERE id = ? LIMIT 1', [loan.book_id]);

    const tglTempo = normalizeDateStr(loan.tanggal_jatuh_tempo);
    const hariTerlambat = diffDays(tglKembali, tglTempo);
    let denda = null;

    if (hariTerlambat > 0) {
      const settings = await getSettingsMap(conn);
      const totalDenda = hariTerlambat * settings.tarif_denda_per_hari;
      const [fineRes] = await conn.execute(
        `INSERT INTO fines (loan_id, user_id, hari_terlambat, tarif_per_hari, total_denda, status)
         VALUES (?, ?, ?, ?, ?, 'belum_lunas')`,
        [loan.id, loan.user_id, hariTerlambat, settings.tarif_denda_per_hari, totalDenda]
      );
      denda = {
        id: fineRes.insertId,
        hari_terlambat: hariTerlambat,
        tarif_per_hari: settings.tarif_denda_per_hari,
        total_denda: totalDenda,
        status: 'belum_lunas',
      };
    }

    return {
      loan_id: loan.id,
      status: 'dikembalikan',
      tanggal_jatuh_tempo: tglTempo,
      tanggal_kembali: tglKembali,
      stok_tersedia_sekarang: b[0].stok_tersedia,
      denda,
    };
  });
}

module.exports = { createLoan, listMyLoans, listAllLoans, getLoanById, approveLoan, rejectLoan, returnLoan };
