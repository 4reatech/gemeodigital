import { app } from "./app.js";
import { env } from "./src/config/env.js";
import { logger } from "./src/config/logger.js";
import db from "./src/config/db.js";
import { startSimulationJob } from "./src/jobs/simulationJob.js";

const listenHost = process.env.HOST || "127.0.0.1";
const server = app.listen(env.PORT, listenHost, () => {
  logger.info(`Onconexo API running on ${listenHost}:${env.PORT}`);
});

const simulationJob = startSimulationJob();

let shuttingDown = false;
const shutdown = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  simulationJob.stop();
  const forceExit = setTimeout(() => process.exit(1), 10_000);
  forceExit.unref();
  server.close(async () => {
    await db.destroy().catch((error) => logger.warn("database pool shutdown failed", { message: error.message }));
    clearTimeout(forceExit);
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

