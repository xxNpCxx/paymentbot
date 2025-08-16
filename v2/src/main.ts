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
  
  // Middleware для принудительного выхода из FSM при команде /start
  bot.use(async (ctx: any, next) => {
    if (ctx.message && typeof ctx.message.text === 'string' && ctx.message.text.startsWith('/start')) {
      // Принудительно выходим из всех сцен при команде /start
      if (ctx.scene && ctx.scene.current) {
        try {
          await ctx.scene.leave();
          console.log('[webhook] Пользователь вышел из сцены при команде /start');
        } catch (error) {
          console.log('[webhook] Ошибка при выходе из сцены:', error);
        }
      }
      // Сбрасываем сессию
      if (ctx.session) {
        ctx.session = {};
      }
    }
    return next();
  });
  
  // Явно парсим JSON и гарантируем 200 OK даже при ошибке, чтобы Telegram не видел 502/404
  app.use(hookPath, express.json({ limit: '1mb' }), async (req: any, res: any) => {
    try {
      console.log('[webhook] update received');
      // Подробное логирование апдейта
      try {
        const upd = req.body || {};
        const type = upd.update_id ? (upd.message ? 'message' : (upd.callback_query ? 'callback_query' : 'other')) : 'unknown';
        const userId = upd.message?.from?.id || upd.callback_query?.from?.id;
        const username = upd.message?.from?.username || upd.callback_query?.from?.username;
        const text = upd.message?.text;
        const cb = upd.callback_query?.data;
        console.log('[webhook] type:', type, 'userId:', userId, 'username:', username, 'text:', text, 'callback:', cb);
      } catch {}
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
