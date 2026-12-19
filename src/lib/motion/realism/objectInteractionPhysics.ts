import type { Vec3 } from '../engine/productionIr';

export type ObjectInteractionAction = 'grab' | 'hold' | 'release' | 'place';

export interface ObjectInteractionEvent {
  id: string;
  timeMs: number;
  actorId: string;
  objectId: string;
  action: ObjectInteractionAction;
  socketName?: string;
  targetPosition?: Vec3;
}

export interface ObjectSpatialState {
  objectId: string;
  holderActorId: string | null;
  socketName: string | null;
  position: Vec3;
  velocity: Vec3;
  grounded: boolean;
  lastAction: ObjectInteractionAction | 'idle';
}

export interface AabbBox {
  min: Vec3;
  max: Vec3;
}

export interface RigidBodySpec {
  position: Vec3;
  velocity: Vec3;
  halfExtents: Vec3;
  restitution: number; // 0..1
  gravityY?: number; // default -9.81 m/s^2
  groundY?: number; // default 0
}

export interface RigidBodyStepResult {
  position: Vec3;
  velocity: Vec3;
  grounded: boolean;
  bounces: number;
}

/**
 * Exact 3D axis-aligned bounding box overlap test.
 */
export function checkAabbCollision(a: AabbBox, b: AabbBox): boolean {
  return (
    a.min.x <= b.max.x &&
    a.max.x >= b.min.x &&
    a.min.y <= b.max.y &&
    a.max.y >= b.min.y &&
    a.min.z <= b.max.z &&
    a.max.z >= b.min.z
  );
}

export function createAabbFromCenter(center: Vec3, halfExtents: Vec3): AabbBox {
  return {
    min: {
      x: center.x - halfExtents.x,
      y: center.y - halfExtents.y,
      z: center.z - halfExtents.z,
    },
    max: {
      x: center.x + halfExtents.x,
      y: center.y + halfExtents.y,
      z: center.z + halfExtents.z,
    },
  };
}

/**
 * Deterministic fixed-timestep rigid-body grounding integrator with bounce restitution
 * and velocity damping so released objects settle cleanly onto the ground plane without floating.
 */
export function stepRigidBodyMotion(
  body: RigidBodySpec,
  dtSec: number,
  steps: number,
): RigidBodyStepResult {
  const g = body.gravityY ?? -9.81;
  const groundY = body.groundY ?? 0;
  const restitution = Math.max(0, Math.min(0.95, body.restitution));
  const pos: Vec3 = { ...body.position };
  const vel: Vec3 = { ...body.velocity };
  let grounded = false;
  let bounces = 0;

  const minCenterY = groundY + body.halfExtents.y;
  const safeDt = Math.max(0.001, Math.min(0.05, dtSec));

  for (let i = 0; i < Math.max(0, steps); i += 1) {
    vel.y += g * safeDt;
    pos.x += vel.x * safeDt;
    pos.y += vel.y * safeDt;
    pos.z += vel.z * safeDt;

    if (pos.y <= minCenterY) {
      pos.y = minCenterY;
      if (Math.abs(vel.y) > 0.25 && restitution > 0.05) {
        vel.y = -vel.y * restitution;
        vel.x *= 0.78;
        vel.z *= 0.78;
        bounces += 1;
        grounded = false;
      } else {
        vel.y = 0;
        vel.x *= 0.6;
        vel.z *= 0.6;
        if (Math.abs(vel.x) < 0.01) vel.x = 0;
        if (Math.abs(vel.z) < 0.01) vel.z = 0;
        grounded = true;
      }
    } else {
      grounded = false;
    }
  }

  return { position: pos, velocity: vel, grounded, bounces };
}

export interface InteractionValidationIssue {
  eventId: string;
  objectId: string;
  message: string;
}

/**
 * Evaluates and validates a sequence of character-object interaction events up to `atTimeMs`,
 * enforcing physical ownership exclusivity (an object cannot be held by two actors at once,
 * cannot be released/placed unless currently held by the actor) and attachment socket offsets.
 */
