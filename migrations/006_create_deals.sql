CREATE TABLE IF NOT EXISTS deals (
  id SERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL,
  currency TEXT NOT NULL,
  crypto_amount NUMERIC NOT NULL,
  fiat_amount NUMERIC NOT NULL,
  wallet_address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'STATUS_NEW',
  operator_id BIGINT,
  payment_instructions TEXT,
  payment_url TEXT,
  transaction_url TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP,
  cancelled_at TIMESTAMP,
  cancelled_by TEXT, -- 'user' или 'operator'
  cancelled_reason TEXT,
  
  -- Индексы для быстрого поиска
  CONSTRAINT deals_status_check CHECK (status IN (
    'STATUS_NEW',
    'STATUS_OPEN', 
    'STATUS_USER_CONFIRM_PAYMENT',
    'STATUS_SUCCESS',
    'STATUS_OPERATOR_CANCEL_PAYMENT',
    'STATUS_USER_CANCEL_PAYMENT',
    'STATUS_PENDING_CHECK'
  ))
);

-- Индексы для производительности
CREATE INDEX IF NOT EXISTS idx_deals_user_id ON deals(user_id);
CREATE INDEX IF NOT EXISTS idx_deals_status ON deals(status);
CREATE INDEX IF NOT EXISTS idx_deals_operator_id ON deals(operator_id);
CREATE INDEX IF NOT EXISTS idx_deals_created_at ON deals(created_at);
CREATE INDEX IF NOT EXISTS idx_deals_expires_at ON deals(expires_at);

-- Триггер для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_deals_updated_at 
    BEFORE UPDATE ON deals 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column(); 