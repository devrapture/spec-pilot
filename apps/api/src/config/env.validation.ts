export const NODE_ENVIRONMENTS = ['development', 'test', 'production'] as const
export const LOG_LEVELS = [
  'fatal',
  'error',
  'warn',
  'info',
  'debug',
  'trace',
  'silent',
] as const

export type NodeEnvironment = (typeof NODE_ENVIRONMENTS)[number]
export type LogLevel = (typeof LOG_LEVELS)[number]

/** The validated environment, as read through `ConfigService<Environment, true>`. */
export interface Environment {
  NODE_ENV: NodeEnvironment
  API_HOST: string
  API_PORT: number
  DATABASE_URL: string
  DATABASE_POOL_MAX: number
  LOG_LEVEL: LogLevel
}

const POSTGRES_PROTOCOLS = new Set(['postgres:', 'postgresql:'])

function optionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

function isOneOf<T extends string>(
  values: readonly T[],
  value: string,
): value is T {
  return (values as readonly string[]).includes(value)
}

function parseInteger(
  name: string,
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
  errors: string[],
): number {
  if (raw === undefined) return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < min || value > max) {
    errors.push(`${name} must be an integer from ${min} to ${max}.`)
    return fallback
  }
  return value
}

/**
 * Validates `process.env` (merged with `.env`) at startup. Throws one error
 * that lists every problem, so a misconfigured app fails before it serves
 * traffic. Error messages name variables but never include their values,
 * because DATABASE_URL carries credentials.
 */
export function validateEnvironment(
  config: Record<string, unknown>,
): Environment {
  const errors: string[] = []

  const rawNodeEnv = optionalString(config.NODE_ENV) ?? 'development'
  let nodeEnv: NodeEnvironment = 'development'
  if (isOneOf(NODE_ENVIRONMENTS, rawNodeEnv)) {
    nodeEnv = rawNodeEnv
  } else {
    errors.push(`NODE_ENV must be one of: ${NODE_ENVIRONMENTS.join(', ')}.`)
  }

  const databaseUrl = optionalString(config.DATABASE_URL)
  if (databaseUrl === undefined) {
    errors.push('DATABASE_URL is required.')
  } else {
    let protocol: string | undefined
    try {
      protocol = new URL(databaseUrl).protocol
    } catch {
      errors.push('DATABASE_URL must be a valid URL.')
    }
    if (protocol !== undefined && !POSTGRES_PROTOCOLS.has(protocol)) {
      errors.push('DATABASE_URL must start with postgres:// or postgresql://.')
    }
  }

  const rawLogLevel = optionalString(config.LOG_LEVEL)
  let logLevel: LogLevel = nodeEnv === 'production' ? 'info' : 'debug'
  if (rawLogLevel !== undefined) {
    if (isOneOf(LOG_LEVELS, rawLogLevel)) {
      logLevel = rawLogLevel
    } else {
      errors.push(`LOG_LEVEL must be one of: ${LOG_LEVELS.join(', ')}.`)
    }
  }

  const apiPort = parseInteger(
    'API_PORT',
    optionalString(config.API_PORT),
    3001,
    1,
    65535,
    errors,
  )
  const poolMax = parseInteger(
    'DATABASE_POOL_MAX',
    optionalString(config.DATABASE_POOL_MAX),
    10,
    1,
    100,
    errors,
  )

  if (errors.length > 0 || databaseUrl === undefined) {
    throw new Error(
      `Invalid environment configuration:\n${errors.map((error) => `- ${error}`).join('\n')}`,
    )
  }

  return {
    NODE_ENV: nodeEnv,
    API_HOST: optionalString(config.API_HOST) ?? '127.0.0.1',
    API_PORT: apiPort,
    DATABASE_URL: databaseUrl,
    DATABASE_POOL_MAX: poolMax,
    LOG_LEVEL: logLevel,
  }
}
