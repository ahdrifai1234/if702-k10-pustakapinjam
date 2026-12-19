const express = require('express');
const service = require('./fines.service');
const { ok, asyncHandler } = require('../../utils/response');
const { authenticate } = require('../../middlewares/auth');
const { authorize } = require('../../middlewares/rbac');

const router = express.Router();

router.get('/my', authenticate, authorize('peminjam'), asyncHandler(async (req, res) => {
  const data = await service.listMyFines(req.user.id, req.query);
  return ok(res, data, 'Daftar denda berhasil diambil');
}));

router.get('/', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => {
  const result = await service.listAllFines(req.query);
  return ok(res, result.data, 'Daftar seluruh denda berhasil diambil', 200, result.meta);
}));

router.patch('/:id/pay', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => {
  const data = await service.payFine(req.params.id);
  return ok(res, data, 'Denda berhasil ditandai lunas');
}));

module.exports = router;
