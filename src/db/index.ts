import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _postgresDrizzleDb: NodePgDatabase<typeof schema> | undefined;
}

export const createPool = () => {
  if (!globalThis._postgresPool) {
    globalThis._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    globalThis._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return globalThis._postgresPool;
};

export const getDefaultDb = (): NodePgDatabase<typeof schema> => {
  if (!globalThis._postgresDrizzleDb) {
    const pool = createPool();
    globalThis._postgresDrizzleDb = drizzle(pool, { schema });
  }
  return globalThis._postgresDrizzleDb;
};

// Lazy Proxy so importing src/db/index.ts never performs I/O or Pool creation in Cloudflare Workers global scope
export const db: NodePgDatabase<typeof schema> = new Proxy(
  {} as NodePgDatabase<typeof schema>,
  {
    get(_target, prop, receiver) {
      const instance = getDefaultDb();
      const value = Reflect.get(instance, prop, receiver);
      return typeof value === 'function' ? value.bind(instance) : value;
    },
  },
);
