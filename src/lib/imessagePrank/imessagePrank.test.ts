import test from 'node:test';
import assert from 'node:assert/strict';
import { createViralStarterProjects, VIRAL_STARTER_CATALOG } from './viralStarterProjects';
import {
  createManualBlankPrankProject,
  createOilTrenchPrankStarter,
  createPainterPrankStarter,
  DEFAULT_PRANK_ENDING,
  DEFAULT_PRANK_REALISM,
  DEFAULT_PRANK_STAGING,
  DEFAULT_PRANK_VOICEOVER,
  PRANK_BACKDROP_CATALOG,
  PRANK_ENDING_CATALOG,
  PRANK_FONT_SIZE_CATALOG,
  PRANK_HAND_SKIN_TONES,
  PRANK_MUSIC_CATALOG,
  PRANK_SFX_CATALOG,
  PRANK_SOUND_FX_PRESETS,
  PRANK_STAGING_MODE_CATALOG,
  PrankReelProjectSchema,
} from './prankTypes';
import {
  classifyKeyForChar,
  compilePrankTimeline,
  evaluatePrankFrameState,
  hashVoiceoverText,
  incrementClock,
} from './prankTimeline';

test('starter templates validate cleanly against PrankReelProjectSchema', () => {
  const painter = PrankReelProjectSchema.parse(createPainterPrankStarter());
  const oil = PrankReelProjectSchema.parse(createOilTrenchPrankStarter());

  assert.equal(painter.format, 'ios-keyboard');
  assert.equal(oil.format, 'overlay-bg');
  assert.ok(painter.photos.length >= 4);
  assert.ok(oil.photos.length >= 3);
  assert.ok(painter.beats.length >= 10);
  assert.ok(oil.beats.length >= 10);
});

test('ten viral starter stories are complete, schema-valid, and ready for manual visual replacement', () => {
  const starters = createViralStarterProjects();
  assert.equal(starters.length, 10);
  assert.equal(VIRAL_STARTER_CATALOG.length, 10);
  assert.equal(starters[0].title, 'The Last Message');
  const lastMessage = starters[0];
  assert.equal(lastMessage.format, 'ios-keyboard', 'the central chat must remain the visual priority');
  assert.match(lastMessage.hook.caption, /identical twin/i);
  assert.deepEqual(lastMessage.chatContacts.map(item => item.id), ['maya'], 'Maya must have her own contact thread');
  assert.ok(lastMessage.beats.some(beat => beat.chatId === 'maya'), 'Maya dialogue must be assigned to her own conversation');
  assert.ok(lastMessage.beats.some(beat => beat.chatId === 'primary' && beat.text?.includes('living room')), 'the confrontation must switch back to Jay’s chat');
  assert.ok(!lastMessage.beats.some(beat => /^(Maya|Jay|Jordan):/.test(beat.text ?? '')), 'contact names belong in the chat header, not message text');
  for (const requiredContext of ['Maya', 'six months', 'Jordan', 'switching places', 'both brothers']) {
    assert.ok(lastMessage.prompt.toLowerCase().includes(requiredContext.toLowerCase()) ||
      lastMessage.beats.some(beat => (beat.text ?? '').toLowerCase().includes(requiredContext.toLowerCase())),
    `The Last Message must explain ${requiredContext} explicitly`);
  }
  assert.ok(!lastMessage.beats.some(beat => /^Read \\d{1,2}:\\d{2}$/i.test(beat.text ?? '')), 'read receipts must be rendered as message metadata, never chat bubbles');
  assert.deepEqual(lastMessage.photos.map(photo => photo.label), [
    'Jay’s suspicious message',
    'The identical brothers',
    'The two women compare proof',
    'Both brothers are exposed',
  ]);
  for (const starter of starters) {
    const parsed = PrankReelProjectSchema.parse(starter);
    assert.ok(parsed.beats.length >= 10, `${parsed.title} needs a full conversation`);
    assert.equal(parsed.photos.length, 4);
    assert.equal(parsed.hook.photoIds.length, 4);
    assert.ok(parsed.beats.some(beat => beat.kind === 'photo'));
    assert.ok(parsed.beats.some(beat => beat.sfx === 'dramatic-hit' || beat.sfx === 'vine-boom'));
    assert.ok(parsed.photos.every(photo => photo.imageUrl.includes('starter-visual-placeholder.svg')));
  }
});

