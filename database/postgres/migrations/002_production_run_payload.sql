-- Add a canonical JSONB checkpoint payload while retaining indexed lifecycle columns.
-- Existing rows are preserved and backfilled from the current normalized columns.
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS payload JSONB;
UPDATE production_runs
SET payload = jsonb_build_object(
  'runId', run_id,
  'ownerUserId', owner_user_id,
  'projectId', project_id,
  'stage', stage,
  'cancelled', cancelled,
  'revisionHash', revision_hash,
  'approved', approved,
  'approvedBy', approved_by,
  'approvedAt', approved_at,
  'ir', ir,
  'irObjectKey', ir_object_key,
  'irStorageSha256', ir_storage_sha256,
  'sceneCheckpoints', scene_checkpoints,
  'history', history,
  'qaReport', qa_report,
  'sceneQaReports', scene_qa_reports,
  'exportJobId', export_job_id,
  'exportLeaseOwner', export_lease_owner,
  'exportLeaseExpiresAtMs', export_lease_expires_at_ms,
  'finalArtifact', final_artifact,
  'errorMessage', error_message
)
WHERE payload IS NULL AND ir IS NOT NULL;
CREATE INDEX IF NOT EXISTS production_runs_payload_stage_idx
  ON production_runs (stage, updated_at)
  WHERE payload IS NOT NULL AND cancelled = FALSE AND approved = FALSE;
