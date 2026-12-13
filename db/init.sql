CREATE TABLE IF NOT EXISTS players (
  id integer GENERATED ALWAYS AS IDENTITY (START WITH 101 MINVALUE 101) PRIMARY KEY,
  pseudo text NOT NULL,
  country_code char(2) NOT NULL,
  country_name text NOT NULL,
  email text NOT NULL,
  password_hash text,
  referrer_id integer,
  session_hash text NOT NULL,
  daily_points integer NOT NULL DEFAULT 0,
  daily_points_day char(10) NOT NULL DEFAULT '1970-01-01',
  points_balance integer NOT NULL DEFAULT 0,
  g_balance integer NOT NULL DEFAULT 0,
  wallet_balance_cents integer NOT NULL DEFAULT 1500,
  player_level integer NOT NULL DEFAULT 1,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE players ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE players ADD COLUMN IF NOT EXISTS daily_points integer NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS daily_points_day char(10) NOT NULL DEFAULT '1970-01-01';
ALTER TABLE players ADD COLUMN IF NOT EXISTS points_balance integer NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS g_balance integer NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS wallet_balance_cents integer NOT NULL DEFAULT 1500;
ALTER TABLE players ADD COLUMN IF NOT EXISTS player_level integer NOT NULL DEFAULT 1;
ALTER TABLE players ADD COLUMN IF NOT EXISTS avatar_url text;
CREATE UNIQUE INDEX IF NOT EXISTS players_email_unique ON players (email);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id integer NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  scope text NOT NULL,
  group_key text NOT NULL,
  player_id integer NOT NULL REFERENCES players(id),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_messages_scope_group_created_idx
  ON chat_messages (scope, group_key, created_at);
