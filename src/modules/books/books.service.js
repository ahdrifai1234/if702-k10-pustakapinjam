const { pool, withTransaction } = require('../../config/db');
const { AppError } = require('../../utils/response');

const KODE_REGEX = /^[A-Z0-9-]{3,30}$/;

function parseId(raw, label = 'buku') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, `ID ${label} tidak valid`);
  return id;
}

function validateBook(body, isUpdate = false) {
  const errors = [];
  const d = {};
  if (!isUpdate || body.kode_buku !== undefined) {
    const kode = typeof body.kode_buku === 'string' ? body.kode_buku.trim().toUpperCase() : '';
    if (!KODE_REGEX.test(kode)) errors.push({ field: 'kode_buku', message: 'Kode buku wajib 3–30 karakter (A-Z, 0-9, -)' });
    d.kode_buku = kode;
  }
  if (body.isbn !== undefined) d.isbn = body.isbn ? String(body.isbn).trim().slice(0, 20) : null;
  if (!isUpdate || body.judul !== undefined) {
    const judul = typeof body.judul === 'string' ? body.judul.trim() : '';
    if (judul.length < 2 || judul.length > 180) errors.push({ field: 'judul', message: 'Judul wajib 2–180 karakter' });
    d.judul = judul;
  }
  if (!isUpdate || body.penulis !== undefined) {
    const penulis = typeof body.penulis === 'string' ? body.penulis.trim() : '';
    if (penulis.length < 2 || penulis.length > 120) errors.push({ field: 'penulis', message: 'Penulis wajib 2–120 karakter' });
    d.penulis = penulis;
  }
  if (body.penerbit !== undefined) d.penerbit = body.penerbit ? String(body.penerbit).trim().slice(0, 100) : null;
  if (body.tahun_terbit !== undefined && body.tahun_terbit !== null && body.tahun_terbit !== '') {
    const th = Number(body.tahun_terbit);
    if (!Number.isInteger(th) || th < 1900 || th > 2100) errors.push({ field: 'tahun_terbit', message: 'Tahun terbit tidak valid' });
    d.tahun_terbit = th;
  } else if (body.tahun_terbit === null || body.tahun_terbit === '') {
    d.tahun_terbit = null;
  }
  if (!isUpdate || body.category_id !== undefined) {
    const cid = Number(body.category_id);
    if (!Number.isInteger(cid) || cid <= 0) errors.push({ field: 'category_id', message: 'Kategori wajib dipilih' });
    d.category_id = cid;
  }
  if (!isUpdate || body.stok_total !== undefined) {
    const st = Number(body.stok_total);
    if (!Number.isInteger(st) || st < 0) errors.push({ field: 'stok_total', message: 'Stok total wajib >= 0' });
    d.stok_total = st;
  }
  if (body.lokasi_rak !== undefined) d.lokasi_rak = body.lokasi_rak ? String(body.lokasi_rak).trim().slice(0, 40) : null;
  if (body.deskripsi !== undefined) d.deskripsi = body.deskripsi ? String(body.deskripsi).trim() : null;
  if (errors.length > 0) throw new AppError(400, 'Data buku tidak valid', errors);
  return d;
}

async function listBooks({ q, category_id, available, page = 1, limit = 10 }) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;
  const where = [];
  const params = [];

  if (typeof q === 'string' && q.trim()) {
    const like = `%${q.trim()}%`;
    where.push('(b.judul LIKE ? OR b.penulis LIKE ? OR b.kode_buku LIKE ? OR b.isbn LIKE ?)');
    params.push(like, like, like, like);
  }
  if (category_id !== undefined && category_id !== '') {
    where.push('b.category_id = ?');
    params.push(parseId(category_id, 'kategori'));
  }
  if (String(available).toLowerCase() === 'true') where.push('b.stok_tersedia > 0');

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM books b ${whereSql}`, params);
  const totalItems = Number(countRows[0].total);

  const [rows] = await pool.execute(
    `SELECT b.id, b.kode_buku, b.isbn, b.judul, b.penulis, b.penerbit,
            b.tahun_terbit, b.category_id, c.nama AS category_nama,
            b.stok_total, b.stok_tersedia, b.lokasi_rak
     FROM books b JOIN categories c ON c.id = b.category_id
     ${whereSql} ORDER BY b.judul ASC LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  return {
    data: rows,
    meta: { page: safePage, limit: safeLimit, total_items: totalItems, total_pages: Math.max(1, Math.ceil(totalItems / safeLimit)) },
  };
}

async function getBookById(rawId) {
  const id = parseId(rawId);
  const [rows] = await pool.execute(
    `SELECT b.id, b.kode_buku, b.isbn, b.judul, b.penulis, b.penerbit,
            b.tahun_terbit, b.category_id, c.nama AS category_nama,
            b.stok_total, b.stok_tersedia, b.lokasi_rak, b.deskripsi,
            b.created_at, b.updated_at
     FROM books b JOIN categories c ON c.id = b.category_id
     WHERE b.id = ? LIMIT 1`,
    [id]
  );
  if (rows.length === 0) throw new AppError(404, 'Buku tidak ditemukan');
  return rows[0];
}

