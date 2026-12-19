import { createHash } from 'node:crypto';
import { createDefaultShadow } from '../../src/lib/motion/motionTypes';
import type { ProductionIr } from '../../src/lib/motion/engine/productionIr';
import {
  reviewProductionIr,
  type QaReviewIssue,
  type QaReviewReport,
} from './independentQaReviewer';

export interface CorrectionRecord {
  attempt: number;
  issueId: string;
  issueCode: string;
  sceneId?: string;
  actionTaken: string;
  beforeSnapshotHash: string;
  afterSnapshotHash: string;
  beforeScore: number;
  afterScore: number;
  outcome: 'resolved' | 'rolled-back' | 'no-op';
  timestamp: string;
}

export interface BoundedCorrectionResult {
  finalIr: ProductionIr;
  initialReport: QaReviewReport;
  finalReport: QaReviewReport;
  corrections: CorrectionRecord[];
  escalatedToHumanReview: boolean;
  escalationReasons: string[];
  iterationsUsed: number;
}

export function computeIrSnapshotHash(ir: ProductionIr): string {
  return createHash('sha256').update(JSON.stringify(ir)).digest('hex');
}

function cloneIr(ir: ProductionIr): ProductionIr {
  return JSON.parse(JSON.stringify(ir)) as ProductionIr;
}

function applyDeterministicRepair(ir: ProductionIr, issue: QaReviewIssue): { updated: ProductionIr; action: string } | null {
  const next = cloneIr(ir);

  switch (issue.code) {
    case 'EMPTY_VISUAL_SCENE': {
      const scene = next.scenes.find(s => s.id === issue.sceneId);
      if (!scene) return null;
      scene.layers.push({
        id: `auto-backdrop-${scene.id}`,
        name: `${scene.name} Backdrop`,
        kind: 'shape',
        visible: true,
        locked: false,
        x: Math.round(next.renderSettings.width / 2),
        y: Math.round(next.renderSettings.height / 2),
        width: next.renderSettings.width,
        height: next.renderSettings.height,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        anchorX: 0.5,
        anchorY: 0.5,
        opacity: 1,
        blendMode: 'source-over',
        zIndex: 0,
        startMs: 0,
        endMs: scene.durationMs,
        color: scene.background.color || '#1e293b',
        backgroundColor: scene.background.color || '#1e293b',
        borderColor: 'transparent',
        borderWidth: 0,
        borderRadius: 0,
        blur: 0,
        mask: 'none',
        clipOverflow: false,
        shadow: createDefaultShadow(false),
        tracks: [],
      });
      return { updated: next, action: `Added full-frame fallback backdrop layer to empty scene "${scene.id}".` };
    }

    case 'INVALID_SCENE_GRAPH': {
      const scene = next.scenes.find(s => s.id === issue.sceneId);
      if (!scene) return null;
      const validIds = new Set(scene.sceneGraph.map(n => n.id));
      let reparented = 0;
      for (const node of scene.sceneGraph) {
        if (node.parentId && !validIds.has(node.parentId)) {
          node.parentId = null;
          reparented += 1;
        }
      }
      if (reparented === 0) return null;
      return { updated: next, action: `Re-parented ${reparented} orphan scene-graph node(s) to root in "${scene.id}".` };
    }

    case 'CAMERA_FRAMING_OUT_OF_BOUNDS': {
      const scene = next.scenes.find(s => s.id === issue.sceneId);
      if (!scene) return null;
      scene.camera.fov = Math.max(24, Math.min(85, scene.camera.fov));
      scene.camera.zoom = Math.max(0.5, Math.min(4.0, scene.camera.zoom));
      return { updated: next, action: `Clamped camera FOV (${scene.camera.fov}) and zoom (${scene.camera.zoom}) on scene "${scene.id}".` };
    }

    case 'WARDROBE_DRIFT': {
      const scene = next.scenes.find(s => s.id === issue.sceneId);
      if (!scene) return null;
      for (const st of scene.characterStates) {
        if (st.wardrobeOverride) {
          delete st.wardrobeOverride;
        }
      }
      return { updated: next, action: `Cleared uncoordinated wardrobeOverride in scene "${scene.id}" to restore primaryOutfit continuity.` };
    }

    case 'LIGHTING_JUMP': {
      if (next.scenes.length < 2) return null;
      const baseExp = next.scenes[0].lighting.exposure;
      const baseKelvin = next.scenes[0].lighting.colorTemperatureK;
      for (let i = 1; i < next.scenes.length; i += 1) {
        const prev = next.scenes[i - 1].lighting;
        const curr = next.scenes[i].lighting;
        if (Math.abs(curr.exposure - prev.exposure) > 0.65) {
          curr.exposure = Number(((prev.exposure + baseExp) / 2).toFixed(2));
        }
        if (Math.abs(curr.colorTemperatureK - prev.colorTemperatureK) > 2800) {
          curr.colorTemperatureK = Math.round((prev.colorTemperatureK + baseKelvin) / 2);
        }
      }
      return { updated: next, action: 'Normalized cross-scene lighting exposure and color temperature deltas.' };
    }

    case 'AUDIO_TRACK_BEYOND_TIMELINE': {
      const totalMs = next.scenes.reduce((sum, s) => sum + s.durationMs, 0);
      for (const track of next.audioTracks) {
        if (track.startMs >= totalMs) {
          track.startMs = Math.max(0, totalMs - Math.min(track.durationMs, totalMs));
          track.durationMs = Math.max(100, Math.min(track.durationMs, totalMs - track.startMs));
        }
      }
      return { updated: next, action: `Clamped out-of-range audio track timing within project duration (${totalMs}ms).` };
    }

    default:
      return null;
  }
}