test('multi-chat transitions show a short chat-list interstitial and preserve each thread identity', () => {
  const project = createViralStarterProjects()[0];
  const compiled = compilePrankTimeline(project);
  const mayaBeat = compiled.segments.find(segment => segment.beat.chatId === 'maya');
  assert.ok(mayaBeat);
  const enteringMaya = evaluatePrankFrameState(compiled, mayaBeat.startMs + 120);
  assert.equal(enteringMaya.activeChatId, 'maya');
  assert.equal(enteringMaya.activeContact.name, 'Maya');
  assert.equal(enteringMaya.showChatList, true);
  const mayaThread = evaluatePrankFrameState(compiled, mayaBeat.startMs + 600);
  assert.equal(mayaThread.showChatList, false);
  assert.equal(mayaThread.activeChatId, 'maya');

  const returnBeat = compiled.segments.find(segment => segment.beat.chatId === 'primary' && segment.index > mayaBeat.index);
  assert.ok(returnBeat);
  const returningToJay = evaluatePrankFrameState(compiled, returnBeat.startMs + 120);
  assert.equal(returningToJay.activeChatId, 'primary');
  assert.equal(returningToJay.activeContact.name, 'Jay');
  assert.equal(returningToJay.showChatList, true);
  assert.ok(returningToJay.messages.every(message => message.id !== 'beat-6'), 'Maya messages must not leak into Jay’s thread');
});

test('manual blank project factories produce valid Format A and Format B projects with zero AI dependency', () => {
  const blankA = PrankReelProjectSchema.parse(createManualBlankPrankProject('ios-keyboard', 'manual-a'));
  const blankB = PrankReelProjectSchema.parse(createManualBlankPrankProject('overlay-bg', 'manual-b'));

  assert.equal(blankA.format, 'ios-keyboard');
  assert.equal(blankB.format, 'overlay-bg');
  assert.ok(blankA.photos.length >= 3);
  assert.ok(blankB.backgroundPhotoId);
  assert.ok(blankB.beats.some(b => b.kind === 'clear-screen'));

  const compiledA = compilePrankTimeline(blankA);
  const compiledB = compilePrankTimeline(blankB);
  assert.ok(compiledA.totalDurationMs > 10_000);
  assert.ok(compiledB.totalDurationMs > 10_000);
});

test('classifies QWERTY, shift, and 123 numeric keyboard modes accurately', () => {
  assert.deepEqual(classifyKeyForChar('a'), { mode: 'abc', displayKey: 'a' });
  assert.deepEqual(classifyKeyForChar('W'), { mode: 'shift', displayKey: 'w' });
  assert.deepEqual(classifyKeyForChar('$'), { mode: '123', displayKey: '$' });
  assert.deepEqual(classifyKeyForChar('5'), { mode: '123', displayKey: '5' });
  assert.deepEqual(classifyKeyForChar(' '), { mode: 'abc', displayKey: 'space' });
});

test('increments status bar clock accurately across hour boundaries', () => {
  assert.equal(incrementClock('11:53', 0), '11:53');
  assert.equal(incrementClock('11:53', 3), '11:56');
  assert.equal(incrementClock('11:58', 4), '12:02');
  assert.equal(incrementClock('12:59', 2), '1:01');
});

