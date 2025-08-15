import permissionsService from './permissions.service.js';

/**
 * Конфигурация всех обработчиков бота с их разрешениями
 * Используется для автоматической регистрации и проверки прав
 */

// Обработчики команд
const commandHandlers = {
  // Команды для операторов
  operator: {
    permission: 'operator',
    handler: async (ctx, pool) => {
      console.log('[FSM] Перед входом в сцену, pool:', !!pool, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
      await ctx.scene.enter('operator', { pool });
    }
  },
  
  // Команды для администраторов
  admin: {
    permission: 'admin_settings',
    handler: async (ctx) => {
      await ctx.reply('⚙️ Настройки\n\nВыберите действие:', {
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Управление операторами', callback_data: 'manage_operators' }],
            [{ text: '⚡ Команды управления', callback_data: 'admin_commands' }],
            [{ text: '⬅️ Назад', callback_data: 'admin_settings_back' }]
          ]
        }
      });
    }
  },
  
  adminmenu: {
    permission: 'adminmenu',
    handler: async (ctx) => {
      // Удаляем старую клавиатуру
      await ctx.reply(' ', { reply_markup: { remove_keyboard: true } });
      // Отправляем новую клавиатуру
      await ctx.reply('Тестовая клавиатура:', {
        reply_markup: {
          keyboard: [['⚙️ Настройки']],
          resize_keyboard: false,
          one_time_keyboard: false,
          persistent: true
        }
      });
    }
  },
  
  forcekeyboard: {
    permission: 'forcekeyboard',
    handler: async (ctx) => {
      await ctx.reply(' ', { reply_markup: { remove_keyboard: true } });
      await ctx.reply('Тестовая клавиатура:', {
        reply_markup: {
          keyboard: [['⚙️ Настройки']],
          resize_keyboard: true,
          one_time_keyboard: false,
          persistent: true
        }
      });
    }
  },
  
  // Команды для управления ролями
  users: {
    permission: 'manage_operators',
    handler: async (ctx) => {
      try {
        const users = await permissionsService.getAllUsersWithRoles();
        
        if (users.length === 0) {
          await ctx.reply('📝 Пользователи не найдены');
          return;
        }
        
        let message = '👥 Список пользователей:\n\n';
        users.forEach((user, index) => {
          const displayName = user.username ? `@${user.username}` : `${user.first_name || 'Пользователь'} ${user.last_name || ''}`.trim();
          const roles = Array.isArray(user.roles) ? user.roles.join(', ') : (user.roles || 'user');
          const lastActive = user.last_active ? new Date(user.last_active).toLocaleDateString('ru-RU') : 'Неизвестно';
          
          message += `${index + 1}. ${displayName}\n`;
          message += `   ID: ${user.telegram_id}\n`;
          message += `   Роли: ${roles}\n`;
          message += `   Активность: ${lastActive}\n\n`;
        });
        
        await ctx.reply(message);
      } catch (error) {
        console.error('[USERS] Ошибка получения списка пользователей:', error);
        await ctx.reply('❌ Ошибка получения списка пользователей');
      }
    }
  },
  
  roles: {
    permission: 'manage_operators',
    handler: async (ctx) => {
      try {
        const stats = await permissionsService.getRolesStatistics();
        
        let message = '🎭 Статистика ролей:\n\n';
        stats.forEach(role => {
          message += `• ${role.role_name}: ${role.users_count} пользователей\n`;
          message += `  ${role.description}\n\n`;
        });
        
        await ctx.reply(message);
      } catch (error) {
        console.error('[ROLES] Ошибка получения статистики ролей:', error);
        await ctx.reply('❌ Ошибка получения статистики ролей');
      }
    }
  },
  
  // Дополнительные команды
  myid: {
    permission: 'main_menu',
    handler: async (ctx) => {
      await ctx.reply(`🆔 Ваш Telegram ID: ${ctx.from.id}`);
    }
  },
  
  mainmenu: {
    permission: 'main_menu',
    handler: async (ctx) => {
      if (ctx.scene && ctx.scene.current) {
        await ctx.scene.leave();
      }
      const { sendMainMenu } = await import('../utils/send-main-menu.js');
      await sendMainMenu(ctx);
    }
  },
  
  set_commission: {
    permission: 'admin_settings',
    handler: async (ctx) => {
      ctx.session.awaitingCommissionInput = true;
      await ctx.reply('Введите процент комиссии (например: 0.05 для 5%):');
    }
  },
  
  get_commission: {
    permission: 'admin_settings',
    handler: async (ctx) => {
      try {
        const { getCommissionPercent } = await import('../utils/settings.pg.js');
        const commission = await getCommissionPercent();
        await ctx.reply(`📊 Текущая комиссия: ${(commission * 100).toFixed(2)}%`);
      } catch (error) {
        console.error('[GET_COMMISSION] Ошибка:', error);
        await ctx.reply('❌ Ошибка получения комиссии');
      }
    }
  }
};

