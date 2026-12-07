export const MOBILE_DEVICE_IDS = [
  'iphone-se',
  'iphone-16',
  'iphone-16-pro-max',
  'pixel-9',
  'pixel-9-pro',
  'pixel-10',
  'galaxy-a55',
] as const;

export type MobileDeviceModel = typeof MOBILE_DEVICE_IDS[number];

export interface MobileDevicePreset {
  id: MobileDeviceModel;
  name: string;
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
  displaySize: string;
  resolution: string;
  bodyDimensions: string;
  source: 'Apple' | 'Google' | 'Samsung';
}

/**
 * CSS viewport dimensions and DPR are the browser-layout values used by
 * device emulation; the resolution and physical measurements describe the
 * underlying hardware. CSS viewport sizes are not raw panel pixels.
 */
export const MOBILE_DEVICE_PRESETS: readonly MobileDevicePreset[] = [
  {
    id: 'iphone-se',
    name: 'iPhone SE',
    viewportWidth: 375,
    viewportHeight: 667,
    devicePixelRatio: 2,
    displaySize: '4.7-inch',
    resolution: '750 × 1334',
    bodyDimensions: '138.4 × 67.3 mm',
    source: 'Apple',
  },
  {
    id: 'iphone-16',
    name: 'iPhone 16',
    viewportWidth: 393,
    viewportHeight: 852,
    devicePixelRatio: 3,
    displaySize: '6.1-inch',
    resolution: '1179 × 2556',
    bodyDimensions: '147.6 × 71.6 mm',
    source: 'Apple',
  },
  {
    id: 'iphone-16-pro-max',
    name: 'iPhone 16 Pro Max',
    viewportWidth: 440,
    viewportHeight: 956,
    devicePixelRatio: 3,
    displaySize: '6.9-inch',
    resolution: '1320 × 2868',
    bodyDimensions: '163.0 × 77.6 mm',
    source: 'Apple',
  },
  {
    id: 'pixel-9',
    name: 'Pixel 9',
    viewportWidth: 412,
    viewportHeight: 924,
    devicePixelRatio: 2.625,
    displaySize: '6.3-inch',
    resolution: '1080 × 2424',
    bodyDimensions: '152.8 × 72.0 mm',
    source: 'Google',
  },
  {
    id: 'pixel-9-pro',
    name: 'Pixel 9 Pro',
    viewportWidth: 427,
    viewportHeight: 952,
    devicePixelRatio: 3,
    displaySize: '6.3-inch',
    resolution: '1280 × 2856',
    bodyDimensions: '152.8 × 72.0 mm',
    source: 'Google',
  },
  {
    id: 'pixel-10',
    name: 'Pixel 10',
    viewportWidth: 412,
    viewportHeight: 924,
    devicePixelRatio: 2.625,
    displaySize: '6.3-inch',
    resolution: '1080 × 2424',
    bodyDimensions: '152.8 × 72.0 mm',
    source: 'Google',
  },
  {
    id: 'galaxy-a55',
    name: 'Samsung Galaxy A55',
    viewportWidth: 384,
    viewportHeight: 832,
    devicePixelRatio: 2.8125,
    displaySize: '6.6-inch',
    resolution: '1080 × 2340',
    bodyDimensions: '161.1 × 77.4 mm',
    source: 'Samsung',
  },
] as const;

export const DEFAULT_MOBILE_DEVICE: MobileDeviceModel = 'pixel-9';

export function getMobileDevicePreset(model?: string | null): MobileDevicePreset {
  return MOBILE_DEVICE_PRESETS.find(preset => preset.id === model) ??
    MOBILE_DEVICE_PRESETS.find(preset => preset.id === DEFAULT_MOBILE_DEVICE)!;
}
