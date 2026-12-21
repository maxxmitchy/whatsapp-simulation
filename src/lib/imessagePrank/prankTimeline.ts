import {
  DEFAULT_PRANK_REALISM,
  type PrankBeat,
  type PrankContact,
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
  | Exclude<PrankSfxCue, 'none'>;

export type ScheduledSfxEvent = {
  timeMs: number;
  kind: ScheduledSfxKind;
  gain: number;
  pitch?: number;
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

export type CompiledPrankTimeline = {
  project: PrankReelProject;
  hookEnabled: boolean;
  hookStartMs: number;
  hookEndMs: number;
  hookPhotoIds: string[];
  hookClipDurationMs: number;
  segments: CompiledBeatSegment[];
  sfxEvents: ScheduledSfxEvent[];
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

export type EvaluatedPrankFrameState = {
  timeMs: number;
  phase: 'hook' | 'chat';
  /** Hook state (when phase === 'hook') */
  hookClipIndex: number;
  hookClipProgress: number;
  hookPhotoId: string | null;
  hookCaption: string;
  /** Status bar clock string (e.g. "11:54") */
  clockText: string;
  /** Contact whose conversation is currently open in the shared phone interface. */
  activeContact: PrankContact;
  activeChatId: string;
  /** Brief WhatsApp-style chat-list interstitial when moving between conversations. */
  showChatList: boolean;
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
  /** Subtle damped screen-shake pixels triggered by impact SFX (vine-boom, dramatic-hit, etc.) */
  impactShakeX: number;
  impactShakeY: number;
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

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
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

function buildKeyboardSuggestions(
  mode: KeyboardMode,
  composerText: string,
  fullTargetText: string,
): [string, string, string] {
  if (mode === '123') return ['$5000', '100%', '???'];
  const typedTrim = composerText.trimEnd();
  if (!typedTrim) return ['yeah', 'wait', 'bro'];

  const tokens = typedTrim.split(/\s+/);
  const currentFragment = tokens[tokens.length - 1] ?? '';
  const targetTokens = fullTargetText.trim().split(/\s+/).filter(Boolean);
  const exactTargetWord = targetTokens[Math.min(tokens.length - 1, Math.max(0, targetTokens.length - 1))] ?? '';
  const nextTargetWord = targetTokens[tokens.length] ?? '';

  const s1 = currentFragment.length >= 2 && exactTargetWord.toLowerCase().startsWith(currentFragment.toLowerCase())
    ? `"${currentFragment}"`
    : (currentFragment.slice(0, 12) || 'yeah');
  const s2 = exactTargetWord ? exactTargetWord.slice(0, 13) : 'bro';
  const s3 = nextTargetWord ? nextTargetWord.slice(0, 13) : (tokens.length % 2 === 0 ? 'wait' : 'ngl');
  return [s1, s2, s3];
}

export function compilePrankTimeline(project: PrankReelProject): CompiledPrankTimeline {
  const speedScale = SPEED_FACTORS[project.typingSpeed] ?? 1.0;
  const keyboardSfxEnabled = project.audio.keyboardSfxEnabled ?? true;
  const sfxEvents: ScheduledSfxEvent[] = [];

  const validPhotoIds = new Set(project.photos.map(p => p.id));
  const rawHookIds = project.hook.photoIds.filter(id => validPhotoIds.has(id));
  const fallbackHookIds = project.photos.slice(-Math.min(3, project.photos.length)).map(p => p.id);
  const hookPhotoIds = rawHookIds.length > 0 ? rawHookIds : fallbackHookIds;

  const hookEnabled = Boolean(project.hook.enabled && hookPhotoIds.length > 0);
  const hookClipDurationMs = Math.max(480, Math.round(project.hook.clipDurationMs * Math.min(1.15, speedScale)));
  const hookStartMs = 0;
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

  for (let index = 0; index < project.beats.length; index += 1) {
    const beat = project.beats[index];
    clockOffset += beat.clockDeltaMin ?? 0;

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
        const endMs = deliveredMs + pauseMs;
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
        const endMs = deliveredMs + Math.max(pauseMs, Math.round((450 + chars.length * 18) * speedScale));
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
    const readHoldMs = isIncomingPhoto
      ? Math.max(pauseMs, Math.round(1250 * speedScale))
      : Math.max(pauseMs, Math.round((560 + textLen * 22) * speedScale));
    const endMs = deliveredMs + readHoldMs;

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

  const totalDurationMs = Math.max(1500, cursorMs + 900);
  sfxEvents.sort((a, b) => a.timeMs - b.timeMs);

  return {
    project,
    hookEnabled,
    hookStartMs,
    hookEndMs,
    hookPhotoIds,
    hookClipDurationMs,
    segments,
    sfxEvents,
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

  // 1. Hook montage phase
  if (compiled.hookEnabled && timeMs < compiled.hookEndMs) {
    const clipIndex = Math.min(
      compiled.hookPhotoIds.length - 1,
      Math.floor(timeMs / compiled.hookClipDurationMs),
    );
    const clipElapsed = timeMs - clipIndex * compiled.hookClipDurationMs;
    return {
      timeMs,
      phase: 'hook',
      hookClipIndex: clipIndex,
      hookClipProgress: clamp01(clipElapsed / compiled.hookClipDurationMs),
      hookPhotoId: compiled.hookPhotoIds[clipIndex] ?? null,
      hookCaption: project.hook.caption,
      clockText: project.contact.startTime,
      activeContact: project.contact,
      activeChatId: 'primary',
      showChatList: false,
      messages: [],
      incomingTyping: false,
      receiptText: null,
      composerText: '',
      keyboardVisible: false,
      keyboardMode: 'abc',
      keyboardSuggestions: ['yeah', 'wait', 'bro'],
      activeKey: null,
      activeKeyPop: 0,
      sendButtonActive: false,
      sendButtonPressed: false,
      photoPicker: null,
      notification: null,
      backgroundPhotoId: compiled.hookPhotoIds[clipIndex] ?? null,
      impactShakeX: 0,
      impactShakeY: 0,
    };
  }

  // 2. Determine current batch index, clock offset, visible messages, typing, picker, and notification
  let currentBatchIndex = 0;
  let activeChatId = 'primary';
  let previousChatId = 'primary';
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
      if (seg.beat.chatId && seg.beat.chatId !== previousChatId) {
        previousChatId = seg.beat.chatId;
        activeChatId = seg.beat.chatId;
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
      for (const decoy of project.decoyPhotos) {
        if (!gridIds.includes(decoy.id)) gridIds.push(decoy.id);
      }
      for (const p of project.photos) {
        if (!gridIds.includes(p.id)) gridIds.push(p.id);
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
  const clockText = incrementClock(activeContact.startTime, clockOffset);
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

  // Subtle damped micro-shake when shock SFX fires
  let impactShakeX = 0;
  let impactShakeY = 0;
  if (realism.impactShake) {
    for (let i = compiled.sfxEvents.length - 1; i >= 0; i -= 1) {
      const ev = compiled.sfxEvents[i];
      if (!IMPACT_SHAKE_SFX.has(ev.kind)) continue;
      const dt = timeMs - ev.timeMs;
      if (dt >= 0 && dt <= 240) {
        const decay = Math.pow(1 - dt / 240, 2);
        const amp = ev.kind === 'vine-boom' || ev.kind === 'glass-shatter' ? 7.5 : 4.8;
        impactShakeX = Math.sin(dt * 0.145) * amp * decay;
        impactShakeY = Math.cos(dt * 0.19) * (amp * 0.65) * decay;
        break;
      }
      if (dt > 240) break;
    }
  }

  const backgroundPhotoId =
    project.format === 'overlay-bg'
      ? (latestSentPhotoId ?? project.backgroundPhotoId ?? project.photos[0]?.id ?? null)
      : null;

  return {
    timeMs,
    phase: 'chat',
    hookClipIndex: 0,
    hookClipProgress: 0,
    hookPhotoId: null,
    hookCaption: project.hook.caption,
    clockText,
    activeContact,
    activeChatId,
    showChatList: Number.isFinite(latestChatSwitchStartMs) && timeMs >= latestChatSwitchStartMs && timeMs < latestChatSwitchStartMs + 460,
    messages,
    incomingTyping,
    receiptText,
    composerText,
    keyboardVisible: project.format === 'ios-keyboard' && Boolean(composerTargetText) && timeMs < (compiled.segments.find(seg => seg.beat.sender === 'me' && seg.beat.kind === 'text' && timeMs >= seg.startMs && timeMs < seg.deliveredMs)?.deliveredMs ?? 0),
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
  };
}
