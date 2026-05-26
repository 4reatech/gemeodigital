import dotenv from "dotenv";

dotenv.config();

const connection = process.env.DATABASE_URL || "postgresql://user:pass@localhost:5432/gemeo_digital";

export default {
  development: {
    client: "pg",
    connection,
    migrations: { directory: "./migrations" },
    seeds: { directory: "./seeds" }
  },
  test: {
    client: "pg",
    connection: process.env.TEST_DATABASE_URL || connection,
    migrations: { directory: "./migrations" },
    seeds: { directory: "./seeds" }
  },
  production: {
    client: "pg",
    connection,
    pool: { min: 2, max: 10 },
    migrations: { directory: "./migrations" },
    seeds: { directory: "./seeds" }
  }
};
