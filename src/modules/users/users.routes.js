const express = require('express');
const { authenticate } = require('../../middlewares/auth');
const { authorize } = require('../../middlewares/rbac');
const { ok, asyncHandler } = require('../../utils/response');
const usersService = require('./users.service');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', asyncHandler(async (req, res) => {
  const { items, meta } = await usersService.listUsers(req.query);
  return res.status(200).json({
    success: true,
    message: 'Daftar pengguna berhasil diambil',
    data: items,
    meta,
  });
}));

router.patch('/:id/status', asyncHandler(async (req, res) => {
  const data = await usersService.updateUserStatus(
    req.params.id,
    req.body?.status_aktif,
    req.user.id
  );
  return ok(res, data, 'Status pengguna berhasil diperbarui');
}));

module.exports = router;
