-- Добавление ролей в таблицу settings
INSERT INTO settings (key, value) VALUES ('owner_id', '161693997') ON CONFLICT (key) DO NOTHING;
INSERT INTO settings (key, value) VALUES ('admin_ids', '161693997') ON CONFLICT (key) DO NOTHING;
INSERT INTO settings (key, value) VALUES ('operator_ids', '') ON CONFLICT (key) DO NOTHING; 