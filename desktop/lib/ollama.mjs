import fs from "node:fs/promises";
import { createWriteStream } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import extract from "extract-zip";
import { runProcess, spawnManaged, waitForHttp } from "./process.mjs";

export class ManagedOllama {
  constructor({ userDataPath, config, notify, log }) {
    this.userDataPath = userDataPath;
    this.runtimeDir = path.join(userDataPath, "runtime", "ollama");
    // Reaproveita o diretório padrão do Ollama quando ele já foi instalado pelo usuário.
    // Assim, o aplicativo não baixa um modelo de vários GB pela segunda vez.
    this.modelsDir = process.env.OLLAMA_MODELS || path.join(os.homedir(), ".ollama", "models");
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
      const modelAvailable = names.some((name) => String(name).toLowerCase() === this.model.toLowerCase());
      return { runtime: true, model: modelAvailable, modelName: this.model, models: names, degraded: !modelAvailable };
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
    return this.ensureReady(progress);
  }

  async ensureReady(progress) {
    progress?.({ stage: "checking", percent: null, detail: "Verificando a IA local instalada" });
    const active = await this.startIfInstalled();
    if (active.model) {
      progress?.({ stage: "ready", percent: 100, detail: `Modelo ${this.model} já está disponível` });
      return active;
    }

    await this.ensureStorageCapacity();
    if (active.runtime) {
      await this.pullModelThroughApi(progress);
    } else {
      await this.installRuntime(progress);
      await this.startRuntime();
      await this.pullModelThroughApi(progress);
    }

    const finalStatus = await this.status();
    if (!finalStatus.model) throw new Error(`O modelo ${this.model} não ficou disponível após a configuração.`);
    return finalStatus;
  }

  async ensureStorageCapacity() {
    try {
      await fs.mkdir(this.modelsDir, { recursive: true });
      const stats = await fs.statfs(this.modelsDir);
      const availableBytes = Number(stats.bavail) * Number(stats.bsize);
      const requiredBytes = this.estimatedStorageGb * 1024 ** 3;
      if (availableBytes < requiredBytes) {
        throw new Error(`Espaço insuficiente para a IA local. Libere ao menos ${this.estimatedStorageGb} GB e tente novamente.`);
      }
    } catch (error) {
      if (error.message?.includes("Espaço insuficiente")) throw error;
      await this.log("ollama", `Não foi possível verificar espaço livre: ${error.message}`);
    }
  }

  async installRuntime(progress) {
    await Promise.all([
      fs.mkdir(this.runtimeDir, { recursive: true }),
      fs.mkdir(this.modelsDir, { recursive: true }),
      fs.mkdir(this.tempDir, { recursive: true })
    ]);
    const archivePath = path.join(this.tempDir, "ollama-windows-amd64.zip");
    this.notify("ai", "Baixando o runtime local de IA...");
    const response = await fetch(this.downloadUrl, { redirect: "follow", signal: AbortSignal.timeout(900_000) });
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

  }

  async pullModelWithRuntime(progress) {
    this.notify("ai", `Baixando o modelo ${this.model}. Esta etapa pode demorar.`);
    progress?.({ stage: "model", percent: 0 });
    await runProcess(this.exePath, ["pull", this.model], {
      cwd: this.runtimeDir,
      env: { ...process.env, OLLAMA_HOST: this.baseUrl.replace(/^https?:\/\//, ""), OLLAMA_MODELS: this.modelsDir },
      timeoutMs: 3_600_000,
      label: `Download do modelo ${this.model}`
    });
    progress?.({ stage: "model", percent: 100 });
  }

  async pullModelThroughApi(progress) {
    this.notify("ai", `Baixando o modelo ${this.model}. Esta etapa pode demorar.`);
    progress?.({ stage: "model", percent: null, detail: `Iniciando download de ${this.model}` });
    const response = await fetch(`${this.baseUrl}/api/pull`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: this.model, stream: true }),
      signal: AbortSignal.timeout(3_600_000)
    });
    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Não foi possível baixar o modelo ${this.model} (HTTP ${response.status}). ${detail.slice(0, 240)}`.trim());
    }

    const decoder = new TextDecoder();
    let buffer = "";
    let finished = false;
    const consumeUpdate = (line) => {
      if (!line) return;
      const update = JSON.parse(line);
      if (update.error) throw new Error(`Não foi possível baixar o modelo ${this.model}: ${update.error}`);
      const total = Number(update.total);
      const completed = Number(update.completed);
      const percent = Number.isFinite(total) && total > 0 && Number.isFinite(completed)
        ? Math.min(100, Math.round((completed / total) * 100))
        : null;
      progress?.({ stage: "model", percent, detail: update.status || `Baixando ${this.model}` });
      if (update.status === "success") finished = true;
    };
    for await (const chunk of Readable.fromWeb(response.body)) {
      buffer += decoder.decode(chunk, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
        consumeUpdate(line);
      }
    }
    consumeUpdate(buffer.trim());
    if (!finished) throw new Error(`O download do modelo ${this.model} terminou sem confirmação do Ollama.`);
    progress?.({ stage: "model", percent: 100, detail: `Modelo ${this.model} pronto` });
  }

  async stop() {
    if (!this.owned || !this.process) return;
    this.process.kill();
    this.process = null;
    this.owned = false;
  }
}