test('Format A compiles cold-open hook, keystroke typing, Recents photo picker, and SFX deterministically', () => {
  const project = createPainterPrankStarter();
  const compiled = compilePrankTimeline(project);

  assert.equal(compiled.hookEnabled, true);
  assert.ok(compiled.hookEndMs > 2000);
  assert.ok(compiled.totalDurationMs > compiled.hookEndMs + 10_000);

  // Hook phase frame
  const hookFrame = evaluatePrankFrameState(compiled, 300);
  assert.equal(hookFrame.phase, 'hook');
  assert.ok(hookFrame.hookPhotoId);
  assert.match(hookFrame.hookCaption, /TOO FAR/i);

  // First outgoing text beat should produce live keystrokes + activeKey loupe + dynamic suggestions
  const firstMyText = compiled.segments.find(s => s.beat.sender === 'me' && s.beat.kind === 'text');
  assert.ok(firstMyText && firstMyText.keystrokes.length > 5);
  const midKey = firstMyText.keystrokes[Math.floor(firstMyText.keystrokes.length / 2)];
  const typingFrame = evaluatePrankFrameState(compiled, midKey.startMs + 5);
  assert.equal(typingFrame.phase, 'chat');
  assert.equal(typingFrame.composerText, midKey.typedSoFar);
  assert.equal(typingFrame.activeKey, midKey.displayKey);
  assert.equal(typingFrame.sendButtonActive, true);
  assert.equal(typingFrame.keyboardSuggestions.length, 3);
  assert.equal(typingFrame.keyboardVisible, true, 'keyboard should appear while the phone owner is composing');
  const beforeTypingFrame = evaluatePrankFrameState(compiled, firstMyText.startMs - 40);
  assert.equal(beforeTypingFrame.keyboardVisible, false, 'keyboard should remain hidden while reading');
  const afterSendFrame = evaluatePrankFrameState(compiled, firstMyText.deliveredMs + 180);
  assert.equal(afterSendFrame.keyboardVisible, false, 'keyboard should hide after the message is sent');

  // Photo beat should open iOS Recents photo picker and select the target photo before sending
  const photoSeg = compiled.segments.find(s => s.beat.kind === 'photo' && s.pickerWindow);
  assert.ok(photoSeg?.pickerWindow);
  const pickerSelectFrame = evaluatePrankFrameState(compiled, photoSeg.pickerWindow.selectStartMs + 80);
  assert.ok(pickerSelectFrame.photoPicker);
  assert.equal(pickerSelectFrame.photoPicker.selectedPhotoId, photoSeg.pickerWindow.photoId);
  assert.equal(pickerSelectFrame.photoPicker.gridPhotoIds[0], photoSeg.pickerWindow.photoId);
  assert.equal(pickerSelectFrame.photoPicker.gridPhotoIds.length, 6);

  // Incoming beat should show typing indicator before delivery
  const incomingSeg = compiled.segments.find(s => s.beat.sender === 'them');
  assert.ok(incomingSeg);
  const incomingTypingFrame = evaluatePrankFrameState(compiled, incomingSeg.startMs + 120);
  assert.equal(incomingTypingFrame.incomingTyping, true);

  // SFX schedule contains hook-cut, key-tap, photo-select, msg-send, msg-recv, and vine-boom
  const kinds = new Set(compiled.sfxEvents.map(e => e.kind));
  assert.ok(kinds.has('hook-cut'));
  assert.ok(kinds.has('key-tap'));
  assert.ok(kinds.has('photo-select'));
  assert.ok(kinds.has('msg-send'));
  assert.ok(kinds.has('msg-recv'));
  assert.ok(kinds.has('vine-boom'));
});

test('realism features: Tapback pop, Delivered->Read receipts, impact micro-shake, incoming photo, and keyboardSfx toggle', () => {
  const project = createPainterPrankStarter();
  // Add an incoming photo beat to verify them:photo flow
  project.beats.push({
    id: 'them-photo-test',
    sender: 'them',
    kind: 'photo',
    photoId: 'paint-1',
    typingMs: 800,
    pauseAfterMs: 900,
    sfx: 'record-scratch',
    reaction: 'none',
    clockDeltaMin: 0,
  });

  const compiled = compilePrankTimeline(project);

  // Tapback reaction pops ~460ms after beat b6 (question reaction)
  const reactedSeg = compiled.segments.find(s => s.beat.id === 'b6');
  assert.ok(reactedSeg);
  const rightOnDelivery = evaluatePrankFrameState(compiled, reactedSeg.deliveredMs + 40);
  const msgEarly = rightOnDelivery.messages.find(m => m.id === 'b6');
  assert.equal(msgEarly?.reactionPop, 0);

  const afterPop = evaluatePrankFrameState(compiled, reactedSeg.deliveredMs + 780);
  const msgPopped = afterPop.messages.find(m => m.id === 'b6');
  assert.equal(msgPopped?.reaction, 'question');
  assert.ok((msgPopped?.reactionPop ?? 0) > 0.85);

  // Impact micro-shake activates right when vine-boom fires
  const boomFrame = evaluatePrankFrameState(compiled, reactedSeg.deliveredMs + 55);
  assert.ok(Math.abs(boomFrame.impactShakeX) > 0.1 || Math.abs(boomFrame.impactShakeY) > 0.1);

  // Receipt transitions from Delivered (+220ms) to Read (+820ms)
  const sendPhotoSeg = compiled.segments.find(s => s.beat.id === 'b3');
  assert.ok(sendPhotoSeg);
  const deliveredFrame = evaluatePrankFrameState(compiled, sendPhotoSeg.deliveredMs + 220);
  assert.equal(deliveredFrame.receiptText, 'Delivered');
  const readFrame = evaluatePrankFrameState(compiled, sendPhotoSeg.deliveredMs + 820);
  assert.match(readFrame.receiptText ?? '', /^Read \d{1,2}:\d{2}$/);

  // Incoming photo beat shows typing bubble before arriving
  const incomingPhotoSeg = compiled.segments.find(s => s.beat.id === 'them-photo-test');
  assert.ok(incomingPhotoSeg);
  const incomingPhotoTyping = evaluatePrankFrameState(compiled, incomingPhotoSeg.startMs + 150);
  assert.equal(incomingPhotoTyping.incomingTyping, true);
  const incomingPhotoDelivered = evaluatePrankFrameState(compiled, incomingPhotoSeg.deliveredMs + 100);
  assert.ok(incomingPhotoDelivered.messages.some(m => m.id === 'them-photo-test' && m.kind === 'photo' && m.sender === 'them'));

  // Disabling keyboardSfxEnabled removes key-tap events & disabling impactShake zeroes shake
  const mutedKeysProject = {
    ...project,
    audio: { ...project.audio, keyboardSfxEnabled: false },
    realism: { ...project.realism, impactShake: false },
  };
  const mutedCompiled = compilePrankTimeline(mutedKeysProject);
  assert.equal(mutedCompiled.sfxEvents.some(e => e.kind === 'key-tap'), false);
  const noShakeFrame = evaluatePrankFrameState(mutedCompiled, reactedSeg.deliveredMs + 55);
  assert.equal(noShakeFrame.impactShakeX, 0);
  assert.equal(noShakeFrame.impactShakeY, 0);
});

