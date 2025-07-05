import mixpanel from 'mixpanel';

// Инициализация Mixpanel
const mixpanelInstance = mixpanel.init('ea204e6aa617a10143a66e805c84791c');

// Класс для работы с аналитикой
class Analytics {
  constructor() {
    this.mixpanel = mixpanelInstance;
  }

  // Отправка события
  track(eventName, properties = {}) {
    try {
      this.mixpanel.track(eventName, properties);
      console.log(`📊 Analytics: ${eventName}`, properties);
    } catch (error) {
      console.error('Ошибка отправки аналитики:', error);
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