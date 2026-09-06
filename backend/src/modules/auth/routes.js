import { Router } from "express";
import { z } from "zod";
import { authMiddleware } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { forgotPassword, login, me, refresh, register, resetPassword, sso } from "./controller.js";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["doctor", "admin", "nurse"]).default("doctor"),
  crm: z.string()
    .trim()
    .max(20)
    .regex(/^(CRM[- /]?)?[A-Z]{2}[- /]?\d{1,7}$/i, "Informe o CRM com UF e número, como CRM-PE 123456.")
    .optional(),
  specialty: z.string().trim().max(120).optional(),
  institution: z.string().trim().max(160).optional(),
  inviteCode: z.string().trim().max(128).optional()
});

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const refreshSchema = z.object({ refreshToken: z.string().min(1) });
const forgotPasswordSchema = z.object({ email: z.string().email() });
const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8)
});

router.post("/register", validate({ body: registerSchema }), register);
router.post("/login", validate({ body: loginSchema }), login);
router.post("/sso/hospital", sso);
router.post("/refresh", validate({ body: refreshSchema }), refresh);
router.post("/password-reset/request", validate({ body: forgotPasswordSchema }), forgotPassword);
router.post("/password-reset/confirm", validate({ body: resetPasswordSchema }), resetPassword);
router.get("/me", authMiddleware, me);

export default router;
