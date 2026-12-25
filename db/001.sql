CREATE TABLE IF NOT EXISTS players (
 id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL CHECK(length(name) BETWEEN 1 AND 30)
);
CREATE UNIQUE INDEX IF NOT EXISTS player_names ON players(lower(name));
CREATE TABLE IF NOT EXISTS members (
 email text PRIMARY KEY, subject text UNIQUE, role text NOT NULL CHECK(role IN ('owner','admin','member')),
 player int UNIQUE REFERENCES players, revoked boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX IF NOT EXISTS single_owner ON members(role) WHERE role='owner';
CREATE TABLE IF NOT EXISTS sessions (
 hash text PRIMARY KEY, email text NOT NULL REFERENCES members, expires timestamptz NOT NULL DEFAULT now()+interval '14 days'
);
CREATE TABLE IF NOT EXISTS photos (
 player int PRIMARY KEY REFERENCES players, jpeg bytea NOT NULL CHECK(octet_length(jpeg)<=500000)
);
CREATE TABLE IF NOT EXISTS games (
 id uuid PRIMARY KEY, played date NOT NULL, version integer NOT NULL DEFAULT 1,
 body jsonb NOT NULL, author text NOT NULL REFERENCES members, updated timestamptz DEFAULT now()
);
ALTER TABLE games ALTER COLUMN played DROP NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS source_key text UNIQUE;
ALTER TABLE games ADD COLUMN IF NOT EXISTS created timestamptz;
UPDATE games SET created=updated WHERE created IS NULL;
ALTER TABLE games ALTER COLUMN created SET DEFAULT now();
CREATE TABLE IF NOT EXISTS revisions (
 game uuid REFERENCES games, version int NOT NULL, body jsonb NOT NULL, actor text REFERENCES members, recorded timestamptz DEFAULT now(), PRIMARY KEY(game,version)
);
