import {
  DEFAULT_PRANK_ENDING,
  DEFAULT_PRANK_REALISM,
  DEFAULT_PRANK_STAGING,
  DEFAULT_PRANK_VOICEOVER,
  type PrankBeat,
  type PrankContact,
  type PrankEndingType,
  type PrankReaction,
  type PrankReelProject,
  type PrankSfxCue,
  type PrankTypingSpeed,
} from './prankTypes';

export type KeyboardMode = 'abc' | 'shift' | '123';

export type ScheduledSfxKind =
  | 'hook-cut'
  | 'key-tap'
  | 'msg-send'
  | 'msg-recv'
  | 'photo-select'
  | 'chat-tap'
  | 'call-ring'
  | 'tension-swell'
  | Exclude<PrankSfxCue, 'none'>;

export type ScheduledSfxEvent = {
  timeMs: number;
  kind: ScheduledSfxKind;
  gain: number;
  pitch?: number;
};

export type ScheduledVoiceoverEvent = {
  id: string;
  role: 'hook' | 'me' | 'them';
  timeMs: number;
  durationMs: number;
  audioUrl: string;
};

export type KeystrokeScheduleItem = {
  startMs: number;
  endMs: number;
  char: string;
  displayKey: string;
  mode: KeyboardMode;
  typedSoFar: string;
};

export type CompiledBeatSegment = {
  beat: PrankBeat;
  index: number;
  startMs: number;
  endMs: number;
  /** Time when the message bubble officially lands in the thread. */
  deliveredMs: number;
  /** Typing/picker duration before delivery. */
  prepDurationMs: number;
  /** Per-character typing schedule for outgoing text in Format A. */
  keystrokes: KeystrokeScheduleItem[];
  /** Photo picker timing windows (Format A photo sends). */
  pickerWindow?: {
    openStartMs: number;
    openReadyMs: number;
    selectStartMs: number;
    sendStartMs: number;
    closeEndMs: number;
    photoId: string;
  };
  /** Notification display window when beat.kind === 'notification'. */
  notificationWindow?: {
    startMs: number;
    endMs: number;
  };
  /** Cumulative clock minutes offset at the time this beat starts. */
  clockMinutesOffset: number;
  /** Batch group index (incremented on clear-screen beats). */
  batchIndex: number;
};

export type CompiledEndingWindow = {
  startMs: number;
  endMs: number;
  type: Exclude<PrankEndingType, 'none'>;
};

export type CompiledPrankTimeline = {
  project: PrankReelProject;
  hookEnabled: boolean;
  hookStartMs: number;
  hookEndMs: number;
  hookPhotoIds: string[];
  hookClipDurationMs: number;
  segments: CompiledBeatSegment[];
  sfxEvents: ScheduledSfxEvent[];
  voiceoverEvents: ScheduledVoiceoverEvent[];
  endingWindow: CompiledEndingWindow | null;
  totalDurationMs: number;
};

export type VisibleThreadMessage = {
  id: string;
  sender: 'me' | 'them';
  kind: 'text' | 'photo';
  text?: string;
  photoId?: string;
  deliveredMs: number;
  /** 0..1 entrance animation progress */
  popProgress: number;
  /** Whether to draw the curved iMessage bubble tail (last in consecutive sender group) */
  hasTail: boolean;
  /** Optional iOS Tapback reaction badge */
  reaction: PrankReaction;
  /** 0..1 Tapback entrance pop progress */
  reactionPop: number;
};

export type EvaluatedNotification = {
  app: string;
  title: string;
  subtitle: string;
  /** 0..1 slide-down visibility factor */
  progress: number;
};

export type EvaluatedPhotoPicker = {
  /** 0..1 drawer slide-up progress over keyboard */
  openProgress: number;
  /** Selected photo id (when blue checkmark appears) */
  selectedPhotoId: string | null;
  /** 0..1 checkmark pop animation */
  selectProgress: number;
  /** Ordered thumbnail photo IDs visible in Recents 3x2 grid */
  gridPhotoIds: string[];
};

export type EvaluatedChatSwitch = {
  /** 0..1 normalized progress across the 520ms iOS navigation switch */
  progress: number;
  phase: 'slide-back' | 'inbox-tap' | 'push-in';
  fromChatId: string;
  toChatId: string;
};

