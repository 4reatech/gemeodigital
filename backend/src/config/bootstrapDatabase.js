import db from "./db.js";
import { env } from "./env.js";
import { ensureUuidGenerator } from "./uuidGenerator.js";

export async function bootstrapDatabase() {
  const uuidGenerator = await ensureUuidGenerator(db);
  await db.raw("CREATE SCHEMA IF NOT EXISTS ??", [env.DB_SCHEMA]);
  const migration = await db.migrate.latest();
  await db.seed.run();
  return {
    schema: env.DB_SCHEMA,
    uuidGenerator,
    migrationBatch: migration[0],
    migrations: migration[1]
  };
}
