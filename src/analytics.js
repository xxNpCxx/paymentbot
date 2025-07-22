import mixpanel from 'mixpanel';
import { getCommissionPercent } from './utils/settings.pg.js';

// Класс для работы с аналитикой
class Analytics {
  constructor() {
    // Инициализация Mixpanel внутри класса
    const mixpanelToken = process.env.MIXPANEL_TOKEN;
    this.mixpanel = mixpanel.init(mixpanelToken);
    
    // Проверяем инициализацию
    if (!this.mixpanel) {
      console.error('❌ Ошибка инициализации Mixpanel');
    } else {
      console.log('✅ Mixpanel инициализирован успешно');
    }
    
    // Защищаем метод track от undefined событий
    const originalTrack = this.mixpanel.track;
    this.mixpanel.track = (eventName, properties) => {
      // Проверяем все возможные случаи undefined
      if (!eventName || 
          eventName === 'undefined' || 
          eventName === 'null' || 
          eventName === '' ||
          typeof eventName !== 'string') {
        
        console.error('🚨 БЛОКИРОВАН ВЫЗОВ mixpanel.track:');
        console.error('   - eventName:', eventName);
        console.error('   - properties:', properties);
        console.error('   - stack:', new Error().stack);
        console.error('   - Время:', new Date().toISOString());
        
        // Вместо отправки undefined события, отправляем событие с информацией об ошибке
        const errorEvent = {
          event: 'blocked_undefined_event',
          properties: {
            original_event: eventName,
            original_properties: properties,
            blocked_at: new Date().toISOString(),
            reason: 'undefined_event_name',
            stack_trace: new Error().stack
          }
        };
        
        return originalTrack.call(this.mixpanel, errorEvent.event, errorEvent.properties);
      }
      
      // Если все нормально, отправляем событие
      return originalTrack.call(this.mixpanel, eventName, properties);
    };
  }

  // Отправка события
  track(eventName, properties = {}) {
    try {
      // Добавляем отладку
      console.log(`🔍 Отправляем событие: "${eventName}"`, properties);
      
      // Проверяем, что eventName не undefined и не пустой
      if (!eventName || eventName === 'undefined' || eventName === 'null' || eventName === '') {
        console.error('❌ Ошибка: eventName is undefined, null, or empty');
        // Вместо возврата, используем fallback название
        eventName = 'unknown_event';
        console.log('🔄 Используем fallback название: unknown_event');
      }
      
      // Добавляем distinct_id если есть user_id
      const eventProperties = { ...properties };
      if (properties.user_id !== undefined && properties.user_id !== null && properties.user_id !== '') {
        eventProperties.distinct_id = properties.user_id.toString();
        eventProperties.$user_id = properties.user_id;
        console.log(`🔧 Установлен distinct_id: ${eventProperties.distinct_id} для user_id: ${properties.user_id}`);
      } else {
        console.warn(`⚠️ Не удалось установить distinct_id для user_id: ${properties.user_id}`);
      }
      
      this.mixpanel.track(eventName, eventProperties);
      console.log(`✅ Analytics отправлено: ${eventName} с distinct_id: ${eventProperties.distinct_id || 'нет'}`);
    } catch (error) {
      console.error('❌ Ошибка отправки аналитики:', error);
    }
  }

  // Отправка события с данными пользователя
  trackUserEvent(eventName, userId, properties = {}) {
    const eventData = {
      ...properties,
      user_id: userId,
      timestamp: new Date().toISOString(),
      platform: 'telegram'
    };
    this.track(eventName, eventData);
  }

  // Отправка события с полными данными пользователя
  trackUserEventWithDetails(eventName, userId, username = null, properties = {}) {
    const eventData = {
      ...properties,
      user_id: userId,
      username: username,
      has_username: !!username,
      timestamp: new Date().toISOString(),
      platform: 'telegram'
    };
    this.track(eventName, eventData);
  }

  // Отслеживание начала сессии
  trackSessionStart(userId, username = null) {
    this.trackUserEvent('session_start', userId, {
      username,
      session_id: this.generateSessionId()
    });
  }

