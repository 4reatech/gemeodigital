import { spawn } from "node:child_process";
import net from "node:net";

export function runProcess(command, args = [], options = {}) {
  const timeoutMs = options.timeoutMs ?? 120_000;
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env || process.env,
      windowsHide: true,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    const append = (current, chunk) => `${current}${chunk}`.slice(-80_000);
    child.stdout.on("data", (chunk) => { stdout = append(stdout, chunk.toString()); });
    child.stderr.on("data", (chunk) => { stderr = append(stderr, chunk.toString()); });

    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Tempo excedido ao executar ${options.label || command}.`));
    }, timeoutMs);

    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      if (code === 0) return resolve({ stdout: stdout.trim(), stderr: stderr.trim() });
      const detail = (stderr || stdout).trim().slice(-3000);
      return reject(new Error(`${options.label || command} terminou com código ${code}.${detail ? ` ${detail}` : ""}`));
    });
  });
}

export function spawnManaged(command, args = [], options = {}) {
  return spawn(command, args, {
    cwd: options.cwd,
    env: options.env || process.env,
    windowsHide: true,
    shell: false,
    stdio: ["ignore", "pipe", "pipe"]
  });
}

export function isPortAvailable(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once("error", () => resolve(false));
    server.listen({ port, host }, () => server.close(() => resolve(true)));
  });
}

export async function findAvailablePort(start, attempts = 20) {
  for (let port = start; port < start + attempts; port += 1) {
    if (await isPortAvailable(port)) return port;
  }
  throw new Error(`Nenhuma porta local disponível entre ${start} e ${start + attempts - 1}.`);
}

export async function waitForHttp(url, { timeoutMs = 60_000, intervalMs = 500 } = {}) {
  const startedAt = Date.now();
  let lastError;
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(Math.min(intervalMs * 2, 3000)) });
      if (response.ok) return response;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`Serviço local não respondeu em ${url}: ${lastError?.message || "tempo excedido"}.`);
}
