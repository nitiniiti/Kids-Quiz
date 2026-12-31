import pg from "pg";

const globalForPg = globalThis as unknown as { pgPool?: pg.Pool };

function createPool(): pg.Pool {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    // Serverless hosts start many copies of the app, so each one keeps only a few connections.
    max: Number(process.env.DB_POOL_MAX ?? (process.env.VERCEL ? 3 : 10)),
    idleTimeoutMillis: 10_000,
    // A sleeping Neon database needs a moment to wake up.
    connectionTimeoutMillis: 15_000,
  });
  // Managed databases close idle connections. Without this handler, that would crash the process.
  pool.on("error", (err) => console.error("Idle database connection error:", err.message));
  return pool;
}

export const pool: pg.Pool = globalForPg.pgPool ?? createPool();

if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params?: unknown[]) {
  const res = await pool.query<T>(text, params);
  return res.rows;
}
