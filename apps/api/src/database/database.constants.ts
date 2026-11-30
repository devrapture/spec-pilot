/** Injection token for the typed Drizzle database. Use this in services. */
export const DATABASE = Symbol('DATABASE')

/** Injection token for the shared node-postgres pool behind `DATABASE`. */
export const PG_POOL = Symbol('PG_POOL')