  // Отслеживание нажатия кнопки
  trackButtonClick(userId, buttonName, context = {}) {
    this.trackUserEvent('button_click', userId, {
      button_name: buttonName,
      button_type: this.getButtonType(buttonName),
      button_category: this.getButtonCategory(buttonName),
      ...context
    });
  }

  // Отслеживание нажатия кнопки с деталями пользователя
  trackButtonClickWithDetails(userId, username, buttonName, context = {}) {
    this.trackUserEventWithDetails('button_click', userId, username, {
      button_name: buttonName,
      button_type: this.getButtonType(buttonName),
      button_category: this.getButtonCategory(buttonName),
      ...context
    });
  }

  // Отслеживание начала процесса покупки
  trackPurchaseStart(userId, currency, amount = null) {
    this.trackUserEvent('purchase_start', userId, {
      currency,
      amount,
      step: 'start'
    });
  }

  // Отслеживание шага в процессе покупки
  trackPurchaseStep(userId, step, currency, stepData = {}) {
    this.trackUserEvent('purchase_step', userId, {
      step,
      currency,
      ...stepData
    });
  }

  // Отслеживание завершения покупки
  trackPurchaseComplete(userId, currency, amount, success = true, error = null) {
    this.trackUserEvent('purchase_complete', userId, {
      currency,
      amount,
      success,
      error: error?.message || null
    });
  }

  // Отслеживание времени, проведённого на шаге
  trackStepTime(userId, step, currency, timeSpentMs) {
    this.trackUserEvent('step_time', userId, {
      step,
      currency,
      time_spent_ms: timeSpentMs,
      time_spent_seconds: Math.round(timeSpentMs / 1000)
    });
  }

  // Отслеживание ошибок
  trackError(userId, error, context = {}) {
    this.trackUserEvent('error', userId, {
      error_message: error.message,
      error_stack: error.stack,
      ...context
    });
  }

  // Отслеживание обращения в поддержку
  trackSupportRequest(userId, reason = null) {
    this.trackUserEvent('support_request', userId, {
      reason
    });
  }

  // Отслеживание просмотра правил
  trackRulesView(userId) {
    this.trackUserEvent('rules_view', userId);
  }

  // Отслеживание заявки на продажу
  trackSellRequest(userId, currency) {
    this.trackUserEvent('sell_request', userId, {
      currency
    });
  }

