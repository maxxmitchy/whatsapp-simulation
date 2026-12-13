import {
  createDefaultCamera,
  createDefaultShadow,
  type MotionLayer,
  type MotionProject,
  type MotionScene,
} from './motionTypes';

const W = 1080;
const H = 1920;
const DURATION = 15_000;
const C = {
  ink: '#071827',
  ink2: '#0d2638',
  panel: '#12364a',
  panel2: '#17465a',
  white: '#f4fbff',
  muted: '#a9c1cf',
  mint: '#38e0b4',
  cyan: '#65c9ed',
  amber: '#ffc66d',
  line: 'rgba(157, 203, 222, 0.32)',
};

type TextOptions = {
  id: string;
  name: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  size: number;
  color?: string;
  weight?: number;
  align?: 'left' | 'center' | 'right';
  font?: string;
  start?: number;
  end?: number;
};

function textLayer(o: TextOptions): MotionLayer {
  const startMs = o.start ?? 350;
  const endMs = o.end ?? DURATION;
  return {
    id: o.id,
    name: o.name,
    kind: 'text',
    x: o.x,
    y: o.y,
    width: o.width,
    height: o.height,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: 5,
    color: o.color ?? C.white,
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 0,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs,
    endMs,
    tracks: [{
      id: `${o.id}-fade`,
      property: 'opacity',
      keyframes: [
        { id: `${o.id}-o0`, timeMs: startMs, value: 0, easing: 'ease-out' },
        { id: `${o.id}-o1`, timeMs: Math.min(startMs + 650, endMs), value: 1, easing: 'ease-out' },
      ],
    }],
    textConfig: {
      content: o.text,
      fontFamily: o.font ?? 'Plus Jakarta Sans, Arial, sans-serif',
      fontSize: o.size,
      fontWeight: o.weight ?? 700,
      align: o.align ?? 'center',
      letterSpacing: 0,
      lineHeight: 1.18,
      revealMode: 'none',
    },
  };
}

type ShapeOptions = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  type?: 'rect' | 'circle' | 'ellipse' | 'pill' | 'line' | 'arrow' | 'divider';
  start?: number;
  end?: number;
  z?: number;
};

function shapeLayer(o: ShapeOptions): MotionLayer {
  const startMs = o.start ?? 0;
  const endMs = o.end ?? DURATION;
  return {
    id: o.id,
    name: o.name,
    kind: 'shape',
    x: o.x,
    y: o.y,
    width: o.width,
    height: o.height,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: o.z ?? 2,
    color: o.stroke ?? C.line,
    backgroundColor: o.fill ?? 'transparent',
    borderColor: o.stroke ?? 'transparent',
    borderWidth: o.strokeWidth ?? 0,
    borderRadius: o.radius ?? 24,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs,
    endMs,
    tracks: [{
      id: `${o.id}-scale`,
      property: 'scaleY',
      keyframes: [
        { id: `${o.id}-s0`, timeMs: startMs, value: 0.92, easing: 'ease-out' },
        { id: `${o.id}-s1`, timeMs: Math.min(startMs + 520, endMs), value: 1, easing: 'ease-out' },
      ],
    }],
    shapeConfig: { shapeType: o.type ?? 'rect' },
  };
}

function scene(
  index: number,
  name: string,
  title: string,
  kicker: string,
  narration: string,
  layers: MotionLayer[],
  transition: MotionScene['transition'] = 'fade',
): MotionScene {
  return {
    id: `send-scene-${index}`,
    name: `${String(index).padStart(2, '0')} · ${name}`,
    durationMs: DURATION,
    background: {
      kind: index % 2 === 0 ? 'dark-atlas' : 'gradient',
      color: C.ink,
      secondaryColor: C.ink2,
      grain: 0.025,
    },
    transition: index === 1 ? 'none' : transition,
    transitionDurationMs: index === 1 ? 0 : 420,
    camera: {
      ...createDefaultCamera(),
      zoom: 1,
      tracks: [{
        id: `send-scene-${index}-camera`,
        property: 'camZoom',
        keyframes: [
          { id: `send-scene-${index}-cz0`, timeMs: 0, value: 1, easing: 'ease-in-out' },
          { id: `send-scene-${index}-cz1`, timeMs: DURATION, value: 1.035, easing: 'ease-in-out' },
        ],
      }],
    },
    layers: [
      textLayer({
        id: `send-s${index}-kicker`,
        name: 'Section label',
        text: kicker.toUpperCase(),
        x: W / 2,
        y: 190,
        width: 860,
        height: 44,
        size: 22,
        color: C.mint,
        weight: 700,
        font: 'IBM Plex Mono, monospace',
      }),
      textLayer({
        id: `send-s${index}-title`,
        name: 'Scene headline',
        text: title,
        x: W / 2,
        y: 330,
        width: 900,
        height: 180,
        size: 58,
        color: C.white,
        weight: 800,
      }),
      ...layers,
      textLayer({
        id: `send-s${index}-footer`,
        name: 'Scene index',
        text: `${String(index).padStart(2, '0')} / 08`,
        x: W / 2,
        y: 1770,
        width: 180,
        height: 34,
        size: 18,
        color: C.muted,
        weight: 600,
        font: 'IBM Plex Mono, monospace',
      }),
    ],
    notes: `VOICEOVER · ${(index - 1) * 15}s–${index * 15}s\n\n${narration}\n\nVISUAL STATUS: illustrative network diagram; not a representation of any specific messaging provider's proprietary infrastructure.\n\nQA: confirm text fit, safe-area clearance, layer bounds, and transition continuity at 1080×1920.`,
  };
}

