/**
 * Chooses a visual treatment from scene intent before asset lookup. This is a
 * deterministic policy layer: it never invents an asset or bypasses licensing.
 */
export type MotionVisualModality =
  | 'photography'
  | 'video-footage'
  | 'realistic-3d'
  | 'scientific-visualization'
  | 'illustration'
  | 'data-visualization'
  | 'typography'
  | 'procedural';

export interface MotionVisualIntent {
  subject: string;
  purpose?: 'explain' | 'advertise' | 'document' | 'compare' | 'teach' | 'emote';
  realism?: 'maximum' | 'high' | 'stylized' | 'abstract';
  needsAnatomicalAccuracy?: boolean;
  needsPhysicalProductAccuracy?: boolean;
  hasQuantitativeEvidence?: boolean;
  hasLicensedFootage?: boolean;
  hasApproved3dAsset?: boolean;
  hasApprovedPhotography?: boolean;
  closeUp?: boolean;
}

export interface MotionVisualDecision {
  primary: MotionVisualModality;
  secondary: MotionVisualModality[];
  reason: string;
  requiresApprovedAsset: boolean;
  allowPrimitiveFallback: boolean;
}

const words = (value: string) => value.toLowerCase().match(/[a-z0-9]+/g) ?? [];

export function selectMotionVisualModality(intent: MotionVisualIntent): MotionVisualDecision {
  const subject = new Set(words(intent.subject));
  const quantitative = intent.hasQuantitativeEvidence || ['data', 'statistics', 'revenue', 'growth', 'rate', 'percentage', 'trial', 'study'].some(word => subject.has(word));
  if (quantitative) {
    return { primary: 'data-visualization', secondary: ['typography'], reason: 'Quantitative claims need legible, evidence-led charts rather than decorative imagery.', requiresApprovedAsset: false, allowPrimitiveFallback: false };
  }
  if (intent.needsAnatomicalAccuracy) {
    return { primary: 'scientific-visualization', secondary: ['realistic-3d', 'typography'], reason: 'Anatomical meaning and spatial relationships take priority; use a reviewed scientific model or clearly labelled explanatory visualization.', requiresApprovedAsset: true, allowPrimitiveFallback: false };
  }
  if (intent.needsPhysicalProductAccuracy) {
    const primary: MotionVisualModality = intent.hasApprovedPhotography ? 'photography' : 'realistic-3d';
    return { primary, secondary: primary === 'photography' ? ['realistic-3d', 'typography'] : ['photography', 'typography'], reason: 'Product identity, proportions and materials must remain faithful; generic primitives are not an acceptable hero substitute.', requiresApprovedAsset: true, allowPrimitiveFallback: false };
  }
  if (intent.purpose === 'document' && intent.hasLicensedFootage) {
    return { primary: 'video-footage', secondary: ['photography', 'typography'], reason: 'Documentary scenes benefit from real-world motion when licensed footage is available.', requiresApprovedAsset: true, allowPrimitiveFallback: false };
  }
  if (intent.realism === 'maximum' || intent.realism === 'high') {
    const primary: MotionVisualModality = intent.hasApprovedPhotography ? 'photography' : intent.hasApproved3dAsset ? 'realistic-3d' : 'photography';
    return { primary, secondary: ['realistic-3d', 'typography'], reason: 'High-realism intent prefers real photography or reviewed 3D assets; absent assets must trigger sourcing, not a fake-realistic primitive.', requiresApprovedAsset: true, allowPrimitiveFallback: false };
  }
  if (intent.purpose === 'emote') {
    return { primary: 'illustration', secondary: ['typography'], reason: 'Expressive intent is better served by authored illustration than literal stock imagery.', requiresApprovedAsset: false, allowPrimitiveFallback: true };
  }
  return { primary: 'procedural', secondary: ['typography', 'illustration'], reason: 'No accuracy or realism constraint requires an external artifact; restrained procedural design is appropriate.', requiresApprovedAsset: false, allowPrimitiveFallback: true };
}
