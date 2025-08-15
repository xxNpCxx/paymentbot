-- Миграция: создание системы ролевого доступа
-- Создаем таблицу ролей
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Создаем таблицу разрешений (команды и кнопки меню)
CREATE TABLE IF NOT EXISTS permissions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL, -- 'command', 'button', 'menu'
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Создаем таблицу связи ролей и разрешений
CREATE TABLE IF NOT EXISTS role_permissions (
    id SERIAL PRIMARY KEY,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    granted_at TIMESTAMP DEFAULT NOW(),
    granted_by INTEGER, -- ID пользователя, который выдал разрешение
    UNIQUE(role_id, permission_id)
);

-- Создаем таблицу связи пользователей и ролей
CREATE TABLE IF NOT EXISTS user_roles (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    granted_at TIMESTAMP DEFAULT NOW(),
    granted_by INTEGER, -- ID пользователя, который выдал роль
    expires_at TIMESTAMP, -- Время истечения роли (NULL = бессрочно)
    UNIQUE(user_id, role_id)
);

-- Создаем таблицу кеша прав доступа
CREATE TABLE IF NOT EXISTS permissions_cache (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
    permissions_data JSONB NOT NULL, -- Кешированные права пользователя
    cached_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP DEFAULT (NOW() + INTERVAL '1 hour'),
    UNIQUE(user_id)
);

-- Создаем индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON user_roles(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id ON role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id ON role_permissions(permission_id);
CREATE INDEX IF NOT EXISTS idx_permissions_cache_user_id ON permissions_cache(user_id);
CREATE INDEX IF NOT EXISTS idx_permissions_cache_expires_at ON permissions_cache(expires_at);

-- Вставляем базовые роли
INSERT INTO roles (name, description) VALUES
    ('owner', 'Владелец бота - полный доступ'),
    ('admin', 'Администратор - управление пользователями и настройками'),
    ('operator', 'Оператор - обработка сделок и поддержка'),
    ('user', 'Обычный пользователь - базовый функционал')
ON CONFLICT (name) DO NOTHING;

-- Вставляем базовые разрешения
INSERT INTO permissions (name, display_name, description, category) VALUES
    -- Команды
    ('start', 'Команда /start', 'Доступ к команде /start', 'command'),
    ('help', 'Команда /help', 'Доступ к команде /help', 'command'),
    ('myid', 'Команда /myid', 'Доступ к команде /myid', 'command'),
    ('operator', 'Команда /operator', 'Доступ к панели оператора', 'command'),
    ('adminmenu', 'Команда /adminmenu', 'Доступ к админ меню', 'command'),
    ('forcekeyboard', 'Команда /forcekeyboard', 'Принудительная установка клавиатуры', 'command'),
    
    -- Кнопки меню
    ('main_menu', 'Главное меню', 'Доступ к главному меню', 'button'),
    ('buy_crypto', 'Покупка криптовалюты', 'Доступ к покупке криптовалюты', 'button'),
    ('my_deals', 'Мои сделки', 'Доступ к просмотру сделок', 'button'),
    ('referral_system', 'Реферальная система', 'Доступ к реферальной системе', 'button'),
    ('support', 'Поддержка', 'Доступ к поддержке', 'button'),
    ('rules', 'Правила', 'Доступ к правилам', 'button'),
    ('sell_btc', 'Продажа BTC', 'Доступ к продаже BTC', 'button'),
    ('news_channel', 'Новостной канал', 'Доступ к новостному каналу', 'button'),
    ('reviews', 'Отзывы', 'Доступ к отзывам', 'button'),
    ('operator_panel', 'Панель оператора', 'Доступ к панели оператора', 'button'),
    ('admin_settings', 'Настройки администратора', 'Доступ к настройкам администратора', 'button'),
    ('admin_commands', 'Команды управления', 'Доступ к командам управления ролями', 'button'),
    ('manage_operators', 'Управление операторами', 'Доступ к управлению операторами', 'button'),
    
    -- Команды
    ('operator', 'Панель оператора', 'Доступ к команде /operator', 'command'),
    ('adminmenu', 'Админ меню', 'Доступ к команде /adminmenu', 'command'),
    ('forcekeyboard', 'Принудительная клавиатура', 'Доступ к команде /forcekeyboard', 'command'),
    
    -- Меню
    ('buy_menu', 'Меню покупки', 'Доступ к меню покупки', 'menu'),
    ('deals_menu', 'Меню сделок', 'Доступ к меню сделок', 'menu'),
    ('operator_menu', 'Меню оператора', 'Доступ к меню оператора', 'menu'),
    ('admin_menu', 'Меню администратора', 'Доступ к меню администратора', 'menu')
ON CONFLICT (name) DO NOTHING;

-- Связываем роли с разрешениями
-- Owner - все разрешения
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'owner'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Admin - все разрешения кроме owner-специфичных
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'admin' AND p.name NOT IN ('owner_specific')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Operator - базовые + операторские разрешения
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'operator' AND p.name IN (
    'start', 'help', 'myid', 'main_menu', 'buy_crypto', 'my_deals', 
    'referral_system', 'support', 'rules', 'sell_btc', 'news_channel', 
    'reviews', 'operator_panel', 'operator', 'buy_menu', 'deals_menu', 'operator_menu'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- User - базовые разрешения
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'user' AND p.name IN (
    'start', 'help', 'myid', 'main_menu', 'buy_crypto', 'my_deals', 
    'referral_system', 'support', 'rules', 'sell_btc', 'news_channel', 'reviews'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Функция для обновления времени изменения
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Триггеры для автоматического обновления времени
CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_permissions_updated_at BEFORE UPDATE ON permissions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Функция для очистки устаревшего кеша
CREATE OR REPLACE FUNCTION cleanup_expired_cache()
RETURNS void AS $$
BEGIN
    DELETE FROM permissions_cache WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Создаем представление для удобного просмотра прав пользователей
CREATE OR REPLACE VIEW user_permissions_view AS
SELECT 
    u.telegram_id,
    u.username,
    u.first_name,
    u.last_name,
    r.name as role_name,
    r.description as role_description,
    p.name as permission_name,
    p.display_name as permission_display_name,
    p.category as permission_category,
    ur.granted_at as role_granted_at,
    ur.expires_at as role_expires_at
FROM users u
LEFT JOIN user_roles ur ON u.telegram_id = ur.user_id
LEFT JOIN roles r ON ur.role_id = r.id
LEFT JOIN role_permissions rp ON r.id = rp.role_id
LEFT JOIN permissions p ON rp.permission_id = p.id
WHERE p.is_active = true OR p.is_active IS NULL
ORDER BY u.telegram_id, r.name, p.category, p.name;
