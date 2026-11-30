import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)

  app.setGlobalPrefix('api')
  app.enableShutdownHooks()

  const port = Number(process.env.API_PORT ?? 3001)
  const host = process.env.API_HOST ?? '127.0.0.1'
  await app.listen(port, host)
}

void bootstrap()
