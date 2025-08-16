import { Injectable } from '@nestjs/common';
import { KeyboardsService } from '../keyboards/keyboards.service';
import { SettingsService } from '../settings/settings.service';
import * as fs from 'fs';
import * as path from 'path';

interface TelegramContext {
  from?: {
    id: number;
  };
  reply: (text: string, options?: { reply_markup?: unknown }) => Promise<void>;
  telegram?: {
    sendPhoto: (chatId: number, photo: any, options?: any) => Promise<any>;
  };
}

@Injectable()
export class MenuService {
  constructor(private readonly _kb: KeyboardsService, private readonly _settings: SettingsService) {}

  async sendMainMenu(ctx: TelegramContext): Promise<void> {
    const userId = String(ctx.from?.id);
    const isOwner = await this._settings.checkRole(userId, 'owner');
    const isAdmin = await this._settings.checkRole(userId, 'admin');
    const isOperator = (await this._settings.checkRole(userId, 'operator')) || isAdmin || isOwner;
    
    // Отправляем баннер главного меню с inline-клавиатурой
    //await this.sendMainMenuBanner(ctx, isOperator, isAdmin);
    
    // Отправляем reply-клавиатуру с картинкой вместо пустого текста
    await this.sendReplyKeyboardWithImage(ctx, isOperator, isAdmin);
  }

