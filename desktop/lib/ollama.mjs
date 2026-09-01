import fs from "node:fs/promises";
import { createWriteStream } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import extract from "extract-zip";
import { runProcess, spawnManaged, waitForHttp } from "./process.mjs";

export class ManagedOllama {
  constructor({ userDataPath, config, notify, log }) {
    this.runtimeDir = path.join(userDataPath, "runtime", "ollama");
    this.modelsDir = path.join(userDataPath, "ai", "models");
    this.tempDir = path.join(userDataPath, "temp");
    this.exePath = path.join(this.runtimeDir, "ollama.exe");
    this.baseUrl = config.baseUrl;
    this.model = config.model;
    this.downloadUrl = config.windowsStandaloneUrl;
    this.estimatedStorageGb = config.estimatedStorageGb;
    this.notify = notify;
    this.log = log;
    this.process = null;
    this.owned = false;
  }

  async status() {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(2500) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const names = (payload.models || []).flatMap((item) => [item.name, item.model]).filter(Boolean);
      return { runtime: true, model: names.includes(this.model), modelName: this.model, degraded: !names.includes(this.model) };
    } catch {
      return { runtime: false, model: false, modelName: this.model, degraded: true };
    }
  }

  async startIfInstalled() {
    const active = await this.status();
    if (active.runtime) return active;
    try {
      await fs.access(this.exePath);
    } catch {
      return active;
    }
    await this.startRuntime();
    return this.status();
  }

  async startRuntime() {
    if (this.process && !this.process.killed) return;
    await fs.mkdir(this.modelsDir, { recursive: true });
    this.process = spawnManaged(this.exePath, ["serve"], {
      cwd: this.runtimeDir,
      env: { ...process.env, OLLAMA_HOST: this.baseUrl.replace(/^https?:\/\//, ""), OLLAMA_MODELS: this.modelsDir }
    });
    this.owned = true;
    this.process.stdout.on("data", (chunk) => this.log("ollama", chunk.toString()));
    this.process.stderr.on("data", (chunk) => this.log("ollama", chunk.toString()));
    this.process.once("exit", () => { this.process = null; });
    await waitForHttp(`${this.baseUrl}/api/tags`, { timeoutMs: 45_000, intervalMs: 750 });
  }

  async install(progress) {
    await Promise.all([
      fs.mkdir(this.runtimeDir, { recursive: true }),
      fs.mkdir(this.modelsDir, { recursive: true }),
      fs.mkdir(this.tempDir, { recursive: true })
    ]);
    const archivePath = path.join(this.tempDir, "ollama-windows-amd64.zip");
    this.notify("ai", "Baixando o runtime local de IA...");
    const response = await fetch(this.downloadUrl, { redirect: "follow" });
    if (!response.ok || !response.body) throw new Error(`Falha ao baixar o runtime local de IA (HTTP ${response.status}).`);
    const total = Number(response.headers.get("content-length") || 0);
    let received = 0;
    const readable = Readable.fromWeb(response.body);
    readable.on("data", (chunk) => {
      received += chunk.length;
      if (total > 0) progress?.({ stage: "runtime", percent: Math.round((received / total) * 100) });
    });
    await pipeline(readable, createWriteStream(archivePath));
    this.notify("ai", "Instalando o runtime local de IA...");
    await extract(archivePath, { dir: this.runtimeDir });
    await fs.rm(archivePath, { force: true });
    await fs.access(this.exePath).catch(() => { throw new Error("O pacote de IA baixado não contém ollama.exe."); });

    await this.startRuntime();
    this.notify("ai", `Baixando o modelo ${this.model}. Esta etapa pode demorar.`);
    progress?.({ stage: "model", percent: 0 });
    await runProcess(this.exePath, ["pull", this.model], {
      cwd: this.runtimeDir,
      env: { ...process.env, OLLAMA_HOST: this.baseUrl.replace(/^https?:\/\//, ""), OLLAMA_MODELS: this.modelsDir },
      timeoutMs: 3_600_000,
      label: `Download do modelo ${this.model}`
    });
    progress?.({ stage: "model", percent: 100 });
    const finalStatus = await this.status();
    if (!finalStatus.model) throw new Error(`O modelo ${this.model} não ficou disponível após o download.`);
    return finalStatus;
  }

  async stop() {
    if (!this.owned || !this.process) return;
    this.process.kill();
    this.process = null;
    this.owned = false;
  }
}
