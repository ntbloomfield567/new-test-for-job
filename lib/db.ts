import { Pool, PoolClient } from "pg";

declare global {
  var __assessmentPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }
  if (!global.__assessmentPool) {
    let connectionString = process.env.DATABASE_URL;
    try {
      const databaseUrl = new URL(connectionString);
      if (databaseUrl.hostname.endsWith(".neon.tech")) {
        databaseUrl.searchParams.set("sslmode", "verify-full");
        connectionString = databaseUrl.toString();
      }
    } catch {
      throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL");
    }
    global.__assessmentPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  }
  return global.__assessmentPool;
}

export async function withTransaction<T>(
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
