const express = require('express');
const { authenticate } = require('../../middlewares/auth');
const { authorize } = require('../../middlewares/rbac');
const { ok, asyncHandler } = require('../../utils/response');
const reportsService = require('./reports.service');

const router = express.Router();

router.use(authenticate);

router.get('/summary', authorize('petugas', 'admin'), asyncHandler(async (_req, res) => {
  const data = await reportsService.getSummary();
  return ok(res, data, 'Ringkasan laporan berhasil diambil');
}));

router.get('/popular-books', authorize('petugas', 'admin'), asyncHandler(async (req, res) => {
  const data = await reportsService.getPopularBooks(req.query.limit);
  return ok(res, data, 'Daftar buku terpopuler berhasil diambil');
}));

router.get('/overdue', authorize('petugas', 'admin'), asyncHandler(async (_req, res) => {
  const data = await reportsService.getOverdueLoans();
  return ok(res, data, 'Daftar peminjaman terlambat berhasil diambil');
}));

router.get('/export', authorize('admin'), asyncHandler(async (req, res) => {
  const { filename, contentType, buffer } = await reportsService.exportReport({
    type: req.query.type,
    report: req.query.report,
  });
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(buffer);
}));

module.exports = router;
