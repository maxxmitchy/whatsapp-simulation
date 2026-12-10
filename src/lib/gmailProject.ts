import { z } from 'zod';
import {
  DEFAULT_EXPORT_PROJECT_SETTINGS,
  exportProjectSettingsSchema,
  type ExportProjectSettings,
} from './exportProjectSettings';
import { extractEmailSnippet } from './gmailSanitizer';

export const GMAIL_PROJECTS_KEY = 'wa_studio_gmail_projects_v1';

export type GmailCategory = 'primary' | 'promotions' | 'social' | 'updates';
export type GmailFolder =
  | 'inbox'
  | 'all-inboxes'
  | 'starred'
  | 'snoozed'
  | 'important'
  | 'purchases'
  | 'sent'
  | 'scheduled'
  | 'outbox'
  | 'drafts'
  | 'all-mail'
  | 'spam'
  | 'bin';

export type GmailAttachmentKind = 'pdf' | 'image' | 'doc' | 'sheet' | 'slide' | 'zip' | 'audio' | 'video';

export const GmailAttachmentSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(140),
  sizeLabel: z.string().trim().min(1).max(32),
  mimeType: z.string().trim().min(1).max(120).default('application/pdf'),
  kind: z.enum(['pdf', 'image', 'doc', 'sheet', 'slide', 'zip', 'audio', 'video']).default('pdf'),
  previewSrc: z.string().max(4_000_000).optional(),
});
export type GmailAttachment = z.infer<typeof GmailAttachmentSchema>;

export const GmailSummaryCardSchema = z.object({
  kind: z.enum(['order', 'receipt', 'verification', 'invite', 'flight']),
  title: z.string().trim().min(1).max(120),
  subtitle: z.string().trim().max(120).default(''),
  statusBadge: z.string().trim().max(48).default(''),
  metaLabel: z.string().trim().max(60).default(''),
  metaValue: z.string().trim().max(120).default(''),
  ctaLabel: z.string().trim().max(40).default(''),
  code: z.string().trim().max(24).optional(),
});
export type GmailSummaryCard = z.infer<typeof GmailSummaryCardSchema>;

export const GmailMessageSchema = z.object({
  id: z.string().min(1).max(80),
  senderName: z.string().trim().min(1).max(100),
  senderEmail: z.string().trim().min(1).max(160),
  senderAvatarColor: z.string().regex(/^#[0-9a-f]{6}$/i).default('#1a73e8'),
  senderAvatarText: z.string().trim().max(4).optional(),
  senderAvatarSrc: z.string().max(4_000_000).optional(),
  to: z.array(z.string().trim().min(1).max(160)).min(1).max(20),
  cc: z.array(z.string().trim().min(1).max(160)).max(20).default([]),
  bcc: z.array(z.string().trim().min(1).max(160)).max(20).default([]),
  timestampLabel: z.string().trim().min(1).max(40),
  fullDateLabel: z.string().trim().max(80).default(''),
  body: z.string().max(24_000),
  inlineImageSrc: z.string().max(4_000_000).optional(),
  inlineImageAlt: z.string().max(160).optional(),
  attachments: z.array(GmailAttachmentSchema).max(12).default([]),
  isFromMe: z.boolean().default(false),
  showUnsubscribe: z.boolean().default(false),
  verifiedDomain: z.string().max(120).optional(),
});
export type GmailMessage = z.infer<typeof GmailMessageSchema>;

export const GmailThreadSchema = z.object({
  id: z.string().min(1).max(80),
  subject: z.string().trim().min(1).max(200),
  snippetOverride: z.string().max(220).optional(),
  category: z.enum(['primary', 'promotions', 'social', 'updates']).default('primary'),
  folder: z.enum([
    'inbox', 'all-inboxes', 'starred', 'snoozed', 'important',
    'purchases', 'sent', 'scheduled', 'outbox', 'drafts', 'all-mail', 'spam', 'bin',
  ]).default('inbox'),
  labels: z.array(z.string().trim().min(1).max(32)).max(8).default([]),
  unread: z.boolean().default(false),
  starred: z.boolean().default(false),
  important: z.boolean().default(false),
  hasDraft: z.boolean().default(false),
  startsHiddenUntilArrival: z.boolean().default(false),
  summaryCard: GmailSummaryCardSchema.optional(),
  quickActionChip: z.string().max(32).optional(),
  quickActionNote: z.string().max(40).optional(),
  messages: z.array(GmailMessageSchema).min(1).max(25),
});
export type GmailThread = z.infer<typeof GmailThreadSchema>;

export const GmailAccountSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  email: z.string().trim().min(1).max(160),
  avatarColor: z.string().regex(/^#[0-9a-f]{6}$/i).default('#6b3fa0'),
  avatarLetter: z.string().trim().min(1).max(2).default('V'),
  avatarSrc: z.string().max(4_000_000).optional(),
});
export type GmailAccount = z.infer<typeof GmailAccountSchema>;

export const GmailTimelineActionTypeSchema = z.enum([
  'show-inbox',
  'switch-category',
  'open-drawer',
  'switch-folder',
  'receive-email',
  'open-thread',
  'scroll-thread',
  'expand-details',
  'toggle-star',
  'archive-thread',
  'delete-thread',
  'mark-unread',
  'apply-label',
  'open-compose',
  'type-compose',
  'add-attachment',
  'send-email',
  'reply-thread',
  'reply-all',
  'forward-thread',
  'open-search',
  'type-search',
  'select-bulk',
]);
export type GmailTimelineActionType = z.infer<typeof GmailTimelineActionTypeSchema>;

export const GmailTimelineActionSchema = z.object({
  id: z.string().min(1).max(80),
  type: GmailTimelineActionTypeSchema,
  label: z.string().trim().min(1).max(120),
  durationMs: z.number().int().min(600).max(20_000).default(2400),
  threadId: z.string().max(80).optional(),
  category: z.enum(['primary', 'promotions', 'social', 'updates']).optional(),
  folder: z.enum([
    'inbox', 'all-inboxes', 'starred', 'snoozed', 'important',
    'purchases', 'sent', 'scheduled', 'outbox', 'drafts', 'all-mail', 'spam', 'bin',
  ]).optional(),
  toText: z.string().max(200).optional(),
  ccText: z.string().max(200).optional(),
  bccText: z.string().max(200).optional(),
  subjectText: z.string().max(200).optional(),
  bodyText: z.string().max(6000).optional(),
  searchQuery: z.string().max(120).optional(),
  searchFilter: z.enum(['none', 'labels', 'from', 'to', 'attachment']).optional(),
  attachmentName: z.string().max(120).optional(),
  attachmentSize: z.string().max(32).optional(),
  labelName: z.string().max(32).optional(),
  scrollPercent: z.number().min(0).max(100).optional(),
  showKeyboard: z.boolean().optional(),
  showAttachMenu: z.boolean().optional(),
  bulkThreadIds: z.array(z.string().max(80)).max(12).optional(),
  bulkAction: z.enum(['select', 'archive', 'delete', 'mark-read']).optional(),
});
export type GmailTimelineAction = z.infer<typeof GmailTimelineActionSchema>;

