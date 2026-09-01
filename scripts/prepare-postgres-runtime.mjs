import crypto from "node:crypto";
import fs from "node:fs/promises";
import { createWriteStream } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runtimeRoot = path.join(root, "vendor-runtime");
const postgresRoot = path.join(runtimeRoot, "pgsql");
const archivePath = path.join(root, "tmp", "postgresql-16.15-windows-x64.zip");
const url = "https://get.enterprisedb.com/postgresql/postgresql-16.15-1-windows-x64-binaries.zip";
const expectedSha256 = "25e6fcdfb8caec38691bf461125e7564508760666f7b8e5dc6a5f0818f58f81e";
const requiredFiles = ["postgres.exe", "initdb.exe", "pg_ctl.exe", "createdb.exe", "psql.exe", "pg_dump.exe", "pg_restore.exe"];

if (!postgresRoot.startsWith(`${runtimeRoot}${path.sep}`)) {
  throw new Error("Destino inseguro para o runtime PostgreSQL.");
}

async function sha256(filePath) {
  const hash = crypto.createHash("sha256");
  const file = await fs.open(filePath, "r");
  try {
    for await (const chunk of file.createReadStream()) hash.update(chunk);
  } finally {
    await file.close();
  }
  return hash.digest("hex");
}

async function runtimeReady() {
  try {
    await Promise.all(requiredFiles.map((name) => fs.access(path.join(postgresRoot, "bin", name))));
    return true;
  } catch {
    return false;
  }
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, windowsHide: true, shell: false, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolve() : reject(new Error(`${command} terminou com código ${code}.`)));
  });
}

export async function preparePostgresRuntime() {
  if (await runtimeReady()) {
    process.stdout.write("Runtime PostgreSQL 16.15 completo já está preparado.\n");
    return;
  }

  await fs.mkdir(path.dirname(archivePath), { recursive: true });
  let validArchive = false;
  try {
    validArchive = (await sha256(archivePath)) === expectedSha256;
  } catch {
    validArchive = false;
  }

  if (!validArchive) {
    process.stdout.write("Baixando PostgreSQL 16.15 oficial para o instalador...\n");
    const response = await fetch(url, { redirect: "follow" });
    if (!response.ok || !response.body) throw new Error(`Falha no download do PostgreSQL (HTTP ${response.status}).`);
    await pipeline(Readable.fromWeb(response.body), createWriteStream(archivePath));
    const downloadedHash = await sha256(archivePath);
    if (downloadedHash !== expectedSha256) {
      await fs.rm(archivePath, { force: true });
      throw new Error(`SHA-256 inesperado para PostgreSQL: ${downloadedHash}.`);
    }
  }

  await fs.rm(postgresRoot, { recursive: true, force: true });
  await fs.mkdir(runtimeRoot, { recursive: true });
  await run("tar.exe", [
    "-xf", archivePath,
    "-C", runtimeRoot,
    "pgsql/bin", "pgsql/lib", "pgsql/share", "pgsql/server_license.txt", "pgsql/commandlinetools_3rd_party_licenses.txt"
  ]);

  if (!await runtimeReady()) throw new Error("O runtime PostgreSQL extraído está incompleto.");
  process.stdout.write("Runtime PostgreSQL 16.15 preparado e verificado.\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await preparePostgresRuntime();
}
