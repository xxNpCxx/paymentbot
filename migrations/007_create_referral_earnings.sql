CREATE TABLE IF NOT EXISTS referral_earnings (
  id SERIAL PRIMARY KEY,
  referrer_id BIGINT NOT NULL,
  deal_id INTEGER NOT NULL,
  deal_amount NUMERIC NOT NULL, -- сумма сделки в RUB
  commission_rate NUMERIC NOT NULL DEFAULT 0.25, -- 25% комиссия
  commission_amount NUMERIC NOT NULL, -- сумма комиссии
  currency TEXT NOT NULL, -- валюта сделки
  status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING, PAID, CANCELLED
  created_at TIMESTAMP DEFAULT NOW(),
  paid_at TIMESTAMP,
  
  -- Связи с другими таблицами
  FOREIGN KEY (referrer_id) REFERENCES users(telegram_id),
  FOREIGN KEY (deal_id) REFERENCES deals(id),
  
  -- Индексы для производительности
  CONSTRAINT referral_earnings_status_check CHECK (status IN ('PENDING', 'PAID', 'CANCELLED'))
);

-- Индексы
CREATE INDEX IF NOT EXISTS idx_referral_earnings_referrer_id ON referral_earnings(referrer_id);
CREATE INDEX IF NOT EXISTS idx_referral_earnings_deal_id ON referral_earnings(deal_id);
CREATE INDEX IF NOT EXISTS idx_referral_earnings_status ON referral_earnings(status);
CREATE INDEX IF NOT EXISTS idx_referral_earnings_created_at ON referral_earnings(created_at);

-- Уникальный индекс для предотвращения дублирования начислений
CREATE UNIQUE INDEX IF NOT EXISTS idx_referral_earnings_unique ON referral_earnings(referrer_id, deal_id); 