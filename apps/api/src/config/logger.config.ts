import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { LoggerService } from '@nestjs/common'
import type { ConfigService } from '@nestjs/config'
import type { Params } from 'nestjs-pino'
import { type Logger as PinoLogger, pino } from 'pino'
import type { Environment } from './env.validation'

export const REQUEST_ID_HEADER = 'x-request-id'

type PinoLevel = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace'

/**
 * Nest logger backed by a plain JSON Pino logger, for the moments before the
 * configured `nestjs-pino` logger exists: buffered startup messages and
 * startup failures, including an invalid environment. Nest passes the
 * context as the last string argument, and for `error` an optional stack
 * before it.
 */
export class BootstrapLogger implements LoggerService {
  readonly pino: PinoLogger

  constructor(instance: PinoLogger = pino()) {
    this.pino = instance
  }

  log(message: unknown, ...optional: unknown[]) {
    this.write('info', message, optional)
  }
  error(message: unknown, ...optional: unknown[]) {
    this.write('error', message, optional)
  }
  warn(message: unknown, ...optional: unknown[]) {
    this.write('warn', message, optional)
  }
  debug(message: unknown, ...optional: unknown[]) {
    this.write('debug', message, optional)
  }
  verbose(message: unknown, ...optional: unknown[]) {
    this.write('trace', message, optional)
  }
  fatal(message: unknown, ...optional: unknown[]) {
    this.write('fatal', message, optional)
  }

  private write(level: PinoLevel, message: unknown, optional: unknown[]) {
    const strings = optional.filter((value) => typeof value === 'string')
    const context = strings.at(-1)
    const stack = strings.length > 1 ? strings[0] : undefined
    if (message instanceof Error) {
      this.pino[level]({ context, err: message }, message.message)
    } else {
      this.pino[level]({ context, stack }, String(message))
    }
  }
}

/** Health checks are polled often, so they are not request-logged. */
const UNLOGGED_PATHS = new Set(['/api/health'])

/** Accept a caller's request ID only if it is short and plain. */
const SAFE_REQUEST_ID = /^[\w.:-]{1,128}$/

/**
 * Paths pino replaces with "[Redacted]". The request and response
 * serializers below already drop headers and bodies; these catch the same
 * data when it is passed to a logger call directly.
 */
export const REDACTED_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-api-key"]',
  'res.headers["set-cookie"]',
  ...[
    'authorization',
    'cookie',
    'password',
    'token',
    'accessToken',
    'refreshToken',
    'apiKey',
    'secret',
    'clientSecret',
    'connectionString',
    'databaseUrl',
  ].flatMap((key) => [key, `*.${key}`]),
]

/** Strips the query string, which can carry tokens. */
export function requestPath(url: string | undefined): string {
  return (url ?? '').split('?')[0] ?? ''
}

/** Reuses a valid incoming x-request-id, or creates one, and echoes it back. */
export function requestId(req: IncomingMessage, res: ServerResponse): string {
  const header = req.headers[REQUEST_ID_HEADER]
  const incoming = Array.isArray(header) ? header[0] : header
  const id =
    incoming !== undefined && SAFE_REQUEST_ID.test(incoming)
      ? incoming
      : randomUUID()
  res.setHeader(REQUEST_ID_HEADER, id)
  return id
}

export function isUnloggedRequest(req: IncomingMessage): boolean {
  return UNLOGGED_PATHS.has(requestPath(req.url))
}

interface SerializedRequest {
  id: unknown
  method: string
  url: string
}

interface SerializedResponse {
  statusCode: number
}

export function loggerConfig(config: ConfigService<Environment, true>): Params {
  const level = config.get('LOG_LEVEL', { infer: true })
  const pretty = config.get('NODE_ENV', { infer: true }) === 'development'

  return {
    pinoHttp: {
      level,
      // JSON lines everywhere except local development.
      transport: pretty
        ? {
            target: 'pino-pretty',
            options: {
              singleLine: true,
              translateTime: 'SYS:HH:MM:ss.l',
              ignore: 'pid,hostname',
            },
          }
        : undefined,
      redact: { paths: REDACTED_PATHS, censor: '[Redacted]' },
      genReqId: requestId,
      autoLogging: { ignore: isUnloggedRequest },
      customLogLevel: (_req, res, error) => {
        if (error !== undefined || res.statusCode >= 500) return 'error'
        if (res.statusCode >= 400) return 'warn'
        return 'info'
      },
      // Log only the request line and status. pino-http adds responseTime
      // (milliseconds) to every completion log. Bodies are never logged.
      serializers: {
        req: (req: SerializedRequest) => ({
          id: req.id,
          method: req.method,
          path: requestPath(req.url),
        }),
        res: (res: SerializedResponse) => ({ statusCode: res.statusCode }),
      },
    },
  }
}
