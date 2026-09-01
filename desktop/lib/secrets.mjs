import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { safeStorage } from "electron";

function randomSecret(bytes = 48) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export async function loadOrCreateSecrets(userDataPath) {
  const secretsDir = path.join(userDataPath, "secure");
  const secretsPath = path.join(secretsDir, "runtime-secrets.bin");
  await fs.mkdir(secretsDir, { recursive: true });

  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("A proteção de credenciais do Windows não está disponível para este usuário.");
  }

  try {
    const encrypted = await fs.readFile(secretsPath);
    return JSON.parse(safeStorage.decryptString(encrypted));
  } catch (error) {
    if (error?.code !== "ENOENT") throw new Error("As credenciais locais estão corrompidas ou pertencem a outro usuário do Windows.");
  }

  const secrets = {
    databasePassword: randomSecret(36),
    jwtAccessSecret: randomSecret(48),
    jwtRefreshSecret: randomSecret(48),
    backupKey: crypto.randomBytes(32).toString("base64")
  };
  await fs.writeFile(secretsPath, safeStorage.encryptString(JSON.stringify(secrets)));
  return secrets;
}

export function encryptBackup(buffer, backupKey) {
  const key = Buffer.from(backupKey, "base64");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([Buffer.from("ONCOBACKUP1"), iv, tag, encrypted]);
}

export function decryptBackup(buffer, backupKey) {
  const header = buffer.subarray(0, 11).toString("ascii");
  if (header !== "ONCOBACKUP1") throw new Error("Arquivo de backup inválido ou não criptografado pelo OncoNexo.");
  const key = Buffer.from(backupKey, "base64");
  const iv = buffer.subarray(11, 23);
  const tag = buffer.subarray(23, 39);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(buffer.subarray(39)), decipher.final()]);
}
