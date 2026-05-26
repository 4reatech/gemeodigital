import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import db from "../../config/db.js";
import { env } from "../../config/env.js";
import { ApiError } from "../../middleware/errorHandler.js";

export async function registerUser(input) {
  const exists = await db("users").where({ email: input.email }).first();
  if (exists) throw new ApiError(409, "EMAIL_ALREADY_EXISTS", "E-mail ja cadastrado");
  const [user] = await db("users")
    .insert({
      name: input.name,
      email: input.email,
      password_hash: await bcrypt.hash(input.password, 10),
      role: input.role || "doctor",
      crm: input.crm,
      specialty: input.specialty
    })
    .returning(["id", "name", "email", "role", "crm", "specialty", "is_active"]);
  return { user, tokens: signTokens(user) };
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
  return safe;
}
