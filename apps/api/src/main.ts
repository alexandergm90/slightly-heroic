import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  // The app sends a bearer token, never cookies, so any origin is fine (Expo web runs on another port).
  app.enableCors();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
