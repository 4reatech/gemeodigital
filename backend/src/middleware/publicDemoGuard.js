import { ApiError } from "./errorHandler.js";

const PUBLIC_DEMO_EMAIL = "medico1@gemeodigital.local";

const ALLOWED_MUTATIONS = [
  /^\/patients\/[0-9a-f-]+\/simulation\/run$/i,
  /^\/patients\/[0-9a-f-]+\/simulation\/[0-9a-f-]+\/reproduce$/i,
  /^\/reports$/i
];

export function isPublicDemoAccount(user) {
  return String(user?.email || "").trim().toLowerCase() === PUBLIC_DEMO_EMAIL;
}

export function publicDemoGuard(req, _res, next) {
  if (!isPublicDemoAccount(req.user) || ["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }

  if (req.method === "POST" && ALLOWED_MUTATIONS.some((pattern) => pattern.test(req.path))) {
    return next();
  }

  return next(new ApiError(
    403,
    "PUBLIC_DEMO_RESTRICTED",
    "A conta pública de demonstração permite navegar, executar simulações e gerar relatórios, mas não altera pacientes, exames ou configurações clínicas."
  ));
}