test('all Sound & FX presets, music moods, and viral SFX cues validate cleanly', () => {
  assert.ok(PRANK_SOUND_FX_PRESETS.length >= 5);
  assert.ok(PRANK_SFX_CATALOG.length >= 9);
  assert.ok(PRANK_MUSIC_CATALOG.length >= 6);

  const base = createManualBlankPrankProject('ios-keyboard', 'preset-check');
  for (const preset of PRANK_SOUND_FX_PRESETS) {
    const parsed = PrankReelProjectSchema.parse({
      ...base,
      audio: preset.audio,
      realism: { ...base.realism, impactShake: preset.impactShake },
      beats: base.beats.map((b, i) => ({
        ...b,
        sfx: PRANK_SFX_CATALOG[i % PRANK_SFX_CATALOG.length].id,
      })),
    });
    const compiled = compilePrankTimeline(parsed);
    assert.ok(compiled.totalDurationMs > 5000);
  }
});

test('Format B overlay resets visible message batch on clear-screen and keeps dimmed background synced', () => {
  const project = createOilTrenchPrankStarter();
  const compiled = compilePrankTimeline(project);

  const clearSeg = compiled.segments.find(s => s.beat.kind === 'clear-screen');
  assert.ok(clearSeg);

  const beforeClear = evaluatePrankFrameState(compiled, clearSeg.startMs - 50);
  assert.ok(beforeClear.messages.length >= 4);
  assert.ok(beforeClear.backgroundPhotoId);

  const rightAfterClear = evaluatePrankFrameState(compiled, clearSeg.startMs + 20);
  assert.equal(rightAfterClear.messages.length, 0);

  const endFrame = evaluatePrankFrameState(compiled, compiled.totalDurationMs - 100);
  assert.ok(endFrame.messages.length >= 4);
  assert.equal(endFrame.backgroundPhotoId, 'oil-3');
});

test('floating iOS push notification beat displays smoothly and schedules notif-ping SFX', () => {
  const project = createPainterPrankStarter();
  project.beats.splice(4, 0, {
    id: 'notif-test',
    sender: 'notification',
    kind: 'notification',
    notificationApp: 'SideShift',
    notificationTitle: 'SideShift',
    notificationSubtitle: 'You just earned $2,563.40',
    pauseAfterMs: 400,
    sfx: 'notif-ping',
    reaction: 'none',
    clockDeltaMin: 0,
  });

  const compiled = compilePrankTimeline(project);
  const notifSeg = compiled.segments.find(s => s.beat.id === 'notif-test');
  assert.ok(notifSeg?.notificationWindow);

  const midNotif = evaluatePrankFrameState(compiled, notifSeg.notificationWindow.startMs + 600);
  assert.ok(midNotif.notification);
  assert.equal(midNotif.notification.title, 'SideShift');
  assert.match(midNotif.notification.subtitle, /\$2,563\.40/);
  assert.ok(midNotif.notification.progress > 0.9);
  assert.ok(compiled.sfxEvents.some(e => e.kind === 'notif-ping'));
});