  /**
   * Отправляет баннер главного меню с inline-клавиатурой
   * @param ctx Telegram контекст
   * @param isOperator Является ли пользователь оператором
   * @param isAdmin Является ли пользователь администратором
   */
  async sendMainMenuBanner(ctx: TelegramContext, isOperator: boolean, isAdmin: boolean): Promise<void> {
    try {
      console.log(`[MenuService] Попытка отправить баннер главного меню пользователю: ${ctx.from?.id}`);
      
      // Путь к баннеру - исправляем для Render.com
      const imagePath = path.join(process.cwd(), 'images', 'banner.jpg');
      console.log(`[MenuService] Путь к баннеру: ${imagePath}`);
      
      // Проверяем существование файла
      if (!fs.existsSync(imagePath)) {
        console.warn(`[MenuService] Баннер banner.jpg не найден по пути: ${imagePath}`);
        // Fallback: отправляем текстовое сообщение с inline-клавиатурой
        await ctx.reply('🏦 ОБМЕН ВАЛЮТ\n\nДобро пожаловать в надежный обменник криптовалют!\n\n💎 Покупайте BTC и LTC\n💰 Выгодные курсы\n🔒 Безопасные сделки\n👥 Реферальная программа', {
          reply_markup: this._kb.mainInline().reply_markup
        });
        return;
      }

      // Получаем размер файла для логирования
      const stats = fs.statSync(imagePath);
      console.log(`[MenuService] Размер баннера: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

      // Отправляем баннер с inline-клавиатурой
      const caption = `🏦 ОБМЕН ВАЛЮТ\n\nДобро пожаловать в надежный обменник криптовалют!\n\n💎 Покупайте BTC и LTC\n💰 Выгодные курсы\n🔒 Безопасные сделки\n👥 Реферальная программа`;
      
      if (ctx.telegram && ctx.from?.id) {
        console.log(`[MenuService] Отправляю баннер с inline-клавиатурой пользователю ${ctx.from.id}`);
        await ctx.telegram.sendPhoto(ctx.from.id, { source: imagePath }, {
          caption,
          parse_mode: 'HTML',
          reply_markup: this._kb.mainInline().reply_markup
        });
        console.log(`[MenuService] Баннер главного меню с inline-клавиатурой успешно отправлен пользователю ${ctx.from.id}`);
      } else {
        console.warn('[MenuService] Не удалось отправить баннер: отсутствует telegram API или chat ID');
        // Fallback: отправляем текстовое сообщение с inline-клавиатурой
        await ctx.reply(caption, {
          reply_markup: this._kb.mainInline().reply_markup
        });
      }
    } catch (error) {
      console.error('[MenuService] Ошибка при отправке баннера главного меню:', error);
      // Fallback: отправляем текстовое сообщение с inline-клавиатурой
      const caption = `🏦 ОБМЕН ВАЛЮТ\n\nДобро пожаловать в надежный обменник криптовалют!\n\n💎 Покупайте BTC и LTC\n💰 Выгодные курсы\n🔒 Безопасные сделки\n👥 Реферальная программа`;
      await ctx.reply(caption, {
        reply_markup: this._kb.mainInline().reply_markup
      });
    }
  }

  /**
   * Отправляет картинку начала обмена
   * @param ctx Telegram контекст
   * @param currency Валюта (BTC/LTC)
   */
  async sendExchangeStartImage(ctx: TelegramContext, currency: string): Promise<void> {
    try {
      console.log(`[MenuService] Попытка отправить картинку начала обмена для валюты: ${currency}`);
      
      // Путь к картинке - исправляем для Render.com
      const imagePath = path.join(process.cwd(), 'images', 'exchange_start.jpg');
      console.log(`[MenuService] Путь к картинке: ${imagePath}`);
      
      // Проверяем существование файла
      if (!fs.existsSync(imagePath)) {
        console.warn(`[MenuService] Картинка exchange_start.jpg не найдена по пути: ${imagePath}`);
        return;
      }

      // Получаем размер файла для логирования
      const stats = fs.statSync(imagePath);
      console.log(`[MenuService] Размер файла: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

      // Отправляем картинку с подписью
      const caption = `🚀 НАЧАЛО ОБМЕНА ${currency}\n\nВы выбрали покупку ${currency}. Укажите сумму для продолжения.`;
      
      if (ctx.telegram && ctx.from?.id) {
        console.log(`[MenuService] Отправляю картинку пользователю ${ctx.from.id}`);
        await ctx.telegram.sendPhoto(ctx.from.id, { source: imagePath }, {
          caption,
          parse_mode: 'HTML'
        });
        console.log(`[MenuService] Картинка начала обмена ${currency} успешно отправлена пользователю ${ctx.from.id}`);
      } else {
        console.warn('[MenuService] Не удалось отправить картинку: отсутствует telegram API или chat ID');
      }
    } catch (error) {
      console.error('[MenuService] Ошибка при отправке картинки начала обмена:', error);
      // Fallback: отправляем текстовое сообщение вместо картинки
      await ctx.reply(`🚀 НАЧАЛО ОБМЕНА ${currency}\n\nВы выбрали покупку ${currency}. Укажите сумму для продолжения.`);
    }
  }

  /**
   * Отправляет картинку завершения обмена
   * @param ctx Telegram контекст
   * @param dealId ID сделки
   * @param currency Валюта
   * @param amount Сумма
   * @param transactionUrl URL транзакции (опционально)
   */
  async sendExchangeCompleteImage(ctx: TelegramContext, dealId: number, currency: string, amount: number, transactionUrl?: string): Promise<void> {
    try {
      console.log(`[MenuService] Попытка отправить картинку завершения обмена для сделки #${dealId}, валюта: ${currency}, сумма: ${amount}`);
      
      // Путь к картинке - исправляем для Render.com
      const imagePath = path.join(process.cwd(), 'images', 'complete-exchange.jpg');
      console.log(`[MenuService] Путь к картинке завершения: ${imagePath}`);
      
      // Проверяем существование файла
      if (!fs.existsSync(imagePath)) {
        console.warn(`[MenuService] Картинка complete-exchange.jpg не найдена по пути: ${imagePath}`);
        return;
      }

      // Получаем размер файла для логирования
      const stats = fs.statSync(imagePath);
      console.log(`[MenuService] Размер картинки завершения: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

      // Формируем подпись
      let caption = `✅ ОБМЕН ЗАВЕРШЕН\n\nСделка #${dealId} успешно завершена!\n\n💎 Валюта: ${currency}\n💰 Сумма: ${amount} ${currency}`;
      
      if (transactionUrl) {
        caption += `\n🔗 Транзакция: ${transactionUrl}`;
      }
      
      caption += `\n\n🎉 Спасибо за использование нашего сервиса!`;
      
      if (ctx.telegram && ctx.from?.id) {
        console.log(`[MenuService] Отправляю картинку завершения обмена пользователю ${ctx.from.id}`);
        await ctx.telegram.sendPhoto(ctx.from.id, { source: imagePath }, {
          caption,
          parse_mode: 'HTML'
        });
        console.log(`[MenuService] Картинка завершения обмена ${currency} успешно отправлена пользователю ${ctx.from.id}`);
      } else {
        console.warn('[MenuService] Не удалось отправить картинку: отсутствует telegram API или chat ID');
      }
    } catch (error) {
      console.error('[MenuService] Ошибка при отправке картинки завершения обмена:', error);
      // Fallback: отправляем текстовое сообщение вместо картинки
      let message = `✅ ОБМЕН ЗАВЕРШЕН\n\nСделка #${dealId} успешно завершена!\n\n💎 Валюта: ${currency}\n💰 Сумма: ${amount} ${currency}`;
      
      if (transactionUrl) {
        message += `\n🔗 Транзакция: ${transactionUrl}`;
      }
      
      message += `\n\n🎉 Спасибо за использование нашего сервиса!`;
      
      await ctx.reply(message);
    }
  }

  /**
   * Отправляет reply-клавиатуру с картинкой для навигации
   * @param ctx Telegram контекст
   * @param isOperator Является ли пользователь оператором
   * @param isAdmin Является ли пользователь администратором
   */
  private async sendReplyKeyboardWithImage(ctx: TelegramContext, isOperator: boolean, isAdmin: boolean): Promise<void> {
    try {
      // Путь к картинке - используем banner.jpg для навигации
      const imagePath = path.join(process.cwd(), 'images', 'banner.jpg');
      
      if (fs.existsSync(imagePath)) {
        // Отправляем картинку с reply-клавиатурой
        const caption = `⌨️ **Клавиатура навигации**\n\nИспользуйте кнопки ниже для удобной навигации по боту`;
        
        if (ctx.telegram && ctx.from?.id) {
          await ctx.telegram.sendPhoto(ctx.from.id, { source: imagePath }, {
            caption,
            parse_mode: 'Markdown',
            reply_markup: this._kb.mainReply(isOperator, isAdmin).reply_markup
          });
          console.log(`[MenuService] Reply-клавиатура с картинкой отправлена пользователю ${ctx.from.id}`);
        } else {
          // Fallback: отправляем текстовое сообщение с reply-клавиатурой
          await ctx.reply('⌨️ Клавиатура навигации\n\nИспользуйте кнопки ниже для удобной навигации по боту', 
            this._kb.mainReply(isOperator, isAdmin));
        }
      } else {
        // Fallback: отправляем текстовое сообщение с reply-клавиатурой
        await ctx.reply('⌨️ Клавиатура навигации\n\nИспользуйте кнопки ниже для удобной навигации по боту', 
          this._kb.mainReply(isOperator, isAdmin));
      }
    } catch (error) {
      console.error('[MenuService] Ошибка при отправке reply-клавиатуры с картинкой:', error);
      // Fallback: отправляем текстовое сообщение с reply-клавиатурой
      await ctx.reply('⌨️ Клавиатура навигации\n\nИспользуйте кнопки ниже для удобной навигации по боту', 
        this._kb.mainReply(isOperator, isAdmin));
    }
  }
}


