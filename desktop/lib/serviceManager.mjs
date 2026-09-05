import fs from "node:fs/promises";
import path from "node:path";
import { PortablePostgres } from "./postgres.mjs";
import { checkOpenAI } from "../../backend/src/services/openaiClient.js";
import { findAvailablePort, runProcess, spawnManaged, waitForHttp } from "./process.mjs";

function redact(text) {
  return String(text)
    .replace(/postgresql:\/\/[^\s@]+@/gi, "postgresql://[credenciais]@")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [token]")
    .replace(/sk-[A-Za-z0-9_-]+/g, "[chave protegida]")
    .replace(/"(password|password_hash|token|refreshToken)"\s*:\s*"[^"]+"/gi, '"$1":"[protegido]"');
}

export class LocalServiceManager {
  constructor({ paths, config, secrets, notify, aiSettings = {}, allowAiBypass = false }) {
    this.paths = paths;
    this.config = config;
    this.secrets = secrets;
    this.notify = notify;
    this.allowAiBypass = allowAiBypass;
    this.aiSettings = aiSettings;
    this.backend = null;
    this.backendPort = null;
    this.backendUrl = null;
    this.started = false;
    this.status = {
      database: "stopped",
      migrations: "pending",
      ai: "pending",
      backend: "stopped",
      frontend: "stopped",
      message: "Preparando ambiente local"
    };
    this.postgres = new PortablePostgres({
      postgresHome: paths.postgresHome,
      userDataPath: paths.userData,
      secrets,
      notify
    });
  }

  async appendLog(source, value) {
    const line = `${new Date().toISOString()} [${source}] ${redact(value).trim()}\n`;
    if (!line.trim()) return;
    await fs.mkdir(path.join(this.paths.userData, "logs"), { recursive: true });
    await fs.appendFile(path.join(this.paths.userData, "logs", "desktop.log"), line).catch(() => {});
  }

  update(partial) {
    Object.assign(this.status, partial);
    this.notify("status", { ...this.status });
  }

  runtimeEnv() {
    return {
      ...process.env,
      NODE_ENV: "production",
      HOST: "127.0.0.1",
      PORT: String(this.backendPort),
      DATABASE_URL: this.postgres.connectionUrl,
      DB_SCHEMA: this.config.database.schema,
      JWT_SECRET: this.secrets.jwtAccessSecret,
      JWT_REFRESH_SECRET: this.secrets.jwtRefreshSecret,
      JWT_EXPIRES_IN: "8h",
      JWT_REFRESH_EXPIRES_IN: "7d",
      CORS_ORIGIN: this.backendUrl,
      FRONTEND_DIST_PATH: this.paths.frontendDir,
      LOG_FILE: path.join(this.paths.userData, "logs", "backend.log"),
      LOG_LEVEL: "info",
      OPENAI_API_KEY: this.allowAiBypass ? "" : this.aiSettings.apiKey || "",
      OPENAI_MODEL: this.config.ai.model,
      OPENAI_TIMEOUT_MS: String(this.config.ai.timeoutMs),
      AI_REQUIRED: "false",
      ALLOW_EXTERNAL_AI: String(!this.allowAiBypass && this.aiSettings.enabled === true),
      ANTHROPIC_API_KEY: "",
      ENABLE_DEMO_SSO: "false",
      SEED_DEMO_DATA: "false",
      AUTH_RATE_LIMIT_WINDOW_MS: "900000",
      AUTH_RATE_LIMIT_MAX: "30",
      API_RATE_LIMIT_WINDOW_MS: "60000",
      API_RATE_LIMIT_MAX: "600"
    };
  }

  nodeEnv() {
    return { ...this.runtimeEnv(), ELECTRON_RUN_AS_NODE: "1" };
  }

  async bootstrapDatabase() {
    this.update({ migrations: "running", message: "Atualizando a estrutura do banco local" });
    const script = path.join(this.paths.backendDir, "scripts", "bootstrap-database.js");
    const result = await runProcess(process.execPath, [script], {
      cwd: this.paths.backendDir,
      env: this.nodeEnv(),
      timeoutMs: 300_000,
      label: "Migrations do banco local"
    });
    await this.appendLog("database", result.stdout || "Migrations concluídas");
    this.update({ migrations: "ready" });
  }

  async startBackend() {
    const server = path.join(this.paths.backendDir, "server.js");
    this.backend = spawnManaged(process.execPath, [server], {
      cwd: this.paths.backendDir,
      env: this.nodeEnv()
    });
    this.backend.stdout.on("data", (chunk) => this.appendLog("backend", chunk.toString()));
    this.backend.stderr.on("data", (chunk) => this.appendLog("backend", chunk.toString()));
    this.backend.once("exit", (code) => {
      this.backend = null;
      if (this.started && code !== 0) this.update({ backend: "error", frontend: "error", message: "O serviço local foi encerrado inesperadamente" });
    });
    await waitForHttp(`${this.backendUrl}/health`, { timeoutMs: 90_000, intervalMs: 750 });
    this.update({ backend: "ready", frontend: "ready", message: "OncoNexo pronto para uso" });
  }

  async stopBackend() {
    if (!this.backend) return;
    const child = this.backend;
    this.backend = null;
    child.kill();
    await new Promise((resolve) => {
      const timeout = setTimeout(resolve, 5000);
      child.once("exit", () => { clearTimeout(timeout); resolve(); });
    });
    this.update({ backend: "stopped", frontend: "stopped" });
  }

  async start() {
    if (this.started && this.backendUrl) return this.backendUrl;
    await fs.mkdir(path.join(this.paths.userData, "logs"), { recursive: true });
    try {
      this.update({ database: "starting", message: "Iniciando o banco local" });
      await this.postgres.start();
      this.update({ database: "ready" });

      this.backendPort = await findAvailablePort(this.config.backend.preferredPort, 30);
      this.backendUrl = `http://127.0.0.1:${this.backendPort}`;
      await this.bootstrapDatabase();

      this.update({ ai: "degraded", aiMessage: this.aiSettings.error || "Configure ou teste a OpenAI em Configurações." });
      await this.startBackend();
      this.started = true;

      this.postgres.createAutomaticBackup()
        .then((file) => this.appendLog("backup", `Backup automático verificado: ${path.basename(file)}`))
        .catch((error) => this.appendLog("backup", `Falha no backup automático: ${error.message}`));
      return this.backendUrl;
    } catch (error) {
      await this.appendLog("startup", error.stack || error.message);
      await this.stop();
      throw error;
    }
  }

  async stop() {
    this.started = false;
    await this.stopBackend().catch(() => {});
    await this.postgres.stop().catch(() => {});
    this.update({ database: "stopped", backend: "stopped", frontend: "stopped", message: "Serviços locais encerrados" });
  }

  getStatus() {
    return {
      ...this.status,
      backendUrl: this.backendUrl,
      model: this.config.ai.model,
      aiRequired: false,
      aiConfigured: Boolean(this.aiSettings.apiKey),
      aiEnabled: this.aiSettings.enabled === true,
      dataPath: this.paths.userData,
      backupPath: this.postgres.backupsDir,
      offline: !this.aiSettings.enabled,
      externalDataTransfer: this.aiSettings.enabled === true
    };
  }

  async createBackup(destination) {
    return this.postgres.createBackup(destination);
  }

  async createAutomaticBackup() {
    return this.postgres.createAutomaticBackup();
  }

  async restoreBackup(source) {
    await this.stopBackend();
    try {
      await this.postgres.restoreBackup(source);
      await this.bootstrapDatabase();
    } finally {
      await this.startBackend();
    }
    return true;
  }

  async setupAi() {
    if (!this.aiSettings.enabled || !this.aiSettings.apiKey) throw new Error("Configure a chave e habilite o envio para a OpenAI.");
    try {
      await checkOpenAI({ apiKey: this.aiSettings.apiKey, model: this.config.ai.model });
      this.update({ ai: "ready", aiMessage: "Chave e modelo verificados. O saldo é verificado a cada geração." });
    } catch (error) {
      this.update({ ai: "degraded", aiMessage: error.message });
      throw error;
    }
    return this.getStatus();
  }

  async verifyAiCredentials(apiKey) {
    const key = typeof apiKey === "string" && apiKey.trim() ? apiKey.trim() : this.aiSettings.apiKey;
    return checkOpenAI({ apiKey: key, model: this.config.ai.model });
  }

  async applyAiSettings(settings) {
    await this.stopBackend();
    this.aiSettings = settings;
    this.update({ ai: "degraded", aiMessage: "Configuração salva. Teste a conexão com a OpenAI." });
    await this.startBackend();
    return this.getStatus();
  }
}
