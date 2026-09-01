import winston from "winston";
import { env } from "./env.js";

const transports = [new winston.transports.Console()];
if (env.LOG_FILE) {
  transports.push(new winston.transports.File({ filename: env.LOG_FILE, maxsize: 5_000_000, maxFiles: 5 }));
}

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: "onconexo-backend" },
  transports
});

export default logger;
