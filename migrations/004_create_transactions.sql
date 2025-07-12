CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL,
  amount NUMERIC,
  currency TEXT,
  created_at TIMESTAMP DEFAULT NOW()
); 