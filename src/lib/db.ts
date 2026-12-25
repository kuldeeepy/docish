import { mkdir } from "node:fs/promises";
import path from "node:path";
import { parseContent } from "./content";
import { SAMPLE_DOCUMENTS } from "./sample-documents";
import { SCHEMA_SQL, SEED_USERS_SQL } from "./schema";

/** The only database operation the app needs, so two drivers can provide it. */
export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

type SetupClient = {
  /** Runs several statements at once. */
  exec(sql: string): Promise<unknown>;
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
};

/**
 * Creates tables and demo users. Call inside a transaction: sample documents are
 * added only alongside the users, so a half-finished setup must roll back.
 */
export async function setUpDatabase(client: SetupClient, { samples = false } = {}) {
  await client.exec(SCHEMA_SQL);
  const newUsers = await client.query(SEED_USERS_SQL);
  // Existing users means an existing database: never add (or restore) documents.
  if (!samples || newUsers.rows.length === 0) return;

  for (const { title, ownerId, sharedWith, content } of SAMPLE_DOCUMENTS) {
    const { rows } = await client.query(
      "INSERT INTO documents (owner_id, title, content) VALUES ($1, $2, $3::jsonb) RETURNING id",
      [ownerId, title, JSON.stringify(parseContent(content))],
    );
    await client.query(
      "INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, $3)",
      [(rows[0] as { id: string }).id, sharedWith.userId, sharedWith.role],
    );
  }
}

async function createPgDb(connectionString: string): Promise<Db> {
  const { Pool } = await import("pg");
  // Small, because every serverless instance holds its own pool.
  const pool = new Pool({ connectionString, max: 5 });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on("error", (error) => console.error("Idle database connection failed:", error));

  // Several serverless instances can start at once, and concurrent
  // CREATE TABLE IF NOT EXISTS can still fail. The lock makes them take turns.
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('docish:setup'))");
    await setUpDatabase(
      { exec: (sql) => client.query(sql), query: (sql, params) => client.query(sql, params) },
      { samples: true },
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    client.release();
    await pool.end();
    throw error;
  }
  client.release();

  return {
    async query<T>(sql: string, params: unknown[] = []) {
      return (await pool.query(sql, params)).rows as T[];
    },
  };
}

/** Embedded Postgres. Without a `dataDir` it lives in memory (used by tests). */
export async function createPgliteDb(dataDir?: string, options?: { samples?: boolean }): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dataDir) await mkdir(dataDir, { recursive: true });
  const pglite = await PGlite.create(dataDir);
  await pglite.transaction((tx) => setUpDatabase(tx, options));

  return {
    async query<T>(sql: string, params: unknown[] = []) {
      return (await pglite.query<T>(sql, params)).rows;
    },
  };
}

function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return createPgDb(url);
  if (process.env.VERCEL) {
    // Vercel's filesystem is wiped between invocations, so data would vanish.
    return Promise.reject(new Error("DATABASE_URL must be set when running on Vercel."));
  }
  return createPgliteDb(path.join(process.cwd(), ".data", "pglite"), { samples: true });
}

// Kept on globalThis so dev hot reloads reuse the connection; PGlite allows
// only one instance per data folder.
const globalForDb = globalThis as unknown as { docishDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  globalForDb.docishDb ??= connect().catch((error) => {
    globalForDb.docishDb = undefined; // let the next request retry
    throw error;
  });
  return globalForDb.docishDb;
}