// Обработчики действий (inline кнопки)
const actionHandlers = {
  admin_settings: {
    permission: 'admin_settings',
    handler: async (ctx) => {
      await ctx.editMessageText(
        '⚙️ Настройки\n\nВыберите действие:',
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Управление операторами', callback_data: 'manage_operators' }],
              [{ text: '⚡ Команды управления', callback_data: 'admin_commands' }],
              [{ text: '⬅️ Назад', callback_data: 'admin_settings_back' }]
            ]
          }
        }
      );
    }
  },
  
  admin_commands: {
    permission: 'admin_commands',
    handler: async (ctx) => {
      await ctx.editMessageText(
        '⚡ Команды управления\n\n' +
        'Используйте эти команды для управления ролями пользователей:\n\n' +
        '👥 <b>Просмотр пользователей</b>\n' +
        '<code>/users</code> - список всех пользователей с ролями\n\n' +
        '🎭 <b>Статистика ролей</b>\n' +
        '<code>/roles</code> - количество пользователей в каждой роли\n\n' +
        '➕ <b>Назначение ролей</b>\n' +
        '<code>/role_123456789_admin</code> - назначить роль admin\n' +
        '<code>/role_123456789_operator</code> - назначить роль operator\n\n' +
        '➖ <b>Удаление ролей</b>\n' +
        '<code>/unrole_123456789_admin</code> - удалить роль admin\n\n' +
        '🔄 <b>Обновление прав</b>\n' +
        '<code>/refresh_123456789</code> - обновить права пользователя\n\n' +
        '💡 <b>Примеры использования:</b>\n' +
        '• <code>/role_987654321_operator</code> - назначить роль оператора\n' +
        '• <code>/unrole_555666777_admin</code> - удалить роль администратора\n' +
        '• <code>/refresh_123456789</code> - обновить права пользователя',
        {
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [
              [{ text: '⬅️ Назад к настройкам', callback_data: 'admin_settings' }]
            ]
          }
        }
      );
    }
  },
  
  manage_operators: {
    permission: 'manage_operators',
    handler: async (ctx) => {
      await ctx.answerCbQuery();
      await ctx.scene.enter('manage_operators');
    }
  },
  
  admin_settings_back: {
    permission: 'admin_settings',
    handler: async (ctx) => {
      // Возвращаемся в главное меню
      const { sendMainMenu } = await import('../utils/send-main-menu.js');
      await sendMainMenu(ctx);
    }
  },
  
  operator_panel: {
    permission: 'operator_panel',
    handler: async (ctx, pool) => {
      if (ctx.scene) {
        await ctx.scene.leave();
      }
      console.log('[FSM] Перед входом в сцену, pool:', !!pool, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
      await ctx.scene.enter('operator', { pool });
    }
  },
  
  main_menu: {
    permission: 'main_menu',
    handler: async (ctx) => {
      if (ctx.scene && ctx.scene.current) {
        await ctx.scene.leave();
      }
      const { sendMainMenu } = await import('../utils/send-main-menu.js');
      await sendMainMenu(ctx);
    }
  }
};

