import type {
  CanvasRatio,
  ExportCompositionSettings,
  ExportImageFormat,
  ExportMediaFit,
  ExportRegion,
  ExportResolution,
  ExportVideoBitrateMbps,
  ExportLayoutMode,
} from '../lib/exportCanvas';
import { getExportCanvasDimensions, getPresetExportRegions, getResponsiveExportComposition, getResponsiveExportLayoutMode, getSafeAreaInsets } from '../lib/exportCanvas';

const BACKGROUND_PRESETS = [
  { label: 'Studio slate', value: '#111827', style: 'gradient' as const, gradientEnd: '#1e293b' },
  { label: 'Soft neutral', value: '#f3f6f3', style: 'solid' as const },
  { label: 'Pure white', value: '#ffffff', style: 'solid' as const },
  { label: 'Midnight ink', value: '#0b1120', style: 'solid' as const },
  { label: 'Warm sand', value: '#f5efe6', style: 'solid' as const },
];

type AdvertAssetPreview = {
  url: string;
  kind: 'image' | 'video';
  name: string;
};

function RegionEditor({
  label,
  region,
  onChange,
}: {
  label: string;
  region: ExportRegion;
  onChange: (region: ExportRegion) => void;
}) {
  const update = (key: keyof ExportRegion, value: number) => onChange({ ...region, [key]: value / 100 });
  const values: { key: keyof ExportRegion; label: string; min: number; max: number }[] = [
    { key: 'x', label: 'Horizontal position', min: 0, max: Math.max(0, 100 - Math.round(region.width * 100)) },
    { key: 'y', label: 'Vertical position', min: 0, max: Math.max(0, 100 - Math.round(region.height * 100)) },
    { key: 'width', label: 'Width', min: 10, max: Math.max(10, 100 - Math.round(region.x * 100)) },
    { key: 'height', label: 'Height', min: 10, max: Math.max(10, 100 - Math.round(region.y * 100)) },
  ];

  return <details className="export-region-editor">
    <summary>{label} · {Math.round(region.width * 100)}% × {Math.round(region.height * 100)}%</summary>
    <div className="export-region-editor-fields">
      {values.map(item => <label className="export-composition-field" key={item.key}>
        <span>{item.label} · {Math.round(region[item.key] * 100)}%</span>
        <input
          aria-label={label + ' ' + item.label}
          type="range"
          min={item.min}
          max={item.max}
          step="1"
          value={Math.round(region[item.key] * 100)}
          onChange={event => update(item.key, Number(event.target.value))}
        />
      </label>)}
    </div>
  </details>;
}

