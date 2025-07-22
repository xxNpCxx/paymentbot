-- Добавление настройки комиссии для реферальных выплат
INSERT INTO settings (key, value)
VALUES ('referral_commission_percent', '0.25')
ON CONFLICT (key) DO NOTHING; 