import { z } from 'zod';
import { DEFAULT_EXPORT_COMPOSITION } from './exportCanvas';
import type {
  CanvasRatio,
  ExportCompositionSettings,
  ExportImageFormat,
  ExportResolution,
  ExportVideoBitrateMbps,
} from './exportCanvas';

const regionSchema = z.object({
  x: z.number().finite().min(0).max(1),
  y: z.number().finite().min(0).max(1),
  width: z.number().finite().min(0.02).max(1),
  height: z.number().finite().min(0.02).max(1),
});

const exportCompositionSchema = z.object({
  frameMode: z.enum(['device', 'screen']).default(DEFAULT_EXPORT_COMPOSITION.frameMode),
  backgroundColor: z.string().regex(/^#[0-9a-f]{6}$/i).default(DEFAULT_EXPORT_COMPOSITION.backgroundColor),
  scalePercent: z.number().finite().min(50).max(100).default(DEFAULT_EXPORT_COMPOSITION.scalePercent),
  horizontalPosition: z.enum(['left', 'center', 'right']).default(DEFAULT_EXPORT_COMPOSITION.horizontalPosition),
  verticalPosition: z.enum(['top', 'center', 'bottom']).default(DEFAULT_EXPORT_COMPOSITION.verticalPosition),
  safeArea: z.enum(['none', 'instagram-reels', 'tiktok']).default(DEFAULT_EXPORT_COMPOSITION.safeArea),
  layoutMode: z.enum(['single-frame', 'reels-background-ad', 'bottom-ad', 'side-ad', 'custom']).default(DEFAULT_EXPORT_COMPOSITION.layoutMode),
  mainRegion: regionSchema.default(DEFAULT_EXPORT_COMPOSITION.mainRegion),
  advertRegion: regionSchema.default(DEFAULT_EXPORT_COMPOSITION.advertRegion),
  advertBackgroundColor: z.string().regex(/^#[0-9a-f]{6}$/i).default(DEFAULT_EXPORT_COMPOSITION.advertBackgroundColor),
  advertHeadline: z.string().max(100).default(DEFAULT_EXPORT_COMPOSITION.advertHeadline),
  advertBody: z.string().max(160).default(DEFAULT_EXPORT_COMPOSITION.advertBody),
  advertCta: z.string().max(42).default(DEFAULT_EXPORT_COMPOSITION.advertCta),
  advertFit: z.enum(['cover', 'contain']).default(DEFAULT_EXPORT_COMPOSITION.advertFit),
}).default(DEFAULT_EXPORT_COMPOSITION);

const cloudAdvertStorageSchema = z.object({
  type: z.literal('cloud'),
  objectKey: z.string().min(1).max(512).regex(/^users\/[^/]+\/[^\s]+$/),
});

const localAdvertStorageSchema = z.object({
  type: z.literal('local'),
  assetId: z.string().uuid(),
});

export const exportAdvertAssetReferenceSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(180),
  kind: z.enum(['image', 'video']),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']),
  size: z.number().int().positive().max(25 * 1024 * 1024),
  storage: z.discriminatedUnion('type', [cloudAdvertStorageSchema, localAdvertStorageSchema]),
}).superRefine((asset, context) => {
  if (asset.kind === 'image' && !asset.mimeType.startsWith('image/')) {
    context.addIssue({ code: 'custom', path: ['mimeType'], message: 'Image advert references must use an image MIME type.' });
  }
  if (asset.kind === 'video' && !asset.mimeType.startsWith('video/')) {
    context.addIssue({ code: 'custom', path: ['mimeType'], message: 'Video advert references must use a video MIME type.' });
  }
});

export const exportProjectSettingsSchema = z.object({
  version: z.literal(1).default(1),
  ratio: z.enum(['9:16', '1:1', '16:9']).default('9:16'),
  resolution: z.enum(['1080p', '1440p', '4k']).default('1080p'),
  imageFormat: z.enum(['png', 'jpeg']).default('png'),
  jpegQuality: z.number().int().min(70).max(100).default(90),
  videoBitrateMbps: z.union([z.literal(8), z.literal(12), z.literal(20), z.literal(30)]).default(12),
  composition: exportCompositionSchema,
  advertAsset: exportAdvertAssetReferenceSchema.nullable().default(null),
}).default({});

export type ExportAdvertAssetReference = z.infer<typeof exportAdvertAssetReferenceSchema>;
export type ExportProjectSettings = z.infer<typeof exportProjectSettingsSchema>;
export type ExportProjectSettingsPatch = Partial<Omit<ExportProjectSettings, 'version'>> & {
  composition?: Partial<ExportCompositionSettings>;
};

export const DEFAULT_EXPORT_PROJECT_SETTINGS: ExportProjectSettings = exportProjectSettingsSchema.parse({});

export function mergeExportProjectSettings(
  current: ExportProjectSettings | undefined,
  patch: ExportProjectSettingsPatch,
): ExportProjectSettings {
  return exportProjectSettingsSchema.parse({
    ...(current ?? DEFAULT_EXPORT_PROJECT_SETTINGS),
    ...patch,
    composition: {
      ...(current?.composition ?? DEFAULT_EXPORT_COMPOSITION),
      ...(patch.composition ?? {}),
    },
  });
}

export type PersistedExportFormatTypes = {
  ratio: CanvasRatio;
  resolution: ExportResolution;
  imageFormat: ExportImageFormat;
  videoBitrateMbps: ExportVideoBitrateMbps;
};