export function ExportCompositionControls({
  ratio, onRatioChange, settings, onSettingsChange,
  resolution, onResolutionChange,
  imageFormat, onImageFormatChange, jpegQuality, onJpegQualityChange,
  videoBitrateMbps, onVideoBitrateChange, showVideoControls = true,
  advertAsset, onAdvertAssetChange, advertUploadBusy = false, advertAssetStatus,
}: {
  ratio: CanvasRatio;
  onRatioChange: (ratio: CanvasRatio) => void;
  settings: ExportCompositionSettings;
  onSettingsChange: (settings: ExportCompositionSettings) => void;
  resolution: ExportResolution;
  onResolutionChange: (resolution: ExportResolution) => void;
  imageFormat: ExportImageFormat;
  onImageFormatChange: (format: ExportImageFormat) => void;
  jpegQuality: number;
  onJpegQualityChange: (quality: number) => void;
  videoBitrateMbps: ExportVideoBitrateMbps;
  onVideoBitrateChange: (bitrate: ExportVideoBitrateMbps) => void;
  showVideoControls?: boolean;
  advertAsset: AdvertAssetPreview | null;
  onAdvertAssetChange: (file: File | null) => void;
  advertUploadBusy?: boolean;
  advertAssetStatus?: string;
}) {
  const update = (changes: Partial<ExportCompositionSettings>) => {
    onSettingsChange({ ...settings, ...changes });
  };
  const dimensions = getExportCanvasDimensions(ratio, resolution);
  const safeInsets = getSafeAreaInsets(ratio, settings.safeArea);
  const frameWidth = (ratio === '9:16' || ratio === '9:20' ? 42 : ratio === '4:5' ? 38 : ratio === '1:1' ? 35 : 25) * settings.scalePercent / 100;
  const displaySettings = getResponsiveExportComposition(settings, ratio);
  const multiRegion = displaySettings.layoutMode !== 'single-frame';

  const changeRatio = (nextRatio: CanvasRatio) => {
    if (multiRegion && displaySettings.layoutMode !== 'custom') {
      const layoutMode = getResponsiveExportLayoutMode(settings.layoutMode, nextRatio);
      const preset = getPresetExportRegions(layoutMode as Exclude<ExportLayoutMode, 'single-frame' | 'custom'>, nextRatio);
      update({ layoutMode, mainRegion: preset.mainRegion, advertRegion: preset.advertRegion });
    }
    onRatioChange(nextRatio);
  };

  const changeLayout = (layoutMode: ExportLayoutMode) => {
    if (layoutMode === 'single-frame' || layoutMode === 'custom') {
      update({ layoutMode });
      return;
    }
    const preset = getPresetExportRegions(layoutMode, ratio);
    update({ layoutMode, mainRegion: preset.mainRegion, advertRegion: preset.advertRegion });
  };

  const previewMedia = (className: string) => advertAsset?.kind === 'video'
    ? <video className={className} src={advertAsset.url} style={{ objectFit: settings.advertFit }} muted autoPlay loop playsInline/>
    : advertAsset
      ? <img className={className} src={advertAsset.url} style={{ objectFit: settings.advertFit }} alt="Advert media preview"/>
      : null;

  return <section className="export-composition-controls" aria-label="Export composition">
    <div className="export-composition-heading">
      <b>EXPORT COMPOSITION</b>
      <small>9:20 fills the canvas with the full phone screen. 9:16 is a social-video crop and leaves side gutters to preserve the phone's natural proportions.</small>
    </div>

    <label className="export-composition-field">
      <span>CANVAS FORMAT</span>
      <select aria-label="Export canvas ratio" value={ratio} onChange={event => changeRatio(event.target.value as CanvasRatio)}>
        <option value="9:20">9:20 · Phone screen (full-height)</option>
        <option value="9:16">9:16 · Reels / TikTok (1080×1920)</option>
        <option value="4:5">4:5 · Feed portrait (1080×1350)</option>
        <option value="1:1">1:1 · Square (1080×1080)</option>
        <option value="16:9">16:9 · Landscape (1920×1080)</option>
      </select>
    </label>

    <label className="export-composition-field">
      <span>OUTPUT RESOLUTION</span>
      <select aria-label="Export resolution" value={resolution} onChange={event => onResolutionChange(event.target.value as ExportResolution)}>
        <option value="1080p">1080p · Standard</option>
        <option value="1440p">1440p · High resolution</option>
        <option value="4k">4K · Maximum detail</option>
      </select>
      <small>{dimensions.width.toLocaleString()} × {dimensions.height.toLocaleString()} pixels. 1080p is the default. 4K uses more memory and may be slower on phones.</small>
    </label>

    <label className="export-composition-field">
      <span>COMPOSITION LAYOUT</span>
      <select aria-label="Composition layout" value={displaySettings.layoutMode} onChange={event => changeLayout(event.target.value as ExportLayoutMode)}>
        <option value="single-frame">Single frame · Existing layout</option>
        <option value="reels-background-ad">Main video over full-canvas advert</option>
        <option value="bottom-ad">Main video + bottom advert</option>
        <option value="side-ad">Main video + side advert</option>
        <option value="custom">Custom content and advert regions</option>
      </select>
      <small>{displaySettings.layoutMode === 'reels-background-ad'
        ? 'The advert fills the canvas behind the main content. The main content region follows the blue-box reference.'
        : displaySettings.layoutMode === 'bottom-ad'
          ? 'The simulation sits above a dedicated advert banner.'
          : displaySettings.layoutMode === 'side-ad'
            ? 'The simulation and advert sit side by side.'
            : displaySettings.layoutMode === 'custom'
              ? 'Position and size both regions independently.'
              : 'Place the captured phone or browser scene on a simple background.'}</small>
    </label>

    <label className="export-composition-field">
      <span>STILL IMAGE FORMAT</span>
      <select aria-label="Still image format" value={imageFormat} onChange={event => onImageFormatChange(event.target.value as ExportImageFormat)}>
        <option value="png">PNG · Lossless</option>
        <option value="jpeg">JPEG · Smaller file</option>
      </select>
    </label>
    {imageFormat === 'jpeg' && <label className="export-composition-field">
      <span>JPEG QUALITY · {jpegQuality}%</span>
      <input aria-label="JPEG quality" type="range" min="70" max="100" step="5" value={jpegQuality} onChange={event => onJpegQualityChange(Number(event.target.value))}/>
    </label>}

    {showVideoControls && <label className="export-composition-field">
      <span>VIDEO BITRATE</span>
      <select aria-label="Video bitrate" value={videoBitrateMbps} onChange={event => onVideoBitrateChange(Number(event.target.value) as ExportVideoBitrateMbps)}>
        <option value="8">8 Mbps · Smaller file</option>
        <option value="12">12 Mbps · Balanced</option>
        <option value="20">20 Mbps · High quality</option>
        <option value="30">30 Mbps · 4K quality</option>
      </select>
      <small>Higher bitrates preserve more detail but create larger video files. Recommended: 12 Mbps at 1080p, 20 Mbps at 1440p, 30 Mbps at 4K.</small>
    </label>}

    <label className="export-composition-field">
      <span>CAPTURE</span>
      <select aria-label="Export capture mode" value={settings.frameMode} onChange={event => {
        const nextMode = event.target.value as ExportCompositionSettings['frameMode'];
        if (nextMode === 'screen') {
          update({ frameMode: nextMode, paddingPercent: 0 });
        } else {
          update({ frameMode: nextMode, paddingPercent: (settings.paddingPercent ?? 0) === 0 ? 5 : settings.paddingPercent });
        }
      }}>
        <option value="device">Full phone / browser frame</option>
        <option value="screen">Screen only · full-bleed recording</option>
      </select>
    </label>

    <div className="export-composition-field">
      <span>BACKGROUND</span>
      <div className="export-background-options">
        {BACKGROUND_PRESETS.map(preset => <button
          key={preset.label}
          type="button"
          className={
            settings.backgroundColor.toLowerCase() === preset.value &&
            (preset.style === 'gradient' ? settings.backgroundStyle === 'gradient' : settings.backgroundStyle !== 'gradient')
              ? 'active'
              : ''
          }
          aria-label={preset.label + ' background'}
          title={preset.label}
          style={preset.style === 'gradient' && preset.gradientEnd
            ? { background: `linear-gradient(135deg, ${preset.value}, ${preset.gradientEnd})` }
            : { backgroundColor: preset.value }}
          onClick={() => update(
            preset.style === 'gradient' && preset.gradientEnd
              ? { backgroundColor: preset.value, backgroundStyle: 'gradient', backgroundGradientEnd: preset.gradientEnd }
              : { backgroundColor: preset.value, backgroundStyle: 'solid' },
          )}
        />)}
        <label className="export-custom-background">
          <input aria-label="Custom export background" type="color" value={settings.backgroundColor} onChange={event => update({ backgroundColor: event.target.value })}/>
          <span>Custom</span>
        </label>
        <button
          type="button"
          className={settings.backgroundStyle === 'gradient' ? 'active' : ''}
          aria-label="Gradient background"
          title="Gradient background"
          style={{ background: `linear-gradient(135deg, ${settings.backgroundColor}, ${settings.backgroundGradientEnd || '#304352'})` }}
          onClick={() => update({
            backgroundStyle: settings.backgroundStyle === 'gradient' ? 'solid' : 'gradient',
            backgroundGradientEnd: settings.backgroundGradientEnd || '#304352',
          })}
        />
      </div>
      {settings.backgroundStyle === 'gradient' && (
        <label className="export-custom-background" style={{ marginTop: 6 }}>
          <input
            aria-label="Gradient end color"
            type="color"
            value={settings.backgroundGradientEnd || '#304352'}
            onChange={event => update({ backgroundGradientEnd: event.target.value })}
          />
          <span>Gradient end</span>
        </label>
      )}
    </div>

    
      <div className="export-advert-editor">
        <div className="export-advert-editor-heading">
          <b>ADVERT MEDIA</b>
          <small>Advert media is saved with this project. Images and videos up to 25 MB are supported. Select a multi-region composition above to include it in the export.</small>
        </div>
        <label className="export-advert-upload">
          <input
            aria-label="Advert image or video"
            type="file"
            accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime"
            disabled={advertUploadBusy}
            onChange={event => {
              const file = event.currentTarget.files?.[0] ?? null;
              event.currentTarget.value = '';
              onAdvertAssetChange(file);
            }}
          />
          <span>{advertUploadBusy ? 'Saving advert…' : advertAsset ? 'Replace advert media' : 'Choose advert image or video'}</span>
        </label>
        {advertAsset && <div className="export-advert-upload-preview">{previewMedia('export-advert-upload-preview-media')}<div><b>{advertAsset.kind === 'video' ? 'Video advert' : 'Image advert'}</b><small>{advertAsset.name}</small></div></div>}
        {advertAsset && <div className="export-advert-selected">
          <span>{advertAsset.kind === 'video' ? 'VIDEO' : 'IMAGE'} · {advertAsset.name}</span>
          <button type="button" disabled={advertUploadBusy} onClick={() => onAdvertAssetChange(null)}>Remove</button>
        </div>}
        {advertAssetStatus && <small className="export-advert-storage-status" role="status">{advertAssetStatus}</small>}
        <div className="export-composition-position">
          <label className="export-composition-field">
            <span>ADVERT BACKGROUND</span>
            <input aria-label="Advert background color" type="color" value={settings.advertBackgroundColor} onChange={event => update({ advertBackgroundColor: event.target.value })}/>
          </label>
          <label className="export-composition-field">
            <span>MEDIA FIT</span>
            <select aria-label="Advert media fit" value={settings.advertFit} onChange={event => update({ advertFit: event.target.value as ExportMediaFit })}>
              <option value="cover">Cover region</option>
              <option value="contain">Fit inside region</option>
            </select>
          </label>
        </div>
        <label className="export-composition-field">
          <span>ADVERT HEADLINE</span>
          <input aria-label="Advert headline" maxLength={100} value={settings.advertHeadline} onChange={event => update({ advertHeadline: event.target.value })}/>
        </label>
        <label className="export-composition-field">
          <span>ADVERT MESSAGE</span>
          <textarea aria-label="Advert message" rows={2} maxLength={160} value={settings.advertBody} onChange={event => update({ advertBody: event.target.value })}/>
        </label>
        <label className="export-composition-field">
          <span>CALL TO ACTION</span>
          <input aria-label="Advert call to action" maxLength={42} value={settings.advertCta} onChange={event => update({ advertCta: event.target.value })}/>
        </label>
      </div>

    {multiRegion && <>
      <RegionEditor
        label="Main content region"
        region={displaySettings.mainRegion}
        onChange={mainRegion => update({ mainRegion })}
      />
      <RegionEditor
        label="Advert content region"
        region={displaySettings.advertRegion}
        onChange={advertRegion => update({ advertRegion })}
      />
    </>}

    <label className="export-composition-field">
      <span>SOCIAL SAFE-AREA GUIDE</span>
      <select aria-label="Social safe area" value={settings.safeArea} onChange={event => update({ safeArea: event.target.value as ExportCompositionSettings['safeArea'] })}>
        <option value="none">Off</option>
        <option value="instagram-reels">Instagram Reels</option>
        <option value="tiktok">TikTok · 3 caption lines</option>
      </select>
      <small>Guides are editor-only and are not included in downloaded files.</small>
    </label>

    {!multiRegion && <>
      <label className="export-composition-field">
        <span>FRAME SIZE · {settings.scalePercent}%</span>
        <input aria-label="Export frame size" type="range" min="60" max="100" step="5" value={settings.scalePercent} onChange={event => update({ scalePercent: Number(event.target.value) })}/>
        <small>100% fits the largest size that stays fully inside the canvas.</small>
      </label>
      <label className="export-composition-field">
        <span>CANVAS PADDING · {settings.paddingPercent ?? 6}%</span>
        <input
          aria-label="Export canvas padding"
          type="range"
          min="0"
          max="18"
          step="1"
          value={settings.paddingPercent ?? 6}
          onChange={event => update({ paddingPercent: Number(event.target.value) })}
        />
      </label>
      <div className="export-composition-position">
        <label className="export-composition-field">
          <span>HORIZONTAL</span>
          <select aria-label="Horizontal position" value={settings.horizontalPosition} onChange={event => update({ horizontalPosition: event.target.value as ExportCompositionSettings['horizontalPosition'] })}>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>
        <label className="export-composition-field">
          <span>VERTICAL</span>
          <select aria-label="Vertical position" value={settings.verticalPosition} onChange={event => update({ verticalPosition: event.target.value as ExportCompositionSettings['verticalPosition'] })}>
            <option value="top">Top</option>
            <option value="center">Center</option>
            <option value="bottom">Bottom</option>
          </select>
        </label>
      </div>
    </>}

    <div className="export-composition-preview-wrap">
      <div className="export-composition-preview-label"><span>COMPOSITION PREVIEW</span><small>{dimensions.width} × {dimensions.height}</small></div>
      <div className={multiRegion ? 'export-composition-preview multi-region' : 'export-composition-preview'} style={{
        aspectRatio: `${dimensions.width} / ${dimensions.height}`,
        background: settings.backgroundStyle === 'gradient' && settings.backgroundGradientEnd
          ? `linear-gradient(135deg, ${settings.backgroundColor}, ${settings.backgroundGradientEnd})`
          : settings.backgroundColor,
        position: 'relative',
      }}>
        {multiRegion ? <>
          {displaySettings.layoutMode === 'reels-background-ad' && <div className="export-compose-ad-full-background">
            {previewMedia('export-compose-ad-media')}
          </div>}
          <div className="export-compose-ad-region" style={{
            left: `${displaySettings.advertRegion.x * 100}%`,
            top: `${displaySettings.advertRegion.y * 100}%`,
            width: `${displaySettings.advertRegion.width * 100}%`,
            height: `${displaySettings.advertRegion.height * 100}%`,
            backgroundColor: settings.advertBackgroundColor,
          }}>
            {displaySettings.layoutMode !== 'reels-background-ad' && previewMedia('export-compose-ad-media')}
            <div className="export-compose-ad-copy">
              <strong>{settings.advertHeadline || 'Advert headline'}</strong>
              {settings.advertBody && <small>{settings.advertBody}</small>}
              {settings.advertCta && <span>{settings.advertCta}</span>}
            </div>
            {!advertAsset && <small className="export-compose-ad-placeholder">ADVERT AREA</small>}
          </div>
          <div className={settings.frameMode === 'device' ? 'export-compose-main-region device' : 'export-compose-main-region screen'} style={{
            left: `${displaySettings.mainRegion.x * 100}%`,
            top: `${displaySettings.mainRegion.y * 100}%`,
            width: `${displaySettings.mainRegion.width * 100}%`,
            height: `${displaySettings.mainRegion.height * 100}%`,
          }}>
            <span>MAIN SIMULATION</span>
          </div>
        </> : <div className={settings.frameMode === 'device' ? 'export-compose-frame device' : 'export-compose-frame screen'} style={{
          width: `${frameWidth}%`,
          justifySelf: settings.horizontalPosition === 'left' ? 'start' : settings.horizontalPosition === 'right' ? 'end' : 'center',
          alignSelf: settings.verticalPosition === 'top' ? 'start' : settings.verticalPosition === 'bottom' ? 'end' : 'center',
        }}><span/></div>}
        {safeInsets && <div className="export-compose-safe-area" aria-label="Social platform safe area" style={{
          top: `${safeInsets.top * 100}%`,
          right: `${safeInsets.right * 100}%`,
          bottom: `${safeInsets.bottom * 100}%`,
          left: `${safeInsets.left * 100}%`,
        }}><span>KEEP KEY CONTENT INSIDE</span></div>}
      </div>
    </div>
  </section>;
}
