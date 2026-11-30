import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import type * as schema from './schema'

/** The Drizzle database injected with the `DATABASE` token. */
export type Database = NodePgDatabase<typeof schema>
