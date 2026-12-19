const { fail } = require('../utils/response');

function notFoundHandler(req, res) {
  return fail(res, `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`, 404);
}

function errorHandler(err, _req, res, _next) {
  if (err.type === 'entity.parse.failed') {
    return fail(res, 'Format JSON pada request body tidak valid', 400);
  }
  if (err.code === 'ER_DUP_ENTRY') {
    return fail(res, 'Data duplikat sudah terdaftar', 409);
  }
  const statusCode = err.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const message = statusCode >= 500 && isProd ? 'Terjadi kesalahan internal server' : err.message;
  if (statusCode >= 500) console.error('[ERROR]', err);
  return fail(res, message, statusCode, err.errors || []);
}

module.exports = { notFoundHandler, errorHandler };
