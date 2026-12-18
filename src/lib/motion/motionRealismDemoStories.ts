import { MotionAiStoryboardSchema, type MotionAiStoryboard } from './motionAiTypes';

/** Draft storyboard for the reviewed-gated NIH glomerulus asset. The model remains pending until scientific review. */
export const KIDNEY_GLOMERULUS_REALISM_STORY: MotionAiStoryboard = MotionAiStoryboardSchema.parse({
  title: 'Inside the Kidney’s Glomerular Filter',
  hook: 'A microscopic filter decides what stays in your blood and what leaves it.',
  logline: 'A scientifically grounded journey through the glomerulus, from blood entry to selective filtration.',
  resolvedStyleName: 'Scientific clinical realism',
  primaryStyleId: 'cinematic-illustrated-realism',
  aspectRatio: '16:9', width: 1920, height: 1080, fps: 30, language: 'en',
  sourceStoryId: 'kidney-glomerulus-realism-v1',
  sourceAccuracyNote: 'The NIH 3D glomerulus model depicts gross glomerular morphology. The filtration barrier and molecular selectivity must be shown as separately labelled explanatory schematics, not falsely implied to be resolved in the 3D mesh. The imported model remains pending scientific and visual review.',
  productionBible: {
    palette: ['#0b1220', '#e8edf2', '#e78d91', '#d95d5d', '#7cc5d8'],
    lighting: 'Cool clinical key light with restrained warm vascular accents and soft volumetric depth.',
    cameraMotif: 'Controlled macro push-ins, slow orbital reveals, and clean match cuts between anatomy and explanatory diagrams.',
    soundDesign: 'Low, calm clinical ambience with subtle fluid movement and restrained transitions.',
    characters: [],
  },
  scenes: [
    { id: 'glomerulus-hook', title: 'The microscopic filter', kicker: 'KIDNEY ANATOMY', durationMs: 5000, archetype: 'hero-hook', narration: 'Deep inside each kidney, tiny structures called glomeruli begin the process of filtering your blood.', captionText: 'The glomerulus: your kidney’s first filter', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Reveal the NIH glomerulus model as the hero subject in a dark clinical studio. Keep the model proportions intact; use restrained labels and a slow macro camera move. No generic molecule or orbital primitive.', animationDirection: 'Slow 3D reveal with a gentle 15-degree orbit and restrained callout fades.', cameraMove: 'camera-push-in', transition: 'none' },
    { id: 'blood-entry', title: 'Blood enters the tuft', kicker: 'AFFERENT ARTERIOLE', durationMs: 5000, archetype: 'cutaway-cross-section', narration: 'Blood arrives through the afferent arteriole and flows into a dense network of tiny capillaries.', captionText: 'Blood enters through the afferent arteriole', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Use the reviewed glomerulus mesh for spatial context. Add a clearly labelled animated flow overlay for the afferent arteriole; do not invent hidden anatomy.', animationDirection: 'Trace a single flow path into the capillary tuft, then hold for the label.', cameraMove: 'camera-orbit', transition: 'match-dissolve' },
    { id: 'capillary-tuft', title: 'A web of capillaries', kicker: 'FILTRATION SURFACE', durationMs: 5000, archetype: 'cutaway-cross-section', narration: 'The capillary tuft creates a large surface where water and small dissolved substances can pass into the filtration space.', captionText: 'A dense capillary network creates the filtering surface', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Move closer to the capillary tuft in the source model. Use subtle highlights to guide attention without recolouring or reshaping the source anatomy.', animationDirection: 'A slow macro drift across the tuft with one highlighted region at a time.', cameraMove: 'camera-push-in', transition: 'crossfade' },
    { id: 'filtration-barrier', title: 'The selective barrier', kicker: 'EXPLANATORY SCHEMATIC', durationMs: 6000, archetype: 'cutaway-cross-section', narration: 'A specialised filtration barrier, including podocyte structures, helps retain blood cells and most large proteins while allowing water and small solutes through.', captionText: 'Small solutes pass; cells and most large proteins stay', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Transition from the 3D organ-scale model to a separate, explicitly labelled educational schematic of the filtration barrier. Do not claim the NIH mesh resolves the molecular slit diaphragm.', animationDirection: 'Show a restrained size-selectivity comparison using clearly labelled particles and a clean cross-section diagram.', cameraMove: 'camera-push-in', transition: 'wipe-left' },
    { id: 'filtrate-path', title: 'Filtrate moves onward', kicker: 'BOWMAN’S SPACE', durationMs: 5000, archetype: 'process-flow', narration: 'The filtered fluid enters Bowman’s space and continues into the renal tubule, where the body adjusts what it keeps and what it releases.', captionText: 'Filtrate continues into the renal tubule', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Use a precise process diagram that connects the glomerular filter to the renal tubule. Keep the 3D glomerulus as a small spatial anchor, not a substitute for the full nephron.', animationDirection: 'Follow one continuous flow path from Bowman’s space into the tubule.', cameraMove: 'camera-pull-out', transition: 'match-dissolve' },
    { id: 'glomerulus-close', title: 'Protect the filter', kicker: 'WHY IT MATTERS', durationMs: 5000, archetype: 'cinematic-finale', narration: 'When the glomerular filter is damaged, important proteins can leak into urine. Protecting kidney health means protecting this delicate filtering system.', captionText: 'Protect the filter. Protect kidney function.', visualModality: 'scientific-visualization', use3DVisual: 'none', requiredAssets: ['nih3d-kidney-glomerulus-ftu'], visualDirection: 'Return to the intact glomerulus model with a calm, confident final composition and a concise evidence-led closing statement.', animationDirection: 'Ease out from macro detail to a stable hero view.', cameraMove: 'camera-pull-out', transition: 'fade' },
  ],
  usageEstimate: { model: 'golden-storyboard-template', estimatedCalls: 0, estimatedTokens: 0, costNotice: 'Static review storyboard; no model calls.', exportBudgetRatio: 0.4, exportBudgetNote: 'Asset remains review-gated; production render is intentionally blocked until approval.' },
});

/** The headphone product turntable remains the second realism track and uses the dedicated product mesh plus soft-product HDRI. */
export const PREMIUM_HEADPHONE_REALISM_BRIEF = {
  title: 'Premium Headphones — Material and Form Study',
  visualModality: 'realistic-3d' as const,
  requiredAssets: ['product-headphones-over-ear'],
  lightingPreset: 'soft-product' as const,
  reviewStatus: 'native-procedural-product-asset',
};