test('upgraded defaults: reels font size (49px), POV hand staging, backdrops, and skin tones validate cleanly', () => {
  assert.equal(DEFAULT_PRANK_REALISM.messageFontSize, 'reels');
  assert.equal(DEFAULT_PRANK_STAGING.mode, 'pov-hand');
  assert.equal(PRANK_FONT_SIZE_CATALOG.length, 4);
  assert.equal(PRANK_STAGING_MODE_CATALOG.length, 3);
  assert.equal(PRANK_BACKDROP_CATALOG.length, 4);
  assert.equal(PRANK_HAND_SKIN_TONES.length, 4);
  assert.equal(PRANK_ENDING_CATALOG.length, 4);

  // Legacy project missing staging/ending/voiceover/messageFontSize parses cleanly with new defaults
  const legacyRaw = createPainterPrankStarter();
  const stripped = {
    ...legacyRaw,
    realism: {
      showDynamicIsland: true,
      showReadReceipts: true,
      batteryPercent: 80,
      carrierLabel: '5G',
      impactShake: true,
    },
    staging: undefined,
    ending: undefined,
    voiceover: undefined,
  };
  const parsed = PrankReelProjectSchema.parse(stripped);
  assert.equal(parsed.realism.messageFontSize, 'reels');
  assert.equal(parsed.staging.mode, 'pov-hand');
  assert.equal(parsed.ending.type, 'none');
  assert.equal(parsed.voiceover.enabled, false);
});

test('unified monotonic clock never jumps backward across multi-chat switches and 3-stage chatSwitch animates smoothly', () => {
  const project = createViralStarterProjects()[0];
  const compiled = compilePrankTimeline(project);
  const mayaBeat = compiled.segments.find(segment => segment.beat.chatId === 'maya');
  assert.ok(mayaBeat);

  const beforeSwitch = evaluatePrankFrameState(compiled, mayaBeat.startMs - 50);
  const slideBack = evaluatePrankFrameState(compiled, mayaBeat.startMs + 60);
  const inboxTap = evaluatePrankFrameState(compiled, mayaBeat.startMs + 250);
  const pushIn = evaluatePrankFrameState(compiled, mayaBeat.startMs + 440);
  const afterSwitch = evaluatePrankFrameState(compiled, mayaBeat.startMs + 700);

  assert.equal(slideBack.chatSwitch?.phase, 'slide-back');
  assert.equal(inboxTap.chatSwitch?.phase, 'inbox-tap');
  assert.equal(pushIn.chatSwitch?.phase, 'push-in');
  assert.equal(afterSwitch.chatSwitch, null);
  assert.ok(compiled.sfxEvents.some(e => e.kind === 'chat-tap'));

  // Clock must remain unified from project.contact.startTime (never jumping to Maya's 9:41)
  assert.notEqual(afterSwitch.clockText, '9:41');
  assert.equal(beforeSwitch.clockText.split(':')[0], afterSwitch.clockText.split(':')[0]);
  assert.ok(afterSwitch.threadTimestampText.includes(afterSwitch.clockText));
});

test('keyboard 123 mode never shows hardcoded $5000 suggestion and Recents always fills all 6 photo slots', () => {
  const project = createViralStarterProjects()[0];
  // Ensure outgoing text contains punctuation/numbers to activate 123 mode
  project.beats.splice(1, 0, {
    id: 'num-check',
    sender: 'me',
    kind: 'text',
    text: 'wait?! 2 hours ago',
    pauseAfterMs: 600,
    sfx: 'none',
    reaction: 'none',
    clockDeltaMin: 0,
  });

  const compiled = compilePrankTimeline(project);
  const numSeg = compiled.segments.find(s => s.beat.id === 'num-check');
  assert.ok(numSeg);
  const key123 = numSeg.keystrokes.find(k => k.mode === '123');
  assert.ok(key123);

  const frame123 = evaluatePrankFrameState(compiled, key123.startMs + 5);
  assert.equal(frame123.keyboardMode, '123');
  assert.ok(!frame123.keyboardSuggestions.includes('$5000'), 'must never leak hardcoded $5000 suggestion');
  assert.ok(!frame123.keyboardSuggestions.includes('100%'), 'must never leak hardcoded 100% suggestion');

  // Verify 6-slot Recents picker has 6 non-empty IDs
  const photoSeg = compiled.segments.find(s => s.beat.kind === 'photo' && s.pickerWindow);
  assert.ok(photoSeg?.pickerWindow);
  const pickerFrame = evaluatePrankFrameState(compiled, photoSeg.pickerWindow.selectStartMs + 40);
  assert.equal(pickerFrame.photoPicker?.gridPhotoIds.length, 6);
  assert.ok(pickerFrame.photoPicker?.gridPhotoIds.every(id => id.length > 0));
});

