import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getMobilePreviewPreset, type MobilePreviewSize } from '../lib/deviceProfiles';

export function DeviceViewportFrame({ previewSize, frameInset = 0, className = '', enabled = true, fitHeight = false, children }: {
  previewSize: MobilePreviewSize;
  frameInset?: number;
  enabled?: boolean;
  fitHeight?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const preset = getMobilePreviewPreset(previewSize);
  const contentWidth = preset.viewportWidth + frameInset;
  const contentHeight = preset.viewportHeight + frameInset;
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (!enabled) return;
    const stage = stageRef.current;
    const parent = stage?.parentElement;
    if (!parent) return;

    const measure = () => {
      const parentStyle = window.getComputedStyle(parent);
      const horizontalPadding =
        (Number.parseFloat(parentStyle.paddingLeft) || 0) +
        (Number.parseFloat(parentStyle.paddingRight) || 0);
      const availableWidth = Math.max(160, parent.clientWidth - horizontalPadding);
      if (fitHeight) {
        const verticalPadding =
          (Number.parseFloat(parentStyle.paddingTop) || 0) +
          (Number.parseFloat(parentStyle.paddingBottom) || 0);
        const availableHeight = Math.max(200, parent.clientHeight - verticalPadding);
        setScale(Math.min(1, availableWidth / contentWidth, availableHeight / contentHeight));
      } else {
        setScale(Math.min(1, availableWidth / contentWidth));
      }
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(parent);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [contentWidth, contentHeight, enabled, fitHeight]);

  if (!enabled) return <>{children}</>;

  return <div
    ref={stageRef}
    className={className}
    data-preview-size={previewSize}
    style={{
      position: 'relative',
      flex: '0 0 auto',
      minWidth: 0,
      marginInline: 'auto',
      overflow: 'visible',
      width: contentWidth * scale,
      height: contentHeight * scale,
    }}
  >
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: contentWidth,
        height: contentHeight,
        transform: `scale(${scale})`,
        transformOrigin: 'top left',
        minWidth: 0,
      }}
    >
      {children}
    </div>
  </div>;
}
