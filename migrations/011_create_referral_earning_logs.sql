-- Create table for logging referral earning actions
CREATE TABLE IF NOT EXISTS referral_earning_logs (
  id SERIAL PRIMARY KEY,
  earning_id INTEGER NOT NULL,
  action TEXT NOT NULL, -- e.g., PAID, CANCELLED
  actor_user_id BIGINT, -- operator/admin who performed the action
  meta JSONB,           -- optional context
  created_at TIMESTAMP DEFAULT NOW()
);

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_rel_logs_earning_id ON referral_earning_logs(earning_id);
CREATE INDEX IF NOT EXISTS idx_rel_logs_action ON referral_earning_logs(action);

