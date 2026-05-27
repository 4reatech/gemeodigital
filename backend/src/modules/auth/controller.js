import {
  confirmPasswordReset,
  loginUser,
  loginWithHospitalSso,
  refreshTokens,
  registerUser,
  requestPasswordReset,
  sanitizeUser
} from "./service.js";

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

export async function sso(req, res, next) {
  try {
    res.json({ data: await loginWithHospitalSso() });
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

export async function forgotPassword(req, res, next) {
  try {
    res.json({ data: await requestPasswordReset(req.body.email) });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    res.json({ data: await confirmPasswordReset(req.body.token, req.body.password) });
  } catch (error) {
    next(error);
  }
}

export async function me(req, res) {
  res.json({ data: sanitizeUser(req.user) });
}
