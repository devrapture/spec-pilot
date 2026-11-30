import { validateEnvironment } from './env.validation'

const DATABASE_URL = 'postgresql://app:s3cret-pass@localhost:5432/spec_pilot'

function errorMessage(config: Record<string, unknown>): string {
  try {
    validateEnvironment(config)
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  throw new Error('Expected validateEnvironment to throw')
}

describe('validateEnvironment', () => {
  it('applies defaults when only DATABASE_URL is set', () => {
    expect(validateEnvironment({ DATABASE_URL })).toEqual({
      NODE_ENV: 'development',
      API_HOST: '127.0.0.1',
      API_PORT: 3001,
      DATABASE_URL,
      DATABASE_POOL_MAX: 10,
      LOG_LEVEL: 'debug',
    })
  })

  it('parses every variable', () => {
    expect(
      validateEnvironment({
        NODE_ENV: 'production',
        API_HOST: '0.0.0.0',
        API_PORT: '8080',
        DATABASE_URL: 'postgres://db.internal/app',
        DATABASE_POOL_MAX: '25',
        LOG_LEVEL: 'warn',
      }),
    ).toEqual({
      NODE_ENV: 'production',
      API_HOST: '0.0.0.0',
      API_PORT: 8080,
      DATABASE_URL: 'postgres://db.internal/app',
      DATABASE_POOL_MAX: 25,
      LOG_LEVEL: 'warn',
    })
  })

  it('defaults LOG_LEVEL to info in production', () => {
    expect(
      validateEnvironment({ DATABASE_URL, NODE_ENV: 'production' }).LOG_LEVEL,
    ).toBe('info')
  })

  it('treats empty values as unset', () => {
    expect(
      validateEnvironment({ DATABASE_URL, API_PORT: '', LOG_LEVEL: ' ' }),
    ).toMatchObject({ API_PORT: 3001, LOG_LEVEL: 'debug' })
  })

  it('requires DATABASE_URL', () => {
    expect(errorMessage({})).toContain('DATABASE_URL is required.')
    expect(errorMessage({ DATABASE_URL: '  ' })).toContain(
      'DATABASE_URL is required.',
    )
  })

  it('rejects a DATABASE_URL that is not a URL', () => {
    expect(errorMessage({ DATABASE_URL: 'localhost:5432' })).toContain(
      'DATABASE_URL must',
    )
  })

  it('rejects a non-PostgreSQL DATABASE_URL', () => {
    expect(
      errorMessage({ DATABASE_URL: 'mysql://app:pw@localhost/app' }),
    ).toContain('DATABASE_URL must start with postgres:// or postgresql://.')
  })

  it('never includes the connection string in the error', () => {
    const message = errorMessage({
      DATABASE_URL: 'mysql://app:s3cret-pass@localhost/app',
    })
    expect(message).not.toContain('s3cret-pass')
    expect(message).not.toContain('mysql://')
  })

  it.each([
    ['API_PORT', '0'],
    ['API_PORT', '70000'],
    ['API_PORT', '30.5'],
    ['API_PORT', 'abc'],
    ['DATABASE_POOL_MAX', '0'],
    ['DATABASE_POOL_MAX', '101'],
  ])('rejects %s=%s', (name, value) => {
    expect(errorMessage({ DATABASE_URL, [name]: value })).toContain(
      `${name} must be an integer`,
    )
  })

  it('rejects an unknown NODE_ENV and LOG_LEVEL', () => {
    const message = errorMessage({
      DATABASE_URL,
      NODE_ENV: 'staging',
      LOG_LEVEL: 'verbose',
    })
    expect(message).toContain('NODE_ENV must be one of')
    expect(message).toContain('LOG_LEVEL must be one of')
  })

  it('reports every problem at once', () => {
    const message = errorMessage({ API_PORT: 'x', LOG_LEVEL: 'loud' })
    expect(message.split('\n- ')).toHaveLength(4)
  })
})
