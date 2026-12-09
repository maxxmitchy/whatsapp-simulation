import type { BrowserAction } from './browserProject';

export type BrowserNavigateAction = Extract<BrowserAction, { type: 'navigate' }>;
export type BrowserTypeAction = Extract<BrowserAction, { type: 'type' }>;
export type BrowserScrollAction = Extract<BrowserAction, { type: 'scroll' }>;

export function getBrowserTimelineProgress(atMs: number, durationMs: number, elapsedMs: number): number {
  if (!Number.isFinite(atMs) || !Number.isFinite(durationMs) || !Number.isFinite(elapsedMs) || elapsedMs < atMs) return 0;
  if (durationMs <= 0) return 1;
  return Math.max(0, Math.min(1, (elapsedMs - atMs) / durationMs));
}

export function getTypedTextAtTime(action: BrowserTypeAction, elapsedMs: number): string {
  const progress = getBrowserTimelineProgress(action.atMs, action.durationMs, elapsedMs);
  const length = Math.floor(action.text.length * progress);
  return action.text.slice(0, length);
}

export function getScrollPositionAtTime(
  action: BrowserScrollAction,
  startScrollTop: number,
  maxScrollTop: number,
  elapsedMs: number,
): number {
  const progress = getBrowserTimelineProgress(action.atMs, action.durationMs, elapsedMs);
  const target = Math.max(0, Math.min(Math.max(0, maxScrollTop), action.offset));
  return Math.round(Math.max(0, Math.min(Math.max(0, maxScrollTop), startScrollTop + (target - startScrollTop) * progress)));
}

export function getNavigationActionAtTime(
  actions: readonly BrowserAction[],
  elapsedMs: number,
): BrowserNavigateAction | null {
  let latest: BrowserNavigateAction | null = null;
  for (const action of actions) {
    if (action.type === 'navigate' && action.atMs <= elapsedMs && (!latest || action.atMs >= latest.atMs)) {
      latest = action;
    }
  }
  return latest;
}
