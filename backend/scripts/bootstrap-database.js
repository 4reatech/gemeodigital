import db from "../src/config/db.js";
import { bootstrapDatabase } from "../src/config/bootstrapDatabase.js";

try {
  const result = await bootstrapDatabase();
  process.stdout.write(JSON.stringify({ ok: true, ...result }) + "\n");
} catch (error) {
  process.stderr.write(`Falha ao preparar o banco: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.destroy().catch(() => {});
}
