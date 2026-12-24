import { getPostgresPool } from './postgresStore';
import { computeIrSnapshotHash } from './autonomous/boundedAutoCorrector';
import type { ProductionIr } from '../src/lib/motion/engine/productionIr';
import type { QaReviewReport } from './autonomous/independentQaReviewer';
import type { ProductionRunRecord, ProductionPipelineStage, ProductionFinalArtifact } from './autonomous/productionCheckpointStore';
import { sanitizeProductionFailureMessage } from './autonomous/productionObservability';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * PostgreSQL checkpoint repository. Every mutation locks one run row, updates its
 * canonical JSONB payload and indexed lifecycle columns, and appends an audit event
 * in the same transaction. Large media remains in R2; only metadata/IR is stored here.
 */
export class PostgresProductionCheckpointStore {
  async getRun(runId: string): Promise<ProductionRunRecord | null> {
    const result = await getPostgresPool().query<{ payload: ProductionRunRecord | null }>(
      'SELECT payload FROM production_runs WHERE run_id = $1',
      [runId],
    );
    return result.rows[0]?.payload ? clone(result.rows[0].payload) : null;
  }

  async createRun(runId: string, ir: ProductionIr, actor = 'system', ownerUserId?: string): Promise<ProductionRunRecord> {
    const now = new Date().toISOString();
    const clonedIr = clone(ir);
    const revisionHash = computeIrSnapshotHash(clonedIr);
    const sceneCheckpoints = Object.fromEntries(clonedIr.scenes.map(scene => [
      scene.id, { sceneId: scene.id, status: 'pending' as const, updatedAt: now },
    ]));
    const run: ProductionRunRecord = {
      runId, ...(ownerUserId ? { ownerUserId } : {}), projectId: clonedIr.projectId,
      stage: 'brief-compiled', cancelled: false, revisionHash, approved: false,
      ir: clonedIr, sceneCheckpoints,
      history: [{ seq: 1, timestamp: now, actor, event: 'run-created', stage: 'brief-compiled', revisionHash,
        notes: `Initialized with ${clonedIr.scenes.length} scene(s).` }],
    };
    const client = await getPostgresPool().connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO production_runs
         (run_id,owner_user_id,project_id,stage,cancelled,revision_hash,approved,ir,scene_checkpoints,history,payload,version)
         VALUES ($1,$2,$3,$4,FALSE,$5,FALSE,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,1)`,
        [runId, ownerUserId ?? null, run.projectId, run.stage, revisionHash,
         JSON.stringify(clonedIr), JSON.stringify(sceneCheckpoints), JSON.stringify(run.history), JSON.stringify(run)],
      );
      await client.query(
        `INSERT INTO production_events (aggregate_type,aggregate_id,event_type,actor,payload)
         VALUES ('run',$1,'run-created',$2,$3::jsonb)`,
        [runId, actor, JSON.stringify({ revisionHash })],
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
    return clone(run);
  }

  private async mutate(
    runId: string,
    actor: string,
    eventType: string,
    update: (run: ProductionRunRecord) => ProductionRunRecord,
  ): Promise<ProductionRunRecord> {
    const client = await getPostgresPool().connect();
    try {
      await client.query('BEGIN');
      const selected = await client.query<{ payload: ProductionRunRecord; version: number }>(
        'SELECT payload, version FROM production_runs WHERE run_id=$1 FOR UPDATE',
        [runId],
      );
      const current = selected.rows[0];
      if (!current?.payload) throw new Error(`RUN_NOT_FOUND: ${runId}`);
      const next = update(clone(current.payload));
      if (JSON.stringify(next) === JSON.stringify(current.payload)) {
        await client.query('COMMIT');
        return clone(next);
      }
      await client.query(
        `UPDATE production_runs SET owner_user_id=$1,project_id=$2,stage=$3,cancelled=$4,
         revision_hash=$5,approved=$6,approved_by=$7,approved_at=$8,ir=$9::jsonb,
         scene_checkpoints=$10::jsonb,history=$11::jsonb,qa_report=$12::jsonb,
         scene_qa_reports=$13::jsonb,export_job_id=$14,export_lease_owner=$15,
         export_lease_expires_at_ms=$16,final_artifact=$17::jsonb,error_message=$18,
         ir_object_key=$19,ir_storage_sha256=$20,payload=$21::jsonb,
         version=version+1,updated_at=NOW()
         WHERE run_id=$22 AND version=$23`,
        [next.ownerUserId ?? null,next.projectId,next.stage,next.cancelled,next.revisionHash,
         next.approved,next.approvedBy ?? null,next.approvedAt ?? null,JSON.stringify(next.ir),
         JSON.stringify(next.sceneCheckpoints),JSON.stringify(next.history),
         JSON.stringify(next.qaReport ?? null),JSON.stringify(next.sceneQaReports ?? null),
         next.exportJobId ?? null,next.exportLeaseOwner ?? null,next.exportLeaseExpiresAtMs ?? null,
         JSON.stringify(next.finalArtifact ?? null),next.errorMessage ?? null,
         next.irObjectKey ?? null,next.irStorageSha256 ?? null,JSON.stringify(next),
         runId,current.version],
      );
      await client.query(
        `INSERT INTO production_events (aggregate_type,aggregate_id,event_type,actor,payload)
         VALUES ('run',$1,$2,$3,$4::jsonb)`,
        [runId,eventType,actor,JSON.stringify({ stage: next.stage, revisionHash: next.revisionHash })],
      );
      await client.query('COMMIT');
      return clone(next);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async saveStageCheckpoint(runId: string, stage: Exclude<ProductionPipelineStage,'approved'|'cancelled'>, updatedIr: ProductionIr, actor='pipeline', notes?: string): Promise<ProductionRunRecord> {
    return this.mutate(runId,actor,`checkpoint:${stage}`,run=>{
      if(run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if(run.cancelled) throw new Error('RUN_CANCELLED');
      run.ir=clone(updatedIr); run.revisionHash=computeIrSnapshotHash(run.ir); run.stage=stage;
      this.audit(run,actor,`checkpoint:${stage}`,notes); return run;
    });
  }

  async markSceneCompleted(runId:string,sceneId:string,artifactHash:string,actor='worker',artifactUri?:string,artifactByteLength?:number):Promise<ProductionRunRecord>{
    return this.mutate(runId,actor,`scene-completed:${sceneId}`,run=>{
      if(run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if(run.cancelled) throw new Error('RUN_CANCELLED');
      const existing=run.sceneCheckpoints[sceneId]; if(!existing) throw new Error(`SCENE_NOT_FOUND: ${sceneId}`);
      const length=Number.isSafeInteger(artifactByteLength)&&artifactByteLength!>0?artifactByteLength:undefined;
      if(existing.status==='completed'){
        if(existing.artifactHash===artifactHash&&(existing.artifactUri??'')===(artifactUri??'')&&(existing.artifactByteLength??undefined)===length) return run;
        throw new Error(`SCENE_ARTIFACT_ALREADY_CHECKPOINTED: ${sceneId}`);
      }
      run.sceneCheckpoints[sceneId]={sceneId,status:'completed',artifactHash,...(artifactUri?{artifactUri}:{}),...(length?{artifactByteLength:length}:{}),updatedAt:new Date().toISOString()};
      if(Object.values(run.sceneCheckpoints).every(item=>item.status==='completed')) run.stage='scenes-rendered';
      this.audit(run,actor,`scene-completed:${sceneId}`,`artifactHash=${artifactHash}`); return run;
    });
  }

  async saveQaReport(runId:string,report:QaReviewReport,actor='independent-qa'):Promise<ProductionRunRecord>{
    return this.mutate(runId,actor,'independent-qa-reviewed',run=>{
      if(run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE'); if(run.cancelled) throw new Error('RUN_CANCELLED');
      run.qaReport=clone(report); this.audit(run,actor,'independent-qa-reviewed',`passed=${report.passed}; score=${report.score}; issues=${report.issues.length}`); return run;
    });
  }
  async saveSceneQaReport(runId:string,sceneId:string,report:QaReviewReport,actor='scene-qa-worker'):Promise<ProductionRunRecord>{
    return this.mutate(runId,actor,`scene-qa-reviewed:${sceneId}`,run=>{
      if(run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE'); if(run.cancelled) throw new Error('RUN_CANCELLED');
      if(!run.sceneCheckpoints[sceneId]) throw new Error(`SCENE_NOT_FOUND: ${sceneId}`);
      run.sceneQaReports??={}; run.sceneQaReports[sceneId]=clone(report);
      this.audit(run,actor,`scene-qa-reviewed:${sceneId}`,`passed=${report.passed}; score=${report.score}; issues=${report.issues.length}`); return run;
    });
  }
  async claimFinalExport(runId:string,workerId:string,leaseDurationMs=120_000):Promise<boolean>{
    let claimed=false;
    await this.mutate(runId,workerId,'final-export-lease-claimed',run=>{
      const now=Date.now(); claimed=false;
      if(run.approved||run.cancelled||run.stage==='failed'||run.exportJobId||run.finalArtifact) return run;
      if(run.exportLeaseOwner&&(run.exportLeaseExpiresAtMs??0)>now&&run.exportLeaseOwner!==workerId) return run;
      run.exportLeaseOwner=workerId; run.exportLeaseExpiresAtMs=now+Math.max(15_000,leaseDurationMs); claimed=true;
      this.audit(run,workerId,'final-export-lease-claimed',`expiresAtMs=${run.exportLeaseExpiresAtMs}`); return run;
    }); return claimed;
  }
  async renewFinalExportLease(runId:string,workerId:string,leaseDurationMs=120_000):Promise<boolean>{
    let renewed=false;
    await this.mutate(runId,workerId,'final-export-lease-renewed',run=>{
      renewed=false; if(run.cancelled||run.stage==='failed'||run.exportLeaseOwner!==workerId||(run.exportLeaseExpiresAtMs??0)<=Date.now()||run.exportJobId||run.finalArtifact) return run;
      run.exportLeaseExpiresAtMs=Date.now()+Math.max(15_000,leaseDurationMs); renewed=true; return run;
    }); return renewed;
  }
  async releaseFinalExportLease(runId:string,workerId:string):Promise<boolean>{
    let released=false;
    await this.mutate(runId,workerId,'final-export-lease-released',run=>{
      released=false; if(run.exportLeaseOwner!==workerId||run.exportJobId||run.cancelled||run.stage==='failed') return run;
      delete run.exportLeaseOwner; delete run.exportLeaseExpiresAtMs; released=true;
      this.audit(run,workerId,'final-export-lease-released'); return run;
    }); return released;
  }
  async attachExportJob(runId:string,exportJobId:string,actor:string,workerId:string):Promise<ProductionRunRecord>{
    return this.mutate(runId,actor,'final-audio-aware-export-queued',run=>{
      if(run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if(run.cancelled||run.stage==='failed') throw new Error('RUN_NOT_ACTIVE');
      if(run.exportJobId&&run.exportJobId!==exportJobId) throw new Error('FINAL_EXPORT_JOB_ALREADY_ATTACHED');
      if(!workerId || run.exportLeaseOwner!==workerId || (run.exportLeaseExpiresAtMs??0)<=Date.now()) {
        throw new Error('FINAL_EXPORT_LEASE_NOT_OWNED');
      }
      run.exportJobId=exportJobId; delete run.exportLeaseOwner; delete run.exportLeaseExpiresAtMs; run.stage='qa-reviewed';
      this.audit(run,actor,'final-audio-aware-export-queued',`exportJobId=${exportJobId}`); return run;
    });
  }
  async recordFinalArtifact(runId:string,artifact:ProductionFinalArtifact,actor='export-worker'):Promise<ProductionRunRecord>{
    return this.mutate(runId,actor,'final-r2-artifact-persisted',run=>{
      if(run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if(run.cancelled||run.stage==='failed') throw new Error('RUN_NOT_ACTIVE');
      if(run.finalArtifact){if(run.finalArtifact.exportId===artifact.exportId&&run.finalArtifact.sha256===artifact.sha256)return run;throw new Error('FINAL_ARTIFACT_ALREADY_RECORDED');}
      if(!run.qaReport?.passed) throw new Error('FINAL_ARTIFACT_REQUIRES_PASSED_QA');
      run.finalArtifact=clone(artifact); run.stage='awaiting-approval';
      this.audit(run,actor,'final-r2-artifact-persisted',`exportId=${artifact.exportId}; sha256=${artifact.sha256}`); return run;
    });
  }
  async failRun(runId:string,message:string,actor='production-orchestrator'):Promise<ProductionRunRecord>{
    return this.mutate(runId,actor,'run-failed',run=>{
      if(run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE'); if(run.cancelled) throw new Error('RUN_CANCELLED');
      run.stage='failed'; run.errorMessage=sanitizeProductionFailureMessage(message); this.audit(run,actor,'run-failed',run.errorMessage); return run;
    });
  }
  async cancelRun(runId:string,actor='user',reason='User requested cancellation'):Promise<ProductionRunRecord>{
    return this.mutate(runId,actor,'run-cancelled',run=>{
      if(run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      run.cancelled=true; run.stage='cancelled'; delete run.exportLeaseOwner; delete run.exportLeaseExpiresAtMs;
      this.audit(run,actor,'run-cancelled',reason); return run;
    });
  }
  async approveRun(runId:string,reviewerId:string,notes?:string):Promise<ProductionRunRecord>{
    return this.mutate(runId,reviewerId,'run-approved',run=>{
      if(run.cancelled) throw new Error('RUN_CANCELLED');
      if(!run.finalArtifact||run.stage!=='awaiting-approval'||!run.qaReport?.passed) throw new Error('PRODUCTION_ARTIFACT_NOT_READY_FOR_APPROVAL');
      if(Object.values(run.sceneCheckpoints).some(scene=>scene.status!=='completed')) throw new Error('SCENES_NOT_COMPLETE');
      const now=new Date().toISOString(); run.approved=true; run.approvedBy=reviewerId; run.approvedAt=now; run.stage='approved';
      run.ir.approvalState={status:'approved',approvedBy:reviewerId,approvedAt:now,lockedRevisionHash:run.revisionHash};
      this.audit(run,reviewerId,'run-approved',notes??'Revision approved and locked.'); return run;
    });
  }
  async requestPartialSceneRerender(runId:string,sceneIds:string[],reason:string,actor='reviewer'):Promise<string[]>{
    let invalidated:string[]=[];
    await this.mutate(runId,actor,'partial-rerender-requested',run=>{
      if(run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if(run.cancelled) throw new Error('RUN_CANCELLED');
      const now=new Date().toISOString(); invalidated=[];
      for(const id of new Set(sceneIds)){
        if(run.sceneCheckpoints[id]){
          run.sceneCheckpoints[id]={sceneId:id,status:'invalidated',updatedAt:now};
          invalidated.push(id);
        }
      }
      if(invalidated.length===0) return run;
      // Any scene change invalidates the assembled output and run-level QA. Keep
      // unaffected scene artifacts and their scene-specific QA evidence intact.
      delete run.qaReport;
      delete run.finalArtifact;
      delete run.exportJobId;
      delete run.exportLeaseOwner;
      delete run.exportLeaseExpiresAtMs;
      if(run.sceneQaReports){
        for(const id of invalidated) delete run.sceneQaReports[id];
      }
      run.stage='assets-resolved';
      this.audit(run,actor,'partial-rerender-requested',reason+' (scenes: '+invalidated.join(', ')+')');
      return run;
    });
    return invalidated;
  }
  async getScenesPendingRender(runId:string):Promise<string[]>{
    const run=await this.getRun(runId);
    if(!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    return Object.values(run.sceneCheckpoints).filter(scene=>scene.status!=='completed').map(scene=>scene.sceneId);
  }
  async listRunsPendingFinalExport():Promise<ProductionRunRecord[]>{
    const result=await getPostgresPool().query<{payload:ProductionRunRecord}>(
      `SELECT payload FROM production_runs WHERE payload IS NOT NULL AND cancelled=FALSE AND approved=FALSE
       AND final_artifact IS NULL AND stage IN ('assets-resolved','scenes-rendered','audio-mixed','qa-reviewed')
       ORDER BY updated_at ASC LIMIT 25`,
    );
    return result.rows.map(row=>clone(row.payload)).filter(run=>Object.values(run.sceneCheckpoints).length>0&&Object.values(run.sceneCheckpoints).every(scene=>scene.status==='completed'));
  }
  private audit(run:ProductionRunRecord,actor:string,event:string,notes?:string):void{
    run.history.push({seq:run.history.length+1,timestamp:new Date().toISOString(),actor,event,stage:run.stage,revisionHash:run.revisionHash,...(notes?{notes}:{})});
  }
}
