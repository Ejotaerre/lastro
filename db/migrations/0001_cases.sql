BEGIN;

CREATE ROLE lastro_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
CREATE SCHEMA lastro;
REVOKE ALL ON SCHEMA lastro FROM PUBLIC;
GRANT USAGE ON SCHEMA lastro TO lastro_app;

CREATE TABLE lastro.cases (
  owner_id text NOT NULL,
  id uuid NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  payload jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, id),
  CHECK (payload IS NULL OR octet_length(payload::text) <= 131072)
);

CREATE TABLE lastro.changes (
  owner_id text NOT NULL,
  operation_id uuid NOT NULL,
  case_id uuid NOT NULL,
  revision integer NOT NULL,
  operation text NOT NULL CHECK (operation IN ('created', 'updated', 'deleted')),
  fingerprint text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, operation_id),
  FOREIGN KEY (owner_id, case_id) REFERENCES lastro.cases (owner_id, id)
);

ALTER TABLE lastro.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE lastro.cases FORCE ROW LEVEL SECURITY;
CREATE POLICY own_cases ON lastro.cases TO lastro_app
  USING (owner_id = nullif(current_setting('lastro.actor', true), ''))
  WITH CHECK (owner_id = nullif(current_setting('lastro.actor', true), ''));

ALTER TABLE lastro.changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE lastro.changes FORCE ROW LEVEL SECURITY;
CREATE POLICY own_changes ON lastro.changes TO lastro_app
  USING (owner_id = nullif(current_setting('lastro.actor', true), ''))
  WITH CHECK (owner_id = nullif(current_setting('lastro.actor', true), ''));

GRANT SELECT, INSERT, UPDATE ON lastro.cases TO lastro_app;
GRANT SELECT, INSERT ON lastro.changes TO lastro_app;

COMMIT;
