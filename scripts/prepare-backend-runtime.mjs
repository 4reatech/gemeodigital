import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backendSource = path.join(root, "backend");
const stagingRoot = path.join(root, ".desktop-runtime");
const backendDestination = path.join(stagingRoot, "backend");
const excludedTopLevel = new Set(["node_modules", "tests", "coverage", ".git"]);

function runNpmCi() {
  return new Promise((resolve, reject) => {
    const executable = process.platform === "win32" ? (process.env.ComSpec || "cmd.exe") : "npm";
    const args = process.platform === "win32"
      ? ["/d", "/s", "/c", "npm.cmd ci --omit=dev --no-audit --no-fund"]
      : ["ci", "--omit=dev", "--no-audit", "--no-fund"];
    const child = spawn(executable, args, {
      cwd: backendDestination,
      windowsHide: true,
      stdio: "inherit",
      shell: false
    });
    child.once("error", reject);
    child.once("exit", (code) => code === 0
      ? resolve()
      : reject(new Error(`Preparação das dependências do backend terminou com código ${code}.`)));
  });
}

export async function prepareBackendRuntime() {
  if (!backendDestination.startsWith(`${stagingRoot}${path.sep}`)) {
    throw new Error("Destino inseguro para o backend desktop.");
  }
  await fs.rm(backendDestination, { recursive: true, force: true });
  await fs.mkdir(stagingRoot, { recursive: true });
  await fs.cp(backendSource, backendDestination, {
    recursive: true,
    filter(source) {
      const relative = path.relative(backendSource, source);
      if (!relative) return true;
      const [topLevel] = relative.split(path.sep);
      if (excludedTopLevel.has(topLevel)) return false;
      return !topLevel.startsWith(".env");
    }
  });
  await runNpmCi();
  await fs.access(path.join(backendDestination, "node_modules", "express", "package.json"));
  await fs.access(path.join(backendDestination, "node_modules", "knex", "package.json"));
  process.stdout.write("Backend de produção preparado para o aplicativo desktop.\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await prepareBackendRuntime();
}
