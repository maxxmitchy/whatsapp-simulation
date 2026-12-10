import { DEFAULT_EXPORT_COMPOSITION } from './exportCanvas';
import type {
  CanvasRatio,
  ExportCompositionSettings,
  ExportImageFormat,
  ExportResolution,
  ExportVideoBitrateMbps,
} from './exportCanvas';

export type ExportAdvertAssetReference = {
  id: string;
  name: string;
  kind: 'image' | 'video';
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'video/mp4' | 'video/webm' | 'video/quicktime';
  size: number;
  storage:
    | { type: 'cloud'; objectKey: string; localAssetId?: string }
    | { type: 'local'; assetId: string };
};

export type ExportProjectSettings = {
  version: 1;
  ratio: CanvasRatio;
  resolution: ExportResolution;
  imageFormat: ExportImageFormat;
  jpegQuality: number;
  videoBitrateMbps: ExportVideoBitrateMbps;
  composition: ExportCompositionSettings;
  advertAsset: ExportAdvertAssetReference | null;
};

export type ExportProjectSettingsPatch = Partial<Omit<ExportProjectSettings, 'version' | 'composition'>> & {
  composition?: Partial<ExportCompositionSettings>;
};

export const DEFAULT_EXPORT_PROJECT_SETTINGS: ExportProjectSettings = {
  version: 1,
  ratio: '9:16',
  resolution: '1080p',
  imageFormat: 'png',
  jpegQuality: 90,
  videoBitrateMbps: 20,
  composition: { ...DEFAULT_EXPORT_COMPOSITION },
  advertAsset: null,
};

/** Browser projects use the native tall-phone ratio by default. Chat projects
 * keep the social 9:16 default above. */
export const DEFAULT_BROWSER_EXPORT_PROJECT_SETTINGS: ExportProjectSettings = {
  ...DEFAULT_EXPORT_PROJECT_SETTINGS,
  ratio: '9:20',
};

export function mergeExportProjectSettings(
  current: ExportProjectSettings | undefined,
  patch: ExportProjectSettingsPatch,
): ExportProjectSettings {
  const base = current ?? DEFAULT_EXPORT_PROJECT_SETTINGS;
  const bgLower = base.composition.backgroundColor.toLowerCase();
  const isLegacyDefaultBg = (bgLower === '#f3f6f3' || bgLower === '#17231d') && !base.composition.backgroundStyle;
  const baseComposition = isLegacyDefaultBg
    ? {
        ...base.composition,
        backgroundColor: DEFAULT_EXPORT_COMPOSITION.backgroundColor,
        backgroundStyle: DEFAULT_EXPORT_COMPOSITION.backgroundStyle,
        backgroundGradientEnd: DEFAULT_EXPORT_COMPOSITION.backgroundGradientEnd,
      }
    : base.composition;
  return {
    ...base,
    ...patch,
    version: 1,
    composition: {
      ...baseComposition,
      ...(patch.composition ?? {}),
    },
  };
}

export type PersistedExportFormatTypes = {
  ratio: CanvasRatio;
  resolution: ExportResolution;
  imageFormat: ExportImageFormat;
  videoBitrateMbps: ExportVideoBitrateMbps;
};
