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

-- Additive render performance, resumable frame checkpoints, shot manifests, and isolated benchmarks.
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS render_profile TEXT;
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS render_profile_hash TEXT;
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS frame_telemetry JSONB;
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS shot_manifests JSONB;
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS last_failure_class TEXT;

CREATE TABLE IF NOT EXISTS production_frame_checkpoints (
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  revision_hash TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  frame_number INTEGER NOT NULL CHECK (frame_number >= 1),
  sha256 TEXT NOT NULL,
  byte_length BIGINT NOT NULL CHECK (byte_length > 0),
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  r2_object_key TEXT NOT NULL,
  wall_duration_ms INTEGER NOT NULL DEFAULT 0,
  cpu_duration_ms INTEGER NOT NULL DEFAULT 0,
  rss_mb DOUBLE PRECISION,
  worker_id TEXT NOT NULL,
  attempt INTEGER NOT NULL DEFAULT 1,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (run_id, scene_id, revision_hash, profile_hash, frame_number)
);
CREATE INDEX IF NOT EXISTS production_frame_checkpoints_scope_idx
  ON production_frame_checkpoints (run_id, scene_id, revision_hash, profile_hash, frame_number);

CREATE TABLE IF NOT EXISTS production_shot_manifests (
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  revision_hash TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  manifest JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (run_id, scene_id, revision_hash, profile_hash)
);

CREATE TABLE IF NOT EXISTS production_render_telemetry (
  telemetry_id BIGSERIAL PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_render_telemetry_run_idx
  ON production_render_telemetry (run_id, scene_id, created_at DESC);

CREATE TABLE IF NOT EXISTS production_benchmarks (
  benchmark_id TEXT PRIMARY KEY,
  user_id TEXT,
  shot_id TEXT NOT NULL,
  source_revision INTEGER NOT NULL,
  source_sha256 TEXT NOT NULL,
  report JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_benchmarks_created_idx
  ON production_benchmarks (shot_id, created_at DESC);

-- Additive shutdown resilience, distributed frame partitioning, and worker observability.
ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS render_failure_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS infra_interruption_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS max_infra_interruptions INTEGER NOT NULL DEFAULT 12;
ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS next_eligible_at_ms BIGINT;
ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS last_failure_class TEXT;

CREATE TABLE IF NOT EXISTS production_frame_partitions (
  partition_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  revision_hash TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  partition_index INTEGER NOT NULL CHECK (partition_index >= 0),
  start_frame INTEGER NOT NULL CHECK (start_frame >= 1),
  end_frame INTEGER NOT NULL CHECK (end_frame >= start_frame),
  expected_frame_count INTEGER NOT NULL CHECK (expected_frame_count > 0),
  verified_frame_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('queued','leased','completed','failed','cancelled')),
  worker_id TEXT,
  lease_expires_at_ms BIGINT,
  attempt INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  render_failure_count INTEGER NOT NULL DEFAULT 0,
  infra_interruption_count INTEGER NOT NULL DEFAULT 0,
  max_infra_interruptions INTEGER NOT NULL DEFAULT 12,
  next_eligible_at_ms BIGINT,
  last_error TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL,
  UNIQUE (run_id, scene_id, revision_hash, profile_hash, partition_index)
);
CREATE INDEX IF NOT EXISTS production_frame_partitions_claim_idx
  ON production_frame_partitions (status, lease_expires_at_ms, created_at_ms, partition_index);

CREATE TABLE IF NOT EXISTS production_shot_assembly_leases (
  assembly_key TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  revision_hash TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  owner_worker_id TEXT,
  lease_expires_at_ms BIGINT,
  status TEXT NOT NULL CHECK (status IN ('idle','assembling','completed')),
  artifact_sha256 TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at_ms BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS production_worker_heartbeats (
  worker_id TEXT PRIMARY KEY,
  host_name TEXT NOT NULL,
  phase TEXT NOT NULL,
  detail TEXT,
  current_job_id TEXT,
  current_task_id TEXT,
  current_scene_id TEXT,
  current_attempt INTEGER,
  lease_expires_at_ms BIGINT,
  render_profile TEXT,
  completed_frames INTEGER NOT NULL DEFAULT 0,
  expected_frames INTEGER NOT NULL DEFAULT 0,
  failed_frames INTEGER NOT NULL DEFAULT 0,
  recovered_frames INTEGER NOT NULL DEFAULT 0,
  avg_frame_wall_ms DOUBLE PRECISION,
  avg_frame_cpu_ms DOUBLE PRECISION,
  estimated_remaining_ms BIGINT,
  cpu_utilization_percent DOUBLE PRECISION,
  memory_rss_mb DOUBLE PRECISION,
  memory_limit_mb DOUBLE PRECISION,
  r2_upload_status TEXT NOT NULL DEFAULT 'idle',
  checkpoint_status TEXT NOT NULL DEFAULT 'idle',
  encoding_status TEXT NOT NULL DEFAULT 'idle',
  final_artifact_status TEXT NOT NULL DEFAULT 'pending',
  hardware_profile JSONB,
  last_error TEXT,
  heartbeat_at_ms BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_worker_heartbeats_job_idx
  ON production_worker_heartbeats (current_job_id, heartbeat_at_ms DESC);