export const GmailConfigSchema = z.object({
  device: z.enum(['android-phone', 'iphone-15-pro', 'pixel-9-pro', 'samsung-s24-ultra']).default('pixel-9-pro'),
  statusTime: z.string().trim().min(1).max(16).default('09:41'),
  batteryPercent: z.number().int().min(1).max(100).default(86),
  showAndroidNavBar: z.boolean().default(true),
  searchBarStyle: z.enum(['search-in-emails', 'ask-gmail']).default('search-in-emails'),
  showCategorySummaryBanner: z.boolean().default(true),
  categorySummaryLabel: z.string().trim().max(48).default('All updates'),
  categorySummaryCount: z.string().trim().max(20).default('24 new'),
  showBottomChatTab: z.boolean().default(false),
  showUnreadBadgeNumber: z.string().trim().max(8).default(''),
  binCount: z.number().int().min(0).max(999).default(14),
  recentSearches: z.array(z.string().trim().min(1).max(80)).max(6).default(['order confirmation', 'flight itinerary']),
  customLabels: z.array(z.string().trim().min(1).max(32)).max(12).default(['Work', 'Receipts', 'Travel']),
  showKeyboardWhenTyping: z.boolean().default(true),
});
export type GmailConfig = z.infer<typeof GmailConfigSchema>;

export const GmailProjectSchema = z.object({
  id: z.string().min(1).max(120),
  schemaVersion: z.literal(1).default(1),
  projectType: z.literal('gmail').default('gmail'),
  title: z.string().trim().min(1).max(120),
  updatedAt: z.string(),
  revision: z.number().int().min(0).default(0),
  account: GmailAccountSchema,
  config: GmailConfigSchema,
  threads: z.array(GmailThreadSchema).max(60),
  timeline: z.array(GmailTimelineActionSchema).min(1).max(60),
  exportSettings: exportProjectSettingsSchema.optional(),
});
export type GmailProject = z.infer<typeof GmailProjectSchema>;

export const DEFAULT_GMAIL_EXPORT_PROJECT_SETTINGS: ExportProjectSettings = {
  ...DEFAULT_EXPORT_PROJECT_SETTINGS,
  ratio: '9:16',
  resolution: '1080p',
  videoBitrateMbps: 20,
  composition: {
    ...DEFAULT_EXPORT_PROJECT_SETTINGS.composition,
    frameMode: 'device',
    backgroundColor: '#13221d',
    backgroundStyle: 'gradient',
    backgroundGradientEnd: '#203647',
    scalePercent: 100,
    paddingPercent: 5,
  },
};

export type GmailScreenMode = 'inbox' | 'thread' | 'compose' | 'search';

export interface GmailComposeSnapshot {
  mode: 'new' | 'reply' | 'reply-all' | 'forward';
  from: string;
  to: string;
  cc: string;
  bcc: string;
  showCcBcc: boolean;
  subject: string;
  body: string;
  attachments: GmailAttachment[];
  activeField: 'to' | 'subject' | 'body' | 'none';
  showAttachMenu: boolean;
  showMoreMenu: boolean;
  sendingState: 'idle' | 'sending' | 'sent';
  quotedPreview?: string;
}

export interface GmailNotificationBanner {
  threadId: string;
  senderName: string;
  senderAvatarColor: string;
  subject: string;
  snippet: string;
  timeLabel: string;
  progress: number;
}

export interface GmailKeyboardKeyPress {
  keyId: string;
  popupLabel: string;
  shifted: boolean;
  seq: number;
}

export interface GmailPlaybackSnapshot {
  elapsedMs: number;
  totalDurationMs: number;
  activeActionIndex: number;
  activeAction: GmailTimelineAction;
  actionProgress: number;
  screen: GmailScreenMode;
  activeFolder: GmailFolder;
  activeCategory: GmailCategory;
  drawerOpen: boolean;
  activeThreadId: string | null;
  threadScrollPercent: number;
  expandedDetailsMessageId: string | null;
  threads: GmailThread[];
  unreadCount: number;
  selectedThreadIds: string[];
  compose: GmailComposeSnapshot | null;
  searchQuery: string;
  searchFilterSheet: 'none' | 'labels' | 'from' | 'to' | 'attachment';
  notificationBanner: GmailNotificationBanner | null;
  snackbarText: string | null;
  showKeyboard: boolean;
  activeKeyboardKey: GmailKeyboardKeyPress | null;
}

export type GmailPresetId = 'order-receipt' | 'job-offer' | 'security-alert' | 'newsletter-digest';

export interface GmailPresetInfo {
  id: GmailPresetId;
  name: string;
  description: string;
}

export const GMAIL_PRESETS: GmailPresetInfo[] = [
  {
    id: 'order-receipt',
    name: 'Incoming Order & Reply',
    description: 'Realistic inbox, live incoming order notification, rich summary card, and animated reply.',
  },
  {
    id: 'job-offer',
    name: 'Job Offer & PDF Attachment',
    description: 'Multi-message recruiting thread with PDF offer packet, starring, and excited Reply All.',
  },
  {
    id: 'security-alert',
    name: 'Security Alert & Search',
    description: 'Urgent verification alert arrival, expandable security headers, archiving, and inbox search.',
  },
  {
    id: 'newsletter-digest',
    name: 'Newsletter & Navigation',
    description: 'Drawer navigation, Promotions/Primary tabs, rich formatted newsletter, and bulk triage.',
  },
];