function label(id: string, name: string, value: string, x: number, y: number, width: number, color = C.white, size = 28): MotionLayer {
  return textLayer({ id, name, text: value, x, y, width, height: 62, size, color, weight: 700 });
}

export function createPressSendExplainerTemplate(id: string = crypto.randomUUID()): MotionProject {
  const now = new Date().toISOString();
  const scenes: MotionScene[] = [
    scene(1, 'The tiny gesture', 'WHAT HAPPENS\nWHEN YOU PRESS SEND?', 'A message begins here',
      'You type a message. You press send. A moment later, someone on the other side of the world may be reading it. It feels instant. But between your tap and their screen, a remarkable chain of technology is at work.',
      [
        shapeLayer({ id: 'send-s1-phone', name: 'Sender phone body', x: 540, y: 990, width: 420, height: 680, fill: '#102f42', stroke: '#5c8296', strokeWidth: 5, radius: 54 }),
        shapeLayer({ id: 'send-s1-screen', name: 'Sender phone screen', x: 540, y: 990, width: 370, height: 600, fill: '#f3f8fb', radius: 34, z: 3 }),
        shapeLayer({ id: 'send-s1-bubble', name: 'Outgoing message bubble', x: 570, y: 1000, width: 260, height: 116, fill: '#b8f2d9', radius: 28, z: 4 }),
        label('send-s1-message', 'Message copy', 'Hey, are you there?', 570, 1000, 240, '#123247', 26),
        shapeLayer({ id: 'send-s1-send', name: 'Send action button', x: 690, y: 1300, width: 90, height: 90, fill: C.mint, radius: 45, z: 4, type: 'circle' }),
        label('send-s1-send-icon', 'Send action label', 'SEND', 690, 1300, 110, C.ink, 22),
      ], 'none'),
    scene(2, 'Protected on device', 'THE MESSAGE IS\nPROTECTED FIRST', 'On the sender device',
      'First, the messaging app prepares the content for transmission. In an end-to-end encrypted conversation, the message is protected on the sender's device so that only the intended recipient's device can decrypt it.',
      [
        shapeLayer({ id: 'send-s2-device', name: 'Sender device frame', x: 540, y: 1040, width: 420, height: 600, fill: C.panel, stroke: C.cyan, strokeWidth: 3, radius: 42 }),
        shapeLayer({ id: 'send-s2-capsule', name: 'Protected message capsule', x: 540, y: 990, width: 340, height: 160, fill: '#164f60', stroke: C.mint, strokeWidth: 3, radius: 30, z: 4 }),
        label('send-s2-lock', 'Protection label', 'LOCKED CONTENT', 540, 970, 350, C.mint, 25),
        shapeLayer({ id: 'send-s2-shield', name: 'Shield illustration panel', x: 540, y: 1260, width: 190, height: 190, fill: '#0c2637', stroke: C.cyan, strokeWidth: 3, radius: 95, z: 4, type: 'circle' }),
        label('send-s2-shield-label', 'Shield label', 'DEVICE', 540, 1260, 170, C.white, 24),
      ]),
    scene(3, 'Across the connection', 'THEN THE DATA\nENTERS THE NETWORK', 'The journey begins',
      'Then the data travels through your internet connection. It may pass through Wi-Fi equipment, mobile networks, and internet infrastructure before reaching the service responsible for helping deliver it.',
      [
        shapeLayer({ id: 'send-s3-phone', name: 'Sender endpoint', x: 180, y: 1050, width: 150, height: 250, fill: C.panel, stroke: C.cyan, strokeWidth: 3, radius: 26 }),
        shapeLayer({ id: 'send-s3-router', name: 'Wi-Fi router node', x: 450, y: 1050, width: 190, height: 190, fill: C.panel2, stroke: C.cyan, strokeWidth: 3, radius: 28 }),
        shapeLayer({ id: 'send-s3-network', name: 'Mobile network node', x: 760, y: 1050, width: 190, height: 190, fill: C.panel2, stroke: C.cyan, strokeWidth: 3, radius: 28 }),
        shapeLayer({ id: 'send-s3-path1', name: 'Connection path one', x: 315, y: 1050, width: 130, height: 8, fill: C.mint, radius: 4, type: 'rect', z: 4 }),
        shapeLayer({ id: 'send-s3-path2', name: 'Connection path two', x: 650, y: 1050, width: 100, height: 8, fill: C.mint, radius: 4, type: 'rect', z: 4 }),
        label('send-s3-device-label', 'Sender endpoint label', 'PHONE', 180, 1250, 180, C.white, 22),
        label('send-s3-wifi-label', 'Wi-Fi label', 'WI-FI', 450, 1250, 180, C.white, 22),
        label('send-s3-mobile-label', 'Mobile network label', 'MOBILE', 760, 1250, 200, C.white, 22),
      ]),
    scene(4, 'Packets and routing', 'THE NETWORK MOVES\nDATA TOWARD ITS DESTINATION', 'Routing, not reading',
      'The network does not need to understand the conversation to move the data. It needs to move packets toward the right destination. Different parts of the journey may take different routes.',
      [
        shapeLayer({ id: 'send-s4-node-a', name: 'Routing node A', x: 220, y: 1050, width: 150, height: 150, fill: C.panel, stroke: C.cyan, strokeWidth: 3, radius: 75, type: 'circle' }),
        shapeLayer({ id: 'send-s4-node-b', name: 'Routing node B', x: 540, y: 900, width: 150, height: 150, fill: C.panel, stroke: C.mint, strokeWidth: 3, radius: 75, type: 'circle' }),
        shapeLayer({ id: 'send-s4-node-c', name: 'Routing node C', x: 540, y: 1210, width: 150, height: 150, fill: C.panel, stroke: C.cyan, strokeWidth: 3, radius: 75, type: 'circle' }),
        shapeLayer({ id: 'send-s4-node-d', name: 'Destination service node', x: 860, y: 1050, width: 170, height: 170, fill: '#164f60', stroke: C.amber, strokeWidth: 3, radius: 85, type: 'circle' }),
        shapeLayer({ id: 'send-s4-route-1', name: 'Route upper segment', x: 385, y: 970, width: 160, height: 7, fill: C.cyan, radius: 4, z: 3 }),
        shapeLayer({ id: 'send-s4-route-2', name: 'Route lower segment', x: 385, y: 1130, width: 160, height: 7, fill: C.cyan, radius: 4, z: 3 }),
        shapeLayer({ id: 'send-s4-route-3', name: 'Route upper exit', x: 700, y: 970, width: 160, height: 7, fill: C.mint, radius: 4, z: 3 }),
        shapeLayer({ id: 'send-s4-route-4', name: 'Route lower exit', x: 700, y: 1130, width: 160, height: 7, fill: C.mint, radius: 4, z: 3 }),
        label('send-s4-packets', 'Packet label', 'DATA PACKETS', 540, 1450, 360, C.muted, 23),
      ]),
    scene(5, 'Service delivery', 'THE SERVICE HELPS\nDELIVER THE MESSAGE', 'A handoff, not a universal blueprint',
      'The network does not need to understand the conversation to move the data. It needs to move packets toward the right destination. Different parts of the journey may take different routes, and the receiving device may not always be online.',
      [
        shapeLayer({ id: 'send-s5-service', name: 'Delivery service container', x: 540, y: 1050, width: 650, height: 420, fill: C.panel, stroke: C.cyan, strokeWidth: 3, radius: 36 }),
        shapeLayer({ id: 'send-s5-capsule', name: 'Protected message capsule', x: 540, y: 1000, width: 290, height: 120, fill: '#164f60', stroke: C.mint, strokeWidth: 3, radius: 26, z: 4 }),
        label('send-s5-capsule-label', 'Protected capsule label', 'ENCRYPTED DATA', 540, 1000, 270, C.white, 23),
        shapeLayer({ id: 'send-s5-recipient', name: 'Recipient device outline', x: 540, y: 1430, width: 220, height: 250, fill: 'transparent', stroke: C.muted, strokeWidth: 4, radius: 30, z: 4 }),
        label('send-s5-offline', 'Offline status', 'RECIPIENT OFFLINE', 540, 1630, 420, C.amber, 23),
      ]),
    scene(6, 'Waiting for reconnection', 'IF THE RECIPIENT IS OFFLINE,\nDELIVERY MAY WAIT', 'Conditional holding',
      'If the recipient is offline, the service may hold the protected message temporarily for delivery, subject to the app's design and retention rules.',
      [
        shapeLayer({ id: 'send-s6-service', name: 'Service holding area', x: 540, y: 1030, width: 600, height: 360, fill: C.panel, stroke: C.cyan, strokeWidth: 3, radius: 34 }),
        shapeLayer({ id: 'send-s6-message', name: 'Held protected message', x: 540, y: 990, width: 270, height: 120, fill: '#164f60', stroke: C.mint, strokeWidth: 3, radius: 26, z: 4 }),
        label('send-s6-message-label', 'Message state', 'WAITING', 540, 990, 250, C.white, 26),
        shapeLayer({ id: 'send-s6-clock', name: 'Time passage indicator', x: 540, y: 1360, width: 120, height: 120, fill: 'transparent', stroke: C.amber, strokeWidth: 6, radius: 60, type: 'circle', z: 4 }),
        label('send-s6-conditional', 'Conditional note', 'TEMPORARY · APP-DEPENDENT', 540, 1540, 600, C.amber, 22),
      ]),
    scene(7, 'Recipient reconnects', 'THE DEVICE COMES BACK ONLINE', 'Delivery resumes',
      'When the recipient reconnects, the message can arrive and be decrypted on their device.',
      [
        shapeLayer({ id: 'send-s7-recipient', name: 'Recipient device frame', x: 540, y: 1090, width: 390, height: 590, fill: C.panel, stroke: C.mint, strokeWidth: 4, radius: 48 }),
        shapeLayer({ id: 'send-s7-screen', name: 'Recipient device screen', x: 540, y: 1080, width: 340, height: 500, fill: '#f3f8fb', radius: 30, z: 3 }),
        shapeLayer({ id: 'send-s7-message', name: 'Delivered message bubble', x: 560, y: 1040, width: 250, height: 110, fill: '#b8f2d9', radius: 26, z: 4 }),
        label('send-s7-message-copy', 'Delivered message copy', 'Hey, are you there?', 560, 1040, 240, '#123247', 23),
        shapeLayer({ id: 'send-s7-status', name: 'Online status indicator', x: 735, y: 1440, width: 30, height: 30, fill: C.mint, radius: 15, type: 'circle', z: 5 }),
        label('send-s7-decrypt', 'Decryption label', 'DECRYPTED ON RECIPIENT DEVICE', 540, 1510, 650, C.mint, 22),
      ]),
    scene(8, 'Delivery and read status', 'A SMALL INDICATOR\nTELLS YOU WHAT HAPPENED', 'Status depends on app support and settings',
      'A delivery indicator tells you something about the message's status. A read indicator, when enabled and supported, tells you something more.\n\nA tiny gesture sets a complex network in motion. The message feels instant because many systems work together to make it feel that way.',
      [
        shapeLayer({ id: 'send-s8-status-card', name: 'Message status card', x: 540, y: 1050, width: 650, height: 360, fill: C.panel, stroke: C.cyan, strokeWidth: 3, radius: 34 }),
        shapeLayer({ id: 'send-s8-delivered-dot', name: 'Delivered status dot', x: 310, y: 970, width: 24, height: 24, fill: C.cyan, radius: 12, type: 'circle', z: 5 }),
        label('send-s8-delivered', 'Delivered status', 'DELIVERED', 540, 970, 390, C.white, 30),
        shapeLayer({ id: 'send-s8-read-dot', name: 'Read status dot', x: 310, y: 1170, width: 24, height: 24, fill: C.mint, radius: 12, type: 'circle', z: 5 }),
        label('send-s8-read', 'Read status', 'READ · IF ENABLED', 540, 1170, 500, C.mint, 30),
        textLayer({ id: 'send-s8-endline', name: 'Closing statement', text: 'ONE TAP. MANY SYSTEMS.', x: 540, y: 1510, width: 850, height: 100, size: 40, color: C.white, weight: 800 }),
      ], 'fade'),
  ];

  return {
    id,
    title: 'What Happens When You Press Send?',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio: '9:16',
    width: W,
    height: H,
    fps: 30,
    scenes,
    assets: [],
    audioTracks: [],
  };
}
