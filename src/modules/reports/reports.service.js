const PDFDocument = require('pdfkit');
const { pool } = require('../../config/db');
const { AppError } = require('../../utils/response');
const { getSettings } = require('../settings/settings.service');

function todayWIB() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function toDateOnlyString(value) {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value);
}

function diffDays(fromYmd, toYmd) {
  const [fy, fm, fd] = fromYmd.split('-').map(Number);
  const [ty, tm, td] = toYmd.split('-').map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.max(0, Math.floor((b - a) / 86400000));
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

function buildPdfBuffer(title, subtitle, headers, rows) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).fillColor('#0F766E').text(title);
    doc.fontSize(9).fillColor('#475569').text(subtitle);
    doc.moveDown(1);

    const usableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const colWidth = usableWidth / headers.length;
    const startX = doc.page.margins.left;
    let y = doc.y;

    const drawRow = (cells, isHeader = false) => {
      if (y > doc.page.height - 60) {
        doc.addPage();
        y = doc.page.margins.top;
      }
      doc.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
      doc.fillColor(isHeader ? '#0F172A' : '#334155');
      cells.forEach((cell, i) => {
        const text = cell === null || cell === undefined ? '-' : String(cell);
        doc.text(text, startX + i * colWidth + 3, y + 4, {
          width: colWidth - 6,
          lineBreak: true,
          ellipsis: true,
        });
      });
      y += 22;
      doc.moveTo(startX, y).lineTo(startX + usableWidth, y).strokeColor('#CBD5E1').lineWidth(0.5).stroke();
    };

    drawRow(headers, true);
    if (rows.length === 0) {
      doc.moveDown(1);
      doc.font('Helvetica-Oblique').fontSize(10).fillColor('#64748B').text('Tidak ada data untuk laporan ini.');
    } else {
      for (const row of rows) {
        drawRow(row, false);
      }
    }

    doc.end();
  });
}

