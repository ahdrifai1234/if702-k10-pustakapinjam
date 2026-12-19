const authService = require('./auth.service');
const { ok, asyncHandler } = require('../../utils/response');

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 24 * 60 * 60 * 1000,
  path: '/',
};

const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body || {});
  return ok(res, user, 'Registrasi berhasil', 201);
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body || {});
  res.cookie('token', result.token, cookieOptions);
  return ok(res, result, 'Login berhasil');
});

const logout = (_req, res) => {
  res.clearCookie('token', { ...cookieOptions, maxAge: undefined });
  return ok(res, null, 'Logout berhasil');
};

const me = (req, res) => ok(res, req.user, 'Profil pengguna berhasil diambil');

module.exports = { register, login, logout, me };
