import {
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common'
import { Pool } from 'pg'
import { DATABASE, PG_POOL } from './database.constants'
import { databaseProviders } from './database.provider'

/**
 * Provides the Drizzle database under the `DATABASE` token. Import this
 * module in a feature module, then inject it:
 *
 *   constructor(@Inject(DATABASE) private readonly db: Database) {}
 */
@Module({
  providers: databaseProviders,
  // The pool stays private: queries and transactions go through Drizzle.
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseModule.name)

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /** Waits for checked-out clients to be released, then closes the pool. */
  async onApplicationShutdown(): Promise<void> {
    if (this.pool.ended) return
    await this.pool.end()
    this.logger.log('PostgreSQL pool closed')
  }
}