// Обработчики текста (кнопки reply клавиатуры)
const textHandlers = {
  '⚙️ Настройки': {
    permission: 'admin_settings',
    handler: async (ctx) => {
      await ctx.reply('⚙️ Настройки\n\nВыберите действие:', {
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Управление операторами', callback_data: 'manage_operators' }],
            [{ text: '⚡ Команды управления', callback_data: 'admin_commands' }],
            [{ text: '⬅️ Назад', callback_data: 'admin_settings_back' }]
          ]
        }
      });
    }
  },
  
  '👨‍💼 Панель управления': {
    permission: 'operator_panel',
    handler: async (ctx, pool) => {
      if (ctx.scene && ctx.scene.current) {
        await ctx.scene.leave();
      }
      console.log('[FSM] Перед входом в сцену, pool:', !!pool, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
      await ctx.scene.enter('operator', { pool });
    }
  },
  
  '🏠 Главное меню': {
    permission: 'main_menu',
    handler: async (ctx) => {
      if (ctx.scene) {
        await ctx.scene.leave();
      }
      const { sendMainMenu } = await import('../utils/send-main-menu.js');
      await sendMainMenu(ctx);
    }
  }
};

// Обработчики регулярных выражений
const regexHandlers = {
  // Команда для выплаты реферального начисления
  '^pay_earning_(\\d+)$': {
    permission: 'operator_panel',
    handler: async (ctx) => {
      const earningId = parseInt(ctx.match[1]);
      
      try {
        const { markEarningAsPaid } = await import('../referral-earnings.pg.js');
        await markEarningAsPaid(earningId);
        await ctx.reply(`✅ Выплата #${earningId} успешно обработана`);
      } catch (error) {
        console.error(`[PAY_EARNING] Ошибка выплаты #${earningId}:`, error);
        await ctx.reply(`❌ Ошибка выплаты: ${error.message}`);
      }
    }
  },
  
  // Команда для назначения роли
  '^role_(\\d+)_(\\w+)$': {
    permission: 'manage_operators',
    handler: async (ctx) => {
      const userId = ctx.match[1];
      const roleName = ctx.match[2];
      
      try {
        await permissionsService.updateUserRole(userId, roleName, ctx.from.id);
        await ctx.reply(`✅ Роль '${roleName}' назначена пользователю ${userId}`);
      } catch (error) {
        console.error(`[ROLE] Ошибка назначения роли ${roleName} пользователю ${userId}:`, error);
        await ctx.reply(`❌ Ошибка назначения роли: ${error.message}`);
      }
    }
  },
  
  // Команда для удаления роли
  '^unrole_(\\d+)_(\\w+)$': {
    permission: 'manage_operators',
    handler: async (ctx) => {
      const userId = ctx.match[1];
      const roleName = ctx.match[2];
      
      try {
        const removed = await permissionsService.removeUserRole(userId, roleName);
        if (removed) {
          await ctx.reply(`✅ Роль '${roleName}' удалена у пользователя ${userId}`);
        } else {
          await ctx.reply(`ℹ️ Роль '${roleName}' не была назначена пользователю ${userId}`);
        }
      } catch (error) {
        console.error(`[UNROLE] Ошибка удаления роли ${roleName} у пользователя ${userId}:`, error);
        await ctx.reply(`❌ Ошибка удаления роли: ${error.message}`);
      }
    }
  },
  
  // Команда для обновления прав
  '^refresh_(\\d+)$': {
    permission: 'manage_operators',
    handler: async (ctx) => {
      const userId = ctx.match[1];
      
      try {
        await permissionsService.refreshUserPermissions(userId);
        await ctx.reply(`✅ Права пользователя ${userId} обновлены`);
      } catch (error) {
        console.error(`[REFRESH] Ошибка обновления прав пользователя ${userId}:`, error);
        await ctx.reply(`❌ Ошибка обновления прав: ${error.message}`);
      }
    }
  }
};

// Экспортируем все конфигурации
export const handlersConfig = {
  commands: commandHandlers,
  actions: actionHandlers,
  text: textHandlers,
  regex: regexHandlers
};

// Функция для получения всех разрешений из конфигурации
export function getAllRequiredPermissions() {
  const permissions = new Set();
  
  Object.values(commandHandlers).forEach(handler => {
    permissions.add(handler.permission);
  });
  
  Object.values(actionHandlers).forEach(handler => {
    permissions.add(handler.permission);
  });
  
  Object.values(textHandlers).forEach(handler => {
    permissions.add(handler.permission);
  });
  
  Object.values(regexHandlers).forEach(handler => {
    permissions.add(handler.permission);
  });
  
  return Array.from(permissions);
}
