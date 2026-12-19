const express = require('express');
const { authenticate } = require('../../middlewares/auth');
const { authorize } = require('../../middlewares/rbac');
const { ok, asyncHandler } = require('../../utils/response');
const settingsService = require('./settings.service');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', asyncHandler(async (_req, res) => {
  const data = await settingsService.getSettings();
  return ok(res, data, 'Pengaturan sistem berhasil diambil');
}));

router.put('/', asyncHandler(async (req, res) => {
  const data = await settingsService.updateSettings(req.body || {});
  return ok(res, data, 'Pengaturan sistem berhasil diperbarui');
}));

module.exports = router;
