const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { AppError, asyncHandler } = require('../utils/response');

const authenticate = asyncHandler(async (req, _res, next) => {
  let token = req.cookies?.token || null;
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7).trim();
  }
  if (!token) throw new AppError(401, 'Silakan login terlebih dahulu');

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (_err) {
    throw new AppError(401, 'Token tidak valid atau sudah kedaluwarsa');
  }

  const [rows] = await pool.execute(
    'SELECT id, nim_nip, nama, email, role, status_aktif FROM users WHERE id = ? LIMIT 1',
    [decoded.sub]
  );
  if (rows.length === 0) throw new AppError(401, 'Pengguna tidak ditemukan');
  if (!rows[0].status_aktif) throw new AppError(403, 'Akun Anda sedang dinonaktifkan');

  req.user = rows[0];
  next();
});

module.exports = { authenticate };
