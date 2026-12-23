import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, {
    cors: {
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : '*',
      methods: ['GET', 'POST', 'OPTIONS'],
    },
  });
  app.setGlobalPrefix('api');

  const port = Number(process.env.PORT ?? 3333);
  await app.listen(port, '0.0.0.0');
  logger.log(`NaRoda API rodando em http://localhost:${port}/api (Socket.IO ativo)`);
}

bootstrap().catch((err) => {
  console.error('Falha ao iniciar NaRoda API:', err);
  process.exit(1);
});