export function createGmailId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeOrderReceiptPreset(id: string, now: Date): GmailProject {
  const iso = now.toISOString();
  return {
    id,
    schemaVersion: 1,
    projectType: 'gmail',
    title: 'Gmail Simulation — Order & Reply',
    updatedAt: iso,
    revision: 0,
    account: {
      displayName: 'Maya Lin',
      email: 'maya.lin@gmail.com',
      avatarColor: '#6b3fa0',
      avatarLetter: 'M',
    },
    config: {
      device: 'pixel-9-pro',
      statusTime: '09:41',
      batteryPercent: 88,
      showAndroidNavBar: true,
      searchBarStyle: 'search-in-emails',
      showCategorySummaryBanner: true,
      categorySummaryLabel: 'All updates',
      categorySummaryCount: '18 new',
      showBottomChatTab: false,
      showUnreadBadgeNumber: '',
      binCount: 12,
      recentSearches: ['order confirmation', 'studio invoice', 'flight'],
      customLabels: ['Work', 'Receipts', 'Travel'],
      showKeyboardWhenTyping: true,
    },
    threads: [
      {
        id: 'thr_arrival_order',
        subject: 'Your Studio Pro Order #48219 is confirmed',
        category: 'primary',
        folder: 'inbox',
        labels: ['Receipts'],
        unread: true,
        starred: false,
        important: true,
        hasDraft: false,
        startsHiddenUntilArrival: true,
        quickActionChip: 'View order',
        quickActionNote: 'Order placed',
        summaryCard: {
          kind: 'order',
          title: 'Order from Lumina Audio',
          subtitle: 'Studio Monitor Headphones (Midnight)',
          statusBadge: 'Order placed',
          metaLabel: 'Order number',
          metaValue: 'LA-48219-8840',
          ctaLabel: 'View order',
        },
        messages: [
          {
            id: 'msg_order_1',
            senderName: 'Lumina Audio',
            senderEmail: 'orders@luminaaudio.example',
            senderAvatarColor: '#1a73e8',
            senderAvatarText: 'L',
            to: ['maya.lin@gmail.com'],
            cc: [],
            bcc: [],
            timestampLabel: '09:41',
            fullDateLabel: 'Dec 9, 2026, 9:41 AM',
            body: 'Hi Maya,\n\nThanks for your order! Your **Studio Monitor Headphones** are packed and scheduled for express courier dispatch today.\n\n- **Estimated arrival:** Tomorrow by 5:00 PM\n- **Total paid:** $249.00\n\nReply directly to this email if you need to update your delivery instructions.',
            attachments: [
              {
                id: 'att_receipt_pdf',
                name: 'Receipt-LA-48219.pdf',
                sizeLabel: '184 KB',
                mimeType: 'application/pdf',
                kind: 'pdf',
              },
            ],
            isFromMe: false,
            showUnsubscribe: false,
            verifiedDomain: 'luminaaudio.example',
          },
        ],
      },
      {
        id: 'thr_design_review',
        subject: 'Q1 Launch Assets — Final Sign-off',
        category: 'primary',
        folder: 'inbox',
        labels: ['Work'],
        unread: true,
        starred: true,
        important: true,
        hasDraft: false,
        startsHiddenUntilArrival: false,
        messages: [
          {
            id: 'msg_design_1',
            senderName: 'Daniel Okafor',
            senderEmail: 'daniel.okafor@northstar.example',
            senderAvatarColor: '#0f9d58',
            senderAvatarText: 'D',
            to: ['maya.lin@gmail.com', 'sarah.chen@northstar.example'],
            cc: [],
            bcc: [],
            timestampLabel: '09:15',
            fullDateLabel: 'Dec 9, 2026, 9:15 AM',
            body: 'Morning team,\n\nI uploaded the final hero exports and typography notes. Everything is ready for tomorrow morning.\n\nLet me know if you spot any last tweaks before we lock the deck.',
            attachments: [
              {
                id: 'att_deck',
                name: 'Q1-Launch-Deck.pdf',
                sizeLabel: '3.4 MB',
                mimeType: 'application/pdf',
                kind: 'pdf',
              },
            ],
            isFromMe: false,
            showUnsubscribe: false,
            verifiedDomain: 'northstar.example',
          },
          {
            id: 'msg_design_2',
            senderName: 'Maya Lin',
            senderEmail: 'maya.lin@gmail.com',
            senderAvatarColor: '#6b3fa0',
            senderAvatarText: 'M',
            to: ['daniel.okafor@northstar.example'],
            cc: ['sarah.chen@northstar.example'],
            bcc: [],
            timestampLabel: '09:24',
            fullDateLabel: 'Dec 9, 2026, 9:24 AM',
            body: 'Looks super crisp, Daniel! Reviewing slide 8 now and will confirm in 10 minutes.',
            attachments: [],
            isFromMe: true,
            showUnsubscribe: false,
          },
        ],
      },
      {
        id: 'thr_cloud_storage',
        subject: 'Monthly workspace summary is ready',
        category: 'updates',
        folder: 'inbox',
        labels: [],
        unread: false,
        starred: false,
        important: false,
        hasDraft: false,
        startsHiddenUntilArrival: false,
        messages: [
          {
            id: 'msg_cloud_1',
            senderName: 'Workspace Billing',
            senderEmail: 'billing@workspace.example',
            senderAvatarColor: '#e37400',
            senderAvatarText: 'W',
            to: ['maya.lin@gmail.com'],
            cc: [],
            bcc: [],
            timestampLabel: 'Yesterday',
            fullDateLabel: 'Dec 8, 2026, 4:12 PM',
            body: 'Your monthly activity summary for December is now available in your workspace dashboard.',
            attachments: [],
            isFromMe: false,
            showUnsubscribe: true,
            verifiedDomain: 'workspace.example',
          },
        ],
      },
      {
        id: 'thr_flight_checkin',
        subject: 'Check-in open: Flight BA 284 to London',
        category: 'primary',
        folder: 'inbox',
        labels: ['Travel'],
        unread: false,
        starred: false,
        important: true,
        hasDraft: false,
        startsHiddenUntilArrival: false,
        summaryCard: {
          kind: 'flight',
          title: 'London Heathrow (LHR)',
          subtitle: 'Departs 18:35 · Seat 14A',
          statusBadge: 'On time',
          metaLabel: 'Booking ref',
          metaValue: 'X7K9QP',
          ctaLabel: 'Boarding pass',
        },
        messages: [
          {
            id: 'msg_flight_1',
            senderName: 'British Airways',
            senderEmail: 'checkin@ba-sim.example',
            senderAvatarColor: '#1f4e8c',
            senderAvatarText: 'B',
            to: ['maya.lin@gmail.com'],
            cc: [],
            bcc: [],
            timestampLabel: '8 Dec',
            fullDateLabel: 'Dec 8, 2026, 11:05 AM',
            body: 'Online check-in is now open for your upcoming flight. Download your mobile boarding pass before heading to Terminal 5.',
            attachments: [],
            isFromMe: false,
            showUnsubscribe: true,
            verifiedDomain: 'ba-sim.example',
          },
        ],
      },
      {
        id: 'thr_promo_coffee',
        subject: 'Early access: Winter Single-Origin Roast',
        category: 'promotions',
        folder: 'inbox',
        labels: [],
        unread: true,
        starred: false,
        important: false,
        hasDraft: false,
        startsHiddenUntilArrival: false,
        messages: [
          {
            id: 'msg_promo_1',
            senderName: 'Roastery Club',
            senderEmail: 'hello@roasteryclub.example',
            senderAvatarColor: '#b3261e',
            senderAvatarText: 'R',
            to: ['maya.lin@gmail.com'],
            cc: [],
            bcc: [],
            timestampLabel: '7 Dec',
            fullDateLabel: 'Dec 7, 2026, 8:00 AM',
            body: 'Members get 20% off our Ethiopian Yirgacheffe micro-lot through Sunday.',
            attachments: [],
            isFromMe: false,
            showUnsubscribe: true,
          },
        ],
      },
      {
        id: 'thr_sent_sample',
        subject: 'Updated schedule for Friday workshop',
        category: 'primary',
        folder: 'sent',
        labels: ['Work'],
        unread: false,
        starred: false,
        important: false,
        hasDraft: false,
        startsHiddenUntilArrival: false,
        messages: [
          {
            id: 'msg_sent_1',
            senderName: 'Maya Lin',
            senderEmail: 'maya.lin@gmail.com',
            senderAvatarColor: '#6b3fa0',
            senderAvatarText: 'M',
            to: ['team@northstar.example'],
            cc: [],
            bcc: [],
            timestampLabel: '6 Dec',
            fullDateLabel: 'Dec 6, 2026, 2:30 PM',
            body: 'Hi everyone, attaching the updated timing blocks for Friday afternoon. See you at 2 PM!',
            attachments: [],
            isFromMe: true,
            showUnsubscribe: false,
          },
        ],
      },
    ],
    timeline: [
      {
        id: 'act_1',
        type: 'show-inbox',
        label: 'Show Primary inbox',
        durationMs: 1800,
        category: 'primary',
        folder: 'inbox',
      },
      {
        id: 'act_2',
        type: 'receive-email',
        label: 'Incoming order notification',
        durationMs: 2600,
        threadId: 'thr_arrival_order',
      },
      {
        id: 'act_3',
        type: 'open-thread',
        label: 'Open order confirmation',
        durationMs: 2600,
        threadId: 'thr_arrival_order',
      },
      {
        id: 'act_4',
        type: 'expand-details',
        label: 'Inspect sender & security details',
        durationMs: 2000,
        threadId: 'thr_arrival_order',
      },
      {
        id: 'act_5',
        type: 'reply-thread',
        label: 'Type delivery note reply',
        durationMs: 3600,
        threadId: 'thr_arrival_order',
        bodyText: 'Hi! Please leave the package with the front concierge desk if I am in a meeting. Thanks so much!',
        showKeyboard: true,
      },
      {
        id: 'act_6',
        type: 'send-email',
        label: 'Send reply with confirmation',
        durationMs: 2200,
        threadId: 'thr_arrival_order',
      },
    ],
    exportSettings: DEFAULT_GMAIL_EXPORT_PROJECT_SETTINGS,
  };
}