/**
 * Runs bounded, traceable automatic QA repair over a ProductionIr.
 * Guarantees:
 * - Strictly refuses to mutate human-approved outputs (`APPROVED_OUTPUT_IMMUTABLE`).
 * - Hard retry caps (`maxRetriesPerIssue <= 3`, `maxTotalIterations <= 6`) — never infinite loops.
 * - Automatic rollback if a repair regresses score or introduces new errors.
 * - Escalates unfixable or exhausted issues cleanly to human review.
 */
export function runBoundedAutoCorrection(
  ir: ProductionIr,
  options: {
    maxRetriesPerIssue?: number;
    maxTotalIterations?: number;
    customRepairHandler?: (
      currentIr: ProductionIr,
      issue: QaReviewIssue,
    ) => { updated: ProductionIr; action: string } | null;
  } = {},
): BoundedCorrectionResult {
  if (ir.approvalState.status === 'approved') {
    throw new Error(
      `APPROVED_OUTPUT_IMMUTABLE: Project "${ir.projectId}" is human-approved and cannot be modified by automatic correction.`,
    );
  }

  const maxRetriesPerIssue = Math.max(1, Math.min(3, options.maxRetriesPerIssue ?? 2));
  const maxTotalIterations = Math.max(1, Math.min(6, options.maxTotalIterations ?? 4));

  let currentIr = cloneIr(ir);
  const initialReport = reviewProductionIr(currentIr);
  let currentReport = initialReport;
  const corrections: CorrectionRecord[] = [];
  const attemptsByIssueKey = new Map<string, number>();
  let iterationsUsed = 0;

  while (iterationsUsed < maxTotalIterations) {
    const fixable = currentReport.issues.filter(i => i.autoFixable);
    if (fixable.length === 0) break;

    let madeProgressThisPass = false;
    iterationsUsed += 1;

    for (const issue of fixable) {
      // Skip if an earlier repair in this pass already resolved this issue
      const stillPresent = currentReport.issues.some(
        cur => cur.code === issue.code && cur.sceneId === issue.sceneId && cur.message === issue.message,
      );
      if (!stillPresent) continue;

      const key = `${issue.code}:${issue.sceneId ?? 'global'}`;
      const priorAttempts = attemptsByIssueKey.get(key) ?? 0;
      if (priorAttempts >= maxRetriesPerIssue) continue;

      const attempt = priorAttempts + 1;
      attemptsByIssueKey.set(key, attempt);

      const beforeHash = computeIrSnapshotHash(currentIr);
      const beforeScore = currentReport.score;
      const beforeErrors = currentReport.issues.filter(i => i.severity === 'error').length;

      const proposal =
        (options.customRepairHandler ? options.customRepairHandler(currentIr, issue) : null) ??
        applyDeterministicRepair(currentIr, issue);

      if (!proposal) {
        corrections.push({
          attempt,
          issueId: issue.id,
          issueCode: issue.code,
          sceneId: issue.sceneId,
          actionTaken: 'No deterministic repair handler available.',
          beforeSnapshotHash: beforeHash,
          afterSnapshotHash: beforeHash,
          beforeScore,
          afterScore: beforeScore,
          outcome: 'no-op',
          timestamp: new Date().toISOString(),
        });
        continue;
      }

      const afterHash = computeIrSnapshotHash(proposal.updated);
      const candidateReport = reviewProductionIr(proposal.updated);
      const afterErrors = candidateReport.issues.filter(i => i.severity === 'error').length;

      // Accept only if errors did not increase and score improved (or issue disappeared)
      const improved = afterErrors <= beforeErrors && candidateReport.score > beforeScore;
      if (improved) {
        currentIr = proposal.updated;
        currentIr.provenance.push({
          id: `prov-autofix-${iterationsUsed}-${attempt}-${issue.code}`,
          stage: 'autonomous-qa-correction',
          actor: 'boundedAutoCorrector',
          timestamp: new Date().toISOString(),
          summary: proposal.action,
          artifactHash: afterHash,
        });
        currentReport = candidateReport;
        madeProgressThisPass = true;
        corrections.push({
          attempt,
          issueId: issue.id,
          issueCode: issue.code,
          sceneId: issue.sceneId,
          actionTaken: proposal.action,
          beforeSnapshotHash: beforeHash,
          afterSnapshotHash: afterHash,
          beforeScore,
          afterScore: candidateReport.score,
          outcome: 'resolved',
          timestamp: new Date().toISOString(),
        });
      } else {
        // Rollback candidate automatically!
        corrections.push({
          attempt,
          issueId: issue.id,
          issueCode: issue.code,
          sceneId: issue.sceneId,
          actionTaken: `${proposal.action} (rolled back: did not improve QA score)`,
          beforeSnapshotHash: beforeHash,
          afterSnapshotHash: beforeHash,
          beforeScore,
          afterScore: candidateReport.score,
          outcome: 'rolled-back',
          timestamp: new Date().toISOString(),
        });
      }
    }

    if (!madeProgressThisPass) break;
  }

  const remainingBlocking = currentReport.issues.filter(i => i.severity === 'error');
  const escalatedToHumanReview = remainingBlocking.length > 0;
  const escalationReasons = remainingBlocking.map(i => `[${i.code}] ${i.message} -> ${i.recommendedAction}`);

  return {
    finalIr: currentIr,
    initialReport,
    finalReport: currentReport,
    corrections,
    escalatedToHumanReview,
    escalationReasons,
    iterationsUsed,
  };
}
