import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ path: ".env.openai.local" });
dotenv.config();

const booleanFromEnv = z.preprocess((value) => {
  if (typeof value === "boolean") return value;
  if (typeof value !== "string") return value;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}, z.boolean());

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DEPLOYMENT_MODE: z.enum(["local", "cloud"]).default("local"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1).default("postgresql://gemeo_user:gemeo_pass@localhost:5432/gemeo_digital"),
  DB_SCHEMA: z.string().min(1).default("gemeo_app"),
  DATABASE_SSL: z.enum(["disable", "require", "verify-full"]).default("disable"),
  RUN_MIGRATIONS_ON_START: booleanFromEnv.default(false),
  TRUST_PROXY: booleanFromEnv.default(false),
  JWT_SECRET: z.string().min(1).default("dev-access-secret"),
  JWT_REFRESH_SECRET: z.string().min(1).default("dev-refresh-secret"),
  JWT_EXPIRES_IN: z.string().default("8h"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
  REGISTRATION_INVITE_CODE: z.string().default(""),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  LOG_LEVEL: z.string().default("info"),
  OLLAMA_BASE_URL: z.string().url().default("http://127.0.0.1:11434"),
  OLLAMA_MODEL: z.string().default("mistral:latest"),
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
  OPENAI_API_KEY: z.string().trim().default(""),
  OPENAI_MODEL: z.string().min(1).default("gpt-5-mini-2025-08-07"),
  OPENAI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(60000),
  AI_REQUIRED: booleanFromEnv.default(false),
  ANTHROPIC_API_KEY: z.string().default(""),
  ANTHROPIC_MODEL: z.string().default("claude-3-5-sonnet-latest"),
  ALLOW_EXTERNAL_AI: booleanFromEnv.default(false),
  ENABLE_DEMO_SSO: booleanFromEnv.default(false),
  SEED_DEMO_DATA: booleanFromEnv.default(false),
  FRONTEND_DIST_PATH: z.string().default(""),
  LOG_FILE: z.string().default(""),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  API_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),
  API_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600)
}).superRefine((value, context) => {
  if (value.NODE_ENV !== "production") return;
  const insecure = new Set(["dev-access-secret", "dev-refresh-secret", "change-me", "secret"]);
  if (value.JWT_SECRET.length < 32 || insecure.has(value.JWT_SECRET)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["JWT_SECRET"], message: "JWT_SECRET deve ter ao menos 32 caracteres aleatórios em produção." });
  }
  if (value.JWT_REFRESH_SECRET.length < 32 || insecure.has(value.JWT_REFRESH_SECRET)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["JWT_REFRESH_SECRET"], message: "JWT_REFRESH_SECRET deve ter ao menos 32 caracteres aleatórios em produção." });
  }
  if (value.JWT_SECRET === value.JWT_REFRESH_SECRET) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["JWT_REFRESH_SECRET"], message: "Os segredos de acesso e renovação devem ser diferentes." });
  }
  if (value.DEPLOYMENT_MODE === "cloud" && value.REGISTRATION_INVITE_CODE.length < 16) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["REGISTRATION_INVITE_CODE"], message: "O cadastro online exige um código de convite com ao menos 16 caracteres." });
  }
  if (value.DEPLOYMENT_MODE === "cloud" && value.DATABASE_SSL === "disable") {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["DATABASE_SSL"], message: "O banco de produção deve usar TLS." });
  }
  if (value.AI_REQUIRED && (!value.ALLOW_EXTERNAL_AI || !value.OPENAI_API_KEY)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["AI_REQUIRED"], message: "A IA obrigatória exige ALLOW_EXTERNAL_AI=true e OPENAI_API_KEY configurada." });
  }
  if (value.ANTHROPIC_API_KEY && !value.ALLOW_EXTERNAL_AI) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["ALLOW_EXTERNAL_AI"], message: "Defina ALLOW_EXTERNAL_AI=true de forma explícita antes de habilitar um provedor externo." });
  }
});

export const env = schema.parse(process.env);
