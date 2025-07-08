CREATE TABLE IF NOT EXISTS referrals (
  referrer_id BIGINT NOT NULL,
  referred_id BIGINT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (referrer_id, referred_id)
); 