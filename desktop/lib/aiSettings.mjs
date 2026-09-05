import fs from "node:fs/promises";
import path from "node:path";
import { safeStorage } from "electron";
import { validateApiKey } from "../../backend/src/services/openaiClient.js";

export async function loadAiSettings(userDataPath) {
  try {
    const encrypted = await fs.readFile(path.join(userDataPath, "secure", "openai.bin"));
    if (!safeStorage.isEncryptionAvailable()) throw new Error("Proteção de credenciais indisponível.");
    return JSON.parse(safeStorage.decryptString(encrypted));
  } catch (error) {
    if (error.code === "ENOENT") return { apiKey: "", enabled: false };
    // Uma credencial danificada não deve impedir o acesso ao prontuário local.
    return { apiKey: "", enabled: false, error: "A chave protegida não pôde ser lida. Configure a OpenAI novamente." };
  }
}

export async function saveAiSettings(userDataPath, { apiKey, enabled }) {
  if (typeof enabled !== "boolean") throw new Error("Informe se deseja habilitar o envio para a OpenAI.");
  if (!safeStorage.isEncryptionAvailable()) throw new Error("A proteção de credenciais do sistema não está disponível.");
  const previous = await loadAiSettings(userDataPath);
  const key = typeof apiKey === "string" && apiKey.trim() ? validateApiKey(apiKey) : previous.apiKey;
  if (enabled && !key) throw new Error("Insira a chave da API para habilitar a OpenAI.");
  const settings = { apiKey: key, enabled };
  const directory = path.join(userDataPath, "secure");
  const destination = path.join(directory, "openai.bin");
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(`${destination}.tmp`, safeStorage.encryptString(JSON.stringify(settings)));
  await fs.rename(`${destination}.tmp`, destination);
  return settings;
}
