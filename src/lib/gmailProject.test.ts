import test from 'node:test';
import assert from 'node:assert/strict';
import { getExportCanvasDimensions } from './exportCanvas';
import {
  GmailProjectSchema,
  createDefaultGmailProject,
  createGmailPresetProject,
  evaluateGmailTimelineAtTime,
  getGmailTimelineTotalDurationMs,
  isUntouchedGmailStarter,
  mergeGmailProjects,
  parseGmailProjects,
} from './gmailProject';

test('all 4 Gmail presets satisfy GmailProjectSchema and produce valid timeline durations', () => {
  for (const presetId of ['order-receipt', 'job-offer', 'security-alert', 'newsletter-digest'] as const) {
    const project = createGmailPresetProject(presetId, `gm_${presetId}`, new Date('2026-12-09T10:00:00Z'));
    const parsed = GmailProjectSchema.safeParse(project);
    assert.equal(parsed.success, true, `Preset ${presetId} failed schema validation`);
    assert.ok(getGmailTimelineTotalDurationMs(project) >= 6000);
  }
});

test('deterministic timeline evaluator transitions through inbox, arrival notification, reader, details, reply typing, and send', () => {
  const project = createDefaultGmailProject('gm_test_1', new Date('2026-12-09T10:00:00Z'));

  // Step 1: Primary inbox before incoming email arrives
  const s0 = evaluateGmailTimelineAtTime(project, 200);
  assert.equal(s0.screen, 'inbox');
  assert.equal(s0.notificationBanner, null);
  const hiddenInitially = s0.threads.find(t => t.id === 'thr_arrival_order');
  assert.equal(hiddenInitially?.startsHiddenUntilArrival, true);

  // Step 2: Mid-arrival notification (action 1 starts at 1800ms, duration 2600ms)
  const sArrival = evaluateGmailTimelineAtTime(project, 1800 + 1300);
  assert.ok(sArrival.notificationBanner);
  assert.equal(sArrival.notificationBanner?.threadId, 'thr_arrival_order');
  assert.equal(sArrival.threads.find(t => t.id === 'thr_arrival_order')?.startsHiddenUntilArrival, false);

  // Step 3: Thread reader open (starts at 4400ms)
  const sReader = evaluateGmailTimelineAtTime(project, 4400 + 500);
  assert.equal(sReader.screen, 'thread');
  assert.equal(sReader.activeThreadId, 'thr_arrival_order');
  assert.equal(sReader.threads.find(t => t.id === 'thr_arrival_order')?.unread, false);

  // Step 4: Expanded header details (starts at 7000ms)
  const sDetails = evaluateGmailTimelineAtTime(project, 7000 + 1000);
  assert.equal(sDetails.screen, 'thread');
  assert.equal(sDetails.expandedDetailsMessageId, 'msg_order_1');

  // Step 5: Animated reply typing with keyboard (starts at 9000ms, duration 3600ms)
  const sReplyMid = evaluateGmailTimelineAtTime(project, 9000 + 1800);
  assert.equal(sReplyMid.screen, 'compose');
  assert.equal(sReplyMid.showKeyboard, true);
  assert.ok((sReplyMid.compose?.body.length ?? 0) > 10);
  assert.ok((sReplyMid.compose?.body.length ?? 0) < (project.timeline[4].bodyText?.length ?? 0));

  // Step 6: Sent confirmation appends reply to thread (starts at 12600ms)
  const sSent = evaluateGmailTimelineAtTime(project, 12600 + 1800);
  assert.equal(sSent.screen, 'thread');
  assert.equal(sSent.snackbarText, 'Message sent · Undo');
  assert.equal(sSent.threads.find(t => t.id === 'thr_arrival_order')?.messages.length, 2);
});

test('supports drawer, category switching, archive, search typing, and bulk selection deterministically', () => {
  const securityProject = createGmailPresetProject('security-alert', 'gm_sec', new Date('2026-12-09T10:00:00Z'));
  const total = getGmailTimelineTotalDurationMs(securityProject);
  const endState = evaluateGmailTimelineAtTime(securityProject, total);
  assert.equal(endState.screen, 'search');
  assert.equal(endState.searchQuery, 'flight');
  assert.equal(endState.threads.find(t => t.id === 'thr_security_code')?.folder, 'all-mail');

  const newsletterProject = createGmailPresetProject('newsletter-digest', 'gm_news', new Date('2026-12-09T10:00:00Z'));
  const drawerSnap = evaluateGmailTimelineAtTime(newsletterProject, 1600 + 1000);
  assert.equal(drawerSnap.drawerOpen, true);
  const promoSnap = evaluateGmailTimelineAtTime(newsletterProject, 1600 + 2200 + 500);
  assert.equal(promoSnap.activeCategory, 'promotions');
});

