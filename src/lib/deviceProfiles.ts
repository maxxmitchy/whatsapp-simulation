export const MOBILE_PREVIEW_SIZE_IDS = ['compact', 'standard', 'large'] as const;

export type MobilePreviewSize = typeof MOBILE_PREVIEW_SIZE_IDS[number];

export interface MobilePreviewPreset {
  id: MobilePreviewSize;
  label: string;
  viewportWidth: number;
  viewportHeight: number;
  description: string;
}

export const MOBILE_PREVIEW_PRESETS: readonly MobilePreviewPreset[] = [
  {
    id: 'compact',
    label: 'Compact',
    viewportWidth: 375,
    viewportHeight: 812,
    description: 'Smaller mobile layout',
  },
  {
    id: 'standard',
    label: 'Standard',
    viewportWidth: 412,
    viewportHeight: 924,
    description: 'Recommended default',
  },
  {
    id: 'large',
    label: 'Large',
    viewportWidth: 440,
    viewportHeight: 956,
    description: 'Wider mobile layout',
  },
] as const;

export const DEFAULT_MOBILE_PREVIEW_SIZE: MobilePreviewSize = 'standard';

export function getMobilePreviewPreset(size?: string | null): MobilePreviewPreset {
  return MOBILE_PREVIEW_PRESETS.find(preset => preset.id === size) ??
    MOBILE_PREVIEW_PRESETS.find(preset => preset.id === DEFAULT_MOBILE_PREVIEW_SIZE)!;
}
