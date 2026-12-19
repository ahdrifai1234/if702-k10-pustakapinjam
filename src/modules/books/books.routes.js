const express = require('express');
const service = require('./books.service');
const { ok, asyncHandler } = require('../../utils/response');
const { authenticate } = require('../../middlewares/auth');
const { authorize } = require('../../middlewares/rbac');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const result = await service.listBooks(req.query);
  return ok(res, result.data, 'Daftar buku berhasil diambil', 200, result.meta);
}));
router.get('/:id', asyncHandler(async (req, res) => ok(res, await service.getBookById(req.params.id), 'Detail buku berhasil diambil')));
router.post('/', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => ok(res, await service.createBook(req.body || {}), 'Buku berhasil ditambahkan', 201)));
router.put('/:id', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => ok(res, await service.updateBook(req.params.id, req.body || {}), 'Buku berhasil diperbarui')));
router.delete('/:id', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => {
  await service.deleteBook(req.params.id);
  return ok(res, null, 'Buku berhasil dihapus');
}));

module.exports = router;
