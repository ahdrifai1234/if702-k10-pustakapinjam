const express = require('express');
const service = require('./loans.service');
const { ok, asyncHandler } = require('../../utils/response');
const { authenticate } = require('../../middlewares/auth');
const { authorize } = require('../../middlewares/rbac');

const router = express.Router();

router.post('/', authenticate, authorize('peminjam'), asyncHandler(async (req, res) => {
  const data = await service.createLoan(req.user.id, req.body || {});
  return ok(res, data, 'Pengajuan peminjaman berhasil dikirim. Menunggu verifikasi petugas.', 201);
}));

router.get('/my', authenticate, authorize('peminjam'), asyncHandler(async (req, res) => {
  const result = await service.listMyLoans(req.user.id, req.query);
  return ok(res, result.data, 'Riwayat peminjaman berhasil diambil', 200, result.meta);
}));

router.get('/', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => {
  const result = await service.listAllLoans(req.query);
  return ok(res, result.data, 'Daftar transaksi peminjaman berhasil diambil', 200, result.meta);
}));

router.get('/:id', authenticate, asyncHandler(async (req, res) => {
  const data = await service.getLoanById(req.params.id, req.user);
  return ok(res, data, 'Detail transaksi peminjaman berhasil diambil');
}));

router.patch('/:id/approve', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => {
  const data = await service.approveLoan(req.params.id, req.user.id, req.body || {});
  return ok(res, data, 'Peminjaman disetujui dan stok buku telah dikurangi');
}));

router.patch('/:id/reject', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => {
  const data = await service.rejectLoan(req.params.id, req.user.id, req.body || {});
  return ok(res, data, 'Pengajuan peminjaman ditolak');
}));

router.patch('/:id/return', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => {
  const data = await service.returnLoan(req.params.id, req.user.id, req.body || {});
  const msg = data.denda
    ? `Buku berhasil dikembalikan dengan denda keterlambatan ${data.denda.hari_terlambat} hari`
    : 'Buku berhasil dikembalikan tepat waktu';
  return ok(res, data, msg);
}));

module.exports = router;