export function evaluateObjectInteractions(params: {
  initialPositions: Record<string, Vec3>;
  actorSocketWorldPositions: Record<string, Record<string, Vec3>>;
  events: ObjectInteractionEvent[];
  atTimeMs: number;
  groundY?: number;
}): {
  states: Map<string, ObjectSpatialState>;
  issues: InteractionValidationIssue[];
} {
  const groundY = params.groundY ?? 0;
  const states = new Map<string, ObjectSpatialState>();
  const issues: InteractionValidationIssue[] = [];

  for (const [objectId, pos] of Object.entries(params.initialPositions)) {
    states.set(objectId, {
      objectId,
      holderActorId: null,
      socketName: null,
      position: { ...pos },
      velocity: { x: 0, y: 0, z: 0 },
      grounded: Math.abs(pos.y - groundY) <= 0.05,
      lastAction: 'idle',
    });
  }

  const sorted = [...params.events]
    .filter(ev => ev.timeMs <= params.atTimeMs)
    .sort((a, b) => a.timeMs - b.timeMs);

  for (const ev of sorted) {
    let state = states.get(ev.objectId);
    if (!state) {
      state = {
        objectId: ev.objectId,
        holderActorId: null,
        socketName: null,
        position: { x: 0, y: groundY, z: 0 },
        velocity: { x: 0, y: 0, z: 0 },
        grounded: true,
        lastAction: 'idle',
      };
      states.set(ev.objectId, state);
    }

    switch (ev.action) {
      case 'grab': {
        if (state.holderActorId && state.holderActorId !== ev.actorId) {
          issues.push({
            eventId: ev.id,
            objectId: ev.objectId,
            message: `Actor "${ev.actorId}" attempted to grab "${ev.objectId}" while already held by "${state.holderActorId}".`,
          });
          break;
        }
        const socket = ev.socketName || 'right_hand';
        const socketPos = params.actorSocketWorldPositions[ev.actorId]?.[socket];
        state.holderActorId = ev.actorId;
        state.socketName = socket;
        if (socketPos) state.position = { ...socketPos };
        state.velocity = { x: 0, y: 0, z: 0 };
        state.grounded = false;
        state.lastAction = 'grab';
        break;
      }
      case 'hold': {
        if (state.holderActorId !== ev.actorId) {
          issues.push({
            eventId: ev.id,
            objectId: ev.objectId,
            message: `Actor "${ev.actorId}" attempted to hold "${ev.objectId}" without grabbing it first.`,
          });
          break;
        }
        const socket = ev.socketName || state.socketName || 'right_hand';
        const socketPos = params.actorSocketWorldPositions[ev.actorId]?.[socket];
        if (socketPos) state.position = { ...socketPos };
        state.grounded = false;
        state.lastAction = 'hold';
        break;
      }
      case 'release': {
        if (state.holderActorId !== ev.actorId) {
          issues.push({
            eventId: ev.id,
            objectId: ev.objectId,
            message: `Actor "${ev.actorId}" attempted to release "${ev.objectId}" which they are not holding.`,
          });
          break;
        }
        state.holderActorId = null;
        state.socketName = null;
        const elapsedSec = Math.max(0, (params.atTimeMs - ev.timeMs) / 1000);
        const steps = Math.min(240, Math.round(elapsedSec / 0.016));
        const settled = stepRigidBodyMotion(
          {
            position: state.position,
            velocity: { x: 0, y: 0, z: 0 },
            halfExtents: { x: 0.15, y: 0.15, z: 0.15 },
            restitution: 0.25,
            groundY,
          },
          0.016,
          steps,
        );
        state.position = settled.position;
        state.velocity = settled.velocity;
        state.grounded = settled.grounded;
        state.lastAction = 'release';
        break;
      }
      case 'place': {
        if (state.holderActorId !== ev.actorId) {
          issues.push({
            eventId: ev.id,
            objectId: ev.objectId,
            message: `Actor "${ev.actorId}" attempted to place "${ev.objectId}" without holding it.`,
          });
          break;
        }
        state.holderActorId = null;
        state.socketName = null;
        if (ev.targetPosition) {
          state.position = { ...ev.targetPosition };
        } else {
          state.position = { ...state.position, y: groundY + 0.15 };
        }
        state.velocity = { x: 0, y: 0, z: 0 };
        state.grounded = true;
        state.lastAction = 'place';
        break;
      }
    }
  }

  return { states, issues };
}
