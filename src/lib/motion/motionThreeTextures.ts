import * as THREE from 'three';

export interface MotionCanvasTextureOptions {
  anisotropy?: number;
  colorSpace?: THREE.ColorSpace;
}

export interface MotionCanvasTextureDimensions {
  width: number;
  height: number;
}

/** Keep generated product/scene textures bounded and deterministic across preview and export. */
export function normalizeMotionCanvasTextureDimensions(width: number, height: number): MotionCanvasTextureDimensions {
  const clamp = (value: number) => Math.max(16, Math.min(4096, Math.round(Number.isFinite(value) ? value : 512)));
  return { width: clamp(width), height: clamp(height) };
}

/** Shared CanvasTexture factory for procedural product labels, screens and material maps. */
export function createMotionCanvasTexture(
  width: number,
  height: number,
  paint: (context: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => void,
  options: MotionCanvasTextureOptions = {},
): THREE.CanvasTexture {
  if (typeof document === 'undefined') throw new Error('Motion CanvasTexture creation requires a browser canvas.');
  const dimensions = normalizeMotionCanvasTextureDimensions(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = dimensions.width;
  canvas.height = dimensions.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not create a 2D context for a Motion CanvasTexture.');
  paint(context, canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = options.colorSpace ?? THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, Math.min(16, Math.round(options.anisotropy ?? 4)));
  texture.needsUpdate = true;
  return texture;
}
