-- Миграция: создание трехуровневой реферальной системы
-- Создаем таблицу для многоуровневых реферальных связей
CREATE TABLE IF NOT EXISTS referral_levels (
    id SERIAL PRIMARY KEY,
    referrer_id BIGINT NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
    referred_id BIGINT NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
    level INTEGER NOT NULL CHECK (level IN (1, 2, 3)), -- Уровень реферала (1, 2, 3)
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(referrer_id, referred_id, level)
);

-- Создаем таблицу для настройки процентов реферальных комиссий
CREATE TABLE IF NOT EXISTS referral_commission_settings (
    id SERIAL PRIMARY KEY,
    level INTEGER NOT NULL UNIQUE CHECK (level IN (1, 2, 3)),
    commission_percent NUMERIC(5,4) NOT NULL DEFAULT 0.01, -- Процент комиссии (0.0001 = 0.01%)
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Создаем таблицу для заявок на вывод реферальных средств
CREATE TABLE IF NOT EXISTS referral_withdrawal_requests (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
    amount NUMERIC(10,2) NOT NULL CHECK (amount >= 10000), -- Минимальная сумма 10,000
    currency VARCHAR(10) NOT NULL DEFAULT 'RUB',
    withdrawal_details TEXT NOT NULL, -- Реквизиты для вывода
    user_instructions TEXT NOT NULL, -- Инструкции от пользователя
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'PAID')),
    moderator_id BIGINT REFERENCES users(telegram_id), -- ID модератора, обработавшего заявку
    moderator_notes TEXT, -- Заметки модератора
    processed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Создаем таблицу для логирования операций с заявками на вывод
