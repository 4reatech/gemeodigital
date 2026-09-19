import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import db from "../../config/db.js";
import { env } from "../../config/env.js";
import { ApiError } from "../../middleware/errorHandler.js";
import { isPublicDemoAccount } from "../../middleware/publicDemoGuard.js";

const passwordResetTokens = new Map();

function normalizeCrm(crm) {
  if (!crm) return null;
  const clean = crm.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^CRM/, "");
  const uf = clean.replace(/[^A-Z]/g, "").slice(0, 2);
  const number = clean.replace(/[^0-9]/g, "").slice(0, 7);
  return uf && number ? `CRM-${uf} ${number}` : crm.trim().toUpperCase();
}

function hasValidInviteCode(value) {
  if (!env.REGISTRATION_INVITE_CODE) return true;
  const expected = crypto.createHash("sha256").update(env.REGISTRATION_INVITE_CODE).digest();
  const received = crypto.createHash("sha256").update(String(value || "")).digest();
  return crypto.timingSafeEqual(expected, received);
}

export async function registerUser(input) {
  if (!hasValidInviteCode(input.inviteCode)) {
    throw new ApiError(403, "INVALID_INVITE_CODE", "Código de acesso ao piloto inválido.");
  }
  const exists = await db("users").where({ email: input.email }).first();
  if (exists) throw new ApiError(409, "EMAIL_ALREADY_EXISTS", "E-mail já cadastrado");
  const [user] = await db("users")
    .insert({
      name: input.name,
      email: input.email,
      password_hash: await bcrypt.hash(input.password, 10),
      role: input.role || "doctor",
      crm: normalizeCrm(input.crm),
      specialty: input.specialty || null,
      institution: input.institution || null
    })
    .returning(["id", "name", "email", "role", "crm", "specialty", "institution", "is_active"]);
  return { user, tokens: signTokens(user) };
}

export async function loginWithHospitalSso() {
  if (!env.ENABLE_DEMO_SSO) {
    throw new ApiError(503, "SSO_NOT_CONFIGURED", "A conta hospitalar exige integração institucional configurada.");
  }
  let user = await db("users").where({ email: "medico@gemeodigital.local", is_active: true }).first();
  if (!user) {
    [user] = await db("users")
      .insert({
        name: "Medico SSO Demo",
        email: "medico@gemeodigital.local",
        password_hash: await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10),
        role: "doctor",
        crm: "CRM-PE 000000",
        specialty: "Oncologia Clínica",
        institution: "Hospital Demo"
      })
      .returning("*");
  }
  return {
    user: sanitizeUser(user),
    tokens: signTokens(user),
    provider: "hospital-sso-demo"
  };
}

export async function loginUser(email, password) {
  const user = await db("users").where({ email, is_active: true }).first();
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Credenciais invalidas");
  }
  return {
    user: sanitizeUser(user),
    tokens: signTokens(user)
  };
}

export async function requestPasswordReset(email) {
  const user = await db("users").where({ email, is_active: true }).first();
  const response = {
    message: "Se o e-mail estiver cadastrado, as instrucoes de redefinição serão geradas."
  };

  if (!user) return response;

  const token = crypto.randomBytes(18).toString("hex");
  passwordResetTokens.set(token, {
    userId: user.id,
    expiresAt: Date.now() + 15 * 60 * 1000
  });

  if (env.NODE_ENV === "development") {
    response.resetToken = token;
  }

  return response;
}

export async function confirmPasswordReset(token, password) {
  const reset = passwordResetTokens.get(token);
  if (!reset || reset.expiresAt < Date.now()) {
    passwordResetTokens.delete(token);
    throw new ApiError(400, "INVALID_RESET_TOKEN", "Token de redefinição invalido ou expirado");
  }

  const [user] = await db("users")
    .where({ id: reset.userId, is_active: true })
    .update({ password_hash: await bcrypt.hash(password, 10), updated_at: db.fn.now() })
    .returning("*");

  passwordResetTokens.delete(token);
  if (!user) throw new ApiError(404, "USER_NOT_FOUND", "Usuário não encontrado");

  return {
    user: sanitizeUser(user),
    tokens: signTokens(user)
  };
}

export async function refreshTokens(refreshToken) {
  try {
    const payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
    const user = await db("users").where({ id: payload.sub, is_active: true }).first();
    if (!user) throw new Error("missing user");
    return signTokens(user);
  } catch {
    throw new ApiError(401, "INVALID_REFRESH_TOKEN", "Refresh token invalido");
  }
}

export function signTokens(user) {
  return {
    accessToken: jwt.sign({ role: user.role }, env.JWT_SECRET, { subject: user.id, expiresIn: env.JWT_EXPIRES_IN }),
    refreshToken: jwt.sign({ role: user.role }, env.JWT_REFRESH_SECRET, { subject: user.id, expiresIn: env.JWT_REFRESH_EXPIRES_IN })
  };
}

export function sanitizeUser(user) {
  const { password_hash, ...safe } = user;
  return { ...safe, demo_mode: isPublicDemoAccount(user) };
}