  // Генерация уникального ID сессии
  generateSessionId() {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Определение типа кнопки
  getButtonType(buttonName) {
    if (buttonName.startsWith('buy_')) return 'purchase';
    if (buttonName.startsWith('sell_')) return 'sell';
    if (buttonName === 'support') return 'support';
    if (buttonName === 'rules') return 'info';
    if (buttonName === 'main_menu') return 'navigation';
    if (buttonName === 'buy_cancel') return 'cancel';
    if (buttonName === 'buy_pay') return 'payment';
    if (buttonName === 'buy_confirm') return 'confirmation';
    return 'other';
  }

  // Определение категории кнопки
  getButtonCategory(buttonName) {
    if (buttonName.startsWith('buy_') || buttonName === 'buy_pay' || buttonName === 'buy_confirm') {
      return 'purchase_flow';
    }
    if (buttonName === 'sell_btc') return 'sell_flow';
    if (buttonName === 'support') return 'help';
    if (buttonName === 'rules') return 'information';
    if (buttonName === 'main_menu' || buttonName === 'buy_cancel') return 'navigation';
    return 'general';
  }

  // Установка свойств пользователя (с userId как distinct_id)
  setUserProperties(userId, properties) {
    try {
      // В Node.js версии Mixpanel используем people.set для установки свойств пользователя
      const userProperties = {
        ...properties,
        $user_id: userId,
        $time: new Date().toISOString()
      };
      
      // Используем people.set для установки свойств пользователя
      this.mixpanel.people.set(userId, userProperties);
      console.log(`✅ Свойства пользователя установлены для ${userId}`);
    } catch (error) {
      console.error('Ошибка установки свойств пользователя:', error);
    }
  }

  // Установка свойств пользователя с username как distinct_id
  setUserPropertiesWithUsername(userId, username, properties) {
    try {
      // Проверяем, что username существует
      if (!username) {
        console.warn('⚠️ Username не предоставлен, используем userId');
        return this.setUserProperties(userId, properties);
      }

      // В Node.js версии Mixpanel используем people.set с username как distinct_id
      const userProperties = {
        ...properties,
        $user_id: userId,
        $username: username,
        $time: new Date().toISOString()
      };
      
      // Используем people.set для установки свойств пользователя
      this.mixpanel.people.set(username, userProperties);
      console.log(`✅ Свойства пользователя установлены для @${username} (ID: ${userId})`);
    } catch (error) {
      console.error('Ошибка установки свойств пользователя с username:', error);
    }
  }

  // Увеличение счётчика событий пользователя (с userId как distinct_id)
  incrementUserProperty(userId, property, value = 1) {
    try {
      // В Node.js версии Mixpanel используем people.increment для увеличения свойств
      this.mixpanel.people.increment(userId, property, value);
      console.log(`✅ Свойство пользователя увеличено: ${property} += ${value} для ${userId}`);
    } catch (error) {
      console.error('Ошибка увеличения свойства пользователя:', error);
    }
  }

  // Увеличение счётчика событий пользователя с username как distinct_id
  incrementUserPropertyWithUsername(userId, username, property, value = 1) {
    try {
      // Проверяем, что username существует
      if (!username) {
        console.warn('⚠️ Username не предоставлен, используем userId');
        return this.incrementUserProperty(userId, property, value);
      }

      // В Node.js версии Mixpanel используем people.increment с username как distinct_id
      this.mixpanel.people.increment(username, property, value);
      console.log(`✅ Свойство пользователя увеличено: ${property} += ${value} для @${username} (ID: ${userId})`);
    } catch (error) {
      console.error('Ошибка увеличения свойства пользователя с username:', error);
    }
  }

  // Отслеживание начала платежа (Payment Intent Created)
  trackPaymentIntentCreated(userId, username, currency, amount, paymentMethod = null) {
    this.trackUserEventWithDetails('payment_intent_created', userId, username, {
      currency: currency.toUpperCase(),
      amount: amount,
      amount_cents: Math.round(amount * 100),
      payment_method: paymentMethod,
      step: 'payment_initiated',
      event_category: 'payment',
      event_type: 'intent_created'
    });
  }

  // Отслеживание подтверждения платежа (Payment Intent Succeeded)
  trackPaymentIntentSucceeded(userId, username, currency, amount, paymentMethod = null, transactionId = null) {
    this.trackUserEventWithDetails('payment_intent_succeeded', userId, username, {
      currency: currency.toUpperCase(),
      amount: amount,
      amount_cents: Math.round(amount * 100),
      payment_method: paymentMethod,
      transaction_id: transactionId,
      step: 'payment_completed',
      event_category: 'payment',
      event_type: 'intent_succeeded',
      success: true
    });
  }

  // Отслеживание неудачного платежа (Payment Intent Failed)
  trackPaymentIntentFailed(userId, username, currency, amount, error, paymentMethod = null) {
    this.trackUserEventWithDetails('payment_intent_failed', userId, username, {
      currency: currency.toUpperCase(),
      amount: amount,
      amount_cents: Math.round(amount * 100),
      payment_method: paymentMethod,
      error_code: error.code,
      error_message: error.message,
      error_type: error.type,
      step: 'payment_failed',
      event_category: 'payment',
      event_type: 'intent_failed',
      success: false
    });
  }

  // Отслеживание отмены платежа (Payment Intent Canceled)
  trackPaymentIntentCanceled(userId, username, currency, amount, reason = null) {
    this.trackUserEventWithDetails('payment_intent_canceled', userId, username, {
      currency: currency.toUpperCase(),
      amount: amount,
      amount_cents: Math.round(amount * 100),
      cancellation_reason: reason,
      step: 'payment_canceled',
      event_category: 'payment',
      event_type: 'intent_canceled',
      success: false
    });
  }

  // Отслеживание отмены покупки пользователем
  trackPurchaseCancelled(userId, username, currency, amount = null, step = null, reason = 'user_cancelled') {
    this.trackUserEventWithDetails('purchase_cancelled', userId, username, {
      currency: currency ? currency.toUpperCase() : null,
      amount: amount,
      amount_cents: amount ? Math.round(amount * 100) : null,
      cancellation_reason: reason,
      step: step || 'unknown',
      event_category: 'purchase',
      event_type: 'cancelled',
      success: false,
      user_initiated: true
    });
  }

  // Отслеживание выбора способа оплаты
  trackPaymentMethodSelected(userId, username, paymentMethod, currency, amount) {
    this.trackUserEventWithDetails('payment_method_selected', userId, username, {
      payment_method: paymentMethod,
      currency: currency.toUpperCase(),
      amount: amount,
      step: 'payment_method_selection',
      event_category: 'payment',
      event_type: 'method_selected'
    });
  }

  // Отслеживание попытки повторного платежа
  trackPaymentRetry(userId, username, currency, amount, attemptNumber, previousError = null) {
    this.trackUserEventWithDetails('payment_retry', userId, username, {
      currency: currency.toUpperCase(),
      amount: amount,
      attempt_number: attemptNumber,
      previous_error: previousError,
      step: 'payment_retry',
      event_category: 'payment',
      event_type: 'retry'
    });
  }

  // Отслеживание успешной покупки криптовалюты
  trackCryptoPurchaseCompleted(userId, username, cryptoCurrency, fiatAmount, cryptoAmount, exchangeRate) {
    this.trackUserEventWithDetails('crypto_purchase_completed', userId, username, {
      crypto_currency: cryptoCurrency.toUpperCase(),
      fiat_amount: fiatAmount,
      crypto_amount: cryptoAmount,
      exchange_rate: exchangeRate,
      step: 'purchase_completed',
      event_category: 'crypto_purchase',
      event_type: 'completed',
      success: true
    });
  }

  // Отслеживание времени обработки платежа
  trackPaymentProcessingTime(userId, username, processingTimeMs, currency, amount) {
    this.trackUserEventWithDetails('payment_processing_time', userId, username, {
      processing_time_ms: processingTimeMs,
      processing_time_seconds: Math.round(processingTimeMs / 1000),
      currency: currency.toUpperCase(),
      amount: amount,
      event_category: 'performance',
      event_type: 'processing_time'
    });
  }

  // Отслеживание создания реферального начисления
  async trackReferralEarningCreated(referrerId, username, dealId, dealAmount, commissionAmount, currency) {
    const commission_rate = await getCommissionPercent();
    this.trackUserEventWithDetails('referral_earning_created', referrerId, username, {
      deal_id: dealId,
      deal_amount: dealAmount,
      commission_amount: commissionAmount,
      commission_rate,
      currency: currency.toUpperCase(),
      event_category: 'referral',
      event_type: 'earning_created'
    });
  }

  // Отслеживание запроса выплаты реферальных начислений
  trackReferralWithdrawalRequested(userId, username, pendingAmount, pendingCount) {
    this.trackUserEventWithDetails('referral_withdrawal_requested', userId, username, {
      pending_amount: pendingAmount,
      pending_count: pendingCount,
      event_category: 'referral',
      event_type: 'withdrawal_requested'
    });
  }

  // Отслеживание выплаты реферального начисления
  trackReferralEarningPaid(referrerId, username, earningId, commissionAmount, dealId) {
    this.trackUserEventWithDetails('referral_earning_paid', referrerId, username, {
      earning_id: earningId,
      commission_amount: commissionAmount,
      deal_id: dealId,
      event_category: 'referral',
      event_type: 'earning_paid'
    });
  }

  // Отслеживание отмены реферального начисления
  trackReferralEarningCancelled(referrerId, username, earningId, dealId, reason) {
    this.trackUserEventWithDetails('referral_earning_cancelled', referrerId, username, {
      earning_id: earningId,
      deal_id: dealId,
      cancellation_reason: reason,
      event_category: 'referral',
      event_type: 'earning_cancelled'
    });
  }

  // Отслеживание просмотра реферальных начислений
  trackReferralEarningsViewed(userId, username, totalEarnings, pendingAmount) {
    this.trackUserEventWithDetails('referral_earnings_viewed', userId, username, {
      total_earnings: totalEarnings,
      pending_amount: pendingAmount,
      event_category: 'referral',
      event_type: 'earnings_viewed'
    });
  }
}

// Создаём и экспортируем экземпляр
const analytics = new Analytics();

export default analytics; 