function makeJobOfferPreset(id: string, now: Date): GmailProject {
  const base = makeOrderReceiptPreset(id, now);
  return {
    ...base,
    title: 'Gmail Simulation — Job Offer & Reply',
    threads: [
      {
        id: 'thr_job_offer',
        subject: 'Offer of Employment — Senior Product Designer',
        category: 'primary',
        folder: 'inbox',
        labels: ['Work'],
        unread: true,
        starred: false,
        important: true,
        hasDraft: false,
        startsHiddenUntilArrival: true,
        summaryCard: {
          kind: 'invite',
          title: 'Formal Offer Packet',
          subtitle: 'Start Date: Feb 2, 2027 · Hybrid',
          statusBadge: 'Action needed',
          metaLabel: 'Offer ID',
          metaValue: 'OFFER-2027-412',
          ctaLabel: 'Review offer',
        },
        messages: [
          {
            id: 'msg_job_1',
            senderName: 'Clara Mensah',
            senderEmail: 'clara.mensah@aurora-labs.example',
            senderAvatarColor: '#00897b',
            senderAvatarText: 'C',
            to: ['maya.lin@gmail.com'],
            cc: ['hiring@aurora-labs.example'],
            bcc: [],
            timestampLabel: '10:02',
            fullDateLabel: 'Dec 9, 2026, 10:02 AM',
            body: 'Hi Maya,\n\nEveryone on the panel loved meeting you! We are thrilled to formally extend an offer to join **Aurora Labs** as **Senior Product Designer**.\n\nPlease find the full compensation breakdown and benefits guide attached.\n\n- **Base salary:** $168,000 / year\n- **Sign-on bonus:** $15,000\n\nLet us know if you have any questions before signing.',
            attachments: [
              {
                id: 'att_offer_pdf',
                name: 'AuroraLabs-Offer-MayaLin.pdf',
                sizeLabel: '412 KB',
                mimeType: 'application/pdf',
                kind: 'pdf',
              },
              {
                id: 'att_benefits',
                name: '2027-Benefits-Guide.pdf',
                sizeLabel: '1.2 MB',
                mimeType: 'application/pdf',
                kind: 'pdf',
              },
            ],
            isFromMe: false,
            showUnsubscribe: false,
            verifiedDomain: 'aurora-labs.example',
          },
        ],
      },
      ...base.threads.slice(1),
    ],
    timeline: [
      { id: 'act_j1', type: 'show-inbox', label: 'Show inbox', durationMs: 1600, category: 'primary', folder: 'inbox' },
      { id: 'act_j2', type: 'receive-email', label: 'Job offer arrives', durationMs: 2600, threadId: 'thr_job_offer' },
      { id: 'act_j3', type: 'open-thread', label: 'Open offer email', durationMs: 2600, threadId: 'thr_job_offer' },
      { id: 'act_j4', type: 'toggle-star', label: 'Star offer thread', durationMs: 1400, threadId: 'thr_job_offer' },
      {
        id: 'act_j5',
        type: 'reply-all',
        label: 'Reply all accepting call',
        durationMs: 3600,
        threadId: 'thr_job_offer',
        bodyText: 'Thank you so much, Clara! I am thrilled to accept and will return the signed packet this afternoon.',
        showKeyboard: true,
      },
      { id: 'act_j6', type: 'send-email', label: 'Send acceptance', durationMs: 2000, threadId: 'thr_job_offer' },
    ],
  };
}