export type EvaluatedPrankFrameState = {
  timeMs: number;
  phase: 'hook' | 'chat' | 'ending';
  /** Hook state (when phase === 'hook') */
  hookClipIndex: number;
  hookClipProgress: number;
  hookPhotoId: string | null;
  hookCaption: string;
  /** Status bar clock string (e.g. "11:54") synced monotonically across the phone */
  clockText: string;
  /** Synchronized thread header timestamp (e.g. "Today 11:54 PM") */
  threadTimestampText: string;
  /** Contact whose conversation is currently open in the shared phone interface. */
  activeContact: PrankContact;
  activeChatId: string;
  /** Brief iOS Messages inbox navigation transition when moving between conversations. */
  showChatList: boolean;
  chatSwitch: EvaluatedChatSwitch | null;
  /** Visible messages in current thread/batch */
  messages: VisibleThreadMessage[];
  /** True when the other contact is actively typing ("•••") */
  incomingTyping: boolean;
  /** Subtle iMessage receipt right-aligned under final outgoing bubble ("Delivered" or "Read 11:54") */
  receiptText: string | null;
  /** Text currently typed in the outgoing iMessage input bar */
  composerText: string;
  /** Whether the iOS keyboard is currently visible while composing an outgoing message. */
  keyboardVisible: boolean;
  /** Active keyboard mode, suggestions & pressed key for Format A */
  keyboardMode: KeyboardMode;
  keyboardSuggestions: [string, string, string];
  activeKey: string | null;
  activeKeyPop: number;
  sendButtonActive: boolean;
  sendButtonPressed: boolean;
  /** Active iOS Recents photo picker drawer state (Format A) */
  photoPicker: EvaluatedPhotoPicker | null;
  /** Optional floating iOS push notification banner */
  notification: EvaluatedNotification | null;
  /** Background photo id for Format B dimmed backdrop */
  backgroundPhotoId: string | null;
  /** Subtle damped screen-shake pixels triggered by impact SFX */
  impactShakeX: number;
  impactShakeY: number;
  /** Dynamic twist camera punch-in & organic handheld motion state */
  cameraZoom: number;
  cameraPanX: number;
  cameraPanY: number;
  cameraTiltDeg: number;
  /** 0..1 foreground thumb tap reactivity while typing/sending */
  thumbActivity: number;
  /** Ending screen state when phase === 'ending' */
  endingType: PrankEndingType;
  endingProgress: number;
};

const SPEED_FACTORS: Record<PrankTypingSpeed, number> = {
  fast: 0.72,
  natural: 1.0,
  dramatic: 1.28,
};

const IMPACT_SHAKE_SFX = new Set<ScheduledSfxKind>([
  'vine-boom',
  'dramatic-hit',
  'record-scratch',
  'bruh-drop',
  'glass-shatter',
]);

const CHAT_SWITCH_DURATION_MS = 520;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function hashVoiceoverText(text: string, voice: string): string {
  const normalized = `${voice}:${text.trim().toLowerCase()}`;
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `vo_${(h >>> 0).toString(16)}`;
}

