import type { MotionLayer } from '../motionTypes';
import type { SceneGraphKeyframe, SceneGraphNode, Vec3 } from './productionIr';

export interface EvaluatedSceneGraphNode {
  id: string;
  name: string;
  parentId: string | null;
  kind: SceneGraphNode['kind'];
  entityRef?: string;
  assetRef?: string;
  layerId?: string;
  socketName?: string;
  visible: boolean;
  localPosition: Vec3;
  localRotationDeg: Vec3;
  localScale: Vec3;
  worldPosition: Vec3;
  worldRotationDeg: Vec3;
  worldScale: Vec3;
  depth: number;
}

function applyEasing(t: number, easing: SceneGraphKeyframe['easing']): number {
  const c = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'ease-in':
      return c * c;
    case 'ease-out':
      return 1 - (1 - c) * (1 - c);
    case 'ease-in-out':
      return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
    case 'linear':
    default:
      return c;
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

function evaluateNodeLocalState(node: SceneGraphNode, timeMs: number): {
  position: Vec3;
  rotationDeg: Vec3;
  scale: Vec3;
  visible: boolean;
} {
  const inLifecycle = timeMs >= node.startMs && timeMs <= node.endMs;
  let position: Vec3 = { ...node.transform.position };
  let rotationDeg: Vec3 = { ...node.transform.rotationDeg };
  let scale: Vec3 = { ...node.transform.scale };
  let visible = node.visible && inLifecycle;

  if (!node.keyframes || node.keyframes.length === 0) {
    return { position, rotationDeg, scale, visible };
  }

  const sorted = [...node.keyframes].sort((a, b) => a.timeMs - b.timeMs);

  const sampleVec = (
    selector: (kf: SceneGraphKeyframe) => Vec3 | undefined,
    fallback: Vec3,
  ): Vec3 => {
    const withVal = sorted.filter(kf => selector(kf) !== undefined);
    if (withVal.length === 0) return fallback;
    if (timeMs <= withVal[0].timeMs) return { ...selector(withVal[0])! };
    const last = withVal[withVal.length - 1];
    if (timeMs >= last.timeMs) return { ...selector(last)! };

    for (let i = 0; i < withVal.length - 1; i += 1) {
      const a = withVal[i];
      const b = withVal[i + 1];
      if (timeMs >= a.timeMs && timeMs <= b.timeMs) {
        const span = Math.max(1, b.timeMs - a.timeMs);
        const t = applyEasing((timeMs - a.timeMs) / span, b.easing);
        return lerpVec3(selector(a)!, selector(b)!, t);
      }
    }
    return fallback;
  };

  position = sampleVec(kf => kf.position, position);
  rotationDeg = sampleVec(kf => kf.rotationDeg, rotationDeg);
  scale = sampleVec(kf => kf.scale, scale);

  const visKfs = sorted.filter(kf => typeof kf.visible === 'boolean');
  for (const kf of visKfs) {
    if (timeMs >= kf.timeMs) {
      visible = Boolean(kf.visible) && inLifecycle;
    }
  }

  return { position, rotationDeg, scale, visible };
}

function rotatePoint2D(x: number, y: number, deg: number): { x: number; y: number } {
  if (Math.abs(deg) < 1e-6) return { x, y };
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: x * c - y * s,
    y: x * s + y * c,
  };
}

/**
 * Validates that a scene graph has unique node IDs, valid parent references,
 * and zero cycles.
 */
