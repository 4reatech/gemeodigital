const PGCRYPTO_SETUP_SQL = 'CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA public';

const PGCRYPTO_SCHEMA_SQL = `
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
`;

const UUID_PROBE_SQL = "SELECT gen_random_uuid()";

export async function ensureUuidGenerator(database) {
  try {
    await database.raw(PGCRYPTO_SETUP_SQL);
    await database.raw(PGCRYPTO_SCHEMA_SQL);
    await database.raw(UUID_PROBE_SQL);
    return { mode: "pgcrypto" };
  } catch (extensionError) {
    try {
      await database.raw(UUID_PROBE_SQL);
      return {
        mode: "built-in",
        extensionErrorCode: extensionError?.code || null
      };
    } catch {
      throw extensionError;
    }
  }
}
