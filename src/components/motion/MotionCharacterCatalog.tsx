import { useEffect, useMemo, useRef, useState } from 'react';
import { drawParametricCharacter } from '../../lib/motion/motionNativePrimitives';
import { MOTION_CHARACTER_PROFILES, type MotionCharacterProfile } from '../../lib/motion/motionCharacterProfiles';

export default function MotionCharacterCatalog({ onUse, canUse }: { onUse: (profile: MotionCharacterProfile) => void; canUse: boolean }) {
  const [selectedId, setSelectedId] = useState(MOTION_CHARACTER_PROFILES[0]?.id ?? '');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selected = useMemo(() => MOTION_CHARACTER_PROFILES.find(profile => profile.id === selectedId) ?? MOTION_CHARACTER_PROFILES[0], [selectedId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !selected) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawParametricCharacter(ctx, selected.config, canvas.width, canvas.height, 1250);
  }, [selected]);

  return (
    <section className="motion-character-catalog" aria-label="Character catalog">
      <div className="motion-section-title"><span>Character Library</span><small>{MOTION_CHARACTER_PROFILES.length} profiles</small></div>
      <div className="motion-character-preview">
        <canvas ref={canvasRef} width={180} height={220} aria-label={selected ? `Preview of ${selected.name}` : 'Character preview'} />
        <div>
          <strong>{selected?.name}</strong>
          <small>{selected?.role}</small>
          <small>Stable identity · editable pose and expression</small>
          <button type="button" className="motion-btn motion-btn-primary" disabled={!canUse || !selected} onClick={() => selected && onUse(selected)}>Use on selected character</button>
          {!canUse && <small>Select a character layer to apply a profile.</small>}
        </div>
      </div>
      <div className="motion-character-profile-list">
        {MOTION_CHARACTER_PROFILES.map(profile => (
          <button key={profile.id} type="button" className={profile.id === selectedId ? 'selected' : ''} onClick={() => setSelectedId(profile.id)} aria-pressed={profile.id === selectedId}>
            <span>{profile.name}</span><small>{profile.role}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
