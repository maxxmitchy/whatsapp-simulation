import { getPostgresPool } from './postgresStore';

export interface ProductionArtifactMetadata {
  artifactId: string;
  runId: string;
  userId: string;
  projectId: string;
  sceneId?: string;
  artifactKind: 'ir' | 'scene';
  objectKey: string;
  sha256: string;
  byteLength: number;
  contentType: string;
  state: 'uploading' | 'uploaded' | 'verified' | 'failed';
  revisionHash: string;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: Record<string, unknown>): ProductionArtifactMetadata {
  const metadata = (row.metadata ?? {}) as Record<string, unknown>;
  return {
    artifactId: String(row.artifact_id),
    runId: String(row.run_id),
    userId: String(metadata.userId ?? ''),
    projectId: String(metadata.projectId ?? ''),
    ...(row.scene_id ? { sceneId: String(row.scene_id) } : {}),
    artifactKind: row.artifact_kind as 'ir' | 'scene',
    objectKey: String(row.object_key),
    sha256: String(row.sha256),
    byteLength: Number(row.byte_length),
    contentType: String(row.content_type),
    state: row.state as ProductionArtifactMetadata['state'],
    revisionHash: String(metadata.revisionHash ?? ''),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

/** Durable PostgreSQL metadata journal for immutable R2 production artifacts. */
export class PostgresProductionArtifactStore {
  async get(artifactId: string): Promise<ProductionArtifactMetadata | null> {
    const result = await getPostgresPool().query(
      'SELECT * FROM production_artifacts WHERE artifact_id=$1',
      [artifactId],
    );
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async createIntent(input: ProductionArtifactMetadata): Promise<ProductionArtifactMetadata> {
    const client = await getPostgresPool().connect();
    try {
      await client.query('BEGIN');
      const parent = await client.query<{ project_id: string; owner_user_id: string | null }>(
        'SELECT project_id,owner_user_id FROM production_runs WHERE run_id=$1 FOR SHARE', [input.runId],
      );
      if (!parent.rows[0]) throw new Error('PRODUCTION_RUN_NOT_FOUND');
      if (parent.rows[0].owner_user_id !== input.userId) throw new Error('PRODUCTION_ARTIFACT_OWNER_MISMATCH');
      if (input.projectId && input.projectId !== parent.rows[0].project_id) throw new Error('PRODUCTION_ARTIFACT_PROJECT_MISMATCH');
      const projectId = parent.rows[0].project_id;
      const normalized = { ...input, projectId };
      const inserted = await client.query(
        `INSERT INTO production_artifacts
         (artifact_id,run_id,scene_id,artifact_kind,object_key,sha256,byte_length,content_type,state,metadata)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)
         ON CONFLICT (artifact_id) DO NOTHING`,
        [normalized.artifactId,normalized.runId,normalized.sceneId ?? null,normalized.artifactKind,normalized.objectKey,
          normalized.sha256,normalized.byteLength,normalized.contentType,normalized.state,
          JSON.stringify({ userId: normalized.userId, projectId: normalized.projectId, revisionHash: normalized.revisionHash })],
      );
      const selected = await client.query(
        'SELECT * FROM production_artifacts WHERE artifact_id=$1 FOR UPDATE',
        [input.artifactId],
      );
      const row = selected.rows[0];
      const storedMetadata = (row?.metadata ?? {}) as Record<string, unknown>;
      if (!row || row.run_id !== input.runId || row.object_key !== input.objectKey ||
          row.sha256 !== input.sha256 || Number(row.byte_length) !== input.byteLength ||
          row.artifact_kind !== input.artifactKind || (row.scene_id ?? undefined) !== input.sceneId ||
          storedMetadata.userId !== input.userId || storedMetadata.projectId !== projectId ||
          storedMetadata.revisionHash !== input.revisionHash) {
        throw new Error('PRODUCTION_ARTIFACT_METADATA_CONFLICT');
      }
      if ((inserted.rowCount ?? 0) === 1) {
        await client.query(
          `INSERT INTO production_events (aggregate_type,aggregate_id,event_type,actor,payload)
           VALUES ('artifact',$1,'artifact-upload-intent',$2,$3::jsonb)`,
          [input.artifactId,input.userId,JSON.stringify({ runId: input.runId, kind: input.artifactKind, objectKey: input.objectKey, sha256: input.sha256 })],
        );
      }
      await client.query('COMMIT');
      return mapRow(row);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async markUploaded(artifactId: string, sha256: string): Promise<ProductionArtifactMetadata> {
    const client = await getPostgresPool().connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `UPDATE production_artifacts SET state='uploaded',updated_at=NOW()
         WHERE artifact_id=$1 AND sha256=$2 AND state='uploading'
         RETURNING *`,
        [artifactId,sha256],
      );
      let row = result.rows[0];
      if (!row) {
        const existing = await client.query(
          "SELECT * FROM production_artifacts WHERE artifact_id=$1 AND sha256=$2 AND state='uploaded' FOR UPDATE",
          [artifactId,sha256],
        );
        row = existing.rows[0];
      }
      if (!row) throw new Error('PRODUCTION_ARTIFACT_METADATA_CONFLICT');
      if ((result.rowCount ?? 0) === 1) {
        await client.query(
          `INSERT INTO production_events (aggregate_type,aggregate_id,event_type,actor,payload)
           VALUES ('artifact',$1,'artifact-uploaded','production-worker',$2::jsonb)`,
          [artifactId,JSON.stringify({ sha256 })],
        );
      }
      await client.query('COMMIT');
      return mapRow(result.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async listSceneArtifacts(runId: string): Promise<ProductionArtifactMetadata[]> {
    const result = await getPostgresPool().query(
      `SELECT * FROM production_artifacts
       WHERE run_id=$1 AND artifact_kind='scene'
       ORDER BY created_at,scene_id`,
      [runId],
    );
    return result.rows.map(mapRow);
  }
}
