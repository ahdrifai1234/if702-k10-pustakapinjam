const { pool } = require('../../config/db');
const { AppError } = require('../../utils/response');

const ALLOWED_ROLES = new Set(['peminjam', 'petugas', 'admin']);

async function listUsers({ q, role, status_aktif, page = 1, limit = 10 }) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const offset = (safePage - 1) * safeLimit;

  const where = [];
  const params = [];

  if (q && String(q).trim() !== '') {
    const like = `%${String(q).trim()}%`;
    where.push('(nama LIKE ? OR email LIKE ? OR nim_nip LIKE ?)');
    params.push(like, like, like);
  }

  if (role && ALLOWED_ROLES.has(role)) {
    where.push('role = ?');
    params.push(role);
  }

  if (status_aktif === '0' || status_aktif === '1' || status_aktif === 0 || status_aktif === 1) {
    where.push('status_aktif = ?');
    params.push(Number(status_aktif));
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM users ${whereSql}`,
    params
  );
  const totalItems = Number(countRows[0].total || 0);

  const [rows] = await pool.query(
    `SELECT id, nim_nip, nama, email, role, status_aktif, created_at
     FROM users
     ${whereSql}
     ORDER BY created_at DESC, id DESC
     LIMIT ? OFFSET ?`,
    [...params, safeLimit, offset]
  );

  return {
    items: rows,
    meta: {
      page: safePage,
      limit: safeLimit,
      total_items: totalItems,
      total_pages: Math.max(1, Math.ceil(totalItems / safeLimit)),
    },
  };
}

async function updateUserStatus(targetId, statusAktif, actorId) {
  const id = parseInt(targetId, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'ID pengguna tidak valid');
  }

  let normalized;
  if (statusAktif === true || statusAktif === 1 || statusAktif === '1') normalized = 1;
  else if (statusAktif === false || statusAktif === 0 || statusAktif === '0') normalized = 0;
  else throw new AppError(400, 'status_aktif harus bernilai 0 atau 1');

  if (id === Number(actorId) && normalized === 0) {
    throw new AppError(409, 'Admin tidak boleh menonaktifkan akun sendiri');
  }

  const [existing] = await pool.execute(
    'SELECT id, nim_nip, nama, email, role, status_aktif FROM users WHERE id = ?',
    [id]
  );
  if (existing.length === 0) {
    throw new AppError(404, 'Pengguna tidak ditemukan');
  }

  await pool.execute('UPDATE users SET status_aktif = ? WHERE id = ?', [normalized, id]);

  return { ...existing[0], status_aktif: normalized };
}

module.exports = { listUsers, updateUserStatus };
