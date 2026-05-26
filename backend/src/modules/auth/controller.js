import { loginUser, refreshTokens, registerUser, sanitizeUser } from "./service.js";

export async function register(req, res, next) {
  try {
    res.status(201).json({ data: await registerUser(req.body) });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    res.json({ data: await loginUser(req.body.email, req.body.password) });
  } catch (error) {
    next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    res.json({ data: { tokens: await refreshTokens(req.body.refreshToken) } });
  } catch (error) {
    next(error);
  }
}

export async function me(req, res) {
  res.json({ data: sanitizeUser(req.user) });
}