function makeSecurityAlertPreset(id: string, now: Date): GmailProject {
  const base = makeOrderReceiptPreset(id, now);
  return {
    ...base,
    title: 'Gmail Simulation — Security Alert',
    config: {
      ...base.config,
      searchBarStyle: 'ask-gmail',
      recentSearches: ['verification code', 'security alert'],
    },
    threads: [
      {
        id: 'thr_security_code',
        subject: 'Security alert: New sign-in on Pixel 9 Pro',
        category: 'primary',
        folder: 'inbox',
        labels: [],
        unread: true,
        starred: false,
        important: true,
        hasDraft: false,
        startsHiddenUntilArrival: true,
        summaryCard: {
          kind: 'verification',
          title: 'One-Time Verification Code',
          subtitle: 'Expires in 10 minutes',
          statusBadge: 'Security',
          metaLabel: 'Location',
          metaValue: 'London, United Kingdom',
          ctaLabel: 'Verify activity',
          code: '849 216',
        },
        messages: [
          {
            id: 'msg_sec_1',
            senderName: 'Account Security',
            senderEmail: 'no-reply@accounts-sim.example',
            senderAvatarColor: '#d93025',
            senderAvatarText: 'S',
            to: ['maya.lin@gmail.com'],
            cc: [],
            bcc: [],
            timestampLabel: '09:41',
            fullDateLabel: 'Dec 9, 2026, 9:41 AM',
            body: 'We noticed a new sign-in to your workspace account.\n\nIf this was you, enter the verification code **849 216** in the prompt. You do not need to take any further action.\n\nIf you do not recognize this sign-in, review your active devices immediately.',
            attachments: [],
            isFromMe: false,
            showUnsubscribe: false,
            verifiedDomain: 'accounts-sim.example',
          },
        ],
      },
      ...base.threads.slice(1),
    ],
    timeline: [
      { id: 'act_s1', type: 'show-inbox', label: 'Primary inbox', durationMs: 1600, category: 'primary', folder: 'inbox' },
      { id: 'act_s2', type: 'receive-email', label: 'Security alert arrives', durationMs: 2600, threadId: 'thr_security_code' },
      { id: 'act_s3', type: 'open-thread', label: 'Open security alert', durationMs: 2600, threadId: 'thr_security_code' },
      { id: 'act_s4', type: 'archive-thread', label: 'Archive alert', durationMs: 1800, threadId: 'thr_security_code' },
      { id: 'act_s5', type: 'open-search', label: 'Open Ask Gmail search', durationMs: 1600 },
      { id: 'act_s6', type: 'type-search', label: 'Search for flight', durationMs: 2600, searchQuery: 'flight', showKeyboard: true },
    ],
  };
}

function makeNewsletterPreset(id: string, now: Date): GmailProject {
  const base = makeOrderReceiptPreset(id, now);
  return {
    ...base,
    title: 'Gmail Simulation — Newsletter & Drawer',
    timeline: [
      { id: 'act_n1', type: 'show-inbox', label: 'Primary inbox', durationMs: 1600, category: 'primary', folder: 'inbox' },
      { id: 'act_n2', type: 'open-drawer', label: 'Open Gmail drawer', durationMs: 2200 },
      { id: 'act_n3', type: 'switch-category', label: 'Switch to Promotions', durationMs: 2200, category: 'promotions' },
      { id: 'act_n4', type: 'open-thread', label: 'Read Roastery promo', durationMs: 2400, threadId: 'thr_promo_coffee' },
      { id: 'act_n5', type: 'open-compose', label: 'Start new email', durationMs: 1400 },
      {
        id: 'act_n6',
        type: 'type-compose',
        label: 'Compose quick note',
        durationMs: 3200,
        toText: 'daniel.okafor@northstar.example',
        subjectText: 'Coffee before standup?',
        bodyText: 'Hey Daniel, grabbing fresh espresso on the way in — want an oat latte?',
        showKeyboard: true,
      },
      { id: 'act_n7', type: 'send-email', label: 'Send email', durationMs: 2000 },
    ],
  };
}

export function createGmailPresetProject(
  presetId: GmailPresetId = 'order-receipt',
  id = createGmailId('gmail'),
  now = new Date(),
): GmailProject {
  switch (presetId) {
    case 'job-offer':
      return makeJobOfferPreset(id, now);
    case 'security-alert':
      return makeSecurityAlertPreset(id, now);
    case 'newsletter-digest':
      return makeNewsletterPreset(id, now);
    case 'order-receipt':
    default:
      return makeOrderReceiptPreset(id, now);
  }
}

export function createDefaultGmailProject(id = createGmailId('gmail'), now = new Date()): GmailProject {
  return createGmailPresetProject('order-receipt', id, now);
}

export function getGmailTimelineTotalDurationMs(project: GmailProject): number {
  return project.timeline.reduce((sum, action) => sum + Math.max(600, action.durationMs), 0);
}

export function getGmailThreadSnippet(thread: GmailThread): string {
  if (thread.snippetOverride?.trim()) return thread.snippetOverride.trim();
  const latest = thread.messages[thread.messages.length - 1];
  if (!latest) return '';
  return extractEmailSnippet(latest.body, 110);
}

function cloneThreads(threads: GmailThread[]): GmailThread[] {
  return threads.map(thread => ({
    ...thread,
    labels: [...thread.labels],
    summaryCard: thread.summaryCard ? { ...thread.summaryCard } : undefined,
    messages: thread.messages.map(msg => ({
      ...msg,
      to: [...msg.to],
      cc: [...msg.cc],
      bcc: [...msg.bcc],
      attachments: msg.attachments.map(att => ({ ...att })),
    })),
  }));
}

function countUnreadInbox(threads: GmailThread[]): number {
  return threads.filter(
    thread => !thread.startsHiddenUntilArrival && thread.folder === 'inbox' && thread.unread,
  ).length;
}

function sliceTypedText(fullText: string, progress: number): string {
  if (!fullText) return '';
  const clamped = Math.max(0, Math.min(1, progress));
  const count = Math.min(fullText.length, Math.max(0, Math.floor(fullText.length * clamped)));
  return fullText.slice(0, count);
}

function mapCharToKeyboardKey(ch: string, seq: number): GmailKeyboardKeyPress {
  if (ch >= 'a' && ch <= 'z') {
    return { keyId: ch, popupLabel: ch, shifted: false, seq };
  }
  if (ch >= 'A' && ch <= 'Z') {
    return { keyId: ch.toLowerCase(), popupLabel: ch, shifted: true, seq };
  }
  if (ch === ' ') {
    return { keyId: 'space', popupLabel: '', shifted: false, seq };
  }
  if (ch === '\n' || ch === '\r') {
    return { keyId: 'enter', popupLabel: '', shifted: false, seq };
  }
  if (ch === ',' || ch === '.') {
    return { keyId: ch, popupLabel: ch, shifted: false, seq };
  }
  return { keyId: 'symbols', popupLabel: ch, shifted: false, seq };
}

