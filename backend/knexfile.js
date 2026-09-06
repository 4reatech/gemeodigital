import dotenv from "dotenv";

dotenv.config();

const connectionString = process.env.DATABASE_URL || "postgresql://gemeo_user:gemeo_pass@localhost:5432/gemeo_digital";
const searchPath = [process.env.DB_SCHEMA || "gemeo_app"];

function databaseConnection() {
  const sslMode = process.env.DATABASE_SSL || "disable";
  if (sslMode === "disable") return connectionString;
  return {
    connectionString,
    ssl: { rejectUnauthorized: sslMode === "verify-full" }
  };
}

const connection = databaseConnection();

export default {
  development: {
    client: "pg",
    connection,
    searchPath,
    migrations: { directory: "./migrations" },
    seeds: { directory: "./seeds" }
  },
  test: {
    client: "pg",
    connection: process.env.TEST_DATABASE_URL || connection,
    searchPath,
    migrations: { directory: "./migrations" },
    seeds: { directory: "./seeds" }
  },
  production: {
    client: "pg",
    connection,
    searchPath,
    pool: { min: 2, max: 10 },
    migrations: { directory: "./migrations" },
    seeds: { directory: "./seeds" }
  }
};
