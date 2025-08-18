import { Action, Ctx, Hears, Update } from 'nestjs-telegraf';
import { DealsService, DealStatus } from '../deals/deals.service';
import { PricingService } from '../pricing/pricing.service';
import { SettingsService } from '../settings/settings.service';
import { KeyboardsService } from '../keyboards/keyboards.service';
import { MenuService } from '../menu/menu.service';
import * as fs from 'fs';
import * as path from 'path';

@Update()
export class BuyUpdate {
  constructor(
    private readonly _deals: DealsService,
    private readonly _pricing: PricingService,
    private readonly _settings: SettingsService,
    private readonly _kb: KeyboardsService,
    private readonly _menu: MenuService,
  ) {}

  @Action(/^buy_(BTC|LTC)$/)
  async startBuyAction(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const currency = ctx.match[1];
    return this.startBuyWithCurrency(ctx, currency);
  }

  @Hears(/^Купить (BTC|LTC)$/)
  async startBuy(@Ctx() ctx: any) {
    const currency = ctx.match[1];
    return this.startBuyWithCurrency(ctx, currency);
  }

  private async startBuyWithCurrency(ctx: any, currency: string) {
    const userId = Number(ctx.from.id);
    ctx.session.buy = { step: 'amount', currency };
    
    // Отправляем картинку начала обмена с полными инструкциями в подписи
    await this.sendExchangeStartWithInstructions(ctx, currency);
  }

