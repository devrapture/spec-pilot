import { existsSync } from 'node:fs'
import { defineConfig } from 'drizzle-kit'

// Use the same DATABASE_URL as the API: from the environment, or from
// apps/api/.env. Variables already set in the environment take precedence.
if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema/index.ts',
  out: './drizzle',
  casing: 'snake_case',
  strict: true,
  verbose: true,
  // generate and check work offline; migrate, push and studio need the URL.
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
