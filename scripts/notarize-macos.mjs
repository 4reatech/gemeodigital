import { notarize } from "@electron/notarize";

export default async function notarizeMacos(context) {
  if (context.electronPlatformName !== "darwin") return;
  if (process.env.ONCONEXO_SKIP_NOTARIZATION === "true") return;

  const required = ["APPLE_API_KEY", "APPLE_API_KEY_ID", "APPLE_API_ISSUER"];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(`A publicação macOS exige notarização Apple. Credenciais ausentes: ${missing.join(", ")}.`);
  }

  await notarize({
    appPath: `${context.appOutDir}/${context.packager.appInfo.productFilename}.app`,
    appleApiKey: process.env.APPLE_API_KEY,
    appleApiKeyId: process.env.APPLE_API_KEY_ID,
    appleApiIssuer: process.env.APPLE_API_ISSUER
  });
}