function computeActiveKeyboardKey(
  fullText: string,
  typedCount: number,
  progress: number,
  showKeyboard: boolean,
  roundingMode: 'floor' | 'round' = 'floor',
): GmailKeyboardKeyPress | null {
  if (!showKeyboard || !fullText || typedCount <= 0) return null;
  const clamped = Math.max(0, Math.min(1, progress));
  // Release the final key cleanly right as typing finishes.
  if (clamped >= 0.985) return null;

  const exactPos = fullText.length * clamped;
  const slotStart = roundingMode === 'round' ? Math.max(0, typedCount - 0.5) : typedCount;
  const phase = exactPos - slotStart;
  // Hold the key tap depressed for ~72% of each character's dwell window, then
  // briefly release so consecutive taps (including double letters) read clearly.
  if (phase < -0.05 || phase > 0.72) return null;

  const charIndex = Math.min(fullText.length - 1, Math.max(0, typedCount - 1));
  return mapCharToKeyboardKey(fullText[charIndex], charIndex + 1);
}

/**
 * Pure deterministic playback evaluator.
 * Given a GmailProject and elapsedMs, returns the exact UI state for real-time
 * preview, timeline scrubbing, and offline deterministic MP4 frame capture.
 */
export function evaluateGmailTimelineAtTime(
  project: GmailProject,
  rawElapsedMs: number,
): GmailPlaybackSnapshot {
  const timeline = project.timeline.length > 0
    ? project.timeline
    : [{ id: 'fallback', type: 'show-inbox' as const, label: 'Show inbox', durationMs: 2000 }];

  const totalDurationMs = timeline.reduce((sum, act) => sum + Math.max(600, act.durationMs), 0);
  const elapsedMs = Math.max(0, Math.min(totalDurationMs, rawElapsedMs));

  let activeActionIndex = timeline.length - 1;
  let actionStartMs = 0;
  let cursor = 0;
  for (let i = 0; i < timeline.length; i += 1) {
    const dur = Math.max(600, timeline[i].durationMs);
    if (elapsedMs < cursor + dur || i === timeline.length - 1) {
      activeActionIndex = i;
      actionStartMs = cursor;
      break;
    }
    cursor += dur;
  }

  const activeAction = timeline[activeActionIndex];
  const activeDuration = Math.max(600, activeAction.durationMs);
  const actionProgress = Math.max(0, Math.min(1, (elapsedMs - actionStartMs) / activeDuration));

  // Mutable working state replayed deterministically from action 0..activeActionIndex
  const threads = cloneThreads(project.threads);
  let screen: GmailScreenMode = 'inbox';
  let activeFolder: GmailFolder = 'inbox';
  let activeCategory: GmailCategory = 'primary';
  let drawerOpen = false;
  let activeThreadId: string | null = null;
  let threadScrollPercent = 0;
  let expandedDetailsMessageId: string | null = null;
  let selectedThreadIds: string[] = [];
  let compose: GmailComposeSnapshot | null = null;
  let searchQuery = '';
  let searchFilterSheet: 'none' | 'labels' | 'from' | 'to' | 'attachment' = 'none';
  let notificationBanner: GmailNotificationBanner | null = null;
  let snackbarText: string | null = null;
  let showKeyboard = false;
  let activeKeyboardKey: GmailKeyboardKeyPress | null = null;

  const findThread = (threadId?: string) => {
    if (threadId) {
      const exact = threads.find(t => t.id === threadId);
      if (exact) return exact;
    }
    return threads.find(t => !t.startsHiddenUntilArrival) ?? threads[0];
  };

  for (let i = 0; i <= activeActionIndex; i += 1) {
    const act = timeline[i];
    const isCurrent = i === activeActionIndex;
    const progress = isCurrent ? actionProgress : 1;

    // Clear transient overlays at start of each step
    notificationBanner = null;
    snackbarText = null;
    showKeyboard = false;
    activeKeyboardKey = null;
    searchFilterSheet = 'none';

    switch (act.type) {
      case 'show-inbox': {
        screen = 'inbox';
        drawerOpen = false;
        compose = null;
        selectedThreadIds = [];
        activeThreadId = null;
        if (act.folder) activeFolder = act.folder;
        if (act.category) activeCategory = act.category;
        break;
      }
      case 'switch-category': {
        screen = 'inbox';
        drawerOpen = false;
        compose = null;
        activeFolder = 'inbox';
        activeCategory = act.category ?? 'promotions';
        break;
      }
      case 'open-drawer': {
        screen = 'inbox';
        compose = null;
        drawerOpen = isCurrent ? progress >= 0.08 : false;
        break;
      }
      case 'switch-folder': {
        screen = 'inbox';
        drawerOpen = false;
        compose = null;
        activeFolder = act.folder ?? 'sent';
        break;
      }
      case 'receive-email': {
        const target = findThread(act.threadId);
        if (target) {
          if (progress >= 0.2 || !isCurrent) {
            target.startsHiddenUntilArrival = false;
            target.unread = true;
            target.folder = 'inbox';
          }
          if (isCurrent && progress >= 0.12 && progress <= 0.92) {
            const firstMsg = target.messages[target.messages.length - 1];
            notificationBanner = {
              threadId: target.id,
              senderName: firstMsg?.senderName ?? 'Gmail',
              senderAvatarColor: firstMsg?.senderAvatarColor ?? '#1a73e8',
              subject: target.subject,
              snippet: getGmailThreadSnippet(target),
              timeLabel: 'now',
              progress,
            };
          }
        }
        break;
      }
      case 'open-thread': {
        const target = findThread(act.threadId);
        if (target) {
          target.startsHiddenUntilArrival = false;
          target.unread = false;
          activeThreadId = target.id;
          screen = 'thread';
          drawerOpen = false;
          compose = null;
          threadScrollPercent = 0;
          expandedDetailsMessageId = null;
        }
        break;
      }
      case 'scroll-thread': {
        const target = findThread(act.threadId ?? activeThreadId ?? undefined);
        if (target) {
          activeThreadId = target.id;
          screen = 'thread';
          const targetScroll = act.scrollPercent ?? 70;
          threadScrollPercent = isCurrent ? Math.round(targetScroll * progress) : targetScroll;
        }
        break;
      }
      case 'expand-details': {
        const target = findThread(act.threadId ?? activeThreadId ?? undefined);
        if (target) {
          activeThreadId = target.id;
          screen = 'thread';
          const latestMsg = target.messages[target.messages.length - 1];
          expandedDetailsMessageId = (!isCurrent || progress >= 0.18) ? (latestMsg?.id ?? null) : null;
        }
        break;
      }
      case 'toggle-star': {
        const target = findThread(act.threadId ?? activeThreadId ?? undefined);
        if (target && (!isCurrent || progress >= 0.28)) {
          target.starred = !target.starred;
        }
        break;
      }
      case 'archive-thread': {
        const target = findThread(act.threadId ?? activeThreadId ?? undefined);
        if (target && (!isCurrent || progress >= 0.35)) {
          target.folder = 'all-mail';
          if (activeThreadId === target.id) {
            screen = 'inbox';
            activeThreadId = null;
          }
          if (isCurrent) snackbarText = '1 archived';
        }
        break;
      }
      case 'delete-thread': {
        const target = findThread(act.threadId ?? activeThreadId ?? undefined);
        if (target && (!isCurrent || progress >= 0.35)) {
          target.folder = 'bin';
          if (activeThreadId === target.id) {
            screen = 'inbox';
            activeThreadId = null;
          }
          if (isCurrent) snackbarText = '1 deleted';
        }
        break;
      }
      case 'mark-unread': {
        const target = findThread(act.threadId ?? activeThreadId ?? undefined);
        if (target && (!isCurrent || progress >= 0.3)) {
          target.unread = true;
          if (activeThreadId === target.id) {
            screen = 'inbox';
            activeThreadId = null;
          }
          if (isCurrent) snackbarText = '1 marked as unread';
        }
        break;
      }
      case 'apply-label': {
        const target = findThread(act.threadId ?? activeThreadId ?? undefined);
        const labelName = act.labelName?.trim() || 'Work';
        if (target && (!isCurrent || progress >= 0.3)) {
          if (!target.labels.includes(labelName)) {
            target.labels.push(labelName);
          }
          if (isCurrent) snackbarText = `Labeled "${labelName}"`;
        }
        break;
      }
      case 'open-compose': {
        screen = 'compose';
        drawerOpen = false;
        compose = {
          mode: 'new',
          from: project.account.email,
          to: act.toText ?? '',
          cc: act.ccText ?? '',
          bcc: act.bccText ?? '',
          showCcBcc: Boolean(act.ccText || act.bccText),
          subject: act.subjectText ?? '',
          body: act.bodyText ?? '',
          attachments: [],
          activeField: 'to',
          showAttachMenu: Boolean(act.showAttachMenu && isCurrent),
          showMoreMenu: false,
          sendingState: 'idle',
        };
        break;
      }
      case 'type-compose': {
        screen = 'compose';
        drawerOpen = false;
        const fullTo = act.toText ?? compose?.to ?? 'alex@studio.example';
        const fullSubject = act.subjectText ?? compose?.subject ?? 'Quick update';
        const fullBody = act.bodyText ?? compose?.body ?? 'Hi there, following up on our conversation!';
        const totalChars = fullTo.length + fullSubject.length + fullBody.length;
        const typedChars = Math.round(totalChars * progress);
        const toChars = Math.min(fullTo.length, typedChars);
        const subjChars = Math.min(fullSubject.length, Math.max(0, typedChars - fullTo.length));
        const bodyChars = Math.min(fullBody.length, Math.max(0, typedChars - fullTo.length - fullSubject.length));

        compose = {
          mode: compose?.mode ?? 'new',
          from: project.account.email,
          to: fullTo.slice(0, toChars),
          cc: act.ccText ?? compose?.cc ?? '',
          bcc: act.bccText ?? compose?.bcc ?? '',
          showCcBcc: Boolean(act.ccText || act.bccText || compose?.showCcBcc),
          subject: fullSubject.slice(0, subjChars),
          body: fullBody.slice(0, bodyChars),
          attachments: compose?.attachments ?? [],
          activeField: toChars < fullTo.length ? 'to' : subjChars < fullSubject.length ? 'subject' : 'body',
          showAttachMenu: false,
          showMoreMenu: false,
          sendingState: 'idle',
          quotedPreview: compose?.quotedPreview,
        };
        if (isCurrent && (act.showKeyboard ?? project.config.showKeyboardWhenTyping)) {
          showKeyboard = true;
          activeKeyboardKey = computeActiveKeyboardKey(
            fullTo + fullSubject + fullBody,
            typedChars,
            progress,
            true,
            'round',
          );
        }
        break;
      }
      case 'add-attachment': {
        screen = 'compose';
        const existing = compose ?? {
          mode: 'new' as const,
          from: project.account.email,
          to: act.toText ?? '',
          cc: '',
          bcc: '',
          showCcBcc: false,
          subject: act.subjectText ?? '',
          body: act.bodyText ?? '',
          attachments: [],
          activeField: 'body' as const,
          showAttachMenu: false,
          showMoreMenu: false,
          sendingState: 'idle' as const,
        };
        const fileName = act.attachmentName?.trim() || 'Proposal-Final.pdf';
        const fileSize = act.attachmentSize?.trim() || '640 KB';
        const showMenu = isCurrent && progress < 0.45;
        const attachedList = !isCurrent || progress >= 0.45
          ? [
              ...existing.attachments.filter(a => a.name !== fileName),
              {
                id: `att_${act.id}`,
                name: fileName,
                sizeLabel: fileSize,
                mimeType: 'application/pdf',
                kind: 'pdf' as const,
              },
            ]
          : existing.attachments;
        compose = {
          ...existing,
          showAttachMenu: showMenu,
          attachments: attachedList,
        };
        break;
      }
      case 'reply-thread':
      case 'reply-all':
      case 'forward-thread': {
        const target = findThread(act.threadId ?? activeThreadId ?? undefined);
        const latestMsg = target?.messages[target.messages.length - 1];
        const mode = act.type === 'reply-all' ? 'reply-all' : act.type === 'forward-thread' ? 'forward' : 'reply';
        const prefix = mode === 'forward' ? 'Fwd: ' : 'Re: ';
        const subject = target
          ? (target.subject.startsWith(prefix) ? target.subject : `${prefix}${target.subject}`)
          : (act.subjectText ?? 'Re: Update');
        const to = mode === 'forward'
          ? (act.toText ?? 'team@northstar.example')
          : (latestMsg?.senderEmail ?? 'sender@example.com');
        const cc = mode === 'reply-all'
          ? [...(latestMsg?.cc ?? []), ...(latestMsg?.to ?? []).filter(e => e !== project.account.email)].join(', ')
          : '';
        const fullBody = act.bodyText ?? 'Thanks for the update! Everything looks great.';
        const typedBody = sliceTypedText(fullBody, progress);
        if (target) activeThreadId = target.id;
        screen = 'compose';
        compose = {
          mode,
          from: project.account.email,
          to,
          cc,
          bcc: '',
          showCcBcc: Boolean(cc),
          subject,
          body: typedBody,
          attachments: compose?.attachments ?? [],
          activeField: 'body',
          showAttachMenu: false,
          showMoreMenu: false,
          sendingState: 'idle',
          quotedPreview: latestMsg
            ? `On ${latestMsg.fullDateLabel || latestMsg.timestampLabel}, ${latestMsg.senderName} wrote:`
            : undefined,
        };
        if (isCurrent && (act.showKeyboard ?? project.config.showKeyboardWhenTyping)) {
          showKeyboard = true;
          activeKeyboardKey = computeActiveKeyboardKey(
            fullBody,
            typedBody.length,
            progress,
            true,
            'floor',
          );
        }
        break;
      }
      case 'send-email': {
        const activeCompose = compose;
        if (isCurrent && progress < 0.35 && activeCompose) {
          screen = 'compose';
          compose = { ...activeCompose, sendingState: 'sending' };
          snackbarText = 'Sending...';
        } else {
          if (activeCompose) {
            const target = activeCompose.mode !== 'new'
              ? findThread(act.threadId ?? activeThreadId ?? undefined)
              : undefined;
            const sentMsg: GmailMessage = {
              id: `msg_sent_${act.id}`,
              senderName: project.account.displayName,
              senderEmail: project.account.email,
              senderAvatarColor: project.account.avatarColor,
              senderAvatarText: project.account.avatarLetter,
              senderAvatarSrc: project.account.avatarSrc,
              to: activeCompose.to ? activeCompose.to.split(',').map(s => s.trim()).filter(Boolean) : ['recipient@example.com'],
              cc: activeCompose.cc ? activeCompose.cc.split(',').map(s => s.trim()).filter(Boolean) : [],
              bcc: activeCompose.bcc ? activeCompose.bcc.split(',').map(s => s.trim()).filter(Boolean) : [],
              timestampLabel: 'Just now',
              fullDateLabel: `Today, ${project.config.statusTime}`,
              body: activeCompose.body || 'Sent from Gmail',
              attachments: activeCompose.attachments,
              isFromMe: true,
              showUnsubscribe: false,
            };
            if (target) {
              target.messages.push(sentMsg);
              screen = 'thread';
              activeThreadId = target.id;
              threadScrollPercent = 100;
            } else {
              threads.unshift({
                id: `thr_sent_${act.id}`,
                subject: activeCompose.subject || '(no subject)',
                category: 'primary',
                folder: 'sent',
                labels: [],
                unread: false,
                starred: false,
                important: false,
                hasDraft: false,
                startsHiddenUntilArrival: false,
                messages: [sentMsg],
              });
              screen = 'inbox';
              activeThreadId = null;
            }
          } else {
            screen = activeThreadId ? 'thread' : 'inbox';
          }
          compose = null;
          if (isCurrent) snackbarText = 'Message sent · Undo';
        }
        break;
      }
      case 'open-search': {
        screen = 'search';
        drawerOpen = false;
        compose = null;
        searchQuery = act.searchQuery ?? '';
        searchFilterSheet = isCurrent ? (act.searchFilter ?? 'none') : 'none';
        break;
      }
      case 'type-search': {
        screen = 'search';
        drawerOpen = false;
        compose = null;
        const targetQuery = act.searchQuery ?? 'order';
        searchQuery = sliceTypedText(targetQuery, progress);
        searchFilterSheet = 'none';
        if (isCurrent && (act.showKeyboard ?? project.config.showKeyboardWhenTyping)) {
          showKeyboard = true;
          activeKeyboardKey = computeActiveKeyboardKey(
            targetQuery,
            searchQuery.length,
            progress,
            true,
            'floor',
          );
        }
        break;
      }
      case 'select-bulk': {
        screen = 'inbox';
        drawerOpen = false;
        compose = null;
        const ids = (act.bulkThreadIds && act.bulkThreadIds.length > 0)
          ? act.bulkThreadIds
          : threads.filter(t => !t.startsHiddenUntilArrival && t.folder === 'inbox').slice(0, 2).map(t => t.id);
        const actionMode = act.bulkAction ?? 'select';
        if (actionMode === 'select' || (isCurrent && progress < 0.65)) {
          selectedThreadIds = ids;
        } else {
          for (const tid of ids) {
            const item = threads.find(t => t.id === tid);
            if (!item) continue;
            if (actionMode === 'archive') item.folder = 'all-mail';
            if (actionMode === 'delete') item.folder = 'bin';
            if (actionMode === 'mark-read') item.unread = false;
          }
          selectedThreadIds = [];
          if (isCurrent) {
            snackbarText = actionMode === 'archive'
              ? `${ids.length} archived`
              : actionMode === 'delete'
                ? `${ids.length} deleted`
                : `${ids.length} marked as read`;
          }
        }
        break;
      }
    }
  }

  return {
    elapsedMs,
    totalDurationMs,
    activeActionIndex,
    activeAction,
    actionProgress,
    screen,
    activeFolder,
    activeCategory,
    drawerOpen,
    activeThreadId,
    threadScrollPercent,
    expandedDetailsMessageId,
    threads,
    unreadCount: countUnreadInbox(threads),
    selectedThreadIds,
    compose,
    searchQuery,
    searchFilterSheet,
    notificationBanner,
    snackbarText,
    showKeyboard,
    activeKeyboardKey,
  };
}

export function parseGmailProjects(raw: string | null): GmailProject[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap(item => {
      const checked = GmailProjectSchema.safeParse(item);
      return checked.success ? [checked.data] : [];
    });
  } catch {
    return [];
  }
}

export function mergeGmailProjects(primary: GmailProject[], secondary: GmailProject[]): GmailProject[] {
  const map = new Map<string, GmailProject>();
  for (const item of [...secondary, ...primary]) {
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
      continue;
    }
    const existingTime = Date.parse(existing.updatedAt) || 0;
    const itemTime = Date.parse(item.updatedAt) || 0;
    if (itemTime >= existingTime) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function isUntouchedGmailStarter(project: GmailProject): boolean {
  const starter = createDefaultGmailProject(project.id, new Date(project.updatedAt));
  return (
    project.revision === 0
    && project.title === starter.title
    && project.account.email === starter.account.email
    && project.threads.length === starter.threads.length
    && project.timeline.length === starter.timeline.length
  );
}

export function getGmailDuplicateFingerprint(project: GmailProject): string {
  const timelineKey = project.timeline.map(a => `${a.type}:${a.durationMs}`).join('|');
  return `gmail::${project.title.trim()}::${project.account.email.trim()}::${project.threads.length}::${timelineKey}`;
}
