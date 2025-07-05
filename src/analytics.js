import mixpanel from 'mixpanel';

// Класс для работы с аналитикой
class Analytics {
  constructor() {
    // Инициализация Mixpanel внутри класса
    const mixpanelToken = process.env.MIXPANEL_TOKEN || 'ea204e6aa617a10143a66e805c84791c';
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
      if (properties.user_id) {
        eventProperties.distinct_id = properties.user_id;
        eventProperties.$user_id = properties.user_id;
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
      // В Node.js версии Mixpanel используем track с distinct_id для установки свойств пользователя
      const userProperties = {
        ...properties,
        distinct_id: userId, // Используем userId как distinct_id для консистентности
        $user_id: userId,
        $set: properties // Mixpanel автоматически обработает $set
      };
      
      // Отправляем как обычное событие для отслеживания
      this.mixpanel.track('user_properties_set', userProperties);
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

      // В Node.js версии Mixpanel используем track с username как distinct_id
      const userProperties = {
        ...properties,
        distinct_id: username, // Используем username как distinct_id
        $user_id: userId,
        $username: username,
        $set: properties // Mixpanel автоматически обработает $set
      };
      
      // Отправляем как обычное событие для отслеживания
      this.mixpanel.track('user_properties_set_with_username', userProperties);
      console.log(`✅ Свойства пользователя установлены для @${username} (ID: ${userId})`);
    } catch (error) {
      console.error('Ошибка установки свойств пользователя с username:', error);
    }
  }

  // Увеличение счётчика событий пользователя (с userId как distinct_id)
  incrementUserProperty(userId, property, value = 1) {
    try {
      // В Node.js версии Mixpanel используем track с $add для увеличения свойств
      const incrementProperties = {
        distinct_id: userId,
        $user_id: userId,
        $add: { [property]: value }
      };
      
      // Отправляем как обычное событие для отслеживания
      this.mixpanel.track('user_property_incremented', incrementProperties);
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

      // В Node.js версии Mixpanel используем track с username как distinct_id
      const incrementProperties = {
        distinct_id: username,
        $user_id: userId,
        $username: username,
        $add: { [property]: value }
      };
      
      // Отправляем как обычное событие для отслеживания
      this.mixpanel.track('user_property_incremented_with_username', incrementProperties);
      console.log(`✅ Свойство пользователя увеличено: ${property} += ${value} для @${username} (ID: ${userId})`);
    } catch (error) {
      console.error('Ошибка увеличения свойства пользователя с username:', error);
    }
  }
}

// Создаём и экспортируем экземпляр
const analytics = new Analytics();

export default analytics; 