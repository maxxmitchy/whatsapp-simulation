import type { Message } from '../types';

const REACTION_EMOJIS = ['❤️', '😂', '👍', '😮', '😢', '🙏'] as const;

export function ReactionEditor({
  reaction,
  delayMs,
  onChange,
  onDelayChange,
}: {
  reaction?: string;
  delayMs?: number;
  onChange: (reaction?: string) => void;
  onDelayChange: (delayMs: number) => void;
}) {
  return (
    <section className="message-reaction-editor" aria-label="Message reaction">
      <div className="reaction-editor-heading">
        <b>REACT TO THIS MESSAGE</b>
        {reaction && <button type="button" onClick={() => onChange(undefined)}>Remove</button>}
      </div>
      <div className="reaction-choice-row" role="group" aria-label="Choose a reaction">
        {REACTION_EMOJIS.map(emoji => (
          <button type="button" key={emoji} className={reaction === emoji ? 'selected' : ''}
            aria-label={`React with ${emoji}`} aria-pressed={reaction === emoji}
            onClick={() => onChange(reaction === emoji ? undefined : emoji)}>{emoji}</button>
        ))}
      </div>
      {reaction && <div className="field reaction-delay-field">
        <label htmlFor="reaction-delay">REACTION TIMING · {((delayMs ?? 900) / 1000).toFixed(1)}s AFTER MESSAGE</label>
        <input id="reaction-delay" type="range" min="300" max="5000" step="100"
          value={delayMs ?? 900} onChange={event => onDelayChange(Number(event.target.value))}/>
        <small>Replay opens the emoji picker, highlights your choice, then animates the reaction onto this received message.</small>
      </div>}
    </section>
  );
}

export function ReactionPlayback({
  reaction,
  stage,
  showStatic,
}: {
  reaction?: string;
  stage: 'waiting' | 'picker' | 'selected' | 'reacted' | null;
  showStatic: boolean;
}) {
  if (!reaction) return null;
  return (
    <>
      {(stage === 'reacted' || showStatic) && <span className="chat-reaction" aria-label={`Reaction ${reaction}`}>{reaction}</span>}
      {(stage === 'picker' || stage === 'selected') && (
        <div className={`chat-reaction-picker ${stage}`} role="status"
          aria-label={stage === 'picker' ? 'Reaction picker opened' : 'Reaction selected'}>
          {REACTION_EMOJIS.map(emoji => <span key={emoji} className={reaction === emoji && stage === 'selected' ? 'chosen' : ''}>{emoji}</span>)}
        </div>
      )}
    </>
  );
}
