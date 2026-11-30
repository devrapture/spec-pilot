import type { INestApplicationContext } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { Test } from '@nestjs/testing'
import { Pool } from 'pg'
import { validateEnvironment } from '../config/env.validation'
import { DATABASE, PG_POOL } from './database.constants'
import { DatabaseModule } from './database.module'
import type { Database } from './database.types'

// The pool connects lazily, so none of these tests needs a running database.
async function createApp(): Promise<INestApplicationContext> {
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        validate: () =>
          validateEnvironment({
            DATABASE_URL: 'postgresql://app:secret@localhost:5432/spec_pilot',
            DATABASE_POOL_MAX: '7',
          }),
      }),
      DatabaseModule,
    ],
  }).compile()
  return moduleRef.init()
}

describe('DatabaseModule', () => {
  let app: INestApplicationContext

  beforeEach(async () => {
    app = await createApp()
  })

  afterEach(async () => {
    await app.close()
  })

  it('provides a Drizzle database', () => {
    const db = app.get<Database>(DATABASE)
    expect(typeof db.select).toBe('function')
    expect(typeof db.transaction).toBe('function')
  })

  it('builds the pool from the validated environment', () => {
    const pool = app.get<Pool>(PG_POOL)
    expect(pool).toBeInstanceOf(Pool)
    expect(pool.options).toMatchObject({
      connectionString: 'postgresql://app:secret@localhost:5432/spec_pilot',
      max: 7,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      application_name: 'spec-pilot-api',
    })
  })

  it('creates the database and pool once', () => {
    expect(app.get(DATABASE)).toBe(app.get(DATABASE))
    expect(app.get(PG_POOL)).toBe(app.get(PG_POOL))
  })

  it('handles idle client errors instead of crashing', () => {
    expect(app.get<Pool>(PG_POOL).listenerCount('error')).toBe(1)
  })

  it('closes the pool when the application shuts down', async () => {
    const pool = app.get<Pool>(PG_POOL)
    expect(pool.ended).toBe(false)
    await app.close()
    expect(pool.ended).toBe(true)
    // A second close must not fail on the already-ended pool.
    await expect(app.close()).resolves.toBeUndefined()
  })
})
