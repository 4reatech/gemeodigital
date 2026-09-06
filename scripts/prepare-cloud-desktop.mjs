import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const staging = path.join(root, ".desktop-cloud");
const packageJson = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));

await fs.rm(staging, { recursive: true, force: true });
await Promise.all([
  fs.mkdir(path.join(staging, "backend", "src", "services"), { recursive: true }),
  fs.mkdir(path.join(staging, "build"), { recursive: true })
]);
await Promise.all([
  fs.cp(path.join(root, "desktop"), path.join(staging, "desktop"), { recursive: true }),
  fs.copyFile(path.join(root, "backend", "src", "services", "openaiClient.js"), path.join(staging, "backend", "src", "services", "openaiClient.js")),
  fs.copyFile(path.join(root, "build", "icon.ico"), path.join(staging, "build", "icon.ico"))
]);
await fs.writeFile(path.join(staging, "package.json"), JSON.stringify({
  name: "onconexo-desktop-online",
  productName: "OncoNexo",
  version: packageJson.version,
  description: packageJson.description,
  author: packageJson.author,
  private: true,
  type: "module",
  main: "desktop/main.mjs"
}, null, 2));

process.stdout.write(`Área mínima preparada em ${staging}\n`);
