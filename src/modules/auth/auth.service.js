const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../../config/db');
const { AppError } = require('../../utils/response');

const NIM_REGEX = /^[A-Za-z0-9-]{4,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function register({ nim_nip, nama, email, password }) {
  const cleanNim = typeof nim_nip === 'string' ? nim_nip.trim() : '';
  const cleanNama = typeof nama === 'string' ? nama.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const errors = [];

  if (!NIM_REGEX.test(cleanNim)) errors.push({ field: 'nim_nip', message: 'NIM/NIP wajib 4–30 karakter' });
  if (cleanNama.length < 2 || cleanNama.length > 100) errors.push({ field: 'nama', message: 'Nama wajib 2–100 karakter' });
  if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 120) errors.push({ field: 'email', message: 'Format email tidak valid' });
  if (typeof password !== 'string' || password.length < 8) errors.push({ field: 'password', message: 'Password minimal 8 karakter' });
  if (errors.length > 0) throw new AppError(400, 'Data registrasi tidak valid', errors);

  const [existing] = await pool.execute('SELECT id FROM users WHERE email = ? OR nim_nip = ? LIMIT 1', [cleanEmail, cleanNim]);
  if (existing.length > 0) throw new AppError(409, 'Email atau NIM/NIP sudah terdaftar');

  const passwordHash = await bcrypt.hash(password, 10);
  const [result] = await pool.execute(
    "INSERT INTO users (nim_nip, nama, email, password_hash, role) VALUES (?, ?, ?, ?, 'peminjam')",
    [cleanNim, cleanNama, cleanEmail, passwordHash]
  );

  return { id: result.insertId, nim_nip: cleanNim, nama: cleanNama, email: cleanEmail, role: 'peminjam' };
}

async function login({ email, password }) {
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!EMAIL_REGEX.test(cleanEmail) || typeof password !== 'string' || !password) {
    throw new AppError(400, 'Email dan password wajib diisi dengan benar');
  }

  const [rows] = await pool.execute(
    'SELECT id, nim_nip, nama, email, password_hash, role, status_aktif FROM users WHERE email = ? LIMIT 1',
    [cleanEmail]
  );
  if (rows.length === 0) throw new AppError(401, 'Email atau password salah');

  const user = rows[0];
  if (!user.status_aktif) throw new AppError(403, 'Akun Anda sedang dinonaktifkan');

  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) throw new AppError(401, 'Email atau password salah');

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );

  return {
    token,
    user: { id: user.id, nim_nip: user.nim_nip, nama: user.nama, email: user.email, role: user.role },
  };
}

module.exports = { register, login };
