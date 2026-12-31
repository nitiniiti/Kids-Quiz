import pg from "pg";

const globalForPg = globalThis as unknown as { pgPool?: pg.Pool };

export const pool: pg.Pool =
  globalForPg.pgPool ??
  new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
  });

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params?: unknown[]) {
  const res = await pool.query<T>(text, params);
  return res.rows;
}
