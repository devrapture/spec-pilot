import { Logger, type Provider } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { databaseConfig } from '../config/database.config'
import type { Environment } from '../config/env.validation'
import { DATABASE, PG_POOL } from './database.constants'
import type { Database } from './database.types'
import * as schema from './schema'

const logger = new Logger('Database')

export function createPool(config: ConfigService<Environment, true>): Pool {
  const pool = new Pool(databaseConfig(config))
  // An idle client can lose its connection (for example on a database
  // restart). Without a listener, that error would crash the process.
  pool.on('error', (error) => {
    logger.error(`Idle PostgreSQL client error: ${error.message}`, error.stack)
  })
  return pool
}

export function createDatabase(pool: Pool): Database {
  return drizzle({ client: pool, schema, casing: 'snake_case' })
}

/**
 * Both providers are singletons: Nest calls each factory once per
 * application, so every request shares one pool. The pool connects lazily,
 * on the first query.
 */
export const databaseProviders: Provider[] = [
  {
    provide: PG_POOL,
    inject: [ConfigService],
    useFactory: createPool,
  },
  {
    provide: DATABASE,
    inject: [PG_POOL],
    useFactory: createDatabase,
  },
]