CREATE TABLE IF NOT EXISTS withdrawal_request_logs (
    id SERIAL PRIMARY KEY,
    request_id INTEGER NOT NULL REFERENCES referral_withdrawal_requests(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL, -- 'CREATED', 'APPROVED', 'REJECTED', 'PAID', 'MODERATOR_NOTES'
    actor_user_id BIGINT REFERENCES users(telegram_id),
    meta JSONB, -- Дополнительные данные
    created_at TIMESTAMP DEFAULT NOW()
);

-- Создаем индексы для производительности
CREATE INDEX IF NOT EXISTS idx_referral_levels_referrer_id ON referral_levels(referrer_id);
CREATE INDEX IF NOT EXISTS idx_referral_levels_referred_id ON referral_levels(referred_id);
CREATE INDEX IF NOT EXISTS idx_referral_levels_level ON referral_levels(level);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_user_id ON referral_withdrawal_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_status ON referral_withdrawal_requests(status);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_created_at ON referral_withdrawal_requests(created_at);
CREATE INDEX IF NOT EXISTS idx_withdrawal_request_logs_request_id ON withdrawal_request_logs(request_id);

-- Вставляем настройки по умолчанию для процентов комиссий
INSERT INTO referral_commission_settings (level, commission_percent) VALUES
    (1, 0.01), -- 1% для первого уровня
    (2, 0.002), -- 0.2% для второго уровня
    (3, 0.001) -- 0.1% для третьего уровня
ON CONFLICT (level) DO NOTHING;

-- Создаем представление для удобного просмотра реферальной структуры
CREATE OR REPLACE VIEW referral_structure_view AS
SELECT 
    u1.telegram_id as referrer_id,
    u1.username as referrer_username,
    u1.first_name as referrer_first_name,
    u2.telegram_id as referred_id,
    u2.username as referred_username,
    u2.first_name as referred_first_name,
    rl.level,
    rcs.commission_percent,
    rl.created_at as referral_date
FROM referral_levels rl
JOIN users u1 ON rl.referrer_id = u1.telegram_id
JOIN users u2 ON rl.referred_id = u2.telegram_id
JOIN referral_commission_settings rcs ON rl.level = rcs.level
WHERE rcs.is_active = true
ORDER BY rl.referrer_id, rl.level, rl.created_at;

-- Создаем представление для статистики реферальных уровней
CREATE OR REPLACE VIEW referral_level_stats_view AS
SELECT 
    rl.referrer_id,
    rl.level,
    COUNT(*) as referral_count,
    rcs.commission_percent
FROM referral_levels rl
JOIN referral_commission_settings rcs ON rl.level = rcs.level
WHERE rcs.is_active = true
GROUP BY rl.referrer_id, rl.level, rcs.commission_percent
ORDER BY rl.referrer_id, rl.level;

-- Триггер для автоматического обновления updated_at
CREATE TRIGGER update_referral_commission_settings_updated_at 
    BEFORE UPDATE ON referral_commission_settings 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_withdrawal_requests_updated_at 
    BEFORE UPDATE ON referral_withdrawal_requests 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Функция для создания многоуровневых реферальных связей
CREATE OR REPLACE FUNCTION create_multi_level_referrals(
    p_referrer_id BIGINT,
    p_referred_id BIGINT
) RETURNS void AS $$
DECLARE
    v_level1_referrer BIGINT;
    v_level2_referrer BIGINT;
BEGIN
    -- Проверяем, что пользователи не одинаковые
    IF p_referrer_id = p_referred_id THEN
        RETURN;
    END IF;
    
    -- Создаем связь первого уровня
    INSERT INTO referral_levels (referrer_id, referred_id, level)
    VALUES (p_referrer_id, p_referred_id, 1)
    ON CONFLICT (referrer_id, referred_id, level) DO NOTHING;
    
    -- Находим реферера второго уровня (реферер реферера)
    SELECT rl.referrer_id INTO v_level1_referrer
    FROM referral_levels rl
    WHERE rl.referred_id = p_referrer_id AND rl.level = 1
    LIMIT 1;
    
    IF v_level1_referrer IS NOT NULL THEN
        -- Создаем связь второго уровня
        INSERT INTO referral_levels (referrer_id, referred_id, level)
        VALUES (v_level1_referrer, p_referred_id, 2)
        ON CONFLICT (referrer_id, referred_id, level) DO NOTHING;
        
        -- Находим реферера третьего уровня
        SELECT rl.referrer_id INTO v_level2_referrer
        FROM referral_levels rl
        WHERE rl.referred_id = v_level1_referrer AND rl.level = 1
        LIMIT 1;
        
        IF v_level2_referrer IS NOT NULL THEN
            -- Создаем связь третьего уровня
            INSERT INTO referral_levels (referrer_id, referred_id, level)
            VALUES (v_level2_referrer, p_referred_id, 3)
            ON CONFLICT (referrer_id, referred_id, level) DO NOTHING;
        END IF;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Функция для расчета реферальных комиссий по уровням
CREATE OR REPLACE FUNCTION calculate_multi_level_commission(
    p_deal_id INTEGER,
    p_deal_amount NUMERIC,
    p_currency VARCHAR(10)
) RETURNS void AS $$
DECLARE
    v_user_id BIGINT;
    v_referrer_id BIGINT;
    v_level INTEGER;
    v_commission_percent NUMERIC;
    v_commission_amount NUMERIC;
    v_earning_record RECORD;
BEGIN
    -- Получаем ID пользователя сделки
    SELECT user_id INTO v_user_id FROM deals WHERE id = p_deal_id;
    IF v_user_id IS NULL THEN
        RETURN;
    END IF;
    
    -- Проходим по всем уровням рефералов
    FOR v_earning_record IN 
        SELECT rl.referrer_id, rl.level, rcs.commission_percent
        FROM referral_levels rl
        JOIN referral_commission_settings rcs ON rl.level = rcs.level
        WHERE rl.referred_id = v_user_id 
        AND rcs.is_active = true
        ORDER BY rl.level
    LOOP
        v_referrer_id := v_earning_record.referrer_id;
        v_level := v_earning_record.level;
        v_commission_percent := v_earning_record.commission_percent;
        
        -- Рассчитываем сумму комиссии
        v_commission_amount := ROUND(p_deal_amount * v_commission_percent * 100) / 100;
        
        -- Создаем запись о начислении
        INSERT INTO referral_earnings (
            referrer_id, 
            deal_id, 
            deal_amount, 
            commission_rate, 
            commission_amount, 
            currency, 
            status
        ) VALUES (
            v_referrer_id,
            p_deal_id,
            p_deal_amount,
            v_commission_percent,
            v_commission_amount,
            p_currency,
            'PENDING'
        ) ON CONFLICT (referrer_id, deal_id) DO NOTHING;
        
        -- Логируем начисление
        INSERT INTO referral_earning_logs (
            earning_id,
            action,
            actor_user_id,
            meta
        ) VALUES (
            (SELECT id FROM referral_earnings WHERE referrer_id = v_referrer_id AND deal_id = p_deal_id LIMIT 1),
            'MULTI_LEVEL_CREATED',
            NULL,
            jsonb_build_object(
                'level', v_level,
                'deal_amount', p_deal_amount,
                'commission_percent', v_commission_percent,
                'commission_amount', v_commission_amount
            )
        );
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Добавляем разрешения для новой функциональности
INSERT INTO permissions (name, display_name, description, category) VALUES
    ('referral_withdrawal_request', 'Заявка на вывод реферальных средств', 'Доступ к созданию заявки на вывод', 'button'),
    ('admin_referral_settings', 'Настройки реферальной системы', 'Доступ к настройкам реферальной системы', 'button'),
    ('moderate_withdrawal_requests', 'Модерация заявок на вывод', 'Доступ к модерации заявок на вывод', 'button')
ON CONFLICT (name) DO NOTHING;

-- Связываем новые разрешения с ролями
-- Admin получает все новые разрешения
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'admin' AND p.name IN (
    'referral_withdrawal_request', 'admin_referral_settings', 'moderate_withdrawal_requests'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Operator получает доступ к модерации заявок
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'operator' AND p.name IN (
    'referral_withdrawal_request', 'moderate_withdrawal_requests'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- User получает доступ к заявкам на вывод
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'user' AND p.name IN (
    'referral_withdrawal_request'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;
