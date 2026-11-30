import type { IncomingMessage, ServerResponse } from 'node:http'
import { Writable } from 'node:stream'
import type { ConfigService } from '@nestjs/config'
import { pino } from 'pino'
import type { Environment } from './env.validation'
import {
  BootstrapLogger,
  isUnloggedRequest,
  loggerConfig,
  REDACTED_PATHS,
  requestId,
  requestPath,
} from './logger.config'

function configFor(
  values: Pick<Environment, 'NODE_ENV' | 'LOG_LEVEL'>,
): ConfigService<Environment, true> {
  const get = (key: keyof Environment) => values[key as keyof typeof values]
  return { get } as unknown as ConfigService<Environment, true>
}

function fakeRequest(
  url: string,
  headers: IncomingMessage['headers'] = {},
): IncomingMessage {
  return { url, headers } as IncomingMessage
}

function fakeResponse(): ServerResponse & { headers: Record<string, string> } {
  const headers: Record<string, string> = {}
  return {
    headers,
    setHeader(name: string, value: string) {
      headers[name] = value
    },
  } as unknown as ServerResponse & { headers: Record<string, string> }
}

describe('loggerConfig', () => {
  it('pretty-prints in development', () => {
    const { pinoHttp } = loggerConfig(
      configFor({ NODE_ENV: 'development', LOG_LEVEL: 'debug' }),
    )
    expect(pinoHttp).toMatchObject({
      level: 'debug',
      transport: { target: 'pino-pretty' },
    })
  })

  it.each(['production', 'test'] as const)('logs JSON in %s', (nodeEnv) => {
    const { pinoHttp } = loggerConfig(
      configFor({ NODE_ENV: nodeEnv, LOG_LEVEL: 'info' }),
    )
    expect(pinoHttp).toMatchObject({ level: 'info', transport: undefined })
  })
})

describe('requestId', () => {
  it('reuses a valid incoming x-request-id and echoes it', () => {
    const res = fakeResponse()
    const id = requestId(
      fakeRequest('/api', { 'x-request-id': 'abc-123' }),
      res,
    )
    expect(id).toBe('abc-123')
    expect(res.headers['x-request-id']).toBe('abc-123')
  })

  it.each(['has spaces', 'x'.repeat(129), 'evil\nnewline'])(
    'replaces an unsafe incoming id: %j',
    (incoming) => {
      const res = fakeResponse()
      const id = requestId(
        fakeRequest('/api', { 'x-request-id': incoming }),
        res,
      )
      expect(id).not.toBe(incoming)
      expect(id).toMatch(/^[0-9a-f-]{36}$/)
      expect(res.headers['x-request-id']).toBe(id)
    },
  )

  it('generates an id when none is sent', () => {
    const id = requestId(fakeRequest('/api'), fakeResponse())
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
  })
})

describe('request logging filters', () => {
  it('drops the query string from logged paths', () => {
    expect(requestPath('/api/specs?token=abc')).toBe('/api/specs')
    expect(requestPath(undefined)).toBe('')
  })

  it('skips health checks only', () => {
    expect(isUnloggedRequest(fakeRequest('/api/health'))).toBe(true)
    expect(isUnloggedRequest(fakeRequest('/api/health?probe=1'))).toBe(true)
    expect(isUnloggedRequest(fakeRequest('/api/healthy'))).toBe(false)
    expect(isUnloggedRequest(fakeRequest('/api/specs'))).toBe(false)
  })
})

describe('redaction', () => {
  it('hides credentials passed to the logger', () => {
    const lines: string[] = []
    const stream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString())
        done()
      },
    })
    const logger = pino(
      { redact: { paths: REDACTED_PATHS, censor: '[Redacted]' } },
      stream,
    )

    logger.info(
      {
        password: 'hunter2',
        user: { token: 'tok-1', apiKey: 'key-1', name: 'ada' },
        req: { headers: { authorization: 'Bearer abc', cookie: 'sid=1' } },
      },
      'login',
    )

    const output = lines.join('')
    for (const secret of ['hunter2', 'tok-1', 'key-1', 'Bearer abc', 'sid=1']) {
      expect(output).not.toContain(secret)
    }
    expect(output).toContain('"name":"ada"')
    expect(output).toContain('[Redacted]')
  })
})

describe('BootstrapLogger', () => {
  function capture(): { logger: BootstrapLogger; lines: () => unknown[] } {
    const chunks: string[] = []
    const stream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        chunks.push(chunk.toString())
        done()
      },
    })
    const logger = new BootstrapLogger(pino({ level: 'trace' }, stream))
    return {
      logger,
      lines: () =>
        chunks
          .join('')
          .trim()
          .split('\n')
          .map((line) => JSON.parse(line)),
    }
  }

  it('writes Nest messages as JSON with their context', () => {
    const { logger, lines } = capture()
    logger.log('Starting Nest application...', 'NestFactory')
    logger.verbose('details', 'Loader')
    expect(lines()).toMatchObject([
      {
        level: 30,
        context: 'NestFactory',
        msg: 'Starting Nest application...',
      },
      { level: 10, context: 'Loader', msg: 'details' },
    ])
  })

  it('keeps the error and its stack', () => {
    const { logger, lines } = capture()
    logger.error(new Error('Invalid environment'), 'ExceptionHandler')
    logger.error('failed', 'Error: failed\n    at x', 'Bootstrap')
    expect(lines()).toMatchObject([
      {
        level: 50,
        context: 'ExceptionHandler',
        msg: 'Invalid environment',
        err: { type: 'Error', message: 'Invalid environment' },
      },
      { level: 50, context: 'Bootstrap', stack: 'Error: failed\n    at x' },
    ])
  })
})
