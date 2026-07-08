-- Миграция под Telegram-рассылку (подписчики + история + поля settings).
-- Идемпотентна (IF NOT EXISTS) — безопасно гонять на любой БД (локалка/тест/прод).

ALTER TABLE settings ADD COLUMN IF NOT EXISTS bot_welcome text NOT NULL DEFAULT '';
ALTER TABLE settings ADD COLUMN IF NOT EXISTS bot_webhook_secret text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS tg_subscribers (
  chat_id    bigint PRIMARY KEY,
  first_name text NOT NULL DEFAULT '',
  last_name  text NOT NULL DEFAULT '',
  username   varchar(64) NOT NULL DEFAULT '',
  is_active  boolean NOT NULL DEFAULT true,
  is_banned  boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tg_broadcasts (
  id           serial PRIMARY KEY,
  title        text NOT NULL DEFAULT '',
  message      text NOT NULL,
  recipients   varchar(16) NOT NULL DEFAULT 'all',
  total_count  integer NOT NULL DEFAULT 0,
  sent_count   integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  status       varchar(16) NOT NULL DEFAULT 'sent',
  created_at   timestamptz NOT NULL DEFAULT now(),
  sent_at      timestamptz
);