export function validateSceneGraph(nodes: SceneGraphNode[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const byId = new Map<string, SceneGraphNode>();
  for (const node of nodes) {
    if (byId.has(node.id)) {
      errors.push(`Duplicate scene graph node id "${node.id}".`);
    }
    byId.set(node.id, node);
  }

  for (const node of nodes) {
    if (node.parentId && !byId.has(node.parentId)) {
      errors.push(`Node "${node.id}" references missing parent "${node.parentId}".`);
    }
  }

  // Cycle detection via 3-color DFS
  const state = new Map<string, 'visiting' | 'visited'>();
  const visit = (id: string) => {
    const s = state.get(id);
    if (s === 'visited') return;
    if (s === 'visiting') {
      errors.push(`Cycle detected in scene graph involving node "${id}".`);
      return;
    }
    state.set(id, 'visiting');
    const node = byId.get(id);
    if (node?.parentId && byId.has(node.parentId)) {
      visit(node.parentId);
    }
    state.set(id, 'visited');
  };
  for (const node of nodes) visit(node.id);

  return { valid: errors.length === 0, errors };
}

/**
 * Deterministically evaluates hierarchical scene graph world transforms and visibility
 * at `timeMs`, composing parent -> child scale, Z-rotation, and translation in topological order.
 */
export function evaluateSceneGraphAtTime(
  nodes: SceneGraphNode[],
  timeMs: number,
): Map<string, EvaluatedSceneGraphNode> {
  const byId = new Map<string, SceneGraphNode>();
  for (const node of nodes) byId.set(node.id, node);

  const evaluated = new Map<string, EvaluatedSceneGraphNode>();
  const visiting = new Set<string>();

  const evalNode = (node: SceneGraphNode): EvaluatedSceneGraphNode => {
    const cached = evaluated.get(node.id);
    if (cached) return cached;

    const local = evaluateNodeLocalState(node, timeMs);

    // Cycle guard
    if (visiting.has(node.id) || !node.parentId || !byId.has(node.parentId)) {
      const rootResult: EvaluatedSceneGraphNode = {
        id: node.id,
        name: node.name,
        parentId: node.parentId,
        kind: node.kind,
        entityRef: node.entityRef,
        assetRef: node.assetRef,
        layerId: node.layerId,
        socketName: node.socketName,
        visible: local.visible,
        localPosition: local.position,
        localRotationDeg: local.rotationDeg,
        localScale: local.scale,
        worldPosition: { ...local.position },
        worldRotationDeg: { ...local.rotationDeg },
        worldScale: { ...local.scale },
        depth: 0,
      };
      evaluated.set(node.id, rootResult);
      return rootResult;
    }

    visiting.add(node.id);
    const parent = evalNode(byId.get(node.parentId)!);
    visiting.delete(node.id);

    const scaledLocalX = local.position.x * parent.worldScale.x;
    const scaledLocalY = local.position.y * parent.worldScale.y;
    const scaledLocalZ = local.position.z * parent.worldScale.z;
    const rotatedXY = rotatePoint2D(scaledLocalX, scaledLocalY, parent.worldRotationDeg.z);

    const result: EvaluatedSceneGraphNode = {
      id: node.id,
      name: node.name,
      parentId: node.parentId,
      kind: node.kind,
      entityRef: node.entityRef,
      assetRef: node.assetRef,
      layerId: node.layerId,
      socketName: node.socketName,
      visible: parent.visible && local.visible,
      localPosition: local.position,
      localRotationDeg: local.rotationDeg,
      localScale: local.scale,
      worldPosition: {
        x: parent.worldPosition.x + rotatedXY.x,
        y: parent.worldPosition.y + rotatedXY.y,
        z: parent.worldPosition.z + scaledLocalZ,
      },
      worldRotationDeg: {
        x: parent.worldRotationDeg.x + local.rotationDeg.x,
        y: parent.worldRotationDeg.y + local.rotationDeg.y,
        z: parent.worldRotationDeg.z + local.rotationDeg.z,
      },
      worldScale: {
        x: parent.worldScale.x * local.scale.x,
        y: parent.worldScale.y * local.scale.y,
        z: parent.worldScale.z * local.scale.z,
      },
      depth: parent.depth + 1,
    };
    evaluated.set(node.id, result);
    return result;
  };

  for (const node of nodes) {
    evalNode(node);
  }
  return evaluated;
}

/**
 * Propagates evaluated scene-graph world transforms onto bound `MotionLayer[]`
 * so preview, browser export, and headless server Chromium rendering share identical geometry.
 */
export function applySceneGraphToMotionLayers(
  layers: MotionLayer[],
  evaluatedNodes: Map<string, EvaluatedSceneGraphNode>,
): MotionLayer[] {
  const byLayerId = new Map<string, EvaluatedSceneGraphNode>();
  for (const node of evaluatedNodes.values()) {
    if (node.layerId) {
      byLayerId.set(node.layerId, node);
    }
  }

  return layers.map(layer => {
    const node = byLayerId.get(layer.id);
    if (!node) return layer;
    return {
      ...layer,
      x: node.worldPosition.x,
      y: node.worldPosition.y,
      rotation: node.worldRotationDeg.z,
      scaleX: node.worldScale.x,
      scaleY: node.worldScale.y,
      visible: node.visible,
      zIndex: Math.round(node.worldPosition.z),
    };
  });
}
