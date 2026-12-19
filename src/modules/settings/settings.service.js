const { pool, withTransaction } = require('../../config/db');
const { AppError } = require('../../utils/response');

const ALLOWED_KEYS = ['tarif_denda_per_hari', 'maks_hari_pinjam', 'maks_buku_aktif'];

async function getSettings() {
  const [rows] = await pool.query(
    'SELECT setting_key, setting_value FROM settings WHERE setting_key IN (?, ?, ?)',
    ALLOWED_KEYS
  );
  const map = {
    tarif_denda_per_hari: 2000,
    maks_hari_pinjam: 7,
    maks_buku_aktif: 3,
  };
  for (const row of rows) {
    map[row.setting_key] = Number(row.setting_value);
  }
  return map;
}

async function updateSettings(payload) {
  const updates = [];

  if (payload.tarif_denda_per_hari !== undefined) {
    const val = Number(payload.tarif_denda_per_hari);
    if (!Number.isInteger(val) || val < 0 || val > 1000000) {
      throw new AppError(400, 'tarif_denda_per_hari harus bilangan bulat >= 0');
    }
    updates.push(['tarif_denda_per_hari', String(val)]);
  }

  if (payload.maks_hari_pinjam !== undefined) {
    const val = Number(payload.maks_hari_pinjam);
    if (!Number.isInteger(val) || val < 1 || val > 60) {
      throw new AppError(400, 'maks_hari_pinjam harus antara 1 sampai 60 hari');
    }
    updates.push(['maks_hari_pinjam', String(val)]);
  }

  if (payload.maks_buku_aktif !== undefined) {
    const val = Number(payload.maks_buku_aktif);
    if (!Number.isInteger(val) || val < 1 || val > 10) {
      throw new AppError(400, 'maks_buku_aktif harus antara 1 sampai 10 buku');
    }
    updates.push(['maks_buku_aktif', String(val)]);
  }

  if (updates.length === 0) {
    throw new AppError(400, 'Minimal satu pengaturan harus diisi');
  }

  await withTransaction(async (conn) => {
    for (const [setting_key, setting_value] of updates) {
      await conn.execute(
        `INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [setting_key, setting_value]
      );
    }
  });

  return getSettings();
}

module.exports = { getSettings, updateSettings };
