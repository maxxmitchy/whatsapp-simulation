import {
  createOilTrenchPrankStarter,
  createPainterPrankStarter,
  PrankReelProjectSchema,
  type PrankReelProject,
} from './prankTypes';
import { createViralStarterProjects } from './viralStarterProjects';

import { safeGetLocalStorage, safeSetLocalStorage } from '../safeStorage';

export const PRANK_REEL_STORAGE_KEY = 'conversation_studio_prank_reels_v1';

export function createStarterPrankProjects(): PrankReelProject[] {
  return [
    ...createViralStarterProjects(),
    createPainterPrankStarter('prank-painter-starter'),
    createOilTrenchPrankStarter('prank-oil-starter'),
  ];
}

export function loadPrankReelProjects(): PrankReelProject[] {
  if (typeof window === 'undefined') {
    return createStarterPrankProjects();
  }
  try {
    const raw = safeGetLocalStorage(PRANK_REEL_STORAGE_KEY);
    if (!raw) return createStarterPrankProjects();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return createStarterPrankProjects();
    const valid = parsed
      .map(item => PrankReelProjectSchema.safeParse(item))
      .filter((r): r is { success: true; data: PrankReelProject } => r.success)
      .map(r => r.data);
    if (valid.length === 0) return createStarterPrankProjects();
    // Add newly shipped starter projects to existing local libraries without replacing user edits.
    const existingIds = new Set(valid.map(project => project.id));
    const missingStarters = createStarterPrankProjects().filter(project => !existingIds.has(project.id));
    return [...missingStarters, ...valid].slice(0, 24);
  } catch {
    return createStarterPrankProjects();
  }
}

export function savePrankReelProjects(projects: PrankReelProject[]): void {
  if (typeof window === 'undefined') return;
  safeSetLocalStorage(PRANK_REEL_STORAGE_KEY, JSON.stringify(projects));
}
