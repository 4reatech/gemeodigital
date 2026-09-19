import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import db from "../config/db.js";
import { ApiError } from "./errorHandler.js";
import { isPublicDemoAccount } from "./publicDemoGuard.js";

export async function authMiddleware(req, _res, next) {
  try {
    const header = req.headers.authorization || "";
    const [, token] = header.match(/^Bearer (.+)$/) || [];
    if (!token) throw new ApiError(401, "UNAUTHORIZED", "Token ausente");
    const payload = jwt.verify(token, env.JWT_SECRET);
    const user = await db("users").where({ id: payload.sub, is_active: true }).first();
    if (!user) throw new ApiError(401, "UNAUTHORIZED", "Usuário invalido");
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      demo_mode: isPublicDemoAccount(user)
    };
    next();
  } catch (error) {
    if (error instanceof ApiError) return next(error);
    return next(new ApiError(401, "UNAUTHORIZED", "Token invalido"));
  }
}

export async function requirePatientAccess(req, _res, next) {
  try {
    const patientId = req.params.id || req.params.patientId;
    const patient = await db("patients").where({ id: patientId, doctor_id: req.user.id }).first();
    if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
    req.patient = patient;
    next();
  } catch (error) {
    next(error);
  }
}
