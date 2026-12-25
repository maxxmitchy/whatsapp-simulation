-- Motion Studio durable production orchestration schema.
-- Large media and Blender source files remain in R2; PostgreSQL stores metadata only.
CREATE TABLE IF NOT EXISTS production_jobs (
  job_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','running','completed','failed','cancelled')),
  scene_ids JSONB NOT NULL,
  task_ids JSONB NOT NULL,
  cancel_requested_at_ms BIGINT,
  reconciled_output_uris JSONB,
  error_message TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL,
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS production_jobs_user_updated_idx
  ON production_jobs (user_id, updated_at_ms DESC);

CREATE TABLE IF NOT EXISTS production_tasks (
  task_id TEXT PRIMARY KEY,
  parent_job_id TEXT NOT NULL REFERENCES production_jobs(job_id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  scene_id TEXT NOT NULL,
  scene_index INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','leased','completed','failed','cancelled')),
  worker_id TEXT,
  lease_expires_at_ms BIGINT,
  attempt INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  progress_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  output_artifact_uri TEXT,
  output_sha256 TEXT,
  error_message TEXT,
  attempt_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL,
  UNIQUE (parent_job_id, scene_index)
);
CREATE INDEX IF NOT EXISTS production_tasks_claim_idx
  ON production_tasks (status, lease_expires_at_ms, created_at_ms, scene_index);
CREATE INDEX IF NOT EXISTS production_tasks_parent_idx
  ON production_tasks (parent_job_id, scene_index);

CREATE TABLE IF NOT EXISTS production_runs (
  run_id TEXT PRIMARY KEY,
  owner_user_id TEXT,
  project_id TEXT NOT NULL,
  stage TEXT NOT NULL,
  cancelled BOOLEAN NOT NULL DEFAULT FALSE,
  revision_hash TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  approved_by TEXT,
  approved_at TEXT,
  ir JSONB,
  ir_object_key TEXT,
  ir_storage_sha256 TEXT,
  scene_checkpoints JSONB NOT NULL DEFAULT '{}'::jsonb,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  qa_report JSONB,
  scene_qa_reports JSONB,
  export_job_id TEXT,
  export_lease_owner TEXT,
  export_lease_expires_at_ms BIGINT,
  final_artifact JSONB,
  error_message TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_runs_pending_export_idx
  ON production_runs (stage, updated_at)
  WHERE cancelled = FALSE AND approved = FALSE AND final_artifact IS NULL;

CREATE TABLE IF NOT EXISTS production_artifacts (
  artifact_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT,
  artifact_kind TEXT NOT NULL CHECK (artifact_kind IN ('ir','scene','final','qa')),
  object_key TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  byte_length BIGINT NOT NULL CHECK (byte_length > 0),
  content_type TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('uploading','uploaded','verified','failed')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (run_id, artifact_kind, scene_id, sha256)
);
CREATE INDEX IF NOT EXISTS production_artifacts_run_idx
  ON production_artifacts (run_id, created_at);

CREATE TABLE IF NOT EXISTS production_events (
  event_id BIGSERIAL PRIMARY KEY,
  aggregate_type TEXT NOT NULL CHECK (aggregate_type IN ('job','task','run','artifact')),
  aggregate_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  actor TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_events_aggregate_idx
  ON production_events (aggregate_type, aggregate_id, event_id);

CREATE TABLE IF NOT EXISTS api_rate_limits (
  rate_key TEXT PRIMARY KEY,
  timestamps JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at_ms BIGINT NOT NULL
);

