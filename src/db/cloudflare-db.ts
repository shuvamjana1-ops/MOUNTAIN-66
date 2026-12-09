import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { CloudflareEnv } from '../lib/cloudflare-auth.ts';

export type MountainDatabase = NodePgDatabase<typeof schema>;

export interface ManagedDatabaseConnection {
  db: MountainDatabase;
  close: () => Promise<void>;
}

/**
 * Creates a Cloudflare-compatible PostgreSQL Drizzle connection for a single request.
 * Priority order:
 * 1. Cloudflare Hyperdrive binding (`env.HYPERDRIVE.connectionString`) — recommended on Cloudflare Pages / Workers.
 * 2. Explicit `env.SQL_HOST` / `env.SQL_USER` / `env.SQL_PASSWORD` / `env.SQL_DB_NAME` bindings.
 * 3. Shared Node.js pool from `src/db/index.ts` when running in local dev or Node server mode.
 */
export async function resolveRequestDatabase(
  env?: CloudflareEnv,
): Promise<ManagedDatabaseConnection> {
  // 1. Cloudflare Hyperdrive Binding
  if (env?.HYPERDRIVE?.connectionString) {
    const pool = new Pool({
      connectionString: env.HYPERDRIVE.connectionString,
      max: 1,
      connectionTimeoutMillis: 15000,
    });
    return {
      db: drizzle(pool, { schema }),
      close: async () => {
        await pool.end().catch(() => {});
      },
    };
  }

  // 2. Explicit Cloudflare Worker/Pages Environment Bindings (TCP PostgreSQL host)
  if (env?.SQL_HOST && env?.SQL_USER && env?.SQL_DB_NAME) {
    const port = env.SQL_PORT ? parseInt(env.SQL_PORT, 10) : 5432;
    const isUnixSocket = env.SQL_HOST.startsWith('/');
    const sslEnabled =
      !isUnixSocket &&
      env.SQL_SSL !== 'false' &&
      env.SQL_HOST !== 'localhost' &&
      env.SQL_HOST !== '127.0.0.1';

    const pool = new Pool({
      host: env.SQL_HOST,
      port: isUnixSocket ? undefined : port,
      user: env.SQL_USER,
      password: env.SQL_PASSWORD,
      database: env.SQL_DB_NAME,
      max: 1,
      connectionTimeoutMillis: 15000,
      ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
    });
    return {
      db: drizzle(pool, { schema }),
      close: async () => {
        await pool.end().catch(() => {});
      },
    };
  }

  // 3. Local Dev / Node.js Singleton Pool Fallback
  const { db } = await import('./index.ts');
  return {
    db,
    close: async () => {
      // Singleton pool remains open across requests in Node server mode
    },
  };
}