test('dynamic twist camera zoom punches in on shock SFX and dramatic endings run cleanly', () => {
  const base = createPainterPrankStarter();
  const compiled = compilePrankTimeline(base);

  const shockBeat = compiled.segments.find(s => s.beat.sfx === 'vine-boom');
  assert.ok(shockBeat);
  const twistFrame = evaluatePrankFrameState(compiled, shockBeat.deliveredMs + 140);
  assert.ok(twistFrame.cameraZoom > 1.02, 'twist zoom should punch in on vine-boom');

  // Incoming call ending (default on painter starter)
  assert.ok(compiled.endingWindow);
  assert.equal(compiled.endingWindow.type, 'incoming-call');
  assert.ok(compiled.sfxEvents.some(e => e.kind === 'call-ring'));
  const callFrame = evaluatePrankFrameState(compiled, compiled.endingWindow.startMs + 400);
  assert.equal(callFrame.phase, 'ending');
  assert.equal(callFrame.endingType, 'incoming-call');

  // Part 2 card ending
  const part2Project = {
    ...base,
    ending: { ...DEFAULT_PRANK_ENDING, type: 'part-2-card' as const, durationMs: 3000 },
  };
  const part2Compiled = compilePrankTimeline(part2Project);
  assert.equal(part2Compiled.endingWindow?.type, 'part-2-card');
  const part2Frame = evaluatePrankFrameState(part2Compiled, (part2Compiled.endingWindow?.startMs ?? 0) + 500);
  assert.equal(part2Frame.phase, 'ending');
  assert.equal(part2Frame.endingType, 'part-2-card');

  // Typing suspense ending: typing dots start then stop before cut-to-black
  const suspenseProject = {
    ...base,
    ending: { ...DEFAULT_PRANK_ENDING, type: 'typing-suspense' as const, durationMs: 3000 },
  };
  const suspenseCompiled = compilePrankTimeline(suspenseProject);
  assert.ok(suspenseCompiled.sfxEvents.some(e => e.kind === 'tension-swell'));
  const startEnd = suspenseCompiled.endingWindow!.startMs;
  const earlySuspense = evaluatePrankFrameState(suspenseCompiled, startEnd + 400);
  const lateSuspense = evaluatePrankFrameState(suspenseCompiled, startEnd + 1900);
  assert.equal(earlySuspense.incomingTyping, true);
  assert.equal(lateSuspense.incomingTyping, false);
});

test('voiceover clips schedule in timeline and expand beat hold to fit spoken duration', () => {
  const project = createPainterPrankStarter();
  const firstBeat = project.beats[0];
  const hookHash = hashVoiceoverText(project.hook.caption, 'Kore');
  const beatHash = hashVoiceoverText(firstBeat.text ?? '', 'Charon');

  const voicedProject = {
    ...project,
    voiceover: {
      ...DEFAULT_PRANK_VOICEOVER,
      enabled: true,
      scope: 'all-messages' as const,
      narratorVoice: 'Kore' as const,
      contactVoice: 'Charon' as const,
      clips: [
        { id: 'hook', role: 'hook' as const, textHash: hookHash, audioUrl: 'data:audio/wav;base64,UklGRg==', durationMs: 2200 },
        { id: firstBeat.id, role: 'them' as const, textHash: beatHash, audioUrl: 'data:audio/wav;base64,UklGRg==', durationMs: 3100 },
      ],
    },
  };

  const silentCompiled = compilePrankTimeline(project);
  const voicedCompiled = compilePrankTimeline(voicedProject);
  assert.equal(voicedCompiled.voiceoverEvents.length, 2);
  assert.equal(voicedCompiled.voiceoverEvents[0].role, 'hook');
  assert.equal(voicedCompiled.voiceoverEvents[1].id, firstBeat.id);
  assert.ok(
    voicedCompiled.segments[0].endMs - voicedCompiled.segments[0].deliveredMs >= 3100,
    'beat hold should expand to accommodate voiceover clip duration',
  );
  assert.ok(voicedCompiled.totalDurationMs > silentCompiled.totalDurationMs);
});
