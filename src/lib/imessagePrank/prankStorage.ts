import {
  createOilTrenchPrankStarter,
  createPainterPrankStarter,
  PrankReelProjectSchema,
  type PrankReelProject,
} from './prankTypes';
import { createViralStarterProjects } from './viralStarterProjects';

export const PRANK_REEL_STORAGE_KEY = 'conversation_studio_prank_reels_v1';

export function createStarterPrankProjects(): PrankReelProject[] {
  return [
    ...createViralStarterProjects(),
    createPainterPrankStarter('prank-painter-starter'),
    createOilTrenchPrankStarter('prank-oil-starter'),
  ];
}

export function loadPrankReelProjects(): PrankReelProject[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createStarterPrankProjects();
  }
  try {
    const raw = window.localStorage.getItem(PRANK_REEL_STORAGE_KEY);
    if (!raw) return createStarterPrankProjects();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return createStarterPrankProjects();
    const valid = parsed
      .map(item => PrankReelProjectSchema.safeParse(item))
      .filter((r): r is { success: true; data: PrankReelProject } => r.success)
      .map(r => r.data);
    return valid.length > 0 ? valid : createStarterPrankProjects();
  } catch {
    return createStarterPrankProjects();
  }
}

export function savePrankReelProjects(projects: PrankReelProject[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PRANK_REEL_STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore quota errors gracefully; in-memory state stays intact
  }
}
