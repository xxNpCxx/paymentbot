import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Telegraf } from 'telegraf';
import { getBotToken } from 'nestjs-telegraf';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  // Явно прокидываем обработчик вебхука, чтобы избежать 404 от Telegram
  const hookPath = '/webhook';
  const bot = app.get<Telegraf>(getBotToken());
  // Nest (express) примет JSON и передаст в Telegraf
  app.use(hookPath, (req: any, res: any) => (bot as any).handleUpdate(req.body, res));
  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
}

bootstrap();
