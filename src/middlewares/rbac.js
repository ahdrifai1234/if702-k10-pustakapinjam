const { AppError } = require('../utils/response');

function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError(401, 'Silakan login terlebih dahulu'));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'Anda tidak memiliki hak akses untuk tindakan ini'));
    }
    next();
  };
}

module.exports = { authorize };
