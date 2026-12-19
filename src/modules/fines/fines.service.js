const { pool } = require('../../config/db');
const { AppError } = require('../../utils/response');

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, 'ID denda tidak valid');
  return id;
}

async function listMyFines(userId, { status }) {
  const where = ['f.user_id = ?'];
  const params = [userId];
  if (status && ['belum_lunas', 'lunas'].includes(status)) {
    where.push('f.status = ?');
    params.push(status);
  }
  const [rows] = await pool.query(
    `SELECT f.id, f.loan_id, l.kode_transaksi, b.kode_buku, b.judul AS judul_buku,
            f.hari_terlambat, f.tarif_per_hari, f.total_denda, f.status, f.tanggal_catat, f.tanggal_lunas
     FROM fines f
     JOIN loans l ON l.id = f.loan_id
     JOIN books b ON b.id = l.book_id
     WHERE ${where.join(' AND ')} ORDER BY f.tanggal_catat DESC`,
    params
  );
  const totalBelumLunas = rows
    .filter((r) => r.status === 'belum_lunas')
    .reduce((acc, r) => acc + Number(r.total_denda), 0);
  return { items: rows, total_belum_lunas: totalBelumLunas };
}

async function listAllFines({ status, q, page = 1, limit = 10 }) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;
  const where = [];
  const params = [];

  if (status && ['belum_lunas', 'lunas'].includes(status)) {
    where.push('f.status = ?');
    params.push(status);
  }
  if (typeof q === 'string' && q.trim()) {
    const like = `%${q.trim()}%`;
    where.push('(u.nama LIKE ? OR u.nim_nip LIKE ? OR l.kode_transaksi LIKE ? OR b.judul LIKE ?)');
    params.push(like, like, like, like);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM fines f JOIN users u ON u.id = f.user_id JOIN loans l ON l.id = f.loan_id JOIN books b ON b.id = l.book_id ${whereSql}`,
    params
  );
  const totalItems = Number(countRows[0].total);

  const [rows] = await pool.execute(
    `SELECT f.id, f.loan_id, l.kode_transaksi, u.nim_nip, u.nama AS nama_peminjam,
            b.kode_buku, b.judul AS judul_buku,
            f.hari_terlambat, f.tarif_per_hari, f.total_denda, f.status, f.tanggal_catat, f.tanggal_lunas
     FROM fines f
     JOIN users u ON u.id = f.user_id
     JOIN loans l ON l.id = f.loan_id
     JOIN books b ON b.id = l.book_id
     ${whereSql} ORDER BY f.tanggal_catat DESC LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );
  return {
    data: rows,
    meta: { page: safePage, limit: safeLimit, total_items: totalItems, total_pages: Math.max(1, Math.ceil(totalItems / safeLimit)) },
  };
}

async function payFine(rawId) {
  const id = parseId(rawId);
  const [existing] = await pool.execute('SELECT id, status FROM fines WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError(404, 'Data denda tidak ditemukan');
  if (existing[0].status === 'lunas') throw new AppError(409, 'Denda sudah berstatus lunas');

  const now = new Date();
  await pool.execute(
    "UPDATE fines SET status = 'lunas', tanggal_lunas = ? WHERE id = ? AND status = 'belum_lunas'",
    [now, id]
  );
  return { id, status: 'lunas', tanggal_lunas: now.toISOString() };
}

module.exports = { listMyFines, listAllFines, payFine };
