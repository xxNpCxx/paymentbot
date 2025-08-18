import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Telegraf } from 'telegraf';
import express from 'express';
import { getBotToken } from 'nestjs-telegraf';
import { CustomLoggerService } from './logger/logger.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  // Получаем экземпляр логгера
  const logger = app.get(CustomLoggerService);
  
  // Логируем информацию о запуске
  logger.log('🚀 Запуск Telegram бота...', 'Bootstrap');
  logger.debug(`Режим отладки: ${process.env.DEBUG || 'false'}`, 'Bootstrap');
  logger.debug(`Node.js версия: ${process.version}`, 'Bootstrap');
  logger.debug(`NODE_ENV: ${process.env.NODE_ENV || 'development'}`, 'Bootstrap');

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
          logger.debug('Пользователь вышел из сцены при команде /start', 'StartCommand');
        } catch (error) {
          logger.error(`Ошибка при выходе из сцены: ${error}`, undefined, 'StartCommand');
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
      logger.debug('Webhook update получен', 'Webhook');
      
      // Подробное логирование апдейта через наш логгер
      const update = req.body || {};
      logger.telegramUpdate(update, 'Webhook');
      
      await (bot as any).handleUpdate(req.body);
      res.status(200).send('OK');
    } catch (err) {
      logger.error(`Ошибка при обработке webhook update: ${err}`, undefined, 'Webhook');
      // Всегда отвечаем 200, иначе Telegram будет показывать 5xx и ретраить
      res.status(200).send('OK');
    }
  });
  
  const port = Number(process.env.PORT) || 3000;
  await app.listen(port);
  
  logger.log(`✅ Telegram бот запущен на порту ${port}`, 'Bootstrap');
  logger.debug(`Webhook путь: ${process.env.WEBHOOK_URL || 'не настроен'}`, 'Bootstrap');
  logger.debug(`База данных: ${process.env.DATABASE_URL ? 'подключена' : 'не настроена'}`, 'Bootstrap');
  logger.debug(`Redis: ${process.env.REDIS_URL ? 'подключен' : 'не настроен'}`, 'Bootstrap');
}

bootstrap();