  /**
   * Отправляет картинку начала обмена с инструкциями по умной системе определения валюты
   * @param ctx Telegram контекст
   * @param currency Валюта (BTC/LTC)
   */
  private async sendExchangeStartWithInstructions(ctx: any, currency: string): Promise<void> {
    try {
      console.log(`[BuyUpdate] Попытка отправить картинку начала обмена с инструкциями для валюты: ${currency}`);
      
      // Путь к картинке - исправляем для Render.com
      const imagePath = path.join(process.cwd(), 'images', 'exchange_start.jpg');
      console.log(`[BuyUpdate] Путь к картинке: ${imagePath}`);
      
      // Проверяем существование файла
      if (!fs.existsSync(imagePath)) {
        console.warn(`[BuyUpdate] Картинка exchange_start.jpg не найдена по пути: ${imagePath}`);
        // Fallback: отправляем текстовое сообщение с инструкциями
        await this.sendTextInstructions(ctx, currency);
        return;
      }

      // Получаем размер файла для логирования
      const stats = fs.statSync(imagePath);
      console.log(`[BuyUpdate] Размер файла: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

      // Формируем полную подпись с инструкциями
      const caption = `🚀 НАЧАЛО ОБМЕНА ${currency}\n\n` +
        `Вы выбрали покупку ${currency}. Укажите сумму для продолжения.\n\n` +
        `💡 **Умная система определения валюты:**\n\n` +
        `💰 **Если введете ≥ 5000** → считаем как **рубли (RUB)**\n` +
        `💎 **Если введете < 5000** → считаем как **${currency}**\n\n` +
        `**Примеры:**\n` +
        `• Введите **10000** → получите ${currency} на 10000 RUB\n` +
        `• Введите **0.001** → получите 0.001 ${currency}\n\n` +
        `📝 **Укажите сумму для продолжения:**`;
      
      if (ctx.telegram && ctx.from?.id) {
        console.log(`[BuyUpdate] Отправляю картинку с инструкциями пользователю ${ctx.from.id}`);
        await ctx.telegram.sendPhoto(ctx.from.id, { source: imagePath }, {
          caption,
          parse_mode: 'Markdown'
        });
        
        // Отправляем reply-клавиатуру отдельным сообщением
        await ctx.reply('⌨️', { reply_markup: this._kb.mainReply(false).reply_markup });
        console.log(`[BuyUpdate] Картинка начала обмена с инструкциями ${currency} успешно отправлена пользователю ${ctx.from.id}`);
      } else {
        console.warn('[BuyUpdate] Не удалось отправить картинку: отсутствует telegram API или chat ID');
        // Fallback: отправляем текстовое сообщение с инструкциями
        await this.sendTextInstructions(ctx, currency);
      }
    } catch (error) {
      console.error('[BuyUpdate] Ошибка при отправке картинки начала обмена с инструкциями:', error);
      console.error('[BuyUpdate] Детали ошибки:', error instanceof Error ? error.stack : error);
      // Fallback: отправляем текстовое сообщение с инструкциями
      await this.sendTextInstructions(ctx, currency);
    }
  }

  /**
   * Отправляет текстовые инструкции как fallback
   * @param ctx Telegram контекст
   * @param currency Валюта (BTC/LTC)
   */
  private async sendTextInstructions(ctx: any, currency: string): Promise<void> {
    const instruction = `🚀 НАЧАЛО ОБМЕНА ${currency}\n\n` +
      `Вы выбрали покупку ${currency}. Укажите сумму для продолжения.\n\n` +
      `💡 **Умная система определения валюты:**\n\n` +
      `💰 **Если введете ≥ 5000** → считаем как **рубли (RUB)**\n` +
      `💎 **Если введете < 5000** → считаем как **${currency}**\n\n` +
      `**Примеры:**\n` +
      `• Введите **10000** → получите ${currency} на 10000 RUB\n` +
      `• Введите **0.001** → получите 0.001 ${currency}\n\n` +
      `📝 **Укажите сумму для продолжения:**`;
    
    // Отправляем инструкции без reply-клавиатуры
    await ctx.reply(instruction, { 
      parse_mode: 'Markdown'
    });
    
    // Отправляем reply-клавиатуру отдельным сообщением
    await ctx.reply('⌨️', { reply_markup: this._kb.mainReply(false).reply_markup });
  }

  @Hears(/^[0-9]+([\.,][0-9]+)?(\s*RUB)?$/)
  async amountInput(@Ctx() ctx: any) {
    console.log('[buy] amountInput text:', ctx.message?.text, 'user:', ctx.from?.id);
    if (!ctx.session?.buy || ctx.session.buy.step !== 'amount') return;
    
    const currency = ctx.session.buy.currency;
    const raw = String(ctx.message.text).trim();
    
    // Убираем явное указание RUB из текста для анализа
    const cleanText = raw.replace(/rub|руб/i, '').trim();
    const num = Number(cleanText.replace(/[^0-9.,]/g, '').replace(',', '.'));
    
    if (!isFinite(num) || num <= 0) {
      return ctx.reply('Введите корректное число.', this._kb.mainReply(false));
    }

    // Умная логика определения валюты
    // ≥ 5000 = RUB (рубли для покупки), < 5000 = валюта (BTC/LTC для покупки)
    const isRub = num >= 5000;
    
    console.log(`[buy] Сумма: ${num}, определена как: ${isRub ? 'RUB' : currency}`);
    
    try {
      const priceUsdt = await this._pricing.getCryptoToUsdt(currency);
      const usdtRub = await this._pricing.getUsdtToRub();
      const commission = await this._settings.getCommissionPercent();
      
      let cryptoAmount: number;
      let fiatAmount: number;
      
      if (isRub) {
        // Пользователь ввел сумму в рублях
        cryptoAmount = Math.round((num / (priceUsdt * usdtRub)) * 1e8) / 1e8;
        fiatAmount = num;
        
        console.log(`[buy] Пользователь ввел ${num} RUB, получает ${cryptoAmount} ${currency}`);
      } else {
        // Пользователь ввел сумму в валюте
        cryptoAmount = num;
        fiatAmount = this._pricing.calcTotalRub(cryptoAmount, priceUsdt, usdtRub, commission);
        
        console.log(`[buy] Пользователь ввел ${num} ${currency}, стоимость ${fiatAmount} RUB`);
      }
      
      // Проверяем минимальную сумму
      if (fiatAmount < 1500) {
        return ctx.reply(
          `Минимальная сумма покупки — 1500 RUB.\n\n` +
          `Вы ввели: ${isRub ? `${num} RUB` : `${num} ${currency}`}\n` +
          `Получаете: ${cryptoAmount} ${currency}\n` +
          `Стоимость: ${fiatAmount.toFixed(2)} RUB`, 
          this._kb.mainReply(false)
        );
      }
      
      // Сохраняем данные в сессии
      ctx.session.buy = { ...ctx.session.buy, step: 'wallet', cryptoAmount, fiatAmount };
      
      // Формируем понятное сообщение
      const message = isRub 
        ? `💰 Вы ввели сумму в рублях: **${num} RUB**\n\n` +
          `💎 Получаете: **${cryptoAmount} ${currency}**\n` +
          `📊 Курс: 1 ${currency} = ${(priceUsdt * usdtRub).toFixed(2)} RUB\n` +
          `📝 Теперь отправьте адрес кошелька ${currency}.`
        : `💎 Вы ввели сумму в валюте: **${num} ${currency}**\n\n` +
          `💰 Стоимость: **${fiatAmount.toFixed(2)} RUB**\n` +
          `📊 Курс: 1 ${currency} = ${(priceUsdt * usdtRub).toFixed(2)} RUB\n` +
          `📝 Теперь отправьте адрес кошелька ${currency}.`;
      
      await ctx.reply(message, { 
        parse_mode: 'Markdown',
        reply_markup: this._kb.mainReply(false) 
      });
      
    } catch (error) {
      console.error('[buy] Ошибка при расчете курса:', error);
      console.error('[buy] Детали ошибки:', error instanceof Error ? error.stack : error);
      await ctx.reply(
        '❌ Ошибка при получении курса валют. Попробуйте позже или обратитесь к оператору.',
        this._kb.mainReply(false)
      );
    }
  }

  // Принимаем только "похожие на адрес" строки: без пробелов и длиной >=10
  @Hears(/^\S{10,}$/)
  async walletInput(@Ctx() ctx: any) {
    console.log('[buy] walletInput text:', ctx.message?.text, 'user:', ctx.from?.id);
    if (!ctx.session?.buy || ctx.session.buy.step !== 'wallet') return;
    // Если пользователь нажал системные кнопки или ввёл команду, не перехватываем
    const t = String(ctx.message.text || '');
    if (/^\//.test(t) || /Панель управления/i.test(t) || /Главное меню/i.test(t)) return;
    const currency = ctx.session.buy.currency as string;
    const address = String(ctx.message.text).trim();
    // Простая валидация по валютам
    const ok = this.validateWallet(currency, address);
    if (!ok) return ctx.reply('Некорректный адрес кошелька. Введите ещё раз.');
    const userId = Number(ctx.from.id);
    const { cryptoAmount, fiatAmount } = ctx.session.buy;
    const deal = await this._deals.createDeal(userId, currency, cryptoAmount, fiatAmount, address);
    await this._deals.setDealExpiration(deal.id, 15);
    // Назначаем первого доступного оператора и оповещаем его
    try {
      const operatorIds = await this._settings.getOperatorIds();
      const operatorId = operatorIds.length ? Number(operatorIds[0]) : null;
      if (operatorId) {
        await this._deals.updateDealStatus(deal.id, DealStatus.NEW, { operator_id: operatorId });
        try {
          await ctx.telegram.sendMessage(
            operatorId,
            `🆕 Новая заявка #${deal.id}\nВалюта: ${currency}\nСумма: ${cryptoAmount} ${currency}\nRUB: ${fiatAmount}\nКошелёк: ${address}`,
            {
              reply_markup: {
                inline_keyboard: [
                  [{ text: '📝 Инструкции', callback_data: `deal_send_instructions_${deal.id}` }],
                  [{ text: '✉️ Ответить', callback_data: `reply_deal_${deal.id}` }],
                  [{ text: '❌ Отменить', callback_data: `deal_operator_cancel_${deal.id}` }],
                ],
              },
            },
          );
        } catch {}
      }
    } catch {}
    ctx.session.buy = undefined;
    await ctx.reply(
      `✅ Заявка #${deal.id} создана. Ожидайте инструкции от оператора.\nСумма: ${fiatAmount} RUB\nКошелёк: ${address}`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: '💰 Мои сделки', callback_data: 'user_deals_panel' }],
            [{ text: '🏠 Главное меню', callback_data: 'main_menu' }],
          ],
        },
      },
    );
  }

  private validateWallet(currency: string, address: string): boolean {
    const a = address.trim();
    switch (currency.toUpperCase()) {
      case 'BTC':
        return /^([13][a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{39,59})$/.test(a);
      case 'LTC':
        return /^([LM3][a-km-zA-HJ-NP-Z1-9]{26,33}|ltc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{39,59})$/.test(a);
      default:
        return false;
    }
  }

  // Пользователь подтвердил оплату
  @Action('deal_user_paid')
  async onUserPaid(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const userId = Number(ctx.from.id);
    const deal = await this._deals.getActiveDeal(userId);
    if (!deal) return ctx.reply('Активная сделка не найдена.');
    await this._deals.updateDealStatus(deal.id, DealStatus.USER_CONFIRM_PAYMENT);
    await ctx.reply(`✅ Вы подтвердили оплату по сделке #${deal.id}. Ожидайте проверки оператором.`);
    if (deal.operator_id) {
      try {
        await ctx.telegram.sendMessage(
          deal.operator_id,
          `💰 Пользователь ${userId} подтвердил оплату по сделке #${deal.id}. Проверьте и завершите или отмените.`,
        );
      } catch {}
    }
  }

  // Пользователь отменил сделку
  @Action('deal_user_cancel')
  async onUserCancel(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const userId = Number(ctx.from.id);
    const deal = await this._deals.getActiveDeal(userId);
    if (!deal) return ctx.reply('Активная сделка не найдена.');
    await this._deals.cancelDeal(deal.id, 'user', 'Отмена пользователем');
    await ctx.reply(`❌ Вы отменили сделку #${deal.id}.`);
    if (deal.operator_id) {
      try {
        await ctx.telegram.sendMessage(deal.operator_id, `❌ Пользователь ${userId} отменил сделку #${deal.id}.`);
      } catch {}
    }
  }

  @Action(/^deal_send_instructions_(\d+)$/)
  async onDealSendInstructions(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const dealId = ctx.match[1];
    await ctx.reply(`📝 Отправка инструкций для сделки ${dealId}`);
  }

  @Action(/^reply_deal_(\d+)$/)
  async onReplyDeal(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const dealId = ctx.match[1];
    await ctx.reply(`✉️ Ответ на сделку ${dealId}`);
  }

  @Action(/^deal_operator_cancel_(\d+)$/)
  async onDealOperatorCancel(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const dealId = ctx.match[1];
    await ctx.reply(`❌ Оператор отменил сделку ${dealId}`);
  }
}


