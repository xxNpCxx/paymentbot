-- Миграция: создание таблицы settings для хранения глобальных настроек
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- Значение комиссии по умолчанию (20%)
INSERT INTO settings (key, value)
VALUES ('commission_percent', '0.2')
ON CONFLICT (key) DO NOTHING; 