export function classifyKeyForChar(ch: string): { mode: KeyboardMode; displayKey: string } {
  if (ch === ' ') return { mode: 'abc', displayKey: 'space' };
  if (/^[A-Z]$/.test(ch)) return { mode: 'shift', displayKey: ch.toLowerCase() };
  if (/^[a-z]$/.test(ch)) return { mode: 'abc', displayKey: ch };
  if (/^[0-9$.,?!'\-&@():;"/]$/.test(ch)) return { mode: '123', displayKey: ch };
  return { mode: 'abc', displayKey: 'emoji' };
}

export function incrementClock(startTime: string, deltaMinutes: number): string {
  const match = startTime.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return startTime;
  const baseHour = Number.parseInt(match[1], 10);
  const baseMin = Number.parseInt(match[2], 10);
  const totalMin = baseHour * 60 + baseMin + Math.max(0, deltaMinutes);
  const displayHour = Math.floor(totalMin / 60) % 12 || 12;
  const displayMin = totalMin % 60;
  return `${displayHour}:${String(displayMin).padStart(2, '0')}`;
}

function formatSyncedThreadTimestamp(baseThreadTimestamp: string, clockText: string): string {
  const trimmed = baseThreadTimestamp.trim();
  const meridianMatch = trimmed.match(/\b(AM|PM)\b/i);
  const meridian = meridianMatch ? meridianMatch[1].toUpperCase() : 'PM';
  const dayPrefixMatch = trimmed.match(/^(Today|Yesterday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/i);
  const dayPrefix = dayPrefixMatch ? dayPrefixMatch[1] : 'Today';
  return `${dayPrefix} ${clockText} ${meridian}`;
}

function buildKeyboardSuggestions(
  mode: KeyboardMode,
  composerText: string,
  fullTargetText: string,
): [string, string, string] {
  const targetTokens = fullTargetText
    .trim()
    .split(/\s+/)
    .map(token => token.replace(/^[^\w$#]+|[^\w?!.%]+$/g, ''))
    .filter(Boolean);

  if (mode === '123') {
    const numericOrPunctTokens = targetTokens.filter(tok => /[0-9$%?!]/.test(tok));
    const unique: string[] = [];
    for (const tok of numericOrPunctTokens) {
      const clean = tok.slice(0, 12);
      if (clean && !unique.includes(clean)) unique.push(clean);
      if (unique.length >= 2) break;
    }
    const fallbacks = ['wait', 'now', 'really?', 'please', 'what?'];
    for (const fb of fallbacks) {
      if (unique.length >= 3) break;
      if (!unique.includes(fb)) unique.push(fb);
    }
    return [unique[0] ?? 'wait', unique[1] ?? 'now', unique[2] ?? 'really?'];
  }

  const typedTrim = composerText.trimEnd();
  if (!typedTrim) {
    return [
      targetTokens[0]?.slice(0, 12) || 'wait',
      targetTokens[1]?.slice(0, 12) || 'what',
      'seriously',
    ];
  }

  const tokens = typedTrim.split(/\s+/);
  const currentFragment = tokens[tokens.length - 1] ?? '';
  const exactTargetWord = targetTokens[Math.min(tokens.length - 1, Math.max(0, targetTokens.length - 1))] ?? '';
  const nextTargetWord = targetTokens[tokens.length] ?? '';

  const s1 = currentFragment.length >= 2 && exactTargetWord.toLowerCase().startsWith(currentFragment.toLowerCase())
    ? `"${currentFragment.slice(0, 10)}"`
    : (currentFragment.slice(0, 12) || 'wait');
  const s2 = exactTargetWord ? exactTargetWord.slice(0, 13) : 'seriously';
  const s3 = nextTargetWord ? nextTargetWord.slice(0, 13) : (tokens.length % 2 === 0 ? 'wait' : 'now');
  return [s1, s2, s3];
}

export function compilePrankTimeline(project: PrankReelProject): CompiledPrankTimeline {
  const speedScale = SPEED_FACTORS[project.typingSpeed] ?? 1.0;
  const keyboardSfxEnabled = project.audio.keyboardSfxEnabled ?? true;
  const voiceover = project.voiceover ?? DEFAULT_PRANK_VOICEOVER;
  const ending = project.ending ?? DEFAULT_PRANK_ENDING;
  const sfxEvents: ScheduledSfxEvent[] = [];
  const voiceoverEvents: ScheduledVoiceoverEvent[] = [];

  const clipMap = new Map(
    (voiceover.clips ?? []).map(clip => [clip.id, clip]),
  );

  const validPhotoIds = new Set(project.photos.map(p => p.id));
  const rawHookIds = project.hook.photoIds.filter(id => validPhotoIds.has(id));
  const fallbackHookIds = project.photos.slice(-Math.min(3, project.photos.length)).map(p => p.id);
  const hookPhotoIds = rawHookIds.length > 0 ? rawHookIds : fallbackHookIds;

  const hookEnabled = Boolean(project.hook.enabled && hookPhotoIds.length > 0);
  let hookClipDurationMs = Math.max(480, Math.round(project.hook.clipDurationMs * Math.min(1.15, speedScale)));
  const hookStartMs = 0;

  if (hookEnabled && voiceover.enabled) {
    const hookClip = clipMap.get('hook');
    if (hookClip && hookClip.audioUrl) {
      const minHookTotalMs = hookClip.durationMs + 280;
      const currentTotal = hookPhotoIds.length * hookClipDurationMs;
      if (minHookTotalMs > currentTotal) {
        hookClipDurationMs = Math.ceil(minHookTotalMs / hookPhotoIds.length);
      }
      voiceoverEvents.push({
        id: 'hook',
        role: 'hook',
        timeMs: 120,
        durationMs: hookClip.durationMs,
        audioUrl: hookClip.audioUrl,
      });
    }
  }

  const hookEndMs = hookEnabled ? hookPhotoIds.length * hookClipDurationMs : 0;

  if (hookEnabled) {
    hookPhotoIds.forEach((_id, idx) => {
      sfxEvents.push({
        timeMs: idx * hookClipDurationMs + 20,
        kind: 'hook-cut',
        gain: idx === hookPhotoIds.length - 1 ? 0.95 : 0.72,
        pitch: 1 + idx * 0.08,
      });
    });
  }

  const segments: CompiledBeatSegment[] = [];
  let cursorMs = hookEndMs + (hookEnabled ? 350 : 280);
  let clockOffset = 0;
  let batchIndex = 0;
  let lastChatId = 'primary';

  for (let index = 0; index < project.beats.length; index += 1) {
    const beat = project.beats[index];
    const targetChatId = beat.chatId ?? 'primary';
    if (targetChatId !== lastChatId) {
      // Advance clock by at least 1 minute when switching threads so time stays chronologically realistic
      clockOffset += Math.max(1, beat.clockDeltaMin ?? 0);
      if (keyboardSfxEnabled) {
        sfxEvents.push({ timeMs: cursorMs + 240, kind: 'chat-tap', gain: 0.48 });
      }
      lastChatId = targetChatId;
    } else {
      clockOffset += beat.clockDeltaMin ?? 0;
    }

    if (beat.kind === 'clear-screen') {
      batchIndex += 1;
      const startMs = cursorMs;
      const endMs = cursorMs + Math.max(180, Math.round((beat.pauseAfterMs ?? 260) * speedScale));
      segments.push({
        beat,
        index,
        startMs,
        endMs,
        deliveredMs: startMs,
        prepDurationMs: 0,
        keystrokes: [],
        clockMinutesOffset: clockOffset,
        batchIndex,
      });
      cursorMs = endMs;
      continue;
    }

    if (beat.kind === 'notification' || beat.sender === 'notification') {
      const startMs = cursorMs;
      const durationMs = Math.round(3300 * speedScale);
      const notifSfx: ScheduledSfxKind = beat.sfx && beat.sfx !== 'none' ? beat.sfx : 'notif-ping';
      sfxEvents.push({ timeMs: startMs + 60, kind: notifSfx, gain: 0.9 });
      const nextCursorMs = startMs + Math.round(950 * speedScale);
      segments.push({
        beat,
        index,
        startMs,
        endMs: startMs + durationMs,
        deliveredMs: startMs,
        prepDurationMs: 0,
        keystrokes: [],
        notificationWindow: { startMs, endMs: startMs + durationMs },
        clockMinutesOffset: clockOffset,
        batchIndex,
      });
      cursorMs = nextCursorMs;
      continue;
    }

    const pauseMs = Math.max(220, Math.round((beat.pauseAfterMs ?? 850) * speedScale));
    const beatVoClip = voiceover.enabled && voiceover.scope === 'all-messages'
      ? clipMap.get(beat.id)
      : undefined;

    if (beat.sender === 'me' && beat.kind === 'text') {
      const chars = Array.from(beat.text ?? '');
      const startMs = cursorMs;
      const keystrokes: KeystrokeScheduleItem[] = [];

      if (project.format === 'ios-keyboard' && chars.length > 0) {
        const basePerCharMs = beat.typingMs
          ? Math.max(28, beat.typingMs / Math.max(1, chars.length))
          : Math.max(42, Math.min(72, 62 * speedScale));
        let keyCursor = startMs + 90;
        let typed = '';
        let prevMode: KeyboardMode = 'abc';

        for (let c = 0; c < chars.length; c += 1) {
          const ch = chars[c];
          const { mode, displayKey } = classifyKeyForChar(ch);
          if (mode !== prevMode && (mode === '123' || prevMode === '123')) {
            keyCursor += Math.round(95 * speedScale);
          }
          const jitter = ((c * 37 + index * 19) % 24) - 10;
          const dur = Math.max(32, Math.round(basePerCharMs + jitter));
          typed += ch;
          keystrokes.push({
            startMs: keyCursor,
            endMs: keyCursor + dur,
            char: ch,
            displayKey,
            mode,
            typedSoFar: typed,
          });
          if (keyboardSfxEnabled) {
            sfxEvents.push({
              timeMs: keyCursor,
              kind: 'key-tap',
              gain: ch === ' ' ? 0.38 : 0.32,
              pitch: 0.92 + ((c * 13) % 16) * 0.012,
            });
          }
          keyCursor += dur;
          prevMode = mode;
        }

        const sendHoldMs = Math.round(180 * speedScale);
        const deliveredMs = keyCursor + sendHoldMs;
        const holdAfterDelivery = beatVoClip
          ? Math.max(pauseMs, beatVoClip.durationMs + 220)
          : pauseMs;
        const endMs = deliveredMs + holdAfterDelivery;

        if (beatVoClip?.audioUrl) {
          voiceoverEvents.push({
            id: beat.id,
            role: 'me',
            timeMs: deliveredMs + 40,
            durationMs: beatVoClip.durationMs,
            audioUrl: beatVoClip.audioUrl,
          });
        }
        if (keyboardSfxEnabled) {
          sfxEvents.push({ timeMs: deliveredMs, kind: 'msg-send', gain: 0.78 });
        }
        if (beat.sfx && beat.sfx !== 'none') {
          sfxEvents.push({ timeMs: deliveredMs + 40, kind: beat.sfx, gain: 0.95 });
        }
        segments.push({
          beat,
          index,
          startMs,
          endMs,
          deliveredMs,
          prepDurationMs: deliveredMs - startMs,
          keystrokes,
          clockMinutesOffset: clockOffset,
          batchIndex,
        });
        cursorMs = endMs;
      } else {
        const prepMs = Math.round(280 * speedScale);
        const deliveredMs = startMs + prepMs;
        const baseHold = Math.max(pauseMs, Math.round((450 + chars.length * 18) * speedScale));
        const endMs = deliveredMs + (beatVoClip ? Math.max(baseHold, beatVoClip.durationMs + 220) : baseHold);
        if (beatVoClip?.audioUrl) {
          voiceoverEvents.push({
            id: beat.id,
            role: 'me',
            timeMs: deliveredMs + 40,
            durationMs: beatVoClip.durationMs,
            audioUrl: beatVoClip.audioUrl,
          });
        }
        if (keyboardSfxEnabled) {
          sfxEvents.push({ timeMs: deliveredMs, kind: 'msg-send', gain: 0.78 });
        }
        if (beat.sfx && beat.sfx !== 'none') {
          sfxEvents.push({ timeMs: deliveredMs + 40, kind: beat.sfx, gain: 0.95 });
        }
        segments.push({
          beat,
          index,
          startMs,
          endMs,
          deliveredMs,
          prepDurationMs: prepMs,
          keystrokes: [],
          clockMinutesOffset: clockOffset,
          batchIndex,
        });
        cursorMs = endMs;
      }
      continue;
    }

    if (beat.sender === 'me' && beat.kind === 'photo') {
      const photoId = beat.photoId && validPhotoIds.has(beat.photoId)
        ? beat.photoId
        : project.photos[0]?.id ?? '';
      const startMs = cursorMs;

      if (project.format === 'ios-keyboard') {
        const openDur = Math.round(320 * speedScale);
        const browseDur = Math.round(440 * speedScale);
        const selectDur = Math.round(420 * speedScale);
        const sendDur = Math.round(220 * speedScale);
        const closeDur = Math.round(240 * speedScale);

        const openStartMs = startMs;
        const openReadyMs = openStartMs + openDur;
        const selectStartMs = openReadyMs + browseDur;
        const sendStartMs = selectStartMs + selectDur;
        const deliveredMs = sendStartMs + sendDur;
        const closeEndMs = deliveredMs + closeDur;
        const endMs = Math.max(closeEndMs, deliveredMs + pauseMs);

        if (keyboardSfxEnabled) {
          sfxEvents.push({ timeMs: selectStartMs + 30, kind: 'photo-select', gain: 0.52 });
          sfxEvents.push({ timeMs: deliveredMs, kind: 'msg-send', gain: 0.82 });
        }
        if (beat.sfx && beat.sfx !== 'none') {
          sfxEvents.push({ timeMs: deliveredMs + 50, kind: beat.sfx, gain: 1.0 });
        }

        segments.push({
          beat,
          index,
          startMs,
          endMs,
          deliveredMs,
          prepDurationMs: deliveredMs - startMs,
          keystrokes: [],
          pickerWindow: {
            openStartMs,
            openReadyMs,
            selectStartMs,
            sendStartMs,
            closeEndMs,
            photoId,
          },
          clockMinutesOffset: clockOffset,
          batchIndex,
        });
        cursorMs = endMs;
      } else {
        const prepMs = Math.round(320 * speedScale);
        const deliveredMs = startMs + prepMs;
        const endMs = deliveredMs + Math.max(pauseMs, Math.round(1150 * speedScale));
        if (keyboardSfxEnabled) {
          sfxEvents.push({ timeMs: deliveredMs, kind: 'msg-send', gain: 0.82 });
        }
        if (beat.sfx && beat.sfx !== 'none') {
          sfxEvents.push({ timeMs: deliveredMs + 50, kind: beat.sfx, gain: 1.0 });
        }
        segments.push({
          beat,
          index,
          startMs,
          endMs,
          deliveredMs,
          prepDurationMs: prepMs,
          keystrokes: [],
          clockMinutesOffset: clockOffset,
          batchIndex,
        });
        cursorMs = endMs;
      }
      continue;
    }

    // Incoming message (text or photo) from contact ('them')
    const startMs = cursorMs;
    const isIncomingPhoto = beat.kind === 'photo';
    const textLen = (beat.text ?? '').length;
    const defaultTyping = isIncomingPhoto
      ? 920
      : Math.min(1650, Math.max(720, 480 + textLen * 19));
    const typingMs = Math.round((beat.typingMs ?? defaultTyping) * speedScale);
    const deliveredMs = startMs + typingMs;
    const baseReadHoldMs = isIncomingPhoto
      ? Math.max(pauseMs, Math.round(1250 * speedScale))
      : Math.max(pauseMs, Math.round((560 + textLen * 22) * speedScale));
    const readHoldMs = beatVoClip
      ? Math.max(baseReadHoldMs, beatVoClip.durationMs + 240)
      : baseReadHoldMs;
    const endMs = deliveredMs + readHoldMs;

    if (beatVoClip?.audioUrl) {
      voiceoverEvents.push({
        id: beat.id,
        role: 'them',
        timeMs: deliveredMs + 50,
        durationMs: beatVoClip.durationMs,
        audioUrl: beatVoClip.audioUrl,
      });
    }
    if (keyboardSfxEnabled) {
      sfxEvents.push({ timeMs: deliveredMs, kind: 'msg-recv', gain: 0.82 });
    }
    const isAllCapsShock = !isIncomingPhoto
      && textLen >= 8
      && (beat.text ?? '') === (beat.text ?? '').toUpperCase()
      && /[A-Z]{4,}/.test(beat.text ?? '');
    const effectiveSfx: PrankSfxCue = beat.sfx !== 'none'
      ? beat.sfx
      : (isAllCapsShock ? 'dramatic-hit' : 'none');
    if (effectiveSfx !== 'none') {
      sfxEvents.push({ timeMs: deliveredMs + 30, kind: effectiveSfx, gain: 0.92 });
    }

    segments.push({
      beat,
      index,
      startMs,
      endMs,
      deliveredMs,
      prepDurationMs: typingMs,
      keystrokes: [],
      clockMinutesOffset: clockOffset,
      batchIndex,
    });
    cursorMs = endMs;
  }

  let endingWindow: CompiledEndingWindow | null = null;
  let totalDurationMs = Math.max(1500, cursorMs + 900);

  if (ending.type !== 'none') {
    const endStart = cursorMs + 320;
    const endDur = Math.max(1800, ending.durationMs ?? 3200);
    endingWindow = {
      startMs: endStart,
      endMs: endStart + endDur,
      type: ending.type,
    };
    if (ending.type === 'incoming-call') {
      sfxEvents.push({ timeMs: endStart + 100, kind: 'call-ring', gain: 0.92 });
      if (endDur > 2100) {
        sfxEvents.push({ timeMs: endStart + 1800, kind: 'call-ring', gain: 0.92 });
      }
    } else if (ending.type === 'part-2-card') {
      sfxEvents.push({ timeMs: endStart + 40, kind: 'vine-boom', gain: 0.95 });
    } else if (ending.type === 'typing-suspense') {
      sfxEvents.push({ timeMs: endStart + 120, kind: 'tension-swell', gain: 0.9 });
    }
    totalDurationMs = endStart + endDur;
  }

  sfxEvents.sort((a, b) => a.timeMs - b.timeMs);
  voiceoverEvents.sort((a, b) => a.timeMs - b.timeMs);

  return {
    project,
    hookEnabled,
    hookStartMs,
    hookEndMs,
    hookPhotoIds,
    hookClipDurationMs,
    segments,
    sfxEvents,
    voiceoverEvents,
    endingWindow,
    totalDurationMs,
  };
}

export function evaluatePrankFrameState(
  compiled: CompiledPrankTimeline,
  rawTimeMs: number,
): EvaluatedPrankFrameState {
  const timeMs = Math.max(0, Math.min(compiled.totalDurationMs, rawTimeMs));
  const { project } = compiled;
  const realism = project.realism ?? DEFAULT_PRANK_REALISM;
  const staging = project.staging ?? DEFAULT_PRANK_STAGING;
  const ending = project.ending ?? DEFAULT_PRANK_ENDING;

  // Compute subtle continuous handheld breathing motion when physically staged
  const motionAmp =
    staging.mode === 'fullscreen' || staging.handMotion === 'off'
      ? 0
      : staging.handMotion === 'natural'
        ? 1.0
        : 0.45;
  const tSec = timeMs / 1000;
  let cameraPanX = Math.sin(tSec * 1.15) * 8 * motionAmp + Math.sin(tSec * 2.4) * 3 * motionAmp;
  let cameraPanY = Math.cos(tSec * 0.92) * 9 * motionAmp + Math.sin(tSec * 1.85) * 3.5 * motionAmp;
  let cameraTiltDeg = Math.sin(tSec * 0.78) * 0.55 * motionAmp;
  let cameraZoom = 1.0;

  // 1. Hook montage phase
  if (compiled.hookEnabled && timeMs < compiled.hookEndMs) {
    const clipIndex = Math.min(
      compiled.hookPhotoIds.length - 1,
      Math.floor(timeMs / compiled.hookClipDurationMs),
    );
    const clipElapsed = timeMs - clipIndex * compiled.hookClipDurationMs;
    const baseClock = project.contact.startTime;
    return {
      timeMs,
      phase: 'hook',
      hookClipIndex: clipIndex,
      hookClipProgress: clamp01(clipElapsed / compiled.hookClipDurationMs),
      hookPhotoId: compiled.hookPhotoIds[clipIndex] ?? null,
      hookCaption: project.hook.caption,
      clockText: baseClock,
      threadTimestampText: formatSyncedThreadTimestamp(project.contact.threadTimestamp, baseClock),
      activeContact: project.contact,
      activeChatId: 'primary',
      showChatList: false,
      chatSwitch: null,
      messages: [],
      incomingTyping: false,
      receiptText: null,
      composerText: '',
      keyboardVisible: false,
      keyboardMode: 'abc',
      keyboardSuggestions: buildKeyboardSuggestions('abc', '', ''),
      activeKey: null,
      activeKeyPop: 0,
      sendButtonActive: false,
      sendButtonPressed: false,
      photoPicker: null,
      notification: null,
      backgroundPhotoId: compiled.hookPhotoIds[clipIndex] ?? null,
      impactShakeX: 0,
      impactShakeY: 0,
      cameraZoom,
      cameraPanX,
      cameraPanY,
      cameraTiltDeg,
      thumbActivity: 0,
      endingType: 'none',
      endingProgress: 0,
    };
  }

  // 2. Determine current batch index, unified phone clock offset, visible messages, typing, picker, and notification
  let currentBatchIndex = 0;
  let activeChatId = 'primary';
  let previousChatId = 'primary';
  let switchFromChatId = 'primary';
  let latestChatSwitchStartMs = -Infinity;
  let clockOffset = 0;
  let incomingTyping = false;
  let composerText = '';
  let composerTargetText = '';
  let keyboardMode: KeyboardMode = 'abc';
  let activeKey: string | null = null;
  let activeKeyPop = 0;
  let sendButtonActive = false;
  let sendButtonPressed = false;
  let photoPicker: EvaluatedPhotoPicker | null = null;
  let notification: EvaluatedNotification | null = null;
  let latestSentPhotoId: string | null = null;

  for (const seg of compiled.segments) {
    if (timeMs >= seg.startMs) {
      clockOffset = seg.clockMinutesOffset;
      if (seg.beat.kind === 'clear-screen') {
        currentBatchIndex = seg.batchIndex;
      }
      const segChatId = seg.beat.chatId ?? 'primary';
      if (segChatId !== previousChatId) {
        switchFromChatId = previousChatId;
        previousChatId = segChatId;
        activeChatId = segChatId;
        latestChatSwitchStartMs = seg.startMs;
      }
    }
    if (seg.beat.kind === 'photo' && seg.beat.photoId && timeMs >= seg.deliveredMs) {
      latestSentPhotoId = seg.beat.photoId;
    }
    if (seg.notificationWindow && timeMs >= seg.notificationWindow.startMs && timeMs <= seg.notificationWindow.endMs) {
      const elapsed = timeMs - seg.notificationWindow.startMs;
      const remaining = seg.notificationWindow.endMs - timeMs;
      const enterP = clamp01(elapsed / 320);
      const exitP = clamp01(remaining / 320);
      notification = {
        app: seg.beat.notificationApp || 'Messages',
        title: seg.beat.notificationTitle || 'Notification',
        subtitle: seg.beat.notificationSubtitle || seg.beat.text || '',
        progress: Math.min(enterP, exitP),
      };
    }
  }

  const rawVisible: Array<{
    id: string;
    sender: 'me' | 'them';
    kind: 'text' | 'photo';
    text?: string;
    photoId?: string;
    deliveredMs: number;
    popProgress: number;
    reaction: PrankReaction;
    reactionPop: number;
  }> = [];

  for (const seg of compiled.segments) {
    if ((seg.beat.chatId ?? 'primary') !== activeChatId || seg.beat.kind === 'clear-screen' || seg.beat.kind === 'notification' || seg.beat.sender === 'notification') {
      continue;
    }

    if (timeMs >= seg.startMs && timeMs < seg.deliveredMs) {
      if (seg.beat.sender === 'them') {
        incomingTyping = true;
      } else if (seg.beat.sender === 'me' && seg.beat.kind === 'text' && seg.keystrokes.length > 0) {
        let lastTyped = '';
        let lastMode: KeyboardMode = 'abc';
        composerTargetText = seg.beat.text ?? '';
        for (const ks of seg.keystrokes) {
          if (timeMs >= ks.startMs) {
            lastTyped = ks.typedSoFar;
            lastMode = ks.mode;
          }
          if (timeMs >= ks.startMs && timeMs <= ks.endMs + 45) {
            activeKey = ks.displayKey;
            activeKeyPop = 1 - clamp01((timeMs - ks.startMs) / Math.max(60, ks.endMs - ks.startMs + 45)) * 0.25;
          }
        }
        composerText = lastTyped;
        keyboardMode = lastMode;
        sendButtonActive = lastTyped.length > 0;
        const lastKeyEnd = seg.keystrokes[seg.keystrokes.length - 1]?.endMs ?? seg.deliveredMs;
        if (timeMs >= lastKeyEnd && timeMs < seg.deliveredMs) {
          activeKey = null;
          activeKeyPop = 0;
          sendButtonPressed = timeMs >= seg.deliveredMs - 110;
        }
      }
    }

    if (seg.pickerWindow && timeMs >= seg.pickerWindow.openStartMs && timeMs <= seg.pickerWindow.closeEndMs) {
      const pw = seg.pickerWindow;
      let openProgress = 1;
      if (timeMs < pw.openReadyMs) {
        openProgress = clamp01((timeMs - pw.openStartMs) / Math.max(1, pw.openReadyMs - pw.openStartMs));
      } else if (timeMs > seg.deliveredMs) {
        openProgress = 1 - clamp01((timeMs - seg.deliveredMs) / Math.max(1, pw.closeEndMs - seg.deliveredMs));
      }

      const isSelected = timeMs >= pw.selectStartMs && timeMs < seg.deliveredMs;
      const selectProgress = isSelected
        ? clamp01((timeMs - pw.selectStartMs) / 220)
        : 0;
      if (isSelected) {
        sendButtonActive = true;
        sendButtonPressed = timeMs >= pw.sendStartMs;
      }

      const gridIds: string[] = [pw.photoId];
      for (const prior of compiled.segments) {
        if (prior.index < seg.index && prior.beat.kind === 'photo' && prior.beat.photoId && !gridIds.includes(prior.beat.photoId)) {
          gridIds.push(prior.beat.photoId);
        }
      }
      for (const p of project.photos) {
        if (!gridIds.includes(p.id)) gridIds.push(p.id);
      }
      for (const decoy of project.decoyPhotos) {
        if (!gridIds.includes(decoy.id)) gridIds.push(decoy.id);
      }
      // Guarantee all 6 Recents camera-roll slots have real photo IDs (zero blank gray boxes)
      const seedCount = gridIds.length;
      if (seedCount > 0) {
        let cursor = 0;
        while (gridIds.length < 6) {
          gridIds.push(gridIds[cursor % seedCount]);
          cursor += 1;
        }
      }

      photoPicker = {
        openProgress,
        selectedPhotoId: isSelected ? pw.photoId : null,
        selectProgress,
        gridPhotoIds: gridIds.slice(0, 6),
      };
    }

    if (seg.batchIndex === currentBatchIndex && timeMs >= seg.deliveredMs) {
      const popProgress = clamp01((timeMs - seg.deliveredMs) / 260);
      const reaction: PrankReaction = seg.beat.reaction ?? 'none';
      const reactionDelayMs = 460;
      const reactionPop = reaction !== 'none' && timeMs >= seg.deliveredMs + reactionDelayMs
        ? clamp01((timeMs - (seg.deliveredMs + reactionDelayMs)) / 240)
        : 0;

      rawVisible.push({
        id: seg.beat.id,
        sender: seg.beat.sender,
        kind: seg.beat.kind === 'photo' ? 'photo' : 'text',
        text: seg.beat.text,
        photoId: seg.beat.photoId,
        deliveredMs: seg.deliveredMs,
        popProgress,
        reaction,
        reactionPop,
      });
    }
  }

  const messages: VisibleThreadMessage[] = rawVisible.map((msg, idx) => {
    const next = rawVisible[idx + 1];
    const hasTail = !next || next.sender !== msg.sender || msg.kind === 'photo';
    return { ...msg, hasTail };
  });

  const activeContact = project.chatContacts.find(item => item.id === activeChatId)?.contact ?? project.contact;
  // Unified monotonic phone clock derived from primary phone startTime + cumulative clockOffset
  const clockText = incrementClock(project.contact.startTime, clockOffset);
  const firstThreadSeg = compiled.segments.find(seg => (seg.beat.chatId ?? 'primary') === activeChatId);
  const threadStartClock = incrementClock(project.contact.startTime, firstThreadSeg?.clockMinutesOffset ?? 0);
  const threadTimestampText = formatSyncedThreadTimestamp(project.contact.threadTimestamp, threadStartClock);

  const lastVisible = messages[messages.length - 1];
  let receiptText: string | null = null;
  if (realism.showReadReceipts && lastVisible && lastVisible.sender === 'me') {
    const sinceSent = timeMs - lastVisible.deliveredMs;
    if (incomingTyping || sinceSent >= 780) {
      receiptText = `Read ${clockText}`;
    } else if (sinceSent >= 120) {
      receiptText = 'Delivered';
    }
  }

  // Smooth 3-stage iOS chat-switch navigation state
  let chatSwitch: EvaluatedChatSwitch | null = null;
  const inSwitchWindow = Number.isFinite(latestChatSwitchStartMs)
    && timeMs >= latestChatSwitchStartMs
    && timeMs < latestChatSwitchStartMs + CHAT_SWITCH_DURATION_MS;
  if (inSwitchWindow) {
    const p = clamp01((timeMs - latestChatSwitchStartMs) / CHAT_SWITCH_DURATION_MS);
    const phase: EvaluatedChatSwitch['phase'] =
      p < 0.28 ? 'slide-back' : p < 0.72 ? 'inbox-tap' : 'push-in';
    chatSwitch = {
      progress: p,
      phase,
      fromChatId: switchFromChatId,
      toChatId: activeChatId,
    };
  }

  // Subtle damped micro-shake + dynamic twist camera punch-in when shock SFX fires
  let impactShakeX = 0;
  let impactShakeY = 0;
  for (let i = compiled.sfxEvents.length - 1; i >= 0; i -= 1) {
    const ev = compiled.sfxEvents[i];
    if (!IMPACT_SHAKE_SFX.has(ev.kind)) continue;
    const dt = timeMs - ev.timeMs;
    if (realism.impactShake && dt >= 0 && dt <= 240) {
      const decay = Math.pow(1 - dt / 240, 2);
      const amp = ev.kind === 'vine-boom' || ev.kind === 'glass-shatter' ? 7.5 : 4.8;
      impactShakeX = Math.sin(dt * 0.145) * amp * decay;
      impactShakeY = Math.cos(dt * 0.19) * (amp * 0.65) * decay;
    }
    if (staging.twistZoom && dt >= 0 && dt <= 1450) {
      const attack = clamp01(dt / 140);
      const release = 1 - clamp01((dt - 260) / 1190);
      const env = Math.sin(attack * (Math.PI / 2)) * (release * release);
      const peakZoom = ev.kind === 'vine-boom' || ev.kind === 'glass-shatter' ? 0.095 : 0.06;
      cameraZoom = Math.max(cameraZoom, 1 + peakZoom * env);
      cameraTiltDeg += (i % 2 === 0 ? 1 : -1) * 1.15 * env;
      cameraPanY -= 16 * env;
      break;
    }
    if (dt > 1450) break;
  }

  // Check ending phase
  let phase: 'hook' | 'chat' | 'ending' = 'chat';
  let endingType: PrankEndingType = 'none';
  let endingProgress = 0;
  if (compiled.endingWindow && timeMs >= compiled.endingWindow.startMs) {
    phase = 'ending';
    endingType = compiled.endingWindow.type;
    endingProgress = clamp01(
      (timeMs - compiled.endingWindow.startMs) /
        Math.max(1, compiled.endingWindow.endMs - compiled.endingWindow.startMs),
    );
    if (endingType === 'incoming-call') {
      // Authentic iOS ringtone vibration cadence (0.0..0.4s and 0.55..0.95s bursts)
      const cycle = ((timeMs - compiled.endingWindow.startMs) % 1700) / 1700;
      const vibrating = (cycle > 0.06 && cycle < 0.34) || (cycle > 0.42 && cycle < 0.68);
      if (vibrating && realism.impactShake) {
        impactShakeX += Math.sin(timeMs * 0.24) * 5.2;
        impactShakeY += Math.cos(timeMs * 0.31) * 2.4;
      }
    } else if (endingType === 'typing-suspense') {
      // Typing dots pulse for first 52%, abruptly vanish, then quick cut to black
      incomingTyping = endingProgress < 0.52;
    }
  }

  const backgroundPhotoId =
    project.format === 'overlay-bg'
      ? (latestSentPhotoId ?? project.backgroundPhotoId ?? project.photos[0]?.id ?? null)
      : null;

  const thumbActivity = activeKey ? activeKeyPop : sendButtonPressed ? 1 : 0;

  return {
    timeMs,
    phase,
    hookClipIndex: 0,
    hookClipProgress: 0,
    hookPhotoId: null,
    hookCaption: project.hook.caption,
    clockText,
    threadTimestampText,
    activeContact,
    activeChatId,
    showChatList: inSwitchWindow,
    chatSwitch,
    messages,
    incomingTyping,
    receiptText,
    composerText,
    keyboardVisible: phase === 'chat' && project.format === 'ios-keyboard' && Boolean(composerTargetText) && timeMs < (compiled.segments.find(seg => seg.beat.sender === 'me' && seg.beat.kind === 'text' && timeMs >= seg.startMs && timeMs < seg.deliveredMs)?.deliveredMs ?? 0),
    keyboardMode,
    keyboardSuggestions: buildKeyboardSuggestions(keyboardMode, composerText, composerTargetText),
    activeKey,
    activeKeyPop,
    sendButtonActive,
    sendButtonPressed,
    photoPicker,
    notification,
    backgroundPhotoId,
    impactShakeX,
    impactShakeY,
    cameraZoom,
    cameraPanX,
    cameraPanY,
    cameraTiltDeg,
    thumbActivity,
    endingType: phase === 'ending' ? endingType : (ending.type === 'none' ? 'none' : 'none'),
    endingProgress,
  };
}
