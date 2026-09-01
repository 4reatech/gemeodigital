export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function notFound(_req, _res, next) {
  next(new ApiError(404, "NOT_FOUND", "Rota não encontrada"));
}

import logger from "../config/logger.js";

export function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const code = err.code || "INTERNAL_ERROR";
  const message = status >= 500 ? "Erro interno do servidor" : err.message;
  if (status >= 500) {
    logger.error("request failed", { code, method: req.method, path: req.path, message: err.message, stack: err.stack });
  }
  res.status(status).json({ error: true, code, message, status, fields: err.fields || undefined });
}
