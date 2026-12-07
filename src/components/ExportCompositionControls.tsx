import type {
  CanvasRatio,
  ExportCompositionSettings,
  ExportResolution,
  ExportImageFormat,
  ExportVideoBitrateMbps,
} from '../lib/exportCanvas';
import { getExportCanvasDimensions, getSafeAreaInsets } from '../lib/exportCanvas';

const BACKGROUND_PRESETS = [
  { label: 'Soft grey', value: '#f3f6f3' },
  { label: 'White', value: '#ffffff' },
  { label: 'Ink', value: '#111827' },
  { label: 'Warm', value: '#f5efe6' },
];

export function ExportCompositionControls({
  ratio, onRatioChange, settings, onSettingsChange,
  resolution, onResolutionChange,
  imageFormat, onImageFormatChange, jpegQuality, onJpegQualityChange,
  videoBitrateMbps, onVideoBitrateChange, showVideoControls = true,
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
}) {
  const update = (changes: Partial<ExportCompositionSettings>) => {
    onSettingsChange({ ...settings, ...changes });
  };
  const dimensions = getExportCanvasDimensions(ratio, resolution);
  const safeInsets = getSafeAreaInsets(ratio, settings.safeArea);
  const frameWidth = (ratio === '9:16' ? 42 : ratio === '1:1' ? 35 : 25) * settings.scalePercent / 100;

  return <section className="export-composition-controls" aria-label="Export composition">
    <div className="export-composition-heading">
      <b>EXPORT COMPOSITION</b>
      <small>Control how the phone or browser screen sits on your social canvas.</small>
    </div>

    <label className="export-composition-field">
      <span>CANVAS FORMAT</span>
      <select aria-label="Export canvas ratio" value={ratio} onChange={event => onRatioChange(event.target.value as CanvasRatio)}>
        <option value="9:16">9:16 · Reels / TikTok</option>
        <option value="1:1">1:1 · Square</option>
        <option value="16:9">16:9 · Landscape</option>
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

    {showVideoControls && <>    <label className="export-composition-field">
      <span>VIDEO BITRATE</span>
      <select aria-label="Video bitrate" value={videoBitrateMbps} onChange={event => onVideoBitrateChange(Number(event.target.value) as ExportVideoBitrateMbps)}>
        <option value="8">8 Mbps · Smaller file</option>
        <option value="12">12 Mbps · Balanced</option>
        <option value="20">20 Mbps · High quality</option>
        <option value="30">30 Mbps · 4K quality</option>
      </select>
      <small>Higher bitrates preserve more detail but create larger video files. Recommended: 12 Mbps at 1080p, 20 Mbps at 1440p, 30 Mbps at 4K.</small>
    </label></>}

    <label className="export-composition-field">
      <span>CAPTURE</span>
      <select aria-label="Export capture mode" value={settings.frameMode} onChange={event => update({ frameMode: event.target.value as ExportCompositionSettings['frameMode'] })}>
        <option value="device">Full phone / browser frame</option>
        <option value="screen">Screen only · no outer frame</option>
      </select>
    </label>

    <div className="export-composition-field">
      <span>BACKGROUND</span>
      <div className="export-background-options">
        {BACKGROUND_PRESETS.map(preset => <button
          key={preset.value}
          type="button"
          className={settings.backgroundColor.toLowerCase() === preset.value ? 'active' : ''}
          aria-label={preset.label + ' background'}
          title={preset.label}
          style={{ backgroundColor: preset.value }}
          onClick={() => update({ backgroundColor: preset.value })}
        />)}
        <label className="export-custom-background">
          <input aria-label="Custom export background" type="color" value={settings.backgroundColor} onChange={event => update({ backgroundColor: event.target.value })}/>
          <span>Custom</span>
        </label>
      </div>
    </div>

    <label className="export-composition-field">
      <span>SOCIAL SAFE-AREA GUIDE</span>
      <select aria-label="Social safe area" value={settings.safeArea} onChange={event => update({ safeArea: event.target.value as ExportCompositionSettings['safeArea'] })}>
        <option value="none">Off</option>
        <option value="instagram-reels">Instagram Reels</option>
        <option value="tiktok">TikTok · 3 caption lines</option>
      </select>
      <small>Guides are shown on 9:16 canvases only. Platform UI can vary by placement and app version; guides are not included in downloads.</small>
    </label>

    <label className="export-composition-field">
      <span>FRAME SIZE · {settings.scalePercent}%</span>
      <input aria-label="Export frame size" type="range" min="60" max="100" step="5" value={settings.scalePercent} onChange={event => update({ scalePercent: Number(event.target.value) })}/>
      <small>100% fits the largest size that stays fully inside the canvas.</small>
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

    <div className="export-composition-preview-wrap">
      <div className="export-composition-preview-label"><span>COMPOSITION PREVIEW</span><small>{dimensions.width} × {dimensions.height}</small></div>
      <div className="export-composition-preview" style={{
        aspectRatio: `${dimensions.width} / ${dimensions.height}`,
        backgroundColor: settings.backgroundColor,
        position: 'relative',
      }}>
        {safeInsets && <div className="export-compose-safe-area" aria-label="Social platform safe area" style={{
          top: `${safeInsets.top * 100}%`,
          right: `${safeInsets.right * 100}%`,
          bottom: `${safeInsets.bottom * 100}%`,
          left: `${safeInsets.left * 100}%`,
        }}><span>KEEP KEY CONTENT INSIDE</span></div>}
        <div className={settings.frameMode === 'device' ? 'export-compose-frame device' : 'export-compose-frame screen'} style={{
          width: `${frameWidth}%`,
          justifySelf: settings.horizontalPosition === 'left' ? 'start' : settings.horizontalPosition === 'right' ? 'end' : 'center',
          alignSelf: settings.verticalPosition === 'top' ? 'start' : settings.verticalPosition === 'bottom' ? 'end' : 'center',
        }}>
          <span/>
        </div>
      </div>
    </div>
  </section>;
}
