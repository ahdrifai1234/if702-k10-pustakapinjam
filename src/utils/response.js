class AppError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

function ok(res, data = null, message = 'Berhasil', statusCode = 200, meta = null) {
  const payload = { success: true, message, data };
  if (meta) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

function fail(res, message = 'Terjadi kesalahan', statusCode = 500, errors = []) {
  return res.status(statusCode).json({ success: false, message, errors });
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = { AppError, ok, fail, asyncHandler };
