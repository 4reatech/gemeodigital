import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const schema = process.env.DB_SCHEMA || "gemeo_app";
const connectionString = process.env.DATABASE_URL || "postgresql://gemeo_user:gemeo_pass@localhost:5432/gemeo_digital";

function quoteIdentifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

const client = new pg.Client({ connectionString });

try {
  await client.connect();
  await client.query(`CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(schema)}`);
} finally {
  await client.end().catch(() => {});
}
