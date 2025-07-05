import mixpanel from 'mixpanel';

// Инициализация Mixpanel
const mixpanelInstance = mixpanel.init('ea204e6aa617a10143a66e805c84791c');

// Проверяем инициализацию
if (!mixpanelInstance) {
  console.error('❌ Ошибка инициализации Mixpanel');
} else {
  console.log('✅ Mixpanel инициализирован успешно');
}

// Класс для работы с аналитикой
class Analytics {
  constructor() {
    this.mixpanel = mixpanelInstance;
    
    // Проверяем, что mixpanel доступен
    if (!this.mixpanel) {
      console.error('❌ Mixpanel не инициализирован в конструкторе');
    }
  }

  // Отправка события
  track(eventName, properties = {}) {
    try {
      // Добавляем отладку
      console.log(`🔍 Отправляем событие: "${eventName}"`, properties);
      
      // Проверяем, что eventName не undefined
      if (!eventName || eventName === 'undefined') {
        console.error('❌ Ошибка: eventName is undefined or empty');
        return;
      }
      
      this.mixpanel.track(eventName, properties);
      console.log(`✅ Analytics отправлено: ${eventName}`);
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

  // Установка свойств пользователя
  setUserProperties(userId, properties) {
    try {
      this.mixpanel.people.set(userId, properties);
    } catch (error) {
      console.error('Ошибка установки свойств пользователя:', error);
    }
  }

  // Увеличение счётчика событий пользователя
  incrementUserProperty(userId, property, value = 1) {
    try {
      this.mixpanel.people.increment(userId, property, value);
    } catch (error) {
      console.error('Ошибка увеличения свойства пользователя:', error);
    }
  }
}

// Создаём и экспортируем экземпляр
const analytics = new Analytics();

export default analytics; 