import type { ConfigService } from '@nestjs/config'
import type { PoolConfig } from 'pg'
import type { Environment } from './env.validation'

/** Builds the node-postgres pool settings from the validated environment. */
export function databaseConfig(
  config: ConfigService<Environment, true>,
): PoolConfig {
  return {
    connectionString: config.get('DATABASE_URL', { infer: true }),
    max: config.get('DATABASE_POOL_MAX', { infer: true }),
    // Close clients idle for 30s, and give up on a new connection after 5s
    // instead of letting requests hang while the database is unreachable.
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: 'spec-pilot-api',
  }
}
