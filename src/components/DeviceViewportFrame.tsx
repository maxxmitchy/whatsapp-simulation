import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getMobileDevicePreset, type MobileDeviceModel } from '../lib/deviceProfiles';
import './deviceViewport.css';

export function DeviceViewportFrame({ deviceModel, frameInset = 0, className = '', enabled = true, children }: {
  deviceModel: MobileDeviceModel;
  frameInset?: number;
  enabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const preset = getMobileDevicePreset(deviceModel);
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
      setScale(Math.min(1, availableWidth / contentWidth));
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(parent);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [contentWidth, enabled]);

  if (!enabled) return <>{children}</>;

  return <div
    ref={stageRef}
    className={`device-viewport-stage ${className}`.trim()}
    data-device-model={deviceModel}
    data-device-pixel-ratio={preset.devicePixelRatio}
    style={{ width: contentWidth * scale, height: contentHeight * scale }}
  >
    <div
      className="device-viewport-content"
      style={{ width: contentWidth, height: contentHeight, transform: `scale(${scale})` }}
    >
      {children}
    </div>
  </div>;
}
