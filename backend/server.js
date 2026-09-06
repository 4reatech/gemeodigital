import { app } from "./app.js";
import { env } from "./src/config/env.js";
import { logger } from "./src/config/logger.js";
import db from "./src/config/db.js";
import { bootstrapDatabase } from "./src/config/bootstrapDatabase.js";
import { startSimulationJob } from "./src/jobs/simulationJob.js";

const listenHost = process.env.HOST || "127.0.0.1";
let server;
let simulationJob;

let shuttingDown = false;
const shutdown = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  simulationJob?.stop();
  const forceExit = setTimeout(() => process.exit(1), 10_000);
  forceExit.unref();
  const finish = async () => {
    await db.destroy().catch((error) => logger.warn("database pool shutdown failed", { message: error.message }));
    clearTimeout(forceExit);
    process.exit(0);
  };
  if (server) server.close(finish);
  else await finish();
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

async function start() {
  if (env.RUN_MIGRATIONS_ON_START) {
    const migration = await bootstrapDatabase();
    logger.info("Database bootstrap completed", {
      schema: migration.schema,
      uuidGenerator: migration.uuidGenerator.mode,
      migrationBatch: migration.migrationBatch,
      migrationCount: migration.migrations.length
    });
  }

  server = app.listen(env.PORT, listenHost, () => {
    logger.info(`Onconexo API running on ${listenHost}:${env.PORT}`);
  });
  simulationJob = startSimulationJob();
}

start().catch(async (error) => {
  logger.error("Backend startup failed", { message: error.message, stack: error.stack });
  await db.destroy().catch(() => {});
  process.exit(1);
});

