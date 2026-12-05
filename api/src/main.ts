import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const frontendCandidates = [
    resolve(process.cwd(), '../dist'),
    resolve(process.cwd(), 'dist'),
  ];
  const frontendPath = frontendCandidates.find((candidate) =>
    existsSync(resolve(candidate, 'index.html')),
  );
  if (frontendPath) app.useStaticAssets(frontendPath);

  const corsOrigin = process.env['CORS_ORIGIN'];
  app.enableCors({
    origin: corsOrigin
      ? corsOrigin
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
      : true,
  });

  await app.listen(process.env['PORT'] ?? 3000, '0.0.0.0');
}
await bootstrap();