async function createBook(body) {
  const d = validateBook(body, false);
  const [cat] = await pool.execute('SELECT id FROM categories WHERE id = ? LIMIT 1', [d.category_id]);
  if (cat.length === 0) throw new AppError(400, 'Kategori tidak ditemukan');
  const [dup] = await pool.execute('SELECT id FROM books WHERE kode_buku = ? LIMIT 1', [d.kode_buku]);
  if (dup.length > 0) throw new AppError(409, 'Kode buku sudah terdaftar');

  const [result] = await pool.execute(
    `INSERT INTO books (kode_buku, isbn, judul, penulis, penerbit, tahun_terbit, category_id, stok_total, stok_tersedia, lokasi_rak, deskripsi)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [d.kode_buku, d.isbn || null, d.judul, d.penulis, d.penerbit || null, d.tahun_terbit || null, d.category_id, d.stok_total, d.stok_total, d.lokasi_rak || null, d.deskripsi || null]
  );
  return getBookById(result.insertId);
}

async function updateBook(rawId, body) {
  const id = parseId(rawId);
  const d = validateBook(body, true);
  if (Object.keys(d).length === 0) throw new AppError(400, 'Tidak ada field yang diperbarui');

  return withTransaction(async (conn) => {
    const [rows] = await conn.execute('SELECT * FROM books WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) throw new AppError(404, 'Buku tidak ditemukan');
    const cur = rows[0];

    if (d.category_id !== undefined) {
      const [cat] = await conn.execute('SELECT id FROM categories WHERE id = ? LIMIT 1', [d.category_id]);
      if (cat.length === 0) throw new AppError(400, 'Kategori tidak ditemukan');
    }
    if (d.kode_buku !== undefined) {
      const [dup] = await conn.execute('SELECT id FROM books WHERE kode_buku = ? AND id <> ? LIMIT 1', [d.kode_buku, id]);
      if (dup.length > 0) throw new AppError(409, 'Kode buku sudah digunakan buku lain');
    }

    let stokTotal = cur.stok_total;
    let stokTersedia = cur.stok_tersedia;
    if (d.stok_total !== undefined) {
      const dipinjam = cur.stok_total - cur.stok_tersedia;
      if (d.stok_total < dipinjam) throw new AppError(409, `Stok total tidak boleh < buku sedang dipinjam (${dipinjam})`);
      stokTotal = d.stok_total;
      stokTersedia = d.stok_total - dipinjam;
    }

    await conn.execute(
      `UPDATE books SET kode_buku=?, isbn=?, judul=?, penulis=?, penerbit=?, tahun_terbit=?, category_id=?, stok_total=?, stok_tersedia=?, lokasi_rak=?, deskripsi=? WHERE id=?`,
      [
        d.kode_buku ?? cur.kode_buku, d.isbn !== undefined ? d.isbn : cur.isbn, d.judul ?? cur.judul,
        d.penulis ?? cur.penulis, d.penerbit !== undefined ? d.penerbit : cur.penerbit,
        d.tahun_terbit !== undefined ? d.tahun_terbit : cur.tahun_terbit, d.category_id ?? cur.category_id,
        stokTotal, stokTersedia, d.lokasi_rak !== undefined ? d.lokasi_rak : cur.lokasi_rak,
        d.deskripsi !== undefined ? d.deskripsi : cur.deskripsi, id,
      ]
    );
    const [updated] = await conn.execute(
      `SELECT b.id, b.kode_buku, b.isbn, b.judul, b.penulis, b.penerbit, b.tahun_terbit, b.category_id, c.nama AS category_nama,
              b.stok_total, b.stok_tersedia, b.lokasi_rak, b.deskripsi, b.created_at, b.updated_at
       FROM books b JOIN categories c ON c.id = b.category_id WHERE b.id = ? LIMIT 1`,
      [id]
    );
    return updated[0];
  });
}

async function deleteBook(rawId) {
  const id = parseId(rawId);
  const [existing] = await pool.execute('SELECT id FROM books WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError(404, 'Buku tidak ditemukan');
  const [active] = await pool.execute("SELECT COUNT(*) AS cnt FROM loans WHERE book_id = ? AND status IN ('pending','dipinjam')", [id]);
  if (active[0].cnt > 0) throw new AppError(409, 'Buku tidak dapat dihapus karena masih memiliki transaksi aktif');
  await pool.execute('DELETE FROM books WHERE id = ?', [id]);
}

module.exports = { listBooks, getBookById, createBook, updateBook, deleteBook };
