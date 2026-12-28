BEGIN;

CREATE TABLE lastro.originals (
  owner_id text NOT NULL,
  id uuid NOT NULL,
  case_id uuid NOT NULL,
  document_id text NOT NULL,
  bytes integer NOT NULL CHECK (bytes BETWEEN 5 AND 20971520),
  digest text NOT NULL CHECK (digest ~ '^[[:xdigit:]]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL CHECK (status IN ('reserved', 'confirmed')),
  PRIMARY KEY (owner_id, id),
  FOREIGN KEY (owner_id, case_id) REFERENCES lastro.cases (owner_id, id)
);
CREATE INDEX originals_case ON lastro.originals (owner_id, case_id, document_id);
CREATE UNIQUE INDEX originals_ready ON lastro.originals (owner_id, case_id, document_id)
  WHERE status = 'confirmed';

CREATE TABLE lastro.download_usage (
  owner_id text NOT NULL,
  month date NOT NULL,
  bytes bigint NOT NULL CHECK (bytes >= 0),
  PRIMARY KEY (owner_id, month)
);

ALTER TABLE lastro.originals ENABLE ROW LEVEL SECURITY;
ALTER TABLE lastro.originals FORCE ROW LEVEL SECURITY;
CREATE POLICY own_originals ON lastro.originals TO lastro_app
  USING (owner_id = nullif(current_setting('lastro.actor', true), ''))
  WITH CHECK (owner_id = nullif(current_setting('lastro.actor', true), ''));

ALTER TABLE lastro.download_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE lastro.download_usage FORCE ROW LEVEL SECURITY;
CREATE POLICY own_download_usage ON lastro.download_usage TO lastro_app
  USING (owner_id = nullif(current_setting('lastro.actor', true), ''))
  WITH CHECK (owner_id = nullif(current_setting('lastro.actor', true), ''));

GRANT SELECT, INSERT, UPDATE, DELETE ON lastro.originals TO lastro_app;
GRANT SELECT, INSERT, UPDATE ON lastro.download_usage TO lastro_app;

COMMIT;
