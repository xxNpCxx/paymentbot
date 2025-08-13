import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Telegraf } from 'telegraf';
import express from 'express';
import { getBotToken } from 'nestjs-telegraf';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  // Явно прокидываем обработчик вебхука, чтобы избежать 404 от Telegram
  const hookPath = '/webhook';
  const bot = app.get<Telegraf>(getBotToken());
  // Явно парсим JSON и гарантируем 200 OK даже при ошибке, чтобы Telegram не видел 502/404
  app.use(hookPath, express.json({ limit: '1mb' }), async (req: any, res: any) => {
    try {
      console.log('[webhook] update received');
      await (bot as any).handleUpdate(req.body);
      res.status(200).send('OK');
    } catch (err) {
      console.error('[webhook] error while handling update:', err);
      // Всегда отвечаем 200, иначе Telegram будет показывать 5xx и ретраить
      res.status(200).send('OK');
    }
  });
  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
}

bootstrap();
