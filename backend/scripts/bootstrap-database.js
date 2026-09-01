import db from "../src/config/db.js";

try {
  const schema = process.env.DB_SCHEMA || "gemeo_app";
  await db.raw('CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA public');
  await db.raw(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM pg_extension extension
        JOIN pg_namespace namespace ON namespace.oid = extension.extnamespace
        WHERE extension.extname = 'pgcrypto' AND namespace.nspname <> 'public'
      ) THEN
        ALTER EXTENSION pgcrypto SET SCHEMA public;
      END IF;
    END $$
  `);
  await db.raw(`CREATE SCHEMA IF NOT EXISTS ??`, [schema]);
  const migration = await db.migrate.latest();
  await db.seed.run();
  process.stdout.write(JSON.stringify({ ok: true, schema, migrationBatch: migration[0], migrations: migration[1] }) + "\n");
} catch (error) {
  process.stderr.write(`Falha ao preparar o banco local: ${error.message}\n`);
  process.exitCode = 1;
} finally {
  await db.destroy().catch(() => {});
}
