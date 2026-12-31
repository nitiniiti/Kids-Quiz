// Creates the "wonderlearn" database if it does not exist.
// Usage: node scripts/create-db.mjs  (reads ADMIN_DATABASE_URL, default postgres://postgres:postgres@localhost:5432/postgres)
import pg from "pg";

const adminUrl = process.env.ADMIN_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/postgres";
const client = new pg.Client({ connectionString: adminUrl });
await client.connect();
const exists = await client.query("SELECT 1 FROM pg_database WHERE datname = 'wonderlearn'");
if (exists.rowCount === 0) {
  await client.query("CREATE DATABASE wonderlearn");
  console.log("Created database wonderlearn");
} else {
  console.log("Database wonderlearn already exists");
}
await client.end();