test('parses, merges, and detects untouched Gmail starter projects safely', () => {
  const starter = createDefaultGmailProject('gm_a', new Date('2026-12-09T09:00:00Z'));
  assert.equal(isUntouchedGmailStarter(starter), true);

  const edited = { ...starter, title: 'Custom Story', revision: 2, updatedAt: '2026-12-09T12:00:00Z' };
  assert.equal(isUntouchedGmailStarter(edited), false);

  const parsed = parseGmailProjects(JSON.stringify([starter, { broken: true }]));
  assert.equal(parsed.length, 1);

  const merged = mergeGmailProjects([starter], [edited]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].title, 'Custom Story');
});

test('supports 4:5 (1080x1350) alongside 9:16, 1:1, and 16:9 export dimensions', () => {
  assert.deepEqual(getExportCanvasDimensions('9:16', '1080p'), { width: 1080, height: 1920 });
  assert.deepEqual(getExportCanvasDimensions('4:5', '1080p'), { width: 1080, height: 1350 });
  assert.deepEqual(getExportCanvasDimensions('1:1', '1080p'), { width: 1080, height: 1080 });
  assert.deepEqual(getExportCanvasDimensions('16:9', '1080p'), { width: 1920, height: 1080 });
});

test('simulates deterministic keyboard key clicks while typing and releases when idle or hidden', () => {
  const project = createDefaultGmailProject('gm_kb_test', new Date('2026-12-09T10:00:00Z'));
  // Inbox screen has keyboard hidden -> activeKeyboardKey must be null
  const inboxSnap = evaluateGmailTimelineAtTime(project, 300);
  assert.equal(inboxSnap.showKeyboard, false);
  assert.equal(inboxSnap.activeKeyboardKey, null);

  // Action 4 is reply-thread ("Hi! Please leave...") starting at 9000ms, duration 3600ms
  const replyStartMs = 1800 + 2600 + 2600 + 2000;
  const fullBody = project.timeline[4].bodyText ?? '';
  assert.ok(fullBody.startsWith('Hi! '));

  // Sample right after first char 'H' is typed (uppercase -> keyId 'h', shifted true, popupLabel 'H')
  const firstCharMs = replyStartMs + Math.ceil((1.15 / fullBody.length) * 3600);
  const sH = evaluateGmailTimelineAtTime(project, firstCharMs);
  assert.equal(sH.showKeyboard, true);
  assert.equal(sH.activeKeyboardKey?.keyId, 'h');
  assert.equal(sH.activeKeyboardKey?.popupLabel, 'H');
  assert.equal(sH.activeKeyboardKey?.shifted, true);

  // Sample right after '!' (index 2, char 3 -> keyId 'symbols', popupLabel '!')
  const bangCharMs = replyStartMs + Math.ceil((3.15 / fullBody.length) * 3600);
  const sBang = evaluateGmailTimelineAtTime(project, bangCharMs);
  assert.equal(sBang.activeKeyboardKey?.keyId, 'symbols');
  assert.equal(sBang.activeKeyboardKey?.popupLabel, '!');
  assert.equal(sBang.activeKeyboardKey?.shifted, false);

  // Sample right after space ' ' (index 3, char 4 -> keyId 'space', no popupLabel)
  const spaceCharMs = replyStartMs + Math.ceil((4.15 / fullBody.length) * 3600);
  const sSpace = evaluateGmailTimelineAtTime(project, spaceCharMs);
  assert.equal(sSpace.activeKeyboardKey?.keyId, 'space');
  assert.equal(sSpace.activeKeyboardKey?.popupLabel, '');

  // Sample during release phase between taps (~85% through char dwell -> null)
  const releaseMs = replyStartMs + Math.ceil((1.88 / fullBody.length) * 3600);
  const sRelease = evaluateGmailTimelineAtTime(project, releaseMs);
  assert.equal(sRelease.showKeyboard, true);
  assert.equal(sRelease.activeKeyboardKey, null);

  // Sample right at the end of typing -> key is cleanly released
  const endTypingSnap = evaluateGmailTimelineAtTime(project, replyStartMs + 3590);
  assert.equal(endTypingSnap.activeKeyboardKey, null);
});

