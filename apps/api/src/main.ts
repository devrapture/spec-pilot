import 'reflect-metadata'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { Logger } from 'nestjs-pino'
import { AppModule } from './app.module'
import type { Environment } from './config/env.validation'
import { BootstrapLogger } from './config/logger.config'

const bootstrapLogger = new BootstrapLogger()

async function bootstrap() {
  // Until the configured Pino logger is attached, Nest buffers its logs and
  // writes them (and any startup error) through a plain JSON Pino logger.
  // abortOnError: false makes startup errors reach the catch below instead
  // of aborting the process.
  const app = await NestFactory.create(AppModule, {
    logger: bootstrapLogger,
    bufferLogs: true,
    abortOnError: false,
  })
  const logger = app.get(Logger)
  app.useLogger(logger)

  app.setGlobalPrefix('api')
  app.enableShutdownHooks()

  const config = app.get<ConfigService<Environment, true>>(ConfigService)
  const host = config.get('API_HOST', { infer: true })
  const port = config.get('API_PORT', { infer: true })
  await app.listen(port, host)
  logger.log(`API listening on http://${host}:${port}`, 'Bootstrap')
}

bootstrap().catch((error: unknown) => {
  bootstrapLogger.pino.fatal({ err: error }, 'API failed to start')
  process.exitCode = 1
})