async function getSummary() {
  const today = todayWIB();
  const [bookRows] = await pool.query(
    `SELECT COUNT(*) AS total_judul_buku,
            COALESCE(SUM(stok_total), 0) AS total_eksemplar,
            COALESCE(SUM(stok_tersedia), 0) AS total_stok_tersedia
     FROM books`
  );
  const [loanRows] = await pool.query(
    `SELECT
       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS peminjaman_pending,
       SUM(CASE WHEN status = 'dipinjam' THEN 1 ELSE 0 END) AS peminjaman_aktif,
       SUM(CASE WHEN status = 'dipinjam' AND tanggal_jatuh_tempo < ? THEN 1 ELSE 0 END) AS peminjaman_terlambat
     FROM loans`,
    [today]
  );
  const [fineRows] = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN status = 'belum_lunas' THEN total_denda ELSE 0 END), 0) AS total_denda_belum_lunas,
       COALESCE(SUM(CASE WHEN status = 'lunas' THEN total_denda ELSE 0 END), 0) AS total_denda_lunas
     FROM fines`
  );

  return {
    total_judul_buku: Number(bookRows[0].total_judul_buku || 0),
    total_eksemplar: Number(bookRows[0].total_eksemplar || 0),
    total_stok_tersedia: Number(bookRows[0].total_stok_tersedia || 0),
    peminjaman_pending: Number(loanRows[0].peminjaman_pending || 0),
    peminjaman_aktif: Number(loanRows[0].peminjaman_aktif || 0),
    peminjaman_terlambat: Number(loanRows[0].peminjaman_terlambat || 0),
    total_denda_belum_lunas: Number(fineRows[0].total_denda_belum_lunas || 0),
    total_denda_lunas: Number(fineRows[0].total_denda_lunas || 0),
  };
}

async function getPopularBooks(limit = 10) {
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const [rows] = await pool.query(
    `SELECT b.id, b.kode_buku, b.judul, b.penulis, c.nama AS kategori,
            b.stok_total, b.stok_tersedia,
            COUNT(l.id) AS total_dipinjam
     FROM books b
     JOIN categories c ON c.id = b.category_id
     LEFT JOIN loans l ON l.book_id = b.id AND l.status IN ('dipinjam', 'dikembalikan')
     GROUP BY b.id, b.kode_buku, b.judul, b.penulis, c.nama, b.stok_total, b.stok_tersedia
     ORDER BY total_dipinjam DESC, b.judul ASC
     LIMIT ?`,
    [safeLimit]
  );
  return rows.map((r) => ({ ...r, total_dipinjam: Number(r.total_dipinjam || 0) }));
}

async function getOverdueLoans() {
  const today = todayWIB();
  const settings = await getSettings();
  const tarif = settings.tarif_denda_per_hari;

  const [rows] = await pool.query(
    `SELECT l.id, l.kode_transaksi, u.nim_nip, u.nama AS nama_peminjam,
            b.kode_buku, b.judul AS judul_buku, l.tanggal_pinjam, l.tanggal_jatuh_tempo
     FROM loans l
     JOIN users u ON u.id = l.user_id
     JOIN books b ON b.id = l.book_id
     WHERE l.status = 'dipinjam' AND l.tanggal_jatuh_tempo < ?
     ORDER BY l.tanggal_jatuh_tempo ASC`,
    [today]
  );

  return rows.map((r) => {
    const jatuhTempo = toDateOnlyString(r.tanggal_jatuh_tempo);
    const hari = diffDays(jatuhTempo, today);
    return {
      ...r,
      tanggal_pinjam: toDateOnlyString(r.tanggal_pinjam),
      tanggal_jatuh_tempo: jatuhTempo,
      estimasi_hari_terlambat: hari,
      estimasi_denda: hari * tarif,
    };
  });
}

async function exportReport({ type, report }) {
  const safeType = String(type || '').toLowerCase();
  const safeReport = String(report || 'summary').toLowerCase();

  if (safeType !== 'csv' && safeType !== 'pdf') {
    throw new AppError(400, 'Parameter type harus csv atau pdf');
  }

  let title = '';
  let headers = [];
  let rows = [];

  if (safeReport === 'summary') {
    const s = await getSummary();
    title = 'Laporan Ringkasan PustakaPinjam';
    headers = ['Metrik', 'Nilai'];
    rows = [
      ['Total Judul Buku', s.total_judul_buku],
      ['Total Eksemplar', s.total_eksemplar],
      ['Total Stok Tersedia', s.total_stok_tersedia],
      ['Peminjaman Pending', s.peminjaman_pending],
      ['Peminjaman Aktif', s.peminjaman_aktif],
      ['Peminjaman Terlambat', s.peminjaman_terlambat],
      ['Total Denda Belum Lunas (Rp)', s.total_denda_belum_lunas],
      ['Total Denda Lunas (Rp)', s.total_denda_lunas],
    ];
  } else if (safeReport === 'popular') {
    const data = await getPopularBooks(20);
    title = 'Laporan Buku Terpopuler';
    headers = ['Kode', 'Judul', 'Penulis', 'Kategori', 'Dipinjam', 'Stok Tersedia'];
    rows = data.map((d) => [d.kode_buku, d.judul, d.penulis, d.kategori, d.total_dipinjam, d.stok_tersedia]);
  } else if (safeReport === 'overdue') {
    const data = await getOverdueLoans();
    title = 'Laporan Keterlambatan Aktif';
    headers = ['Kode TRX', 'NIM/NIP', 'Peminjam', 'Judul Buku', 'Jatuh Tempo', 'Telat (Hari)', 'Est. Denda (Rp)'];
    rows = data.map((d) => [
      d.kode_transaksi, d.nim_nip, d.nama_peminjam, d.judul_buku,
      d.tanggal_jatuh_tempo, d.estimasi_hari_terlambat, d.estimasi_denda,
    ]);
  } else if (safeReport === 'loans') {
    const [data] = await pool.query(
      `SELECT l.kode_transaksi, u.nama AS peminjam, b.judul AS buku,
              l.status, l.tanggal_pinjam, l.tanggal_jatuh_tempo, l.tanggal_kembali
       FROM loans l
       JOIN users u ON u.id = l.user_id
       JOIN books b ON b.id = l.book_id
       ORDER BY l.tanggal_aju DESC
       LIMIT 500`
    );
    title = 'Laporan Riwayat Peminjaman';
    headers = ['Kode TRX', 'Peminjam', 'Buku', 'Status', 'Tgl Pinjam', 'Jatuh Tempo', 'Tgl Kembali'];
    rows = data.map((d) => [
      d.kode_transaksi, d.peminjam, d.buku, d.status,
      toDateOnlyString(d.tanggal_pinjam) || '-',
      toDateOnlyString(d.tanggal_jatuh_tempo) || '-',
      toDateOnlyString(d.tanggal_kembali) || '-',
    ]);
  } else {
    throw new AppError(400, 'Parameter report harus summary, popular, overdue, atau loans');
  }

  const stamp = todayWIB();
  const filename = `pustakapinjam-${safeReport}-${stamp}.${safeType}`;

  if (safeType === 'csv') {
    return {
      filename,
      contentType: 'text/csv; charset=utf-8',
      buffer: Buffer.from(buildCsv(headers, rows), 'utf8'),
    };
  }

  const subtitle = `Dicetak pada ${stamp} (WIB) | Kelompok 10 IF702 Universitas Siber Asia`;
  const pdfBuffer = await buildPdfBuffer(title, subtitle, headers, rows);
  return {
    filename,
    contentType: 'application/pdf',
    buffer: pdfBuffer,
  };
}

module.exports = { getSummary, getPopularBooks, getOverdueLoans, exportReport };
