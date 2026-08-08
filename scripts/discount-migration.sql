-- Скидки за неделю/месяц: из кода в админку (settings).
-- Идемпотентна (IF NOT EXISTS) — безопасно гонять повторно.
-- Дефолты 12/20 = прежние захардкоженные значения → поведение сайта не меняется,
-- пока админ сам не выставит свои проценты.

ALTER TABLE settings ADD COLUMN IF NOT EXISTS discount_week  integer NOT NULL DEFAULT 12;
ALTER TABLE settings ADD COLUMN IF NOT EXISTS discount_month integer NOT NULL DEFAULT 20;
