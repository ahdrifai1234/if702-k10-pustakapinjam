require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/db');

async function seedUsers() {
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || 'Pustaka123!';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  const users = [
    ['ADM-001', 'Admin Perpustakaan', 'admin@pustakapinjam.local', 'admin'],
    ['PTG-001', 'Petugas Perpustakaan', 'petugas@pustakapinjam.local', 'petugas'],
    ['240401010260', 'Ahmad Rifai', 'ahmad@pustakapinjam.local', 'peminjam'],
    ['240401010258', 'Agung Firdaus', 'agung@pustakapinjam.local', 'peminjam'],
    ['240401010257', 'Saifin Nuha', 'saifin@pustakapinjam.local', 'peminjam'],
  ];

  for (const [nimNip, nama, email, role] of users) {
    await pool.execute(
      `INSERT INTO users (nim_nip, nama, email, password_hash, role)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE nama = VALUES(nama), role = VALUES(role)`,
      [nimNip, nama, email, passwordHash, role]
    );
  }

  console.log('Seed users selesai! Password default:', defaultPassword);
  await pool.end();
}

seedUsers().catch((err) => {
  console.error('Gagal seed users:', err.message);
  process.exit(1);
});
