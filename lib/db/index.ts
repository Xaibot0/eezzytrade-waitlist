import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

// POSTGRES_URL is Neon's PgBouncer pooled endpoint — handles high concurrency
// DATABASE_URL_UNPOOLED / DATABASE_URL is the direct connection used by Better Auth
// (Better Auth needs a persistent connection for session management)
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  max: 5, // keep direct-connection pool small
})

export const pooledPool = new Pool({
  connectionString: process.env.POSTGRES_URL ?? process.env.DATABASE_URL,
  max: 20, // pooled endpoint supports many more concurrent queries
})

// App-level db uses the pooled connection for all reads/writes
export const db = drizzle(pooledPool, { schema })
