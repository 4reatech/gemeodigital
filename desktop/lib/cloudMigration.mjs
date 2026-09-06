import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

function run(executable, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      env,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
    child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`A ferramenta PostgreSQL encerrou com código ${code}: ${stderr.trim()}`));
    });
  });
}

function parseCounts(text) {
  return Object.fromEntries(text.trim().split(/\r?\n/).filter(Boolean).map((line) => {
    const [table, count] = line.split("|");
    return [table, Number(count)];
  }));
}

export async function exportCloudMigration({ projectRoot, userDataPath, outputPath, safeStorage, trustLocal = false }) {
  let databasePassword = "";
  if (!trustLocal) {
    if (!safeStorage.isEncryptionAvailable()) throw new Error("A proteção de credenciais do Windows não está disponível.");
    const encrypted = await fs.readFile(path.join(userDataPath, "secure", "runtime-secrets.bin"));
    const secrets = JSON.parse(safeStorage.decryptString(encrypted));
    databasePassword = secrets.databasePassword;
  }
  const postgresHome = path.join(projectRoot, "vendor-runtime", "pgsql");
  const dataDir = path.join(userDataPath, "data", "postgres");
  const pidLines = (await fs.readFile(path.join(dataDir, "postmaster.pid"), "utf8")).split(/\r?\n/);
  const port = Number(pidLines[3]);
  if (!Number.isInteger(port) || port <= 0) throw new Error("A instância local do banco não está ativa.");

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  try {
    await fs.access(outputPath);
    throw new Error(`O arquivo de migração já existe: ${outputPath}`);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

  const env = { ...process.env, PGPASSWORD: databasePassword, PGCLIENTENCODING: "UTF8" };
  const common = ["-h", "127.0.0.1", "-p", String(port), "-U", "onconexo_app", "-d", "onconexo_local"];
  const countSql = [
    "SELECT 'users', count(*) FROM gemeo_app.users",
    "UNION ALL SELECT 'patients', count(*) FROM gemeo_app.patients",
    "UNION ALL SELECT 'patient_documents', count(*) FROM gemeo_app.patient_documents",
    "UNION ALL SELECT 'simulation_trajectories', count(*) FROM gemeo_app.simulation_trajectories",
    "UNION ALL SELECT 'clinical_reports', count(*) FROM gemeo_app.clinical_reports"
  ].join(" ");
  const before = await run(path.join(postgresHome, "bin", "psql.exe"), [...common, "-At", "-F", "|", "-c", countSql], env);
  await run(path.join(postgresHome, "bin", "pg_dump.exe"), [
    ...common,
    "--format=custom",
    "--compress=9",
    "--no-owner",
    "--no-privileges",
    "--schema=gemeo_app",
    "--file", outputPath
  ], env);

  const content = await fs.readFile(outputPath);
  const manifest = {
    createdAt: new Date().toISOString(),
    source: "OncoNexo desktop local",
    target: "Azure PostgreSQL da assinatura do Lucas",
    schema: "gemeo_app",
    bytes: content.length,
    sha256: crypto.createHash("sha256").update(content).digest("hex"),
    counts: parseCounts(before.stdout)
  };
  const manifestPath = `${outputPath}.manifest.json`;
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  return { outputPath, manifestPath, ...manifest };
}
