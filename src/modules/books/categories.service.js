const { pool } = require('../../config/db');
const { AppError } = require('../../utils/response');

function toSlug(text) {
  return text.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');
}

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, 'ID kategori tidak valid');
  return id;
}

async function listCategories() {
  const [rows] = await pool.query(
    `SELECT c.id, c.nama, c.slug, COUNT(b.id) AS jumlah_buku
     FROM categories c LEFT JOIN books b ON b.category_id = c.id
     GROUP BY c.id, c.nama, c.slug ORDER BY c.nama ASC`
  );
  return rows;
}

async function createCategory({ nama }) {
  const cleanNama = typeof nama === 'string' ? nama.trim() : '';
  if (cleanNama.length < 2 || cleanNama.length > 60) throw new AppError(400, 'Nama kategori wajib 2–60 karakter');
  const slug = toSlug(cleanNama);
  if (!slug) throw new AppError(400, 'Nama kategori tidak menghasilkan slug valid');

  const [dup] = await pool.execute('SELECT id FROM categories WHERE slug = ? LIMIT 1', [slug]);
  if (dup.length > 0) throw new AppError(409, 'Kategori tersebut sudah ada');

  const [result] = await pool.execute('INSERT INTO categories (nama, slug) VALUES (?, ?)', [cleanNama, slug]);
  return { id: result.insertId, nama: cleanNama, slug };
}

async function updateCategory(rawId, { nama }) {
  const id = parseId(rawId);
  const cleanNama = typeof nama === 'string' ? nama.trim() : '';
  if (cleanNama.length < 2 || cleanNama.length > 60) throw new AppError(400, 'Nama kategori wajib 2–60 karakter');
  const slug = toSlug(cleanNama);

  const [existing] = await pool.execute('SELECT id FROM categories WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError(404, 'Kategori tidak ditemukan');

  const [dup] = await pool.execute('SELECT id FROM categories WHERE slug = ? AND id <> ? LIMIT 1', [slug, id]);
  if (dup.length > 0) throw new AppError(409, 'Slug kategori sudah digunakan kategori lain');

  await pool.execute('UPDATE categories SET nama = ?, slug = ? WHERE id = ?', [cleanNama, slug, id]);
  return { id, nama: cleanNama, slug };
}

async function deleteCategory(rawId) {
  const id = parseId(rawId);
  const [existing] = await pool.execute('SELECT id FROM categories WHERE id = ? LIMIT 1', [id]);
  if (existing.length === 0) throw new AppError(404, 'Kategori tidak ditemukan');

  const [used] = await pool.execute('SELECT COUNT(*) AS cnt FROM books WHERE category_id = ?', [id]);
  if (used[0].cnt > 0) throw new AppError(409, 'Kategori masih digunakan oleh buku');

  await pool.execute('DELETE FROM categories WHERE id = ?', [id]);
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };
