import { waitForHttp } from "./process.mjs";

function normalizedUrl(value) {
  const url = new URL(String(value || ""));
  if (url.protocol !== "https:") throw new Error("O endereço do ambiente online deve usar HTTPS.");
  return url.origin;
}

export class RemoteServiceManager {
  constructor({ config, notify }) {
    this.config = config;
    this.notify = notify;
    this.backendUrl = normalizedUrl(config.backend.remoteUrl);
    this.started = false;
    this.status = {
      remote: true,
      database: "pending",
      migrations: "pending",
      ai: "pending",
      backend: "stopped",
      frontend: "stopped",
      message: "Conectando ao ambiente clínico protegido"
    };
  }

  update(partial) {
    Object.assign(this.status, partial);
    this.notify("status", { ...this.status });
  }

  async start() {
    if (this.started) return this.backendUrl;
    this.update({
      database: "starting",
      migrations: "running",
      ai: "running",
      backend: "starting",
      frontend: "starting",
      message: "Conectando com segurança aos dados e análises"
    });
    await waitForHttp(`${this.backendUrl}/health`, { timeoutMs: 120_000, intervalMs: 1500 });
    this.started = true;
    this.update({
      database: "ready",
      migrations: "ready",
      ai: "ready",
      backend: "ready",
      frontend: "ready",
      message: "OncoNexo pronto para uso"
    });
    return this.backendUrl;
  }

  async stop() {
    this.started = false;
  }

  getStatus() {
    return {
      ...this.status,
      backendUrl: this.backendUrl,
      model: this.config.ai.model,
      aiRequired: true,
      aiConfigured: true,
      aiEnabled: true,
      offline: false,
      externalDataTransfer: true,
      dataLocation: "Azure PostgreSQL",
      backupManaged: true
    };
  }

  async createBackup() {
    throw new Error("Os backups desta versão são gerenciados no ambiente Azure.");
  }

  async createAutomaticBackup() {
    return null;
  }

  async restoreBackup() {
    throw new Error("A restauração do banco online exige um procedimento administrativo auditado.");
  }

  async setupAi() {
    return this.getStatus();
  }

  async verifyAiCredentials() {
    throw new Error("A chave da IA é protegida e administrada no servidor.");
  }

  async applyAiSettings() {
    throw new Error("A configuração da IA é administrada no servidor.");
  }
}
