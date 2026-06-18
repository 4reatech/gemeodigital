import { app } from "./app.js";
import { env } from "./src/config/env.js";
import { logger } from "./src/config/logger.js";
import { startSimulationJob } from "./src/jobs/simulationJob.js";

const listenHost = process.env.HOST || "127.0.0.1";
const server = app.listen(env.PORT, listenHost, () => {
  logger.info(`Onconexo API running on ${listenHost}:${env.PORT}`);
});

startSimulationJob();

const shutdown = () => {
  server.close(() => process.exit(0));
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

