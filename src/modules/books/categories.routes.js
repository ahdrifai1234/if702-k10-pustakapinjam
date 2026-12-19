const express = require('express');
const service = require('./categories.service');
const { ok, asyncHandler } = require('../../utils/response');
const { authenticate } = require('../../middlewares/auth');
const { authorize } = require('../../middlewares/rbac');

const router = express.Router();

router.get('/', asyncHandler(async (_req, res) => ok(res, await service.listCategories(), 'Daftar kategori berhasil diambil')));
router.post('/', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => ok(res, await service.createCategory(req.body || {}), 'Kategori berhasil ditambahkan', 201)));
router.put('/:id', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => ok(res, await service.updateCategory(req.params.id, req.body || {}), 'Kategori berhasil diperbarui')));
router.delete('/:id', authenticate, authorize('petugas', 'admin'), asyncHandler(async (req, res) => {
  await service.deleteCategory(req.params.id);
  return ok(res, null, 'Kategori berhasil dihapus');
}));

module.exports = router;
