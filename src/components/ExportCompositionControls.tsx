import type {
  CanvasRatio,
  ExportCompositionSettings,
} from '../lib/exportCanvas';
import { getExportCanvasDimensions } from '../lib/exportCanvas';

const BACKGROUND_PRESETS = [
  { label: 'Soft grey', value: '#f3f6f3' },
  { label: 'White', value: '#ffffff' },
  { label: 'Ink', value: '#111827' },
  { label: 'Warm', value: '#f5efe6' },
];

export function ExportCompositionControls({ ratio, onRatioChange, settings, onSettingsChange }: {
  ratio: CanvasRatio;
  onRatioChange: (ratio: CanvasRatio) => void;
  settings: ExportCompositionSettings;
  onSettingsChange: (settings: ExportCompositionSettings) => void;
}) {
  const update = (changes: Partial<ExportCompositionSettings>) => {
    onSettingsChange({ ...settings, ...changes });
  };
  const dimensions = getExportCanvasDimensions(ratio);
  const frameWidth = (ratio === '9:16' ? 42 : ratio === '1:1' ? 35 : 25) * settings.scalePercent / 100;

  return <section className="export-composition-controls" aria-label="Export composition">
    <div className="export-composition-heading">
      <b>EXPORT COMPOSITION</b>
      <small>Control how the phone or browser screen sits on your social canvas.</small>
    </div>

    <label className="export-composition-field">
      <span>CANVAS FORMAT</span>
      <select aria-label="Export canvas ratio" value={ratio} onChange={event => onRatioChange(event.target.value as CanvasRatio)}>
        <option value="9:16">9:16 · Reels / TikTok · 1080 × 1920</option>
        <option value="1:1">1:1 · Square · 1080 × 1080</option>
        <option value="16:9">16:9 · Landscape · 1920 × 1080</option>
      </select>
    </label>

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
      }}>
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
