import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { LoggerModule } from 'nestjs-pino'
import { validateEnvironment } from './config/env.validation'
import { loggerConfig } from './config/logger.config'
import { DatabaseModule } from './database/database.module'
import { HealthController } from './health.controller'

@Module({
  imports: [
    // Reads .env from the working directory (apps/api), merges it under the
    // real environment, and validates the result before anything starts.
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnvironment,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: loggerConfig,
    }),
    DatabaseModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
