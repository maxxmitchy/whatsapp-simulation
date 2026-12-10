import { CornerDownLeft, Delete, Globe, Smile } from 'lucide-react';

export interface ActiveKeyboardPress {
  key: string;
  popupLabel: string | null;
  shiftActive: boolean;
}

const ROW_1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const ROW_2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
const ROW_3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

export function resolveWhatsAppKeyboardPress(
  draft: string,
  sendPulse: boolean,
): ActiveKeyboardPress {
  if (sendPulse) {
    return { key: 'enter', popupLabel: null, shiftActive: false };
  }
  if (!draft) {
    return { key: '', popupLabel: null, shiftActive: false };
  }
  const ch = draft.slice(-1);
  if (ch === ' ') {
    return { key: 'space', popupLabel: null, shiftActive: false };
  }
  if (ch === ',') {
    return { key: ',', popupLabel: ',', shiftActive: false };
  }
  if (ch === '.') {
    return { key: '.', popupLabel: '.', shiftActive: false };
  }
  const lower = ch.toLowerCase();
  if (/^[a-z]$/.test(lower)) {
    const isUpper = ch >= 'A' && ch <= 'Z';
    return {
      key: lower,
      popupLabel: isUpper ? ch : lower,
      shiftActive: isUpper,
    };
  }
  if (/^[0-9?!'":;@#$%&*()\-+=/]$/.test(ch)) {
    return { key: '?123', popupLabel: ch, shiftActive: false };
  }
  return { key: '', popupLabel: null, shiftActive: false };
}

function getSmartSuggestions(draft: string): [string, string, string] {
  const trimmed = draft.trimEnd();
  if (!trimmed) return ['Yes', 'On my way', 'Sounds good'];
  const words = trimmed.split(/\s+/);
  const current = words[words.length - 1] ?? '';
  if (!current) return ['the', 'to', 'you'];
  const clean = current.replace(/[^a-zA-Z0-9']/g, '');
  if (!clean) return ['Sounds good', 'See you', 'Thanks'];
  const capitalized = clean.charAt(0).toUpperCase() + clean.slice(1);
  if (clean.length <= 2) return [capitalized, 'there', 'today'];
  return [clean, `${clean}s`, 'today'];
}

export default function WhatsAppKeyboard({
  draft,
  sendPulse,
}: {
  draft: string;
  sendPulse: boolean;
}) {
  const press = resolveWhatsAppKeyboardPress(draft, sendPulse);
  const suggestions = getSmartSuggestions(draft);
  const renderLetterKey = (letter: string) => {
    const isPressed = press.key === letter;
    const displayChar = press.shiftActive ? letter.toUpperCase() : letter;
    return (
      <span
        key={letter}
        className={`wa-kb-key${isPressed ? ' is-pressed' : ''}`}
        data-key={letter}
      >
        {isPressed && press.popupLabel && (
          <span className="wa-kb-popup" aria-hidden="true">
            {press.popupLabel}
          </span>
        )}
        <span className="wa-kb-key-label">{displayChar}</span>
        {isPressed && <span className="wa-kb-touch-dot" aria-hidden="true" />}
      </span>
    );
  };

  return (
    <div className="wa-keyboard" aria-hidden="true" data-wa-keyboard="visible">
      <div className="wa-kb-suggest-bar">
        {suggestions.map((word, index) => (
          <span
            key={`${index}-${word}`}
            className={`wa-kb-suggest-item${index === 0 ? ' is-primary' : ''}`}
          >
            {word}
          </span>
        ))}
      </div>

      <div className="wa-kb-rows">
        <div className="wa-kb-row wa-kb-row-1">
          {ROW_1.map(renderLetterKey)}
        </div>

        <div className="wa-kb-row wa-kb-row-2">
          {ROW_2.map(renderLetterKey)}
        </div>

        <div className="wa-kb-row wa-kb-row-3">
          <span className={`wa-kb-key wa-kb-fn wa-kb-shift${press.shiftActive ? ' is-active' : ''}`}>
            <span className="wa-kb-key-label">⇧</span>
          </span>
          {ROW_3.map(renderLetterKey)}
          <span className="wa-kb-key wa-kb-fn wa-kb-backspace">
            <Delete size={14} strokeWidth={2} />
          </span>
        </div>

        <div className="wa-kb-row wa-kb-row-4">
          <span className={`wa-kb-key wa-kb-fn wa-kb-symbols${press.key === '?123' ? ' is-pressed' : ''}`}>
            {press.key === '?123' && press.popupLabel && (
              <span className="wa-kb-popup" aria-hidden="true">
                {press.popupLabel}
              </span>
            )}
            <span className="wa-kb-key-label">?123</span>
            {press.key === '?123' && <span className="wa-kb-touch-dot" aria-hidden="true" />}
          </span>
          <span className={`wa-kb-key wa-kb-fn wa-kb-punct${press.key === ',' ? ' is-pressed' : ''}`}>
            {press.key === ',' && <span className="wa-kb-popup" aria-hidden="true">,</span>}
            <span className="wa-kb-key-label">,</span>
            {press.key === ',' && <span className="wa-kb-touch-dot" aria-hidden="true" />}
          </span>
          <span className="wa-kb-key wa-kb-fn wa-kb-emoji">
            <Smile size={14} strokeWidth={2} />
          </span>
          <span className={`wa-kb-key wa-kb-space${press.key === 'space' ? ' is-pressed' : ''}`}>
            <span className="wa-kb-space-inner">
              <Globe size={11} strokeWidth={2} />
              <span className="wa-kb-key-label">English</span>
            </span>
            {press.key === 'space' && <span className="wa-kb-touch-dot" aria-hidden="true" />}
          </span>
          <span className={`wa-kb-key wa-kb-fn wa-kb-punct${press.key === '.' ? ' is-pressed' : ''}`}>
            {press.key === '.' && <span className="wa-kb-popup" aria-hidden="true">.</span>}
            <span className="wa-kb-key-label">.</span>
            {press.key === '.' && <span className="wa-kb-touch-dot" aria-hidden="true" />}
          </span>
          <span className={`wa-kb-key wa-kb-enter${press.key === 'enter' ? ' is-pressed' : ''}`}>
            <CornerDownLeft size={14} strokeWidth={2.2} />
            {press.key === 'enter' && <span className="wa-kb-touch-dot" aria-hidden="true" />}
          </span>
        </div>
      </div>

      <div className="wa-kb-nav-bar">
        <span className="wa-kb-pill" />
      </div>
    </div>
  );
}
