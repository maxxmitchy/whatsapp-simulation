import type {
  MotionEnvironmentPreset,
  MotionIllustrationPreset,
  MotionProject,
} from './motionTypes';
import {
  computeSafeExportDimensionsClient,
  type MotionAiBrief,
  type MotionAiScenePlan,
  type MotionAiStoryboard,
  type MotionAiVisualBeat,
} from './motionAiTypes';
import { getMotionStyleById } from './motionStyles';
import { compileStoryboardToMotionProject } from './motionProductionCompiler';

export type CuratedStoryCategory = 'careflux' | 'quizare' | 'general';

export interface MotionCuratedStory {
  number: string;
  id: string;
  category: CuratedStoryCategory;
  subCategory: string;
  title: string;
  hook: string;
  visualDirection: string;
  fullScript: string;
  recommendedStyleId: string;
  sourceAccuracyNote: string;
  productionBible: MotionAiStoryboard['productionBible'];
  scenes: MotionAiScenePlan[];
}

const CAREFLUX_GROUNDING =
  'Grounded in Careflux Consumer (customer discovery/ordering doorway) and Wellivox (authoritative Android pharmacy operations for POS, dispensing, branch inventory, and batch tracking). Clinical questions are routed to qualified human pharmacists—never autonomous AI diagnosis or prescribing. Fictional demonstration data only.';

const QUIZARE_GROUNDING =
  'Grounded in QUIZARE: independent Creator/Reviewer publishing separation, separate platform safety governance, 5–10s timed participation, proportionate FairPlay without webcam or microphone surveillance, and server-authoritative standings. No real payouts are active; participation is not a licence, qualification, or accredited CPD.';

const GENERAL_GROUNDING =
  'Illustrative educational visualisation simplifying a real-world technical, scientific, or civic process. Uses fictional people and safe example destinations.';

const RAW_CURATED_STORIES: MotionCuratedStory[] = [
  // =========================================================================
  // 01–05 · CAREFLUX + WELLIVOX
  // =========================================================================
  {
    number: '01',
    id: 'story-01-same-medicine-different-prices',
    category: 'careflux',
    subCategory: 'CAREFLUX · CONSUMER',
    title: 'The Same Medicine. Different Prices.',
    hook: 'Why can the same medicine cost different amounts at pharmacies just a few streets apart?',
    visualDirection:
      'Show two pharmacy storefronts, then a clear side-by-side comparison of branch-specific offers: price, stock, location, rating, delivery or pickup. End with an informed customer choice.',
    recommendedStyleId: 'minimal-object-studio',
    sourceAccuracyNote: CAREFLUX_GROUNDING,
    fullScript: [
      'Imagine needing the same medicine from two different pharmacies. You search for it, and one price appears. Then you check another pharmacy nearby—and the price is different. Why?',
      'A medicine has a name, strength, and formulation. But the offer you buy belongs to a particular pharmacy, at a particular branch, with its own price and available stock.',
      'That distinction matters. A marketplace should not pretend every pharmacy has one shared shelf. It should let each licensed pharmacy present its own offer, while helping customers compare the options clearly.',
      'Careflux is designed around that comparison. Customers can search by medicine name, brand, ingredient, category, or health condition, then review pharmacy offers and compare the details that matter: price, availability, location, ratings, and delivery or pickup options.',
      'And when a basket contains products from more than one pharmacy, the order needs to make that clear too. Each pharmacy may have its own fulfilment process and delivery charge.',
      'The point is not simply to find the cheapest number on a screen. It is to make the choice more transparent—so customers can understand where an offer comes from and what happens next.',
      'Because access to healthcare should not begin with guesswork. It should begin with better information.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#ffffff', '#0f172a', '#0284c7', '#10b981', '#f59e0b'],
      lighting: 'Clean bright editorial studio light with crisp contact shadows and generous white space.',
      cameraMotif: 'Measured push-ins across isolated product packs and side-by-side branch comparison cards.',
      soundDesign: 'Subtle ceramic UI taps, clean page sweeps, warm marimba bed.',
      characters: [
        {
          id: 'customer',
          name: 'Amara (Fictional Customer)',
          role: 'Everyday customer comparing nearby branch offers',
          style: 'minimal-editorial',
          primaryColor: '#0284c7',
          secondaryColor: '#0f172a',
          accentColor: '#10b981',
          prop: 'phone',
        },
      ],
    },
    scenes: [
      {
        id: 's1',
        title: 'Two Storefronts, Two Prices',
        kicker: '01 · CAREFLUX CONSUMER',
        durationMs: 16000,
        archetype: 'hero-hook',
        narration:
          'Imagine needing the same medicine from two different pharmacies. You search for it, and one price appears. Then you check another pharmacy nearby—and the price is different. Why?',
        captionText: 'Same medicine. Two nearby pharmacies. Different prices—why?',
        visualDirection: 'Two fictional pharmacy storefronts (Cedar Avenue vs Harbourview) separated by a clean caliper distance indicator.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['storefront-diagram'],
        caliperMeasurement: '0.6 km apart',
        caliperLabel: 'TWO LICENSED BRANCHES',
      },
      {
        id: 's2',
        title: 'Medicine Identity vs Branch Offer',
        kicker: 'THE DISTINCTION',
        durationMs: 17000,
        archetype: 'comparison-split',
        narration:
          'A medicine has a name, strength, and formulation. But the offer you buy belongs to a particular pharmacy, at a particular branch, with its own price and available stock.',
        captionText: 'Name & strength are shared. Price & stock belong to each branch.',
        visualDirection: 'Side-by-side branch offer cards comparing Cedar Avenue Pharmacy and Harbourview Branch with fictional demonstration pricing and stock status.',
        cameraMove: 'camera-pan',
        transition: 'slide-up',
        requiredAssets: ['offer-cards'],
        comparisonCards: [
          { title: 'Cedar Avenue Branch', detail: 'Sample Pack 500mg · In stock · Pickup 15 min', badge: 'BRANCH OFFER A', color: '#0284c7' },
          { title: 'Harbourview Pharmacy', detail: 'Sample Pack 500mg · In stock · Courier delivery', badge: 'BRANCH OFFER B', color: '#10b981' },
        ],
      },
      {
        id: 's3',
        title: 'Not One Shared Shelf',
        kicker: 'LICENSED AUTONOMY',
        durationMs: 16000,
        archetype: 'character-explainer',
        narration:
          'That distinction matters. A marketplace should not pretend every pharmacy has one shared shelf. It should let each licensed pharmacy present its own offer, while helping customers compare the options clearly.',
        captionText: 'Each licensed pharmacy presents its own branch offer clearly.',
        visualDirection: 'Editorial customer character inspecting distinct branch shelf listings on a phone.',
        cameraMove: 'camera-push-in',
        transition: 'wipe-left',
        requiredAssets: ['character-customer'],
        characterId: 'customer',
        characterPose: 'inspect',
        characterExpression: 'curious',
      },
      {
        id: 's4',
        title: 'Compare Every Detail That Matters',
        kicker: 'CAREFLUX SEARCH',
        durationMs: 21000,
        archetype: 'process-flow',
        narration:
          'Careflux is designed around that comparison. Customers can search by medicine name, brand, ingredient, category, or health condition, then review pharmacy offers and compare the details that matter: price, availability, location, ratings, and delivery or pickup options.',
        captionText: 'Search by name, ingredient, or category—compare price, stock & delivery.',
        visualDirection: 'Structured comparison checklist highlighting price, stock availability, distance, rating, and pickup or delivery.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['search-checklist'],
        checklistItems: [
          { text: 'Medicine name, brand or active ingredient', status: 'done' },
          { text: 'Branch-specific price & live stock status', status: 'done' },
          { text: 'Distance, rating & fulfilment options', status: 'done' },
          { text: 'Delivery or branch counter pickup', status: 'done' },
        ],
      },
      {
        id: 's5',
        title: 'Multi-Pharmacy Basket Clarity',
        kicker: 'FULFILMENT TRANSPARENCY',
        durationMs: 18000,
        archetype: 'data-telemetry',
        narration:
          'And when a basket contains products from more than one pharmacy, the order needs to make that clear too. Each pharmacy may have its own fulfilment process and delivery charge.',
        captionText: 'Multi-pharmacy baskets separate each branch’s fulfilment and delivery.',
        visualDirection: 'Illustrative basket breakdown showing two distinct pharmacy fulfilments side by side.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['basket-breakdown'],
        chartData: [
          { label: 'Branch A Fulfilment', value: 65, color: '#0284c7' },
          { label: 'Branch B Fulfilment', value: 35, color: '#10b981' },
        ],
        metricLabel: 'BRANCH ORDERS TRACKED',
        metricFrom: 1,
        metricTo: 2,
        metricUnit: 'branches',
      },
      {
        id: 's6',
        title: 'Transparency Over Guesswork',
        kicker: 'INFORMED CHOICE',
        durationMs: 17000,
        archetype: 'character-explainer',
        narration:
          'The point is not simply to find the cheapest number on a screen. It is to make the choice more transparent—so customers can understand where an offer comes from and what happens next.',
        captionText: 'Understand where an offer comes from and what happens next.',
        visualDirection: 'Customer smiling with clear confirmation summary showing pharmacy name and next step.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['customer-choice'],
        characterId: 'customer',
        characterPose: 'present',
        characterExpression: 'happy',
        stampText: 'CLEAR OFFER',
      },
      {
        id: 's7',
        title: 'Healthcare Begins With Better Information',
        kicker: 'CAREFLUX CONSUMER',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration:
          'Because access to healthcare should not begin with guesswork. It should begin with better information.',
        captionText: 'Access to healthcare should begin with better information.',
        visualDirection: 'Clean studio closing emblem with calm breathing glow and memorable takeaway headline.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['finale-mark'],
      },
    ],
  },

  {
    number: '02',
    id: 'story-02-phone-tap-to-pharmacy-counter',
    category: 'careflux',
    subCategory: 'CAREFLUX · CONSUMER + WELLIVOX',
    title: 'From a Phone Tap to a Pharmacy Counter',
    hook: 'A customer taps Order. What has to happen before that order reaches their hands?',
    visualDirection:
      'Follow one fictional order from Careflux Consumer into the pharmacy’s Wellivox Android workflow. Show staff checking the order, confirming the branch item, picking and preparing it for delivery or pickup.',
    recommendedStyleId: 'stylised-technical-process',
    sourceAccuracyNote: CAREFLUX_GROUNDING,
    fullScript: [
      'A customer finds what they need, checks the pharmacy offer, and taps to place an order. On the screen, it looks like one simple action. Behind the counter, it starts a chain of work.',
      'First, the order must be tied to the exact pharmacy offer the customer selected. That means the branch, product listing, price, and stock information all need to line up.',
      'Careflux Consumer is the customer-facing doorway. It helps people discover pharmacy offers and begin an order. Wellivox has a different responsibility: it remains the operational system used by pharmacy staff for point of sale, dispensing, inventory, and batch tracking.',
      'That separation is important. A customer website should not quietly become a second stock ledger. The pharmacy’s operational system remains the authority for what is actually on the shelf and what has been dispensed.',
      'At the branch, staff process the work through their pharmacy operations workflow. They check the order, confirm the items, and fulfil it according to pharmacy procedures and the customer’s delivery or pickup arrangement.',
      'The customer sees convenience. The pharmacy needs accuracy, traceability, and control.',
      'One tap is the beginning. Reliable operations are what complete the journey.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0f172a', '#0ea5e9', '#10b981', '#f8fafc', '#f59e0b'],
      lighting: 'Crisp high-contrast process studio lighting with clean directional signal accents.',
      cameraMotif: 'Smooth horizontal handoff pans tracking an order from customer phone to pharmacy counter.',
      soundDesign: 'Soft tactile tap, structured relay pulses, crisp verification chime.',
      characters: [
        {
          id: 'staff',
          name: 'Tunde (Fictional Pharmacy Staff)',
          role: 'Branch staff operating Wellivox Android workflow',
          style: 'minimal-editorial',
          primaryColor: '#0ea5e9',
          secondaryColor: '#0f172a',
          accentColor: '#10b981',
          prop: 'clipboard',
        },
      ],
    },
    scenes: [
      {
        id: 's1',
        title: 'One Tap Starts a Chain of Work',
        kicker: '02 · CAREFLUX + WELLIVOX',
        durationMs: 16000,
        archetype: 'hero-hook',
        narration:
          'A customer finds what they need, checks the pharmacy offer, and taps to place an order. On the screen, it looks like one simple action. Behind the counter, it starts a chain of work.',
        captionText: 'One tap on a phone starts a disciplined chain behind the counter.',
        visualDirection: 'Fictional Careflux order tap transitioning into a glowing branch operations workflow.',
        cameraMove: 'camera-push-in',
        transition: 'whip-pan',
        requiredAssets: ['order-tap'],
        caliperMeasurement: 'ORDER #CF-408',
        caliperLabel: 'FICTIONAL DEMO ORDER',
      },
      {
        id: 's2',
        title: 'Tied to the Exact Branch Offer',
        kicker: 'OFFER ALIGNMENT',
        durationMs: 16000,
        archetype: 'process-flow',
        narration:
          'First, the order must be tied to the exact pharmacy offer the customer selected. That means the branch, product listing, price, and stock information all need to line up.',
        captionText: 'Branch, product listing, price, and stock must all line up.',
        visualDirection: 'Four-point alignment diagram linking selected branch, listing ID, price, and available stock.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['alignment-checklist'],
        checklistItems: [
          { text: 'Exact branch: Oakridge Pharmacy (Fictional)', status: 'done' },
          { text: 'Selected product listing & formulation', status: 'done' },
          { text: 'Offer price recorded at checkout', status: 'done' },
          { text: 'Eligible branch stock confirmed', status: 'done' },
        ],
      },
      {
        id: 's3',
        title: 'Two Distinct Responsibilities',
        kicker: 'SYSTEM BOUNDARY',
        durationMs: 21000,
        archetype: 'comparison-split',
        narration:
          'Careflux Consumer is the customer-facing doorway. It helps people discover pharmacy offers and begin an order. Wellivox has a different responsibility: it remains the operational system used by pharmacy staff for point of sale, dispensing, inventory, and batch tracking.',
        captionText: 'Careflux Consumer is the doorway. Wellivox is the operational authority.',
        visualDirection: 'Clean two-panel architectural boundary contrasting Careflux Consumer and Wellivox Android.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['architecture-split'],
        comparisonCards: [
          { title: 'Careflux Consumer', detail: 'Customer doorway: discover pharmacy offers & place orders', badge: 'DISCOVERY', color: '#0ea5e9' },
          { title: 'Wellivox Android', detail: 'Authoritative POS, dispensing, branch inventory & batch tracking', badge: 'OPERATIONS', color: '#10b981' },
        ],
      },
      {
        id: 's4',
        title: 'One Authoritative Stock Ledger',
        kicker: 'NO SECOND LEDGER',
        durationMs: 18000,
        archetype: 'cutaway-cross-section',
        narration:
          'That separation is important. A customer website should not quietly become a second stock ledger. The pharmacy’s operational system remains the authority for what is actually on the shelf and what has been dispensed.',
        captionText: 'Wellivox remains the single authority for shelf stock and dispensing.',
        visualDirection: 'Layered system cutaway showing published Careflux projection above the authoritative Wellivox branch ledger.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['ledger-cutaway'],
        cutawayStrata: [
          { label: 'Careflux Consumer Doorway', sublabel: 'Reads published offer projection', color: '#0284c7', ratio: 0.28, pattern: 'grid' },
          { label: 'Verified Order Handoff', sublabel: 'Branch-bound order ticket', color: '#0f766e', ratio: 0.24, pattern: 'circuit' },
          { label: 'Wellivox Branch Ledger (Authority)', sublabel: 'POS · Dispensing · Physical Shelf & Batches', color: '#064e3b', ratio: 0.48, pattern: 'solid' },
        ],
      },
      {
        id: 's5',
        title: 'Branch Staff Fulfilment Workflow',
        kicker: 'AT THE COUNTER',
        durationMs: 19000,
        archetype: 'character-explainer',
        narration:
          'At the branch, staff process the work through their pharmacy operations workflow. They check the order, confirm the items, and fulfil it according to pharmacy procedures and the customer’s delivery or pickup arrangement.',
        captionText: 'Staff verify the order, pick items, and prepare delivery or pickup.',
        visualDirection: 'Fictional pharmacy staff member checking the Wellivox Android tablet, confirming items and preparing the parcel.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['staff-workflow'],
        characterId: 'staff',
        characterPose: 'present',
        characterExpression: 'happy',
        stampText: 'BRANCH CONFIRMED',
      },
      {
        id: 's6',
        title: 'Convenience Meets Traceability',
        kicker: 'ACCURACY & CONTROL',
        durationMs: 15000,
        archetype: 'data-telemetry',
        narration:
          'The customer sees convenience. The pharmacy needs accuracy, traceability, and control.',
        captionText: 'Convenience for the customer. Traceability and control for the pharmacy.',
        visualDirection: 'Clean operational telemetry gauge confirming order steps verified from intake to pickup/delivery.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['traceability-gauge'],
        metricLabel: 'FULFILMENT CHECKPOINTS',
        metricFrom: 0,
        metricTo: 100,
        metricUnit: '%',
        chartData: [
          { label: 'Order Check', value: 100, color: '#0ea5e9' },
          { label: 'Branch Pick', value: 100, color: '#10b981' },
          { label: 'Handover Ready', value: 100, color: '#f59e0b' },
        ],
      },
      {
        id: 's7',
        title: 'Reliable Operations Complete the Journey',
        kicker: 'CAREFLUX + WELLIVOX',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration: 'One tap is the beginning. Reliable operations are what complete the journey.',
        captionText: 'One tap is the beginning. Reliable operations complete the journey.',
        visualDirection: 'Clean closing sequence uniting the customer order tap and the verified pharmacy handover.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['closing-card'],
      },
    ],
  },

  {
    number: '03',
    id: 'story-03-medicine-has-a-history',
    category: 'careflux',
    subCategory: 'CAREFLUX · WELLIVOX INVENTORY',
    title: 'A Medicine Has a History',
    hook: 'Two boxes can look identical—but their stock records may tell very different stories.',
    visualDirection:
      'Show identical medicine packs, then reveal parent inventory and individual batch records with branch, quantity, expiry and status. Make the data relationship clear and visually elegant.',
    recommendedStyleId: 'technical-3d-cutaway',
    sourceAccuracyNote: CAREFLUX_GROUNDING,
    fullScript: [
      'On a pharmacy shelf, two boxes of the same medicine can look identical. Same name. Same strength. Same packaging. But operationally, they may not be the same stock.',
      'One box may belong to a different delivery batch. It may have a different expiry date. It may have arrived at the branch on a different day, under a different stock record.',
      'That is why inventory needs more than a product name and a quantity.',
      'The parent inventory item describes what the product is. Individual batch records describe the physical stock connected to that item. Those batches carry information such as quantity, expiry date, status, and the branch they belong to.',
      'Wellivox keeps pharmacy operations anchored to branch-level inventory. The Android application remains the source of truth for stock changes, batch expiry tracking, and the branch inventory ledger.',
      'Careflux Consumer reads the appropriate published inventory projection without taking over pharmacy stock operations. A customer listing should reflect the correct branch and its eligible saleable stock—not accidentally combine unrelated records from different locations.',
      'A box on a shelf is not just a box. It belongs to a record, a batch, a branch, and a history.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0b1220', '#1e293b', '#38bdf8', '#22c55e', '#f59e0b'],
      lighting: 'Precision technical cutaway lighting with clear hierarchy between parent items and physical batches.',
      cameraMotif: 'Slow orbital inspection revealing nested batch strata inside seemingly identical packs.',
      soundDesign: 'Clean mechanical click, subtle glass resonance, restrained telemetry pulse.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'Identical on the Shelf',
        kicker: '03 · WELLIVOX INVENTORY',
        durationMs: 16000,
        archetype: 'hero-hook',
        narration:
          'On a pharmacy shelf, two boxes of the same medicine can look identical. Same name. Same strength. Same packaging. But operationally, they may not be the same stock.',
        captionText: 'Same name. Same strength. Operationally different stock.',
        visualDirection: 'Two visually identical fictional medicine boxes side by side with a precision caliper inspection overlay.',
        cameraMove: 'camera-push-in',
        transition: 'iris-wipe',
        requiredAssets: ['identical-packs'],
        caliperMeasurement: '2 PACKS · 2 HISTORIES',
        caliperLabel: 'PHYSICAL BATCH AUDIT',
      },
      {
        id: 's2',
        title: 'Different Delivery, Different Expiry',
        kicker: 'BATCH DIFFERENCES',
        durationMs: 17000,
        archetype: 'comparison-split',
        narration:
          'One box may belong to a different delivery batch. It may have a different expiry date. It may have arrived at the branch on a different day, under a different stock record.',
        captionText: 'Different delivery batch, different expiry date, different stock record.',
        visualDirection: 'Side-by-side batch breakdown comparing fictional Batch #B-2409 and Batch #B-2412.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['batch-compare'],
        comparisonCards: [
          { title: 'Batch #B-2409', detail: 'Received Mar · Expiry Oct 2027 · Status: Active', badge: 'BATCH 01', color: '#38bdf8' },
          { title: 'Batch #B-2412', detail: 'Received Jun · Expiry Feb 2028 · Status: Active', badge: 'BATCH 02', color: '#22c55e' },
        ],
      },
      {
        id: 's3',
        title: 'More Than a Name and a Number',
        kicker: 'INVENTORY STRUCTURE',
        durationMs: 14000,
        archetype: 'data-telemetry',
        narration: 'That is why inventory needs more than a product name and a quantity.',
        captionText: 'Inventory requires structured records—not just a single count.',
        visualDirection: 'Telemetry gauge breaking down one combined count into distinct batch quantities.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['batch-metrics'],
        metricLabel: 'TRACKED BATCH RECORDS',
        metricFrom: 1,
        metricTo: 4,
        metricUnit: 'batches',
        chartData: [
          { label: 'Batch A', value: 42, color: '#38bdf8' },
          { label: 'Batch B', value: 68, color: '#22c55e' },
          { label: 'Quarantine', value: 6, color: '#f59e0b' },
        ],
      },
      {
        id: 's4',
        title: 'Parent Item → Individual Batches',
        kicker: 'DATA RELATIONSHIP',
        durationMs: 21000,
        archetype: 'cutaway-cross-section',
        narration:
          'The parent inventory item describes what the product is. Individual batch records describe the physical stock connected to that item. Those batches carry information such as quantity, expiry date, status, and the branch they belong to.',
        captionText: 'Parent item defines the product; batches track physical quantity, expiry & branch.',
        visualDirection: 'Clean sectional architecture diagram revealing parent record connected to child physical batch strata.',
        cameraMove: 'camera-orbit',
        transition: 'match-dissolve',
        requiredAssets: ['parent-batch-cutaway'],
        cutawayStrata: [
          { label: 'Parent Inventory Item', sublabel: 'Product name · Strength · Formulation', color: '#0369a1', ratio: 0.3, pattern: 'grid' },
          { label: 'Batch Record #B-2409', sublabel: 'Qty 42 · Expiry Oct 2027 · Active · Oakridge', color: '#15803d', ratio: 0.35, pattern: 'circuit' },
          { label: 'Batch Record #B-2412', sublabel: 'Qty 68 · Expiry Feb 2028 · Active · Oakridge', color: '#0f766e', ratio: 0.35, pattern: 'solid' },
        ],
      },
      {
        id: 's5',
        title: 'Wellivox Anchors Branch Truth',
        kicker: 'SOURCE OF TRUTH',
        durationMs: 18000,
        archetype: 'process-flow',
        narration:
          'Wellivox keeps pharmacy operations anchored to branch-level inventory. The Android application remains the source of truth for stock changes, batch expiry tracking, and the branch inventory ledger.',
        captionText: 'Wellivox Android is the source of truth for branch stock and expiry.',
        visualDirection: 'Operational checklist anchored to branch-level inventory controls.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['wellivox-checklist'],
        checklistItems: [
          { text: 'Branch-level inventory ledger', status: 'done' },
          { text: 'Batch expiry date & status tracking', status: 'done' },
          { text: 'Dispensing & stock adjustment history', status: 'done' },
        ],
        stampText: 'BRANCH LEDGER',
      },
      {
        id: 's6',
        title: 'Clean Published Projections',
        kicker: 'CAREFLUX CONSUMER',
        durationMs: 19000,
        archetype: 'comparison-split',
        narration:
          'Careflux Consumer reads the appropriate published inventory projection without taking over pharmacy stock operations. A customer listing should reflect the correct branch and its eligible saleable stock—not accidentally combine unrelated records from different locations.',
        captionText: 'Customer listings reflect eligible saleable stock for the right branch.',
        visualDirection: 'Diagram separating eligible saleable branch projection from unrelated branch records.',
        cameraMove: 'camera-pan',
        transition: 'fade',
        requiredAssets: ['projection-split'],
        comparisonCards: [
          { title: 'Published Branch Projection', detail: 'Eligible saleable stock for the exact branch', badge: 'SAFE LISTING', color: '#22c55e' },
          { title: 'Other Branches / Expired', detail: 'Isolated cleanly—never mixed into one shelf', badge: 'ISOLATED', color: '#64748b' },
        ],
      },
      {
        id: 's7',
        title: 'Every Box Has a History',
        kicker: 'WELLIVOX INVENTORY',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration: 'A box on a shelf is not just a box. It belongs to a record, a batch, a branch, and a history.',
        captionText: 'A record, a batch, a branch, and a history.',
        visualDirection: 'Closing visual frame resolving the medicine pack into its four pillars: record, batch, branch, history.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['finale-emblem'],
      },
    ],
  },

  {
    number: '04',
    id: 'story-04-work-behind-pharmacy-shelf',
    category: 'careflux',
    subCategory: 'CAREFLUX · WELLIVOX OPERATIONS',
    title: 'The Work Behind the Pharmacy Shelf',
    hook: 'A pharmacy is doing far more than selling the products you see at the counter.',
    visualDirection:
      'Day-in-the-life montage: branch dashboard, stock tasks, price verification, stock intake, batch capture, replenishment decision and operational overview. Use actual UI only where available.',
    recommendedStyleId: 'cinematic-illustrated-realism',
    sourceAccuracyNote: CAREFLUX_GROUNDING,
    fullScript: [
      'Before a customer walks into a pharmacy, a lot has already happened.',
      'Someone has checked what is running low. Someone has received stock. A price may need verification. A product may need to be counted, reviewed, or linked to the right inventory record. And every branch needs to know which tasks are still open.',
      'This is the operational side of pharmacy work: a series of small decisions that protect accuracy throughout the day.',
      'Wellivox brings important pharmacy activities into a connected Android workflow. Inventory records, branch context, stock tasks, and batch information are not background details. They help staff understand what needs attention and what action should happen next.',
      'A price-verification task, for example, needs to identify the relevant inventory item and guide staff through checking the recorded selling price. A replenishment decision also needs to stay connected to the right product and branch context.',
      'The system must preserve those links as work is completed. Saving a change locally is not the same as confirming that it has synchronized to the cloud. Reliable pharmacy software has to make that distinction clear.',
      'The customer may only see a product and a checkout button. Behind that experience is a team managing stock, tasks, records, and responsibilities.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#18120e', '#f59e0b', '#0d9488', '#fafaf9', '#334155'],
      lighting: 'Warm practical morning pharmacy lighting alternating with clean white operational diagram cards.',
      cameraMotif: 'Composed documentary push-ins across morning stock routines and sync-state clarity boards.',
      soundDesign: 'Warm acoustic underscore, subtle scanner tone, steady clockwork cadence.',
      characters: [
        {
          id: 'manager',
          name: 'Nadia (Fictional Branch Pharmacist)',
          role: 'Managing morning stock tasks and price verification on Wellivox',
          style: 'presenter-avatar',
          primaryColor: '#0d9488',
          secondaryColor: '#1e293b',
          accentColor: '#f59e0b',
          prop: 'clipboard',
        },
      ],
    },
    scenes: [
      {
        id: 's1',
        title: 'Before the Doors Open',
        kicker: '04 · WELLIVOX OPERATIONS',
        durationMs: 14000,
        archetype: 'hero-hook',
        narration: 'Before a customer walks into a pharmacy, a lot has already happened.',
        captionText: 'Before a customer walks in, a quiet operational day is already underway.',
        visualDirection: 'Warm early-morning pharmacy counter opening light with subtle dust motes and calm framing.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['morning-counter'],
        useLightCone: 'vertical-shaft',
      },
      {
        id: 's2',
        title: 'Every Open Branch Task',
        kicker: 'MORNING CHECKLIST',
        durationMs: 20000,
        archetype: 'process-flow',
        narration:
          'Someone has checked what is running low. Someone has received stock. A price may need verification. A product may need to be counted, reviewed, or linked to the right inventory record. And every branch needs to know which tasks are still open.',
        captionText: 'Low stock, intake, price checks, counts—every branch tracks open tasks.',
        visualDirection: 'Clean operational task list showing daily pharmacy checks with clear status badges.',
        cameraMove: 'camera-pan',
        transition: 'slide-up',
        requiredAssets: ['branch-tasks'],
        checklistItems: [
          { text: 'Review low-stock branch alerts', status: 'done' },
          { text: 'Receive delivery & capture batch numbers', status: 'done' },
          { text: 'Complete price verification task', status: 'pending' },
          { text: 'Reconcile shelf count to inventory record', status: 'pending' },
        ],
      },
      {
        id: 's3',
        title: 'Small Decisions Protect Accuracy',
        kicker: 'OPERATIONAL DISCIPLINE',
        durationMs: 14000,
        archetype: 'character-explainer',
        narration:
          'This is the operational side of pharmacy work: a series of small decisions that protect accuracy throughout the day.',
        captionText: 'Small, consistent operational decisions protect accuracy all day.',
        visualDirection: 'Fictional branch pharmacist inspecting shelves with a clipboard and tablet.',
        cameraMove: 'camera-push-in',
        transition: 'match-dissolve',
        requiredAssets: ['pharmacist-routine'],
        characterId: 'manager',
        characterPose: 'inspect',
        characterExpression: 'curious',
      },
      {
        id: 's4',
        title: 'A Connected Android Workflow',
        kicker: 'WELLIVOX WORKFLOW',
        durationMs: 20000,
        archetype: 'cutaway-cross-section',
        narration:
          'Wellivox brings important pharmacy activities into a connected Android workflow. Inventory records, branch context, stock tasks, and batch information are not background details. They help staff understand what needs attention and what action should happen next.',
        captionText: 'Inventory, branch context, stock tasks, and batches work together.',
        visualDirection: 'Layered Wellivox workflow cutaway connecting branch context, stock tasks, and batch records.',
        cameraMove: 'camera-push-in',
        transition: 'wipe-left',
        requiredAssets: ['wellivox-layers'],
        cutawayStrata: [
          { label: 'Branch Dashboard & Open Tasks', sublabel: 'What needs staff attention right now', color: '#0f766e', ratio: 0.34, pattern: 'grid' },
          { label: 'Price Verification & Replenishment', sublabel: 'Linked directly to the inventory record', color: '#0284c7', ratio: 0.33, pattern: 'circuit' },
          { label: 'Batch Capture & Branch Ledger', sublabel: 'Expiry, quantity & audit trail', color: '#1e293b', ratio: 0.33, pattern: 'solid' },
        ],
      },
      {
        id: 's5',
        title: 'Context Stays Connected',
        kicker: 'PRICE & REPLENISHMENT',
        durationMs: 18000,
        archetype: 'comparison-split',
        narration:
          'A price-verification task, for example, needs to identify the relevant inventory item and guide staff through checking the recorded selling price. A replenishment decision also needs to stay connected to the right product and branch context.',
        captionText: 'Price verification and replenishment stay tied to the exact branch item.',
        visualDirection: 'Clean side-by-side workflow cards for Price Verification and Branch Replenishment.',
        cameraMove: 'camera-pan',
        transition: 'grid-zoom',
        requiredAssets: ['task-cards'],
        comparisonCards: [
          { title: 'Price Verification Task', detail: 'Opens exact inventory item & recorded selling price', badge: 'LINKED ITEM', color: '#f59e0b' },
          { title: 'Replenishment Decision', detail: 'Anchored to branch stock level & product record', badge: 'BRANCH CONTEXT', color: '#0d9488' },
        ],
      },
      {
        id: 's6',
        title: 'Local Save vs Cloud Sync Confirmation',
        kicker: 'RELIABLE SOFTWARE',
        durationMs: 18000,
        archetype: 'data-telemetry',
        narration:
          'The system must preserve those links as work is completed. Saving a change locally is not the same as confirming that it has synchronized to the cloud. Reliable pharmacy software has to make that distinction clear.',
        captionText: 'Saved locally ≠ synchronized to the cloud. Reliable software makes it clear.',
        visualDirection: 'Clear status meter distinguishing Local Saved state from Cloud Synced confirmation.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['sync-telemetry'],
        metricLabel: 'CLOUD SYNC CONFIRMED',
        metricFrom: 0,
        metricTo: 100,
        metricUnit: '%',
        chartData: [
          { label: 'Saved Locally', value: 100, color: '#f59e0b' },
          { label: 'Cloud Synced', value: 100, color: '#10b981' },
        ],
        stampText: 'SYNC VERIFIED',
      },
      {
        id: 's7',
        title: 'The Team Behind Every Checkout',
        kicker: 'WELLIVOX OPERATIONS',
        durationMs: 16000,
        archetype: 'cinematic-finale',
        narration:
          'The customer may only see a product and a checkout button. Behind that experience is a team managing stock, tasks, records, and responsibilities.',
        captionText: 'Behind every checkout is a team managing stock, tasks, and records.',
        visualDirection: 'Warm closing frame celebrating the operational team behind dependable pharmacy care.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['team-finale'],
      },
    ],
  },

  {
    number: '05',
    id: 'story-05-when-a-search-isnt-enough',
    category: 'careflux',
    subCategory: 'CAREFLUX · HUMAN PHARMACIST',
    title: "When a Search Isn't Enough",
    hook: "Some health questions cannot be answered by a product search—and they shouldn't be.",
    visualDirection:
      'Show a customer submitting a medication inquiry, attaching a prescription or report, then a verified human pharmacist reviewing it. End with curated wellness education, not a social feed.',
    recommendedStyleId: 'anime-cinematic-illustration',
    sourceAccuracyNote: CAREFLUX_GROUNDING,
    fullScript: [
      'A search bar can help you find a medicine. It cannot understand every detail of your situation.',
      'Maybe you are unsure about a side effect. Maybe a dosage instruction is confusing. Maybe you need help understanding a prescription or managing a long-term condition. These are not just shopping questions. They deserve professional attention.',
      'Careflux is designed to connect customers with qualified human pharmacists. A customer can submit an inquiry, describe the concern, and—where appropriate—attach supporting information such as a prescription, laboratory report, or photograph of a medicine pack.',
      'The request can then be routed to a pharmacist with relevant professional expertise. The important word is human. Diagnosis and prescription authorization are not delegated to autonomous AI. Clinical decisions belong with appropriately qualified professionals.',
      'There is another side to health support too: useful information before a problem becomes urgent. Careflux’s wellness experience is designed around curated, evidence-based health content.',
      'And if someone describes a life-threatening emergency, the right next step is immediate hospital care—not waiting for an online reply.',
      'Technology can make professional support easier to reach. It should never pretend to replace the professional.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#131126', '#2d1e4f', '#38bdf8', '#fbbf24', '#f8fafc'],
      lighting: 'Expressive twilight window light transitioning to warm reassuring consultation lighting.',
      cameraMotif: 'Intimate character framing with calm pauses and subtitle-led narrative pacing.',
      soundDesign: 'Gentle piano motif, warm atmospheric pad, soft reassuring chime.',
      characters: [
        {
          id: 'patient',
          name: 'Kemi (Fictional Customer)',
          role: 'Customer with a dosage and side-effect question',
          style: 'presenter-avatar',
          primaryColor: '#38bdf8',
          secondaryColor: '#1e1b4b',
          accentColor: '#fbbf24',
          prop: 'phone',
        },
        {
          id: 'pharmacist',
          name: 'Dr. Mensah (Fictional Qualified Human Pharmacist)',
          role: 'Verified human pharmacist reviewing medication inquiry',
          style: 'presenter-avatar',
          primaryColor: '#10b981',
          secondaryColor: '#0f172a',
          accentColor: '#f8fafc',
          prop: 'stethoscope',
        },
      ],
    },
    scenes: [
      {
        id: 's1',
        title: 'Beyond the Search Bar',
        kicker: '05 · HUMAN PHARMACIST',
        durationMs: 14000,
        archetype: 'hero-hook',
        narration: 'A search bar can help you find a medicine. It cannot understand every detail of your situation.',
        captionText: 'A search bar finds a product. It cannot understand your situation.',
        visualDirection: 'Atmospheric evening framing with a glowing search field dissolving into human context.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['search-limit'],
        useLightCone: 'radial-glow',
      },
      {
        id: 's2',
        title: 'Not Just Shopping Questions',
        kicker: 'REAL HEALTH CONCERNS',
        durationMs: 18000,
        archetype: 'character-explainer',
        narration:
          'Maybe you are unsure about a side effect. Maybe a dosage instruction is confusing. Maybe you need help understanding a prescription or managing a long-term condition. These are not just shopping questions. They deserve professional attention.',
        captionText: 'Side effects, dosages, prescriptions—these deserve professional attention.',
        visualDirection: 'Customer thoughtfully reviewing a medicine pack with expressive character framing.',
        cameraMove: 'camera-push-in',
        transition: 'match-dissolve',
        requiredAssets: ['customer-concern'],
        characterId: 'patient',
        characterPose: 'inspect',
        characterExpression: 'concerned',
      },
      {
        id: 's3',
        title: 'Submit an Inquiry With Context',
        kicker: 'CAREFLUX CONSULTATION',
        durationMs: 20000,
        archetype: 'process-flow',
        narration:
          'Careflux is designed to connect customers with qualified human pharmacists. A customer can submit an inquiry, describe the concern, and—where appropriate—attach supporting information such as a prescription, laboratory report, or photograph of a medicine pack.',
        captionText: 'Describe the concern and attach a prescription, lab report, or pack photo.',
        visualDirection: 'Structured inquiry submission card showing clear optional attachments routed to a pharmacist.',
        cameraMove: 'camera-pan',
        transition: 'slide-up',
        requiredAssets: ['inquiry-steps'],
        checklistItems: [
          { text: 'Describe medication question clearly', status: 'done' },
          { text: 'Attach prescription or lab report (optional)', status: 'done' },
          { text: 'Attach medicine pack photo if helpful', status: 'done' },
          { text: 'Route to qualified human pharmacist', status: 'done' },
        ],
      },
      {
        id: 's4',
        title: 'The Important Word Is Human',
        kicker: 'QUALIFIED HUMAN PHARMACIST',
        durationMs: 21000,
        archetype: 'character-explainer',
        narration:
          'The request can then be routed to a pharmacist with relevant professional expertise. The important word is human. Diagnosis and prescription authorization are not delegated to autonomous AI. Clinical decisions belong with appropriately qualified professionals.',
        captionText: 'Qualified human pharmacists—never autonomous AI diagnosis or prescribing.',
        visualDirection: 'Verified human pharmacist reviewing the customer’s inquiry with a clear Human Pharmacist badge.',
        cameraMove: 'camera-push-in',
        transition: 'iris-wipe',
        requiredAssets: ['human-pharmacist'],
        characterId: 'pharmacist',
        characterPose: 'present',
        characterExpression: 'happy',
        stampText: 'HUMAN PHARMACIST',
      },
      {
        id: 's5',
        title: 'Curated, Evidence-Based Wellness',
        kicker: 'WELLNESS EDUCATION',
        durationMs: 16000,
        archetype: 'comparison-split',
        narration:
          'There is another side to health support too: useful information before a problem becomes urgent. Careflux’s wellness experience is designed around curated, evidence-based health content.',
        captionText: 'Curated, evidence-based wellness guides—not an unverified social feed.',
        visualDirection: 'Calm contrast between structured curated health guidance and noisy unverified feeds.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['curated-wellness'],
        comparisonCards: [
          { title: 'Curated Wellness Guides', detail: 'Evidence-based health education reviewed for clarity', badge: 'CAREFLUX WELLNESS', color: '#10b981' },
          { title: 'Not a Social Feed', detail: 'No unverified rumours or crowded comment threads', badge: 'NO NOISE', color: '#64748b' },
        ],
      },
      {
        id: 's6',
        title: 'Emergency Means Immediate Hospital Care',
        kicker: 'SAFETY FIRST',
        durationMs: 16000,
        archetype: 'data-telemetry',
        narration:
          'And if someone describes a life-threatening emergency, the right next step is immediate hospital care—not waiting for an online reply.',
        captionText: 'Life-threatening emergency? Seek immediate hospital care right away.',
        visualDirection: 'Clear, calm emergency escalation notice emphasizing immediate hospital attention.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['emergency-clarity'],
        stampText: 'HOSPITAL CARE FIRST',
        checklistItems: [
          { text: 'Life-threatening symptoms → Immediate hospital care', status: 'fail' },
          { text: 'Routine medication question → Qualified pharmacist', status: 'done' },
        ],
      },
      {
        id: 's7',
        title: 'Reach the Professional—Never Replace Them',
        kicker: 'CAREFLUX CLINICAL PRINCIPLE',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration:
          'Technology can make professional support easier to reach. It should never pretend to replace the professional.',
        captionText: 'Technology makes care easier to reach—never replacing the professional.',
        visualDirection: 'Warm cinematic closing frame with luminous horizon and clear principle statement.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['closing-principle'],
      },
    ],
  },

  // =========================================================================
  // 06–08 · QUIZARE
  // =========================================================================
  {
    number: '06',
    id: 'story-06-one-challenge-two-independent-people',
    category: 'quizare',
    subCategory: 'QUIZARE · CREATOR + REVIEWER',
    title: 'One Challenge. Two Independent People.',
    hook: 'What makes a knowledge competition trustworthy before the first question is answered?',
    visualDirection:
      'Show a creator building a challenge and question set, submitting it, then an independent reviewer checking sources, requesting a correction and approving the revised challenge.',
    recommendedStyleId: 'flat-storybook-geometric',
    sourceAccuracyNote: QUIZARE_GROUNDING,
    fullScript: [
      'A knowledge challenge can look exciting on the day it goes live. But trust is built long before the countdown begins.',
      'It starts with the person creating the challenge. They choose the subject, write the description, set the schedule, define the rules, and build the question set. They can attach explanations and references so questions can be checked rather than accepted on appearance alone.',
      'But the creator should not be the only person deciding whether the questions are ready.',
      'QUIZARE separates creation from independent review. The creator submits the challenge. A different, assigned reviewer examines the questions for accuracy, sources, clarity, and suitability. If something needs work, the reviewer can request changes. The creator revises and resubmits.',
      'Only after the independent reviewer’s approval does the ordinary publishing workflow move forward. Platform-wide safety and integrity oversight remains a separate responsibility; it is not a shortcut around independent question review.',
      'That distinction matters because a competition is only as credible as the questions and rules behind it.',
      'QUIZARE is built around knowledge challenges, participation, and recognition grounded in verified results. It is not a shortcut to a professional licence or qualification, and participation should never be confused with accredited continuing education.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0f172a', '#6366f1', '#14b8a6', '#fbbf24', '#f8fafc'],
      lighting: 'Crisp geometric editorial lighting with bold separation between Creator and Reviewer roles.',
      cameraMotif: 'Clean geometric pans between the Creator studio desk and the Independent Reviewer desk.',
      soundDesign: 'Crisp wooden clicks, clear bell for approval, gentle rhythmic pulse.',
      characters: [
        {
          id: 'creator',
          name: 'Samira (Fictional Challenge Creator)',
          role: 'Authors questions with explanations and references',
          style: 'minimal-editorial',
          primaryColor: '#6366f1',
          secondaryColor: '#0f172a',
          accentColor: '#fbbf24',
          prop: 'clipboard',
        },
        {
          id: 'reviewer',
          name: 'David (Fictional Independent Reviewer)',
          role: 'Independently checks accuracy, sources, clarity, and suitability',
          style: 'minimal-editorial',
          primaryColor: '#14b8a6',
          secondaryColor: '#0f172a',
          accentColor: '#38bdf8',
          prop: 'magnifier',
        },
      ],
    },
    scenes: [
      {
        id: 's1',
        title: 'Trust Starts Before Countdown',
        kicker: '06 · QUIZARE PUBLISHING',
        durationMs: 15000,
        archetype: 'hero-hook',
        narration:
          'A knowledge challenge can look exciting on the day it goes live. But trust is built long before the countdown begins.',
        captionText: 'Trust in a knowledge challenge is built before countdown begins.',
        visualDirection: 'Geometric split stage highlighting two separate seats: Creator and Independent Reviewer.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['two-roles'],
        caliperMeasurement: '2 INDEPENDENT ROLES',
        caliperLabel: 'CREATOR ≠ REVIEWER',
      },
      {
        id: 's2',
        title: 'The Creator Builds With Sources',
        kicker: 'STEP 1 · CREATION',
        durationMs: 20000,
        archetype: 'character-explainer',
        narration:
          'It starts with the person creating the challenge. They choose the subject, write the description, set the schedule, define the rules, and build the question set. They can attach explanations and references so questions can be checked rather than accepted on appearance alone.',
        captionText: 'Creators define rules, questions, explanations, and verifiable references.',
        visualDirection: 'Creator character assembling a structured question card with attached source citation.',
        cameraMove: 'camera-pan',
        transition: 'slide-up',
        requiredAssets: ['creator-desk'],
        characterId: 'creator',
        characterPose: 'present',
        characterExpression: 'curious',
      },
      {
        id: 's3',
        title: 'Never Self-Approved',
        kicker: 'SEPARATION OF DUTIES',
        durationMs: 13000,
        archetype: 'comparison-split',
        narration: 'But the creator should not be the only person deciding whether the questions are ready.',
        captionText: 'The creator cannot be the sole judge of question readiness.',
        visualDirection: 'Clear role boundary showing Creator Submit separated from Independent Review.',
        cameraMove: 'camera-push-in',
        transition: 'wipe-left',
        requiredAssets: ['role-boundary'],
        comparisonCards: [
          { title: 'Creator Role', detail: 'Drafts questions, explanations & references; submits for review', badge: 'PERSON A', color: '#6366f1' },
          { title: 'Independent Reviewer', detail: 'Assigned separately to inspect accuracy, clarity & sources', badge: 'PERSON B', color: '#14b8a6' },
        ],
      },
      {
        id: 's4',
        title: 'Review, Request Changes, Revise',
        kicker: 'STEP 2 · INDEPENDENT REVIEW',
        durationMs: 22000,
        archetype: 'character-explainer',
        narration:
          'QUIZARE separates creation from independent review. The creator submits the challenge. A different, assigned reviewer examines the questions for accuracy, sources, clarity, and suitability. If something needs work, the reviewer can request changes. The creator revises and resubmits.',
        captionText: 'Reviewer checks sources, requests revisions, and verifies resubmission.',
        visualDirection: 'Independent Reviewer inspecting a question with magnifier, flagging one wording fix, then approving.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['reviewer-check'],
        characterId: 'reviewer',
        characterPose: 'inspect',
        characterExpression: 'curious',
        stampText: 'SOURCES CHECKED',
      },
      {
        id: 's5',
        title: 'Separate Governance, No Shortcuts',
        kicker: 'PUBLISHING GATE',
        durationMs: 18000,
        archetype: 'process-flow',
        narration:
          'Only after the independent reviewer’s approval does the ordinary publishing workflow move forward. Platform-wide safety and integrity oversight remains a separate responsibility; it is not a shortcut around independent question review.',
        captionText: 'Reviewer approval gates publishing; platform safety remains separate.',
        visualDirection: 'Three-stage publishing pipeline with distinct Independent Review and Platform Safety gates.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['governance-flow'],
        checklistItems: [
          { text: 'Creator submits sourced question set', status: 'done' },
          { text: 'Independent reviewer approves accuracy', status: 'done' },
          { text: 'Separate platform safety & integrity oversight', status: 'done' },
        ],
      },
      {
        id: 's6',
        title: 'Credible Rules, Credible Competition',
        kicker: 'INTEGRITY FIRST',
        durationMs: 14000,
        archetype: 'data-telemetry',
        narration: 'That distinction matters because a competition is only as credible as the questions and rules behind it.',
        captionText: 'A competition is only as credible as its questions and rules.',
        visualDirection: 'Clean credibility readout showing 100% reviewed questions prior to publish.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['credibility-meter'],
        metricLabel: 'QUESTIONS INDEPENDENTLY REVIEWED',
        metricFrom: 0,
        metricTo: 100,
        metricUnit: '%',
        stampText: 'APPROVED TO PUBLISH',
      },
      {
        id: 's7',
        title: 'Verified Knowledge Challenges—Clear Scope',
        kicker: 'QUIZARE',
        durationMs: 18000,
        archetype: 'cinematic-finale',
        narration:
          'QUIZARE is built around knowledge challenges, participation, and recognition grounded in verified results. It is not a shortcut to a professional licence or qualification, and participation should never be confused with accredited continuing education.',
        captionText: 'Verified knowledge challenges—not a licence, qualification, or accredited CPD.',
        visualDirection: 'Clean closing card affirming verified participation and honest non-licensing scope.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['quizare-finale'],
      },
    ],
  },

  {
    number: '07',
    id: 'story-07-question-clock-decision',
    category: 'quizare',
    subCategory: 'QUIZARE · LIVE + FAIRPLAY',
    title: 'The Question. The Clock. The Decision.',
    hook: 'What changes when every question gives you only a few seconds to think?',
    visualDirection:
      'Show the live challenge, 5–10 second countdown, answer lock, brief network interruption and reconnection, then verified leaderboard. No webcam or microphone surveillance imagery.',
    recommendedStyleId: 'dark-noir-suspense',
    sourceAccuracyNote: QUIZARE_GROUNDING,
    fullScript: [
      'The question appears. The clock starts. And suddenly, knowing the answer is only part of the challenge.',
      'In a timed QUIZARE competition, participants face a focused question experience with a short countdown. The timer is visible. The progress is clear. Once an answer is submitted, it locks. If time expires, the question is recorded as missed rather than left open for a late response.',
      'But real people do not compete in perfect laboratory conditions. A mobile connection can drop. A page can briefly lose focus. A participant may need to reconnect.',
      'That is why the experience needs more than a countdown animation. It needs a fair way to handle interrupted connections, record timing events, and preserve session integrity.',
      'QUIZARE’s FairPlay approach uses proportionate signals such as randomized question and option order, server-authoritative timing, response telemetry, and focus-loss records for review. A tab switch is not an automatic conviction. Suspicious patterns can be assessed through human moderation and appropriate appeal processes. The platform does not rely on webcam or microphone surveillance.',
      'After the challenge, results and standings must be calculated consistently. The excitement is in answering under pressure. The trust comes from knowing the same rules apply to everyone.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#090b10', '#111827', '#f43f5e', '#38bdf8', '#f8fafc'],
      lighting: 'Low-key high-contrast studio lighting with crisp amber/cyan countdown accents—zero camera or microphone icons.',
      cameraMotif: 'Tight dramatic push-ins synchronized to a 5–10 second timer and server verification ticks.',
      soundDesign: 'Taut clock tick, crisp answer-lock click, subtle telemetry hum.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'The Clock Starts',
        kicker: '07 · QUIZARE LIVE',
        durationMs: 16000,
        archetype: 'hero-hook',
        narration:
          'The question appears. The clock starts. And suddenly, knowing the answer is only part of the challenge.',
        captionText: 'The question appears. The clock starts. Five to ten seconds to decide.',
        visualDirection: 'High-contrast live countdown dial ticking smoothly from 10 to 0 seconds.',
        cameraMove: 'camera-push-in',
        transition: 'flash-flare',
        requiredAssets: ['countdown-hero'],
        metricLabel: 'QUESTION WINDOW',
        metricFrom: 10,
        metricTo: 5,
        metricUnit: 'sec',
        useLightCone: 'radial-glow',
      },
      {
        id: 's2',
        title: 'Submit & Lock Under Pressure',
        kicker: '5–10 SECOND TIMING',
        durationMs: 22000,
        archetype: 'data-telemetry',
        narration:
          'In a timed QUIZARE competition, participants face a focused question experience with a short countdown. The timer is visible. The progress is clear. Once an answer is submitted, it locks. If time expires, the question is recorded as missed rather than left open for a late response.',
        captionText: 'Answers lock on submit. Expired timers record cleanly as missed.',
        visualDirection: 'Focused question progress meter and server-enforced answer lock state.',
        cameraMove: 'camera-push-in',
        transition: 'whip-pan',
        requiredAssets: ['answer-lock'],
        metricLabel: 'SERVER CLOCK',
        metricFrom: 10,
        metricTo: 0,
        metricUnit: 's',
        stampText: 'ANSWER LOCKED',
      },
      {
        id: 's3',
        title: 'Real-World Mobile Conditions',
        kicker: 'RECONNECTION REALITY',
        durationMs: 17000,
        archetype: 'comparison-split',
        narration:
          'But real people do not compete in perfect laboratory conditions. A mobile connection can drop. A page can briefly lose focus. A participant may need to reconnect.',
        captionText: 'Real networks drop. Pages lose focus. Reconnection must be handled fairly.',
        visualDirection: 'Clean state transition showing brief signal drop and graceful session recovery.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['network-recovery'],
        comparisonCards: [
          { title: 'Signal Drop', detail: 'Brief mobile disconnect logged with server timestamp', badge: 'INTERRUPTED', color: '#f43f5e' },
          { title: 'Clean Reconnect', detail: 'Session resumes cleanly under server timing rules', badge: 'RECOVERED', color: '#38bdf8' },
        ],
      },
      {
        id: 's4',
        title: 'More Than a Countdown Animation',
        kicker: 'SESSION INTEGRITY',
        durationMs: 17000,
        archetype: 'cutaway-cross-section',
        narration:
          'That is why the experience needs more than a countdown animation. It needs a fair way to handle interrupted connections, record timing events, and preserve session integrity.',
        captionText: 'Server-authoritative timing events preserve session integrity.',
        visualDirection: 'System cutaway showing client timer display backed by server-authoritative clock and event ledger.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['server-timing-cutaway'],
        cutawayStrata: [
          { label: 'Focused Participant View', sublabel: 'Visible countdown & locked choices', color: '#1e293b', ratio: 0.34, pattern: 'grid' },
          { label: 'Server-Authoritative Clock', sublabel: 'Enforces exact start, submit & expiry windows', color: '#0369a1', ratio: 0.33, pattern: 'circuit' },
          { label: 'Timing & Reconnect Log', sublabel: 'Preserves fair session continuity', color: '#0f172a', ratio: 0.33, pattern: 'solid' },
        ],
      },
      {
        id: 's5',
        title: 'Proportionate FairPlay Signals',
        kicker: 'FAIRPLAY SIGNALS',
        durationMs: 11500,
        archetype: 'process-flow',
        narration:
          'QUIZARE’s FairPlay approach uses proportionate signals such as randomized question and option order, server-authoritative timing, response telemetry, and focus-loss records for review.',
        captionText: 'Randomized order, server timing, telemetry, and focus-loss records.',
        visualDirection: 'Structured FairPlay signal board detailing four proportionate integrity signals.',
        cameraMove: 'camera-push-in',
        transition: 'match-dissolve',
        requiredAssets: ['fairplay-matrix'],
        checklistItems: [
          { text: 'Randomized question & option order', status: 'done' },
          { text: 'Server-authoritative timing & telemetry', status: 'done' },
          { text: 'Focus-loss records logged for review', status: 'done' },
        ],
      },
      {
        id: 's6',
        title: 'Human Review—Zero Surveillance',
        kicker: 'FAIRNESS & PRIVACY',
        durationMs: 11500,
        archetype: 'comparison-split',
        narration:
          'A tab switch is not an automatic conviction. Suspicious patterns can be assessed through human moderation and appropriate appeal processes. The platform does not rely on webcam or microphone surveillance.',
        captionText: 'Human moderation with appeals—never webcam or mic surveillance.',
        visualDirection: 'Side-by-side FairPlay commitment contrasting human moderation & appeal against zero camera/mic intrusion.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['fairplay-privacy'],
        comparisonCards: [
          { title: 'Human Review + Appeals', detail: 'A tab switch is never an automatic ban; humans review patterns', badge: 'PROPORTIONATE', color: '#38bdf8' },
          { title: 'Zero Surveillance', detail: 'No webcam monitoring or microphone recording during play', badge: 'NO WEBCAM / MIC', color: '#10b981' },
        ],
        stampText: 'NO WEBCAM / MIC',
      },
      {
        id: 's7',
        title: 'Consistent Standings, Shared Rules',
        kicker: 'VERIFIED RESULTS',
        durationMs: 11000,
        archetype: 'cinematic-finale',
        narration:
          'After the challenge, results and standings must be calculated consistently. The excitement is in answering under pressure. The trust comes from knowing the same rules apply to everyone.',
        captionText: 'Consistent server-calculated standings. The same fair rules for everyone.',
        visualDirection: 'Clean verified leaderboard closing frame with understated dramatic lighting.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['verified-standings'],
      },
    ],
  },

  {
    number: '08',
    id: 'story-08-good-question-to-question-bank',
    category: 'quizare',
    subCategory: 'QUIZARE · QUESTION STORE',
    title: 'From One Good Question to a Better Question Bank',
    hook: 'A strong question should not disappear after one competition.',
    visualDirection:
      'Show a sourced question submitted, independently reviewed, approved into a searchable Question Store, then imported into a new challenge while preserving source identity.',
    recommendedStyleId: 'minimal-object-studio',
    sourceAccuracyNote: QUIZARE_GROUNDING,
    fullScript: [
      'A well-written question takes work. Someone has to identify the right concept, phrase it clearly, check the answer, and find a reliable source.',
      'If that question is useful, why should it be trapped inside one quiz forever?',
      'QUIZARE’s Question Store is designed to make reviewed knowledge reusable. Contributors can submit questions with supporting information. Reviewers can inspect the wording, answer, explanation, and source. Questions that meet the required standard can become part of a searchable approved library.',
      'When a creator builds a new challenge, approved questions can be discovered and imported into a draft. Their source identity can be preserved, so the origin of the question does not vanish when it is reused.',
      'This is not a shortcut around review. A question in a library still needs to meet the rules for the challenge where it will appear. And the answer key must remain protected from ordinary participant access.',
      'The idea is simple: build a better foundation for knowledge challenges over time. Instead of starting from an empty page every time, creators can work from material that has already been examined.',
      'QUIZARE begins with pharmacy as its initial professional community. A good question can teach one person. A well-governed question library can help a community keep learning.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#ffffff', '#0f172a', '#4f46e5', '#0d9488', '#f59e0b'],
      lighting: 'Bright gallery-white studio lighting with sharp index cards and subtle elevation shadows.',
      cameraMotif: 'Measured editorial push-ins following a single reviewed question card into an organized library.',
      soundDesign: 'Crisp index-card slide, soft approval chime, clean minimalist rhythm.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'Craft Behind One Good Question',
        kicker: '08 · QUIZARE QUESTION STORE',
        durationMs: 16000,
        archetype: 'hero-hook',
        narration:
          'A well-written question takes work. Someone has to identify the right concept, phrase it clearly, check the answer, and find a reliable source.',
        captionText: 'Concept, wording, verified answer, reliable source—one question takes craft.',
        visualDirection: 'Isolated pristine question card with caliper markers highlighting stem, options, explanation, and citation.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['question-card'],
        caliperMeasurement: '4 VERIFIED PARTS',
        caliperLabel: 'CONCEPT · STEM · KEY · SOURCE',
      },
      {
        id: 's2',
        title: 'Why Trap It in One Quiz?',
        kicker: 'REUSABLE KNOWLEDGE',
        durationMs: 13000,
        archetype: 'comparison-split',
        narration: 'If that question is useful, why should it be trapped inside one quiz forever?',
        captionText: 'Useful reviewed questions shouldn’t vanish after a single event.',
        visualDirection: 'Contrast between a locked single-use file and a searchable structured question bank.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['trapped-vs-reusable'],
        comparisonCards: [
          { title: 'Single-Use Draft', detail: 'Written once, forgotten after the event ends', badge: 'SILOED', color: '#94a3b8' },
          { title: 'Approved Question Store', detail: 'Searchable, attributed, ready for future drafts', badge: 'REUSABLE', color: '#4f46e5' },
        ],
      },
      {
        id: 's3',
        title: 'Submit → Review → Approved Library',
        kicker: 'QUESTION STORE WORKFLOW',
        durationMs: 22000,
        archetype: 'process-flow',
        narration:
          'QUIZARE’s Question Store is designed to make reviewed knowledge reusable. Contributors can submit questions with supporting information. Reviewers can inspect the wording, answer, explanation, and source. Questions that meet the required standard can become part of a searchable approved library.',
        captionText: 'Contributors submit with sources. Reviewers inspect and approve into the library.',
        visualDirection: 'Four-step editorial workflow from contributor submission to approved searchable store.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['store-workflow'],
        checklistItems: [
          { text: 'Contributor submits question + supporting source', status: 'done' },
          { text: 'Independent reviewer checks wording & answer', status: 'done' },
          { text: 'Approved into searchable Question Store', status: 'done' },
        ],
        stampText: 'LIBRARY APPROVED',
      },
      {
        id: 's4',
        title: 'Import With Preserved Source Identity',
        kicker: 'ATTRIBUTION INTACT',
        durationMs: 18000,
        archetype: 'cutaway-cross-section',
        narration:
          'When a creator builds a new challenge, approved questions can be discovered and imported into a draft. Their source identity can be preserved, so the origin of the question does not vanish when it is reused.',
        captionText: 'Imported questions keep their original source identity intact.',
        visualDirection: 'Layered card anatomy showing Question Text, Preserved Source Identity, and Protected Answer Key.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['source-identity-cutaway'],
        cutawayStrata: [
          { label: 'Challenge Draft Import', sublabel: 'Discovered by subject & difficulty tag', color: '#4f46e5', ratio: 0.34, pattern: 'grid' },
          { label: 'Preserved Source Identity', sublabel: 'Original contributor & reference stay linked', color: '#0d9488', ratio: 0.33, pattern: 'circuit' },
          { label: 'Protected Answer Key', sublabel: 'Restricted from ordinary participant access', color: '#0f172a', ratio: 0.33, pattern: 'solid' },
        ],
      },
      {
        id: 's5',
        title: 'Still Governed, Keys Protected',
        kicker: 'NO SHORTCUTS',
        durationMs: 13500,
        archetype: 'process-flow',
        narration:
          'This is not a shortcut around review. A question in a library still needs to meet the rules for the challenge where it will appear. And the answer key must remain protected from ordinary participant access.',
        captionText: 'Challenge review still applies—and answer keys stay protected.',
        visualDirection: 'Governance verification checklist locking answer keys from participant endpoints.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['key-protection'],
        stampText: 'KEY PROTECTED',
        checklistItems: [
          { text: 'Meets target challenge rules & review', status: 'done' },
          { text: 'Answer key shielded from participant access', status: 'done' },
          { text: 'Independent challenge approval still required', status: 'done' },
        ],
      },
      {
        id: 's6',
        title: 'Build on Examined Knowledge',
        kicker: 'BETTER FOUNDATION',
        durationMs: 16000,
        archetype: 'data-telemetry',
        narration:
          'The idea is simple: build a better foundation for knowledge challenges over time. Instead of starting from an empty page every time, creators can work from material that has already been examined.',
        captionText: 'Build on examined material instead of starting from an empty page.',
        visualDirection: 'Growing library bar chart illustrating compounding vetted questions across challenges.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['library-growth'],
        metricLabel: 'EXAMINED BANK GROWTH',
        metricFrom: 1,
        metricTo: 240,
        metricUnit: 'items',
        chartData: [
          { label: 'Challenge 1', value: 25, color: '#94a3b8' },
          { label: 'Challenge 5', value: 110, color: '#6366f1' },
          { label: 'Shared Bank', value: 240, color: '#0d9488' },
        ],
      },
      {
        id: 's7',
        title: 'Starting With Pharmacy',
        kicker: 'QUIZARE COMMUNITY',
        durationMs: 17000,
        archetype: 'cinematic-finale',
        narration:
          'QUIZARE begins with pharmacy as its initial professional community. A good question can teach one person. A well-governed question library can help a community keep learning.',
        captionText: 'Starting with pharmacy—a governed library helps a community keep learning.',
        visualDirection: 'Clean closing title card highlighting pharmacy as QUIZARE’s initial community.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['community-finale'],
      },
    ],
  },

  // =========================================================================
  // 09–20 · GENERAL SCIENCE, TECH, INFRASTRUCTURE & CURIOSITY
  // =========================================================================
  {
    number: '09',
    id: 'story-09-what-happens-when-you-press-send',
    category: 'general',
    subCategory: 'GENERAL · TECHNOLOGY',
    title: 'What Happens When You Press Send?',
    hook: 'A message leaves your phone in a fraction of a second. What happens next?',
    visualDirection:
      'Phone tap leads to encrypted message capsule, network data pulses, routing nodes, offline recipient, delivery and reading. Use messaging simulation for UI; abstract visuals for network concepts.',
    recommendedStyleId: 'stylised-technical-process',
    sourceAccuracyNote: GENERAL_GROUNDING,
    fullScript: [
      'You type a message. You press send. A moment later, someone on the other side of the world may be reading it. It feels instant. But between your tap and their screen, a remarkable chain of technology is at work.',
      'First, the messaging app prepares the content for transmission. In an end-to-end encrypted conversation, the message is protected on the sender’s device so that only the intended recipient’s device can decrypt it.',
      'Then the data travels through your internet connection. It may pass through Wi-Fi equipment, mobile networks, and internet infrastructure before reaching the service responsible for helping deliver it.',
      'The network does not need to understand the conversation to move the data. It needs to move packets toward the right destination. Different parts of the journey may take different routes, and the receiving device may not always be online.',
      'If the recipient is offline, the service may hold the protected message temporarily for delivery, subject to the app’s design and retention rules. When the recipient reconnects, the message can arrive and be decrypted on their device.',
      'A delivery indicator tells you something about the message’s status. A read indicator, when enabled and supported, tells you something more.',
      'A tiny gesture sets a complex network in motion. The message feels instant because many systems work together to make it feel that way.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#07111e', '#10b981', '#38bdf8', '#f8fafc', '#fbbf24'],
      lighting: 'Crisp high-tech dark slate studio with glowing emerald packet pulses.',
      cameraMotif: 'Dynamic forward push-ins tracking an encrypted capsule through network hops.',
      soundDesign: 'Subtle send swoosh, crystalline encryption lock, rhythmic data pulse.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'The Tap That Moves the World',
        kicker: '09 · TECHNOLOGY',
        durationMs: 17000,
        archetype: 'hero-hook',
        narration:
          'You type a message. You press send. A moment later, someone on the other side of the world may be reading it. It feels instant. But between your tap and their screen, a remarkable chain of technology is at work.',
        captionText: 'One tap feels instant—behind it sits a global chain of systems.',
        visualDirection: 'Stylised send button ripple transforming into a luminous data capsule.',
        cameraMove: 'camera-push-in',
        transition: 'flash-flare',
        requiredAssets: ['send-pulse'],
        caliperMeasurement: '< 200 ms',
        caliperLabel: 'ILLUSTRATIVE TRANSIT',
      },
      {
        id: 's2',
        title: 'Protected Before It Leaves',
        kicker: 'END-TO-END ENCRYPTION',
        durationMs: 18000,
        archetype: 'cutaway-cross-section',
        narration:
          'First, the messaging app prepares the content for transmission. In an end-to-end encrypted conversation, the message is protected on the sender’s device so that only the intended recipient’s device can decrypt it.',
        captionText: 'Protected on the sender’s device so only the recipient can decrypt it.',
        visualDirection: 'Illustrative cutaway sealing plaintext inside an encrypted ciphertext shell on the sender’s phone.',
        cameraMove: 'camera-push-in',
        transition: 'iris-wipe',
        requiredAssets: ['encryption-capsule'],
        cutawayStrata: [
          { label: 'Routing Envelope', sublabel: 'Destination metadata only', color: '#0284c7', ratio: 0.3, pattern: 'grid' },
          { label: 'Encrypted Ciphertext Shell', sublabel: 'Locked on sender device', color: '#059669', ratio: 0.4, pattern: 'circuit' },
          { label: 'Protected Message Payload', sublabel: 'Readable only by intended recipient key', color: '#0f172a', ratio: 0.3, pattern: 'solid' },
        ],
        stampText: 'E2E SEALED',
      },
      {
        id: 's3',
        title: 'Across Wi-Fi, Towers & Fiber',
        kicker: 'NETWORK TRANSIT',
        durationMs: 18000,
        archetype: 'map-corridor',
        narration:
          'Then the data travels through your internet connection. It may pass through Wi-Fi equipment, mobile networks, and internet infrastructure before reaching the service responsible for helping deliver it.',
        captionText: 'Data hops through Wi-Fi, mobile networks, and global internet links.',
        visualDirection: 'Animated multi-hop corridor linking Wi-Fi router, cellular mast, and relay hub.',
        cameraMove: 'camera-pan',
        transition: 'whip-pan',
        requiredAssets: ['network-corridor'],
        caliperMeasurement: 'MULTI-HOP ROUTE',
        caliperLabel: 'WI-FI → CORE → RELAY',
      },
      {
        id: 's4',
        title: 'Moving Packets Without Reading Them',
        kicker: 'PACKET ROUTING',
        durationMs: 19000,
        archetype: 'process-flow',
        narration:
          'The network does not need to understand the conversation to move the data. It needs to move packets toward the right destination. Different parts of the journey may take different routes, and the receiving device may not always be online.',
        captionText: 'Routers forward encrypted packets without reading what is inside.',
        visualDirection: 'Process diagram showing packets taking independent paths toward the relay service.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['packet-flow'],
        checklistItems: [
          { text: 'Split into network packets (illustrative)', status: 'done' },
          { text: 'Routed dynamically across network hops', status: 'done' },
          { text: 'Contents remain opaque in transit', status: 'done' },
        ],
      },
      {
        id: 's5',
        title: 'When the Recipient Is Offline',
        kicker: 'QUEUED FOR DELIVERY',
        durationMs: 19000,
        archetype: 'comparison-split',
        narration:
          'If the recipient is offline, the service may hold the protected message temporarily for delivery, subject to the app’s design and retention rules. When the recipient reconnects, the message can arrive and be decrypted on their device.',
        captionText: 'Offline? The encrypted capsule waits until the recipient reconnects.',
        visualDirection: 'Split state comparing temporary encrypted queue and recipient-side decryption on reconnect.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['offline-queue'],
        comparisonCards: [
          { title: 'Recipient Offline', detail: 'Protected message held temporarily per retention rules', badge: 'QUEUED', color: '#fbbf24' },
          { title: 'Recipient Reconnects', detail: 'Delivered & decrypted locally on recipient device', badge: 'DECRYPTED', color: '#10b981' },
        ],
      },
      {
        id: 's6',
        title: 'Delivery & Read Indicators',
        kicker: 'STATUS SIGNALS',
        durationMs: 14000,
        archetype: 'data-telemetry',
        narration:
          'A delivery indicator tells you something about the message’s status. A read indicator, when enabled and supported, tells you something more.',
        captionText: 'Delivery ticks confirm arrival; read receipts (when enabled) confirm viewing.',
        visualDirection: 'Clean status progression from Sent → Delivered → Read (optional).',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['status-ticks'],
        checklistItems: [
          { text: '✓ Sent to messaging service', status: 'done' },
          { text: '✓✓ Delivered to recipient device', status: 'done' },
          { text: '✓✓ Read (when enabled & supported)', status: 'done' },
        ],
      },
      {
        id: 's7',
        title: 'Many Systems Working Together',
        kicker: 'PRESS SEND',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration:
          'A tiny gesture sets a complex network in motion. The message feels instant because many systems work together to make it feel that way.',
        captionText: 'A tiny gesture sets a remarkable network in motion.',
        visualDirection: 'Minimal closing arc linking two devices across a calm illuminated horizon.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['closing-network'],
      },
    ],
  },

  {
    number: '10',
    id: 'story-10-how-phone-knows-where-you-are',
    category: 'general',
    subCategory: 'GENERAL · GPS + SCIENCE',
    title: 'How Does Your Phone Know Where You Are?',
    hook: 'Your phone can locate you on a map—even when no one is looking at you from space.',
    visualDirection:
      'Show orbiting navigation satellites, timing signals, distance spheres intersecting around a phone, then a map pin. Add Wi-Fi and mobile positioning as supporting signals.',
    recommendedStyleId: 'archival-aerial-montage',
    sourceAccuracyNote: GENERAL_GROUNDING,
    fullScript: [
      'Open a map on your phone and a blue dot appears. It can show which street you are on, which direction you are moving, and sometimes even which side of a building you are near. How does it know?',
      'One important source is satellite navigation. Systems such as GPS use satellites that broadcast signals containing timing and orbit information.',
      'Your phone listens. It measures how long each signal took to arrive. Because radio signals travel at the speed of light, the delay helps estimate the distance to each satellite.',
      'One satellite gives you a distance, not a location. With signals from several satellites—typically at least four for a full three-dimensional position and clock correction—the receiver can calculate where it is.',
      'The satellites need extremely accurate clocks because tiny timing errors can become large distance errors. Your phone also combines satellite information with other clues, such as nearby Wi-Fi networks, mobile towers, and motion sensors, to improve the estimate.',
      'That is why location can behave differently indoors, between tall buildings, or under heavy cover. The phone may have fewer clean satellite signals and rely more on other information.',
      'That blue dot is not a tiny camera watching you from orbit. It is a calculation—built from timing, geometry, radio signals, and clever engineering.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0a192f', '#172a45', '#38bdf8', '#fbbf24', '#f8fafc'],
      lighting: 'Crisp orbital cartography with aerial telemetry overlays and coordinate gridlines.',
      cameraMotif: 'High-altitude map descents and measured coordinate pan sweeps.',
      soundDesign: 'Soft orbital beacon ping, clean radio tone, precision stopwatch tick.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'The Blue Dot Mystery',
        kicker: '10 · GPS + SCIENCE',
        durationMs: 17000,
        archetype: 'hero-hook',
        narration:
          'Open a map on your phone and a blue dot appears. It can show which street you are on, which direction you are moving, and sometimes even which side of a building you are near. How does it know?',
        captionText: 'A blue dot pins your exact street—without any camera watching from space.',
        visualDirection: 'Aerial city grid with a pulsing blue locator beacon and coordinate caliper.',
        cameraMove: 'camera-push-in',
        transition: 'iris-wipe',
        requiredAssets: ['blue-dot-map'],
        caliperMeasurement: '~3–5 m ACCURACY',
        caliperLabel: 'OPEN-SKY ESTIMATE',
      },
      {
        id: 's2',
        title: 'Orbiting Time Beacons',
        kicker: 'SATELLITE SIGNALS',
        durationMs: 16000,
        archetype: 'map-corridor',
        narration:
          'One important source is satellite navigation. Systems such as GPS use satellites that broadcast signals containing timing and orbit information.',
        captionText: 'Navigation satellites broadcast precise time and orbit data.',
        visualDirection: 'Illustrative orbital tracks broadcasting radio timing beacons toward Earth.',
        cameraMove: 'camera-orbit',
        transition: 'match-dissolve',
        requiredAssets: ['orbital-tracks'],
        caliperMeasurement: '20,200 km ALTITUDE',
        caliperLabel: 'GPS ORBIT (APPROX.)',
      },
      {
        id: 's3',
        title: 'Listening to the Speed of Light',
        kicker: 'SIGNAL TRAVEL TIME',
        durationMs: 17000,
        archetype: 'data-telemetry',
        narration:
          'Your phone listens. It measures how long each signal took to arrive. Because radio signals travel at the speed of light, the delay helps estimate the distance to each satellite.',
        captionText: 'Signal delay × speed of light = estimated distance to each satellite.',
        visualDirection: 'Clean light-speed telemetry gauge converting millisecond arrival delay into distance.',
        cameraMove: 'camera-push-in',
        transition: 'wipe-left',
        requiredAssets: ['lightspeed-gauge'],
        metricLabel: 'SIGNAL DELAY',
        metricFrom: 0,
        metricTo: 67,
        metricUnit: 'ms',
      },
      {
        id: 's4',
        title: 'Four Satellites Lock 3D Position',
        kicker: 'TRILATERATION',
        durationMs: 20000,
        archetype: 'cutaway-cross-section',
        narration:
          'One satellite gives you a distance, not a location. With signals from several satellites—typically at least four for a full three-dimensional position and clock correction—the receiver can calculate where it is.',
        captionText: 'At least four satellites solve 3D position plus receiver clock offset.',
        visualDirection: 'Illustrative geometry stack showing 1 → 2 → 3 → 4 intersecting spheres converging to one point.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['trilateration-stack'],
        cutawayStrata: [
          { label: '1 Satellite', sublabel: 'Distance sphere only', color: '#0369a1', ratio: 0.24, pattern: 'grid' },
          { label: '2–3 Satellites', sublabel: 'Intersecting rings narrow position', color: '#0284c7', ratio: 0.36, pattern: 'circuit' },
          { label: '4+ Satellites', sublabel: 'Full 3D position + atomic clock correction', color: '#0ea5e9', ratio: 0.4, pattern: 'solid' },
        ],
        stampText: '4+ SAT LOCK',
      },
      {
        id: 's5',
        title: 'Atomic Clocks + Sensor Fusion',
        kicker: 'SUPPORTING SIGNALS',
        durationMs: 20000,
        archetype: 'process-flow',
        narration:
          'The satellites need extremely accurate clocks because tiny timing errors can become large distance errors. Your phone also combines satellite information with other clues, such as nearby Wi-Fi networks, mobile towers, and motion sensors, to improve the estimate.',
        captionText: 'Satellites combine with Wi-Fi, mobile towers, and motion sensors.',
        visualDirection: 'Signal fusion checklist combining GNSS timing, Wi-Fi anchors, cell towers, and IMU sensors.',
        cameraMove: 'camera-pan',
        transition: 'slide-up',
        requiredAssets: ['sensor-fusion'],
        checklistItems: [
          { text: 'Precision satellite atomic clocks', status: 'done' },
          { text: 'Nearby Wi-Fi network positioning', status: 'done' },
          { text: 'Mobile tower triangulation', status: 'done' },
          { text: 'Phone motion & compass sensors', status: 'done' },
        ],
      },
      {
        id: 's6',
        title: 'Indoors & Urban Canyons',
        kicker: 'SIGNAL OBSTRUCTION',
        durationMs: 15000,
        archetype: 'comparison-split',
        narration:
          'That is why location can behave differently indoors, between tall buildings, or under heavy cover. The phone may have fewer clean satellite signals and rely more on other information.',
        captionText: 'Tall buildings and roofs weaken satellite views—so other clues step in.',
        visualDirection: 'Side-by-side comparison of open sky vs dense indoor signal reception.',
        cameraMove: 'camera-pan',
        transition: 'fade',
        requiredAssets: ['indoor-vs-outdoor'],
        comparisonCards: [
          { title: 'Open Sky', detail: 'Direct line-of-sight to multiple satellites', badge: 'CLEAN FIX', color: '#38bdf8' },
          { title: 'Indoors / Towers', detail: 'Reflected signals—leans on Wi-Fi & sensors', badge: 'ASSISTED', color: '#fbbf24' },
        ],
      },
      {
        id: 's7',
        title: 'A Calculation, Not a Camera',
        kicker: 'TIMING & GEOMETRY',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration:
          'That blue dot is not a tiny camera watching you from orbit. It is a calculation—built from timing, geometry, radio signals, and clever engineering.',
        captionText: 'Not a camera from orbit—a calculation built from timing and geometry.',
        visualDirection: 'Closing orbital grid fading gracefully to a crisp glowing blue beacon.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['gps-finale'],
      },
    ],
  },

  {
    number: '11',
    id: 'story-11-traffic-without-accident',
    category: 'general',
    subCategory: 'GENERAL · TRAFFIC SCIENCE',
    title: 'Why Can Traffic Stop Without an Accident?',
    hook: 'Sometimes a traffic jam begins even when nothing is blocking the road.',
    visualDirection:
      'Aerial city road. One driver brakes slightly; the next brakes harder. Animate a ripple travelling backwards through the queue while cars move forward.',
    recommendedStyleId: 'paper-cutout-documentary',
    sourceAccuracyNote: 'Educational simplification of stop-and-go or phantom traffic waves documented in traffic-flow research, including Sugiyama et al., New Journal of Physics (2008). A disturbance can propagate upstream while vehicles move downstream; not every traffic jam has this cause, and incidents, merges, lane changes, demand and road capacity also matter. Visuals are illustrative.',
    fullScript: [
      'You are moving through traffic. The road ahead looks clear. Then the car in front slows down. You brake. The driver behind you brakes harder. A few seconds later, the entire road is crawling.',
      'There may be no accident. No broken-down vehicle. No roadblock. So what caused the jam?',
      'One explanation is a traffic wave. Every driver reacts to the vehicle ahead, but not instantly. There is a small delay. If one driver slows down, the next may slow down a little more to create a safe gap. The next does the same.',
      'That small disturbance can grow as it travels backwards through the line of cars. The traffic wave moves in the opposite direction to the vehicles themselves. Drivers at the back may come to a complete stop even though the original driver has already accelerated again.',
      'Merging, sudden lane changes, closely spaced vehicles, and uneven speeds can make these waves stronger. On a busy road, several small disturbances can overlap.',
      'Smoother driving can help traffic flow. Keeping a steady speed, leaving space, and avoiding unnecessary braking reduce the shockwaves that spread through a queue.',
      'Sometimes a traffic jam is a pattern created by hundreds of tiny reactions. The road does not always need an obstacle to stop moving.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#e9dfd0', '#2b2a27', '#d9483b', '#2f6f8f', '#f4efe6'],
      lighting: 'Warm miniature tabletop paper-cutout light with tactile drop shadows.',
      cameraMotif: 'Overhead aerial tracking shots with deliberate stop-motion-inspired stepped motion.',
      soundDesign: 'Subtle paper rustle, soft rhythmic brake clicks, warm upright bass pluck.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'Crawling on a Clear Road',
        kicker: '11 · TRAFFIC SCIENCE',
        durationMs: 17000,
        archetype: 'hero-hook',
        narration:
          'You are moving through traffic. The road ahead looks clear. Then the car in front slows down. You brake. The driver behind you brakes harder. A few seconds later, the entire road is crawling.',
        captionText: 'One brake tap ripples backwards until the whole road crawls.',
        visualDirection: 'Multi-lane highway with moving cars as the lead vehicle taps its brakes and crimson brake glow cascades backwards.',
        cameraMove: 'camera-push-in',
        transition: 'page-turn',
        requiredAssets: ['vehicle-car'],
        illustrationPreset: 'vehicle-car',
        checklistItems: [
          { text: 'Lead driver taps brakes briefly', status: 'done' },
          { text: 'Trailing cars brake progressively harder', status: 'done' },
          { text: 'Red brake zone moves backward against traffic', status: 'pending' },
        ],
        requiredSubjects: [
          {
            id: 'highway-cars',
            label: 'Highway vehicles',
            role: 'primary',
            semanticConcept: 'cars driving on highway',
            preferredAssetId: 'vehicle-car',
            mustAnimate: true,
            behavior: 'braking-wave',
            count: 5,
            minAreaRatio: 0.012,
          },
        ],
        environmentSpec: {
          setting: 'multi-lane urban highway',
          groundPlane: 'road',
          roadCorridor: true,
          laneCount: 2,
          required: true,
        },
        visualAcceptance: {
          requireAllPrimarySubjects: true,
          requireSubjectMotion: true,
          forbiddenAssetIds: ['orbital-satellite', 'jet-727', 'control-tower'],
        },
        caliperMeasurement: '0 OBSTACLES',
        caliperLabel: 'PHANTOM TRAFFIC JAM',
      },
      {
        id: 's2',
        title: 'No Accident. No Roadblock.',
        kicker: 'THE PUZZLE',
        durationMs: 13000,
        archetype: 'process-flow',
        narration: 'There may be no accident. No broken-down vehicle. No roadblock. So what caused the jam?',
        captionText: 'No accident. No breakdown. No roadblock. What stopped traffic?',
        visualDirection: 'Clear open highway with slow-moving cars underneath a cutout checklist crossing off physical obstacles one by one.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['vehicle-car'],
        illustrationPreset: 'vehicle-car',
        requiredSubjects: [
          {
            id: 'clear-road-cars',
            label: 'Vehicles on clear highway',
            role: 'primary',
            semanticConcept: 'cars on clear road',
            preferredAssetId: 'vehicle-car',
            mustAnimate: true,
            behavior: 'convoy-flow',
            count: 4,
            minAreaRatio: 0.01,
          },
        ],
        environmentSpec: {
          setting: 'clear open highway deck',
          groundPlane: 'road',
          roadCorridor: true,
          laneCount: 1,
          required: true,
        },
        visualAcceptance: {
          requireAllPrimarySubjects: true,
          requireSubjectMotion: true,
          forbiddenAssetIds: ['orbital-satellite', 'jet-727', 'control-tower'],
        },
        checklistItems: [
          { text: 'Accident ahead? None', status: 'fail' },
          { text: 'Broken-down vehicle? None', status: 'fail' },
          { text: 'Roadblock or lane closure? None', status: 'fail' },
        ],
        stampText: 'ROAD CLEAR',
      },
      {
        id: 's3',
        title: 'The Reaction Delay Chain',
        kicker: 'TRAFFIC WAVE',
        durationMs: 20000,
        archetype: 'data-telemetry',
        narration:
          'One explanation is a traffic wave. Every driver reacts to the vehicle ahead, but not instantly. There is a small delay. If one driver slows down, the next may slow down a little more to create a safe gap. The next does the same.',
        captionText: 'Tiny human reaction delays amplify each brake tap down the queue.',
        visualDirection: 'Illustrative speed-drop bar chart paired with a live queue of cars braking progressively harder from Car 1 to Car 5.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['vehicle-car'],
        illustrationPreset: 'vehicle-car',
        requiredSubjects: [
          {
            id: 'reaction-chain-cars',
            label: 'Decelerating vehicle queue',
            role: 'primary',
            semanticConcept: 'cars braking in sequence',
            preferredAssetId: 'vehicle-car',
            mustAnimate: true,
            behavior: 'braking-wave',
            count: 4,
            minAreaRatio: 0.01,
          },
        ],
        environmentSpec: {
          setting: 'instrumented highway lane',
          groundPlane: 'road',
          roadCorridor: true,
          laneCount: 1,
          required: true,
        },
        visualAcceptance: {
          requireAllPrimarySubjects: true,
          requireSubjectMotion: true,
          forbiddenAssetIds: ['orbital-satellite', 'jet-727', 'control-tower'],
        },
        metricLabel: 'QUEUE SPEED DROP',
        metricFrom: 80,
        metricTo: 5,
        metricUnit: 'km/h',
        chartData: [
          { label: 'Car 1', value: 72, color: '#2f6f8f' },
          { label: 'Car 3', value: 45, color: '#d97706' },
          { label: 'Car 6', value: 12, color: '#d9483b' },
          { label: 'Car 9', value: 0, color: '#991b1b' },
        ],
      },
      {
        id: 's4',
        title: 'A Wave Travelling Backwards',
        kicker: 'BACKWARD PROPAGATION',
        durationMs: 21000,
        archetype: 'process-flow',
        narration:
          'That small disturbance can grow as it travels backwards through the line of cars. The traffic wave moves in the opposite direction to the vehicles themselves. Drivers at the back may come to a complete stop even though the original driver has already accelerated again.',
        captionText: 'Cars move forward while the brake shockwave travels backward.',
        visualDirection: 'Full-width multi-lane highway showing cars moving forward left-to-right while red brake lights and a crimson shockwave arrow travel right-to-left.',
        cameraMove: 'camera-pan',
        transition: 'whip-pan',
        requiredAssets: ['vehicle-car'],
        illustrationPreset: 'vehicle-car',
        requiredSubjects: [
          {
            id: 'backward-wave-cars',
            label: 'Vehicles in backward braking wave',
            role: 'primary',
            semanticConcept: 'cars moving forward during backward braking wave',
            preferredAssetId: 'vehicle-car',
            mustAnimate: true,
            behavior: 'braking-wave',
            count: 5,
            minAreaRatio: 0.012,
          },
        ],
        environmentSpec: {
          setting: 'dusk highway traffic wave corridor',
          groundPlane: 'road',
          roadCorridor: true,
          laneCount: 2,
          required: true,
        },
        visualAcceptance: {
          requireAllPrimarySubjects: true,
          requireSubjectMotion: true,
          forbiddenAssetIds: ['orbital-satellite', 'jet-727', 'control-tower'],
        },
        caliperMeasurement: '← WAVE DIRECTION',
        caliperLabel: 'OPPOSITE TO VEHICLE FLOW',
      },
      {
        id: 's5',
        title: 'What Makes Shockwaves Stronger',
        kicker: 'OVERLAPPING TRIGGERS',
        durationMs: 17000,
        archetype: 'comparison-split',
        narration:
          'Merging, sudden lane changes, closely spaced vehicles, and uneven speeds can make these waves stronger. On a busy road, several small disturbances can overlap.',
        captionText: 'Close spacing, abrupt lane changes, and merges multiply shockwaves.',
        visualDirection: 'Split trigger cards above tightly spaced cars with an abrupt lane-merging car triggering harsh braking.',
        cameraMove: 'camera-push-in',
        transition: 'page-turn',
        requiredAssets: ['vehicle-car'],
        illustrationPreset: 'vehicle-car',
        requiredSubjects: [
          {
            id: 'tight-merge-cars',
            label: 'Closely spaced merging cars',
            role: 'primary',
            semanticConcept: 'tailgating and lane-merging cars on highway',
            preferredAssetId: 'vehicle-car',
            mustAnimate: true,
            behavior: 'convoy-flow',
            count: 4,
            minAreaRatio: 0.01,
          },
        ],
        environmentSpec: {
          setting: 'busy commuter expressway merge zone',
          groundPlane: 'road',
          roadCorridor: true,
          laneCount: 2,
          required: true,
        },
        visualAcceptance: {
          requireAllPrimarySubjects: true,
          requireSubjectMotion: true,
          forbiddenAssetIds: ['orbital-satellite', 'jet-727', 'control-tower'],
        },
        comparisonCards: [
          { title: 'Tight Tailgating', detail: 'Zero buffer forces harsh reactive braking', badge: 'AMPLIFIER', color: '#d9483b' },
          { title: 'Sudden Merges', detail: 'Overlapping disturbances stack into standstill', badge: 'CASCADE', color: '#b45309' },
        ],
      },
      {
        id: 's6',
        title: 'Smoother Driving Absorbs the Wave',
        kicker: 'DAMPING THE RIPPLE',
        durationMs: 17000,
        archetype: 'process-flow',
        narration:
          'Smoother driving can help traffic flow. Keeping a steady speed, leaving space, and avoiding unnecessary braking reduce the shockwaves that spread through a queue.',
        captionText: 'Steady speed and generous spacing absorb shockwaves before they grow.',
        visualDirection: 'Generously spaced cars gliding smoothly on an open valley highway beneath three smooth-driving habit cues.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['vehicle-car'],
        illustrationPreset: 'vehicle-car',
        requiredSubjects: [
          {
            id: 'smooth-flow-cars',
            label: 'Evenly spaced vehicles',
            role: 'primary',
            semanticConcept: 'evenly spaced cars driving smoothly',
            preferredAssetId: 'vehicle-car',
            mustAnimate: true,
            behavior: 'smooth-flow',
            count: 4,
            minAreaRatio: 0.01,
          },
        ],
        environmentSpec: {
          setting: 'open mountain valley highway',
          groundPlane: 'road',
          roadCorridor: true,
          laneCount: 1,
          required: true,
        },
        visualAcceptance: {
          requireAllPrimarySubjects: true,
          requireSubjectMotion: true,
          forbiddenAssetIds: ['orbital-satellite', 'jet-727', 'control-tower'],
        },
        checklistItems: [
          { text: 'Keep a steady, predictable speed', status: 'done' },
          { text: 'Leave breathing room ahead to absorb braking', status: 'done' },
          { text: 'Avoid sudden lane weaves and unnecessary stops', status: 'done' },
        ],
        stampText: 'WAVE DAMPED',
      },
      {
        id: 's7',
        title: 'A Pattern of Tiny Reactions',
        kicker: 'TRAFFIC SCIENCE',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration:
          'Sometimes a traffic jam is a pattern created by hundreds of tiny reactions. The road does not always need an obstacle to stop moving.',
        captionText: 'Hundreds of tiny reactions can stop a completely clear road.',
        visualDirection: 'Wide dusk highway settling into smooth, evenly spaced vehicle flow across clear open lanes.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['vehicle-car'],
        illustrationPreset: 'vehicle-car',
        requiredSubjects: [
          {
            id: 'finale-flow-cars',
            label: 'Steady highway traffic flow',
            role: 'primary',
            semanticConcept: 'cars flowing steadily on open highway',
            preferredAssetId: 'vehicle-car',
            mustAnimate: true,
            behavior: 'smooth-flow',
            count: 4,
            minAreaRatio: 0.012,
          },
        ],
        environmentSpec: {
          setting: 'dusk city expressway panorama',
          groundPlane: 'road',
          roadCorridor: true,
          laneCount: 2,
          required: true,
        },
        visualAcceptance: {
          requireAllPrimarySubjects: true,
          requireSubjectMotion: true,
          forbiddenAssetIds: ['orbital-satellite', 'jet-727', 'control-tower'],
        },
      },
    ],
  },

  {
    number: '12',
    id: 'story-12-how-electricity-reaches-socket',
    category: 'general',
    subCategory: 'GENERAL · INFRASTRUCTURE',
    title: 'How Electricity Reaches Your Socket',
    hook: 'The light switch is beside your hand. The power journey began far away.',
    visualDirection:
      'Trace generation to high-voltage transmission, substations, distribution transformers, local streets, meter and socket. Show energy flow as a simplified diagram.',
    recommendedStyleId: 'technical-3d-cutaway',
    sourceAccuracyNote: 'Simplified electricity-grid explainer. Generation sources, network topology, voltage levels, metering and distribution arrangements vary by country and utility. Stepping voltage up for transmission can reduce current and resistive line losses for a given power transfer; this is not electrical installation or safety guidance.',
    fullScript: [
      'You press a switch. A room lights up. It feels like electricity was waiting just behind the wall. But the journey began much earlier—and often far away.',
      'Electricity is generated at power stations using different energy sources. The generator produces electrical energy, which enters a network designed to move it across long distances.',
      'For transmission, voltage is stepped up. Higher voltage allows the same amount of power to travel with lower current, reducing energy lost as heat in the lines.',
      'Near the places where people use electricity, substations step the voltage down. Distribution networks carry it through transformers and local lines toward streets, buildings, and homes.',
      'By the time electricity reaches your property, the system has passed through several layers of equipment and protection. A meter records consumption, and your building’s wiring distributes power to outlets and appliances.',
      'The grid also has to balance supply and demand. Electricity is used as it is produced, so operators constantly work to keep the system stable. A fault or damaged line can affect a much larger area than the place where the problem began.',
      'The switch is simple. The system behind it is one of the most complex machines people use every day.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0c1322', '#1e293b', '#facc15', '#38bdf8', '#f8fafc'],
      lighting: 'Crisp industrial cutaway illumination with luminous golden energy lines.',
      cameraMotif: 'Smooth tracking along power stages from turbine hall to living-room socket.',
      soundDesign: 'Clean switch click, warm 50/60Hz harmonic hum, bright energy sweep.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'Behind the Wall Switch',
        kicker: '12 · INFRASTRUCTURE',
        durationMs: 16000,
        archetype: 'hero-hook',
        narration:
          'You press a switch. A room lights up. It feels like electricity was waiting just behind the wall. But the journey began much earlier—and often far away.',
        captionText: 'A light switch feels instant—yet the power journey began far away.',
        visualDirection: 'Wall switch toggle illuminating an architectural energy corridor behind the wall.',
        cameraMove: 'camera-push-in',
        transition: 'flash-flare',
        requiredAssets: ['switch-hero'],
        useLightCone: 'radial-glow',
      },
      {
        id: 's2',
        title: 'Power Station Generation',
        kicker: 'STAGE 1 · GENERATION',
        durationMs: 17000,
        archetype: 'map-corridor',
        narration:
          'Electricity is generated at power stations using different energy sources. The generator produces electrical energy, which enters a network designed to move it across long distances.',
        captionText: 'Generators convert energy sources into electrical power for the grid.',
        visualDirection: 'Simplified corridor linking generating station to long-distance transmission towers.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['generation-corridor'],
        caliperMeasurement: 'LONG-DISTANCE GRID',
        caliperLabel: 'SIMPLIFIED DIAGRAM',
      },
      {
        id: 's3',
        title: 'Why Voltage Is Stepped Up',
        kicker: 'HIGH-VOLTAGE TRANSMISSION',
        durationMs: 18000,
        archetype: 'data-telemetry',
        narration:
          'For transmission, voltage is stepped up. Higher voltage allows the same amount of power to travel with lower current, reducing energy lost as heat in the lines.',
        captionText: 'Higher voltage → lower current → less energy lost as heat in long lines.',
        visualDirection: 'Voltage step-up gauge and comparison bar showing reduced thermal line loss.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['voltage-step-up'],
        metricLabel: 'TRANSMISSION STEP-UP',
        metricFrom: 11,
        metricTo: 330,
        metricUnit: 'kV',
        chartData: [
          { label: 'Low-V Heat Loss', value: 85, color: '#ef4444' },
          { label: 'High-V Heat Loss', value: 18, color: '#22c55e' },
        ],
      },
      {
        id: 's4',
        title: 'Substations & Local Transformers',
        kicker: 'STEPPING DOWN',
        durationMs: 18000,
        archetype: 'cutaway-cross-section',
        narration:
          'Near the places where people use electricity, substations step the voltage down. Distribution networks carry it through transformers and local lines toward streets, buildings, and homes.',
        captionText: 'Substations and local transformers step voltage safely down for streets.',
        visualDirection: 'Sectional voltage ladder stepping down from transmission lines to street distribution.',
        cameraMove: 'camera-orbit',
        transition: 'slide-up',
        requiredAssets: ['voltage-ladder'],
        cutawayStrata: [
          { label: 'High-Voltage Transmission', sublabel: 'Long-distance bulk power corridors', color: '#ca8a04', ratio: 0.3, pattern: 'circuit' },
          { label: 'Regional Substation', sublabel: 'Steps voltage down for districts', color: '#0284c7', ratio: 0.35, pattern: 'grid' },
          { label: 'Local Transformer & Street Lines', sublabel: 'Safe domestic voltage to buildings', color: '#0f766e', ratio: 0.35, pattern: 'solid' },
        ],
      },
      {
        id: 's5',
        title: 'Protection, Meter & Wiring',
        kicker: 'AT YOUR PROPERTY',
        durationMs: 18000,
        archetype: 'process-flow',
        narration:
          'By the time electricity reaches your property, the system has passed through several layers of equipment and protection. A meter records consumption, and your building’s wiring distributes power to outlets and appliances.',
        captionText: 'Protection gear, consumption meter, and building wiring feed every outlet.',
        visualDirection: 'Home entry schematic from service line through meter and breaker panel to outlet.',
        cameraMove: 'camera-push-in',
        transition: 'match-dissolve',
        requiredAssets: ['home-wiring'],
        checklistItems: [
          { text: 'Grid protection relays & breakers', status: 'done' },
          { text: 'Electricity meter records usage', status: 'done' },
          { text: 'Home wiring feeds sockets & lights', status: 'done' },
        ],
      },
      {
        id: 's6',
        title: 'Real-Time Grid Balance',
        kicker: 'SUPPLY = DEMAND',
        durationMs: 18000,
        archetype: 'comparison-split',
        narration:
          'The grid also has to balance supply and demand. Electricity is used as it is produced, so operators constantly work to keep the system stable. A fault or damaged line can affect a much larger area than the place where the problem began.',
        captionText: 'Supply must match demand continuously—a single fault can ripple wide.',
        visualDirection: 'Side-by-side grid balance overview showing continuous operator balancing vs fault cascade.',
        cameraMove: 'camera-pan',
        transition: 'fade',
        requiredAssets: ['grid-balance'],
        comparisonCards: [
          { title: 'Continuous Balance', detail: 'Generation matches real-time consumption second by second', badge: 'STABLE', color: '#22c55e' },
          { title: 'Line Fault Cascade', detail: 'Protection trips to shield wider grid infrastructure', badge: 'PROTECTED', color: '#f59e0b' },
        ],
      },
      {
        id: 's7',
        title: 'Simple Switch, Extraordinary Machine',
        kicker: 'THE POWER GRID',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration:
          'The switch is simple. The system behind it is one of the most complex machines people use every day.',
        captionText: 'A simple switch backed by one of humanity’s most complex machines.',
        visualDirection: 'Warm glowing room light zooming gently out to reveal the illuminated grid network.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['grid-finale'],
      },
    ],
  },

  {
    number: '13',
    id: 'story-13-what-is-inside-a-qr-code',
    category: 'general',
    subCategory: 'GENERAL · DIGITAL LITERACY',
    title: 'What Is Really Inside a QR Code?',
    hook: 'A camera scans a square pattern—and suddenly a menu, payment page, or website appears.',
    visualDirection:
      'Macro QR code. Highlight finder squares, data modules, camera scan, perspective correction and decoded URL. Use fictional safe destination.',
    recommendedStyleId: 'minimal-object-studio',
    sourceAccuracyNote: GENERAL_GROUNDING,
    fullScript: [
      'A QR code looks like a square made of random black and white blocks. Point a camera at it, and a website or menu may appear almost instantly. How can a picture contain instructions?',
      'A QR code is a visual way of storing data. The pattern is made from small dark and light squares called modules. Some areas help the scanner find the code and understand its orientation. Other areas carry the encoded information.',
      'When your camera sees the code, software detects the square pattern. It corrects for perspective, so the code can still be read when it is tilted or photographed at an angle. It then interprets the modules and reconstructs the stored data.',
      'That data might be text, contact details, a Wi-Fi configuration, or a web address. If it contains a URL, your phone can offer to open that page.',
      'But a QR code is not automatically safe. It can point to a fake website, an unexpected payment destination, or a page designed to steal information.',
      'Check the address before entering passwords or payment details. Be especially careful when a code has been pasted over another code in a public place.',
      'The technology turns a printed pattern into machine-readable information. The safest scan is the one where you know what you are opening.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#ffffff', '#0f172a', '#2563eb', '#16a34a', '#dc2626'],
      lighting: 'Ultra-crisp macro studio white with stark black QR module contrast and cobalt highlights.',
      cameraMotif: 'Macro inspection push-ins across finder patterns and perspective-corrected grids.',
      soundDesign: 'Clean shutter click, crisp binary chirp, calm security chime.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'More Than Random Squares',
        kicker: '13 · DIGITAL LITERACY',
        durationMs: 16000,
        archetype: 'hero-hook',
        narration:
          'A QR code looks like a square made of random black and white blocks. Point a camera at it, and a website or menu may appear almost instantly. How can a picture contain instructions?',
        captionText: 'How can a small square of black and white blocks hold instructions?',
        visualDirection: 'Macro QR grid with clean caliper dimensions highlighting its precise geometry.',
        cameraMove: 'camera-push-in',
        transition: 'iris-wipe',
        requiredAssets: ['macro-qr'],
        caliperMeasurement: '21 × 21 MODULES',
        caliperLabel: 'VERSION 1 QR MATRIX',
      },
      {
        id: 's2',
        title: 'Finder Squares & Data Modules',
        kicker: 'QR ANATOMY',
        durationMs: 19000,
        archetype: 'cutaway-cross-section',
        narration:
          'A QR code is a visual way of storing data. The pattern is made from small dark and light squares called modules. Some areas help the scanner find the code and understand its orientation. Other areas carry the encoded information.',
        captionText: 'Corner finder squares orient the camera; inner modules encode data.',
        visualDirection: 'Layered breakdown of finder patterns, alignment guides, and encoded data modules.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['qr-anatomy'],
        cutawayStrata: [
          { label: 'Three Corner Finder Squares', sublabel: 'Tell the camera position & rotation', color: '#2563eb', ratio: 0.34, pattern: 'grid' },
          { label: 'Data & Error-Correction Modules', sublabel: 'Binary dark/light squares store payload', color: '#0f172a', ratio: 0.38, pattern: 'circuit' },
          { label: 'Quiet Zone Border', sublabel: 'Clean white margin separates code from background', color: '#64748b', ratio: 0.28, pattern: 'solid' },
        ],
      },
      {
        id: 's3',
        title: 'Perspective Correction & Decoding',
        kicker: 'CAMERA SOFTWARE',
        durationMs: 19000,
        archetype: 'process-flow',
        narration:
          'When your camera sees the code, software detects the square pattern. It corrects for perspective, so the code can still be read when it is tilted or photographed at an angle. It then interprets the modules and reconstructs the stored data.',
        captionText: 'Software flattens tilt, reads each module, and reconstructs the text.',
        visualDirection: 'Step-by-step decoding chain from tilted camera view to flattened grid to decoded string.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['perspective-decode'],
        checklistItems: [
          { text: 'Detect 3 corner finder squares', status: 'done' },
          { text: 'Flatten tilt & perspective distortion', status: 'done' },
          { text: 'Decode modules → https://menu.example.test', status: 'done' },
        ],
      },
      {
        id: 's4',
        title: 'What a QR Code Can Carry',
        kicker: 'STORED PAYLOADS',
        durationMs: 16000,
        archetype: 'comparison-split',
        narration:
          'That data might be text, contact details, a Wi-Fi configuration, or a web address. If it contains a URL, your phone can offer to open that page.',
        captionText: 'Text, contacts, Wi-Fi details, or a web link like menu.example.test.',
        visualDirection: 'Clean example payload cards using fictional safe destinations.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['qr-payloads'],
        comparisonCards: [
          { title: 'Safe Example URL', detail: 'https://menu.example.test/cedar-cafe', badge: 'WEB LINK', color: '#2563eb' },
          { title: 'Structured Data', detail: 'Plain text, vCard contact, or Wi-Fi config', badge: 'UTILITY', color: '#16a34a' },
        ],
      },
      {
        id: 's5',
        title: 'Not Automatically Safe',
        kicker: 'SECURITY WARNING',
        durationMs: 16000,
        archetype: 'data-telemetry',
        narration:
          'But a QR code is not automatically safe. It can point to a fake website, an unexpected payment destination, or a page designed to steal information.',
        captionText: 'A QR code is just a link—it can point to a fake or malicious page.',
        visualDirection: 'High-contrast warning callout contrasting expected vs deceptive URL preview.',
        cameraMove: 'camera-push-in',
        transition: 'flash-flare',
        requiredAssets: ['qr-risk'],
        stampText: 'INSPECT BEFORE TAPPING',
      },
      {
        id: 's6',
        title: 'Inspect the Address & Sticker',
        kicker: 'SAFE SCANNING HABITS',
        durationMs: 19000,
        archetype: 'process-flow',
        narration:
          'Check the address before entering passwords or payment details. Be especially careful when a code has been pasted over another code in a public place.',
        captionText: 'Preview the domain carefully—and watch for pasted-over stickers.',
        visualDirection: 'Clear safe-scanning checklist with tampered-sticker warning.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['safe-scan'],
        checklistItems: [
          { text: 'Read the full URL preview before opening', status: 'done' },
          { text: 'Never enter passwords on unexpected pages', status: 'done' },
          { text: 'Watch for stickers pasted over public signs', status: 'fail' },
        ],
      },
      {
        id: 's7',
        title: 'Know What You Are Opening',
        kicker: 'DIGITAL LITERACY',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration:
          'The technology turns a printed pattern into machine-readable information. The safest scan is the one where you know what you are opening.',
        captionText: 'The safest scan is the one where you know what you are opening.',
        visualDirection: 'Minimal white closing card with crisp verified link badge.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['qr-finale'],
      },
    ],
  },

  {
    number: '14',
    id: 'story-14-how-brain-remembers-a-face',
    category: 'general',
    subCategory: 'GENERAL · BRAIN SCIENCE',
    title: 'How Does Your Brain Remember a Face?',
    hook: 'You can recognise someone in a crowd—but your brain never stored a simple photograph.',
    visualDirection:
      'Face resolves into feature maps: eyes, shape, spacing, expression and context. Show abstract neural connections and recognition in a crowd.',
    recommendedStyleId: 'playful-2d-character',
    sourceAccuracyNote: GENERAL_GROUNDING,
    fullScript: [
      'You walk into a crowded room and recognise a familiar face. You may not remember the person’s name immediately, but something in your brain says: I know that person.',
      'Your brain does not store a face like a photograph in a folder. Seeing a face activates networks that process different information: shape, features, expression, movement, and the context in which you have seen someone before.',
      'The brain combines those signals into a useful pattern. It can recognise a person even when the lighting changes, the person wears glasses, or you see them from a different angle.',
      'Memory also depends on experience. Repeated encounters can strengthen associations connected with a person. You may remember their voice, where you usually meet, or a particular conversation. Those details help recognition become more reliable.',
      'But the system is not perfect. A familiar face can be mistaken for someone else, especially when you are tired, distracted, or seeing a person under unusual conditions.',
      'Perception is not simply a camera recording the world. Your brain interprets incoming information using patterns, expectations, and stored experience.',
      'When you recognise a face, you are witnessing a remarkable act of biological pattern matching—often before you have consciously decided who you are looking at.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0b3b52', '#14b8a6', '#fbbf24', '#f8fafc', '#f472b6'],
      lighting: 'Bright aquatic-teal educational light with expressive character silhouettes and warm highlights.',
      cameraMotif: 'Friendly zooms between an expressive character portrait and neural feature maps.',
      soundDesign: 'Warm marimba notes, gentle neural sparkle, friendly pop accents.',
      characters: [
        {
          id: 'friend',
          name: 'Lina (Fictional Character)',
          role: 'Friendly expressive character demonstrating facial feature recognition',
          style: 'playful-cartoon',
          primaryColor: '#fbbf24',
          secondaryColor: '#0f172a',
          accentColor: '#f472b6',
          prop: 'none',
        },
      ],
    },
    scenes: [
      {
        id: 's1',
        title: 'A Familiar Face in a Crowd',
        kicker: '14 · BRAIN SCIENCE',
        durationMs: 17000,
        archetype: 'character-explainer',
        narration:
          'You walk into a crowded room and recognise a familiar face. You may not remember the person’s name immediately, but something in your brain says: I know that person.',
        captionText: 'Before you recall their name, your brain already says: I know them.',
        visualDirection: 'Playful illustrated character lighting up brightly with recognition sparkle.',
        cameraMove: 'camera-push-in',
        transition: 'iris-wipe',
        requiredAssets: ['crowd-recognition'],
        characterId: 'friend',
        characterPose: 'present',
        characterExpression: 'happy',
      },
      {
        id: 's2',
        title: 'Not a Photograph in a Folder',
        kicker: 'DISTRIBUTED NETWORKS',
        durationMs: 20000,
        archetype: 'cutaway-cross-section',
        narration:
          'Your brain does not store a face like a photograph in a folder. Seeing a face activates networks that process different information: shape, features, expression, movement, and the context in which you have seen someone before.',
        captionText: 'Your brain maps shape, features, expression, movement, and context.',
        visualDirection: 'Illustrative neural feature-map layers decoding facial structure and expression.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['feature-maps'],
        cutawayStrata: [
          { label: 'Shape & Spacing', sublabel: 'Eyes, nose & jawline proportions', color: '#0284c7', ratio: 0.34, pattern: 'grid' },
          { label: 'Expression & Movement', sublabel: 'Dynamic micro-motion cues', color: '#14b8a6', ratio: 0.33, pattern: 'organic' },
          { label: 'Memory & Context', sublabel: 'Where and how you know them', color: '#6366f1', ratio: 0.33, pattern: 'circuit' },
        ],
      },
      {
        id: 's3',
        title: 'Lighting, Glasses & New Angles',
        kicker: 'PATTERN INVARIANCE',
        durationMs: 17000,
        archetype: 'comparison-split',
        narration:
          'The brain combines those signals into a useful pattern. It can recognise a person even when the lighting changes, the person wears glasses, or you see them from a different angle.',
        captionText: 'Combined patterns still match across new lighting, glasses, or angles.',
        visualDirection: 'Side-by-side invariant pattern cards comparing lighting and angle shifts.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['angle-invariance'],
        comparisonCards: [
          { title: 'Changed Conditions', detail: 'Dim room, glasses, or side profile', badge: 'NEW INPUT', color: '#0284c7' },
          { title: 'Matched Pattern', detail: 'Combined facial geometry still clicks', badge: 'RECOGNISED', color: '#14b8a6' },
        ],
      },
      {
        id: 's4',
        title: 'Experience Strengthens Connections',
        kicker: 'ASSOCIATED CLUES',
        durationMs: 19000,
        archetype: 'process-flow',
        narration:
          'Memory also depends on experience. Repeated encounters can strengthen associations connected with a person. You may remember their voice, where you usually meet, or a particular conversation. Those details help recognition become more reliable.',
        captionText: 'Voice, place, and shared conversations reinforce facial memory.',
        visualDirection: 'Association checklist linking face, voice, meeting place, and memory.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['memory-links'],
        checklistItems: [
          { text: 'Repeated encounters strengthen neural pathways', status: 'done' },
          { text: 'Voice & usual setting reinforce the match', status: 'done' },
          { text: 'Shared conversations anchor recall', status: 'done' },
        ],
      },
      {
        id: 's5',
        title: 'Why Mistakes Happen',
        kicker: 'IMPERFECT SYSTEM',
        durationMs: 16000,
        archetype: 'character-explainer',
        narration:
          'But the system is not perfect. A familiar face can be mistaken for someone else, especially when you are tired, distracted, or seeing a person under unusual conditions.',
        captionText: 'Fatigue, distraction, or unusual context can trigger false matches.',
        visualDirection: 'Character looking puzzled in low light with subtle visual question marks.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['mistaken-identity'],
        characterId: 'friend',
        characterPose: 'inspect',
        characterExpression: 'surprised',
      },
      {
        id: 's6',
        title: 'Interpretation, Not a Camera',
        kicker: 'ACTIVE PERCEPTION',
        durationMs: 15000,
        archetype: 'data-telemetry',
        narration:
          'Perception is not simply a camera recording the world. Your brain interprets incoming information using patterns, expectations, and stored experience.',
        captionText: 'Your brain blends live signals, expectations, and stored experience.',
        visualDirection: 'Clean bar breakdown showing pattern cues, context expectations, and past memory working together.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['perception-mix'],
        chartData: [
          { label: 'Visual Features', value: 45, color: '#14b8a6' },
          { label: 'Context Clues', value: 30, color: '#fbbf24' },
          { label: 'Past Memory', value: 25, color: '#f472b6' },
        ],
      },
      {
        id: 's7',
        title: 'Biological Pattern Matching',
        kicker: 'BRAIN SCIENCE',
        durationMs: 16000,
        archetype: 'cinematic-finale',
        narration:
          'When you recognise a face, you are witnessing a remarkable act of biological pattern matching—often before you have consciously decided who you are looking at.',
        captionText: 'Biological pattern matching—faster than conscious thought.',
        visualDirection: 'Warm playful closing portrait fading softly into glowing neural constellation.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['brain-finale'],
      },
    ],
  },

  {
    number: '15',
    id: 'story-15-why-airplane-doesnt-fall',
    category: 'general',
    subCategory: 'GENERAL · AEROSPACE',
    title: "Why Doesn't an Airplane Fall Out of the Sky?",
    hook: 'A passenger jet can weigh hundreds of tonnes. How does it stay in the air?',
    visualDirection:
      'Show takeoff, wing cross-section, airflow, lift and drag vectors, thrust and weight balance, cruise and landing. Avoid the oversimplified equal-transit-time myth.',
    recommendedStyleId: 'technical-3d-cutaway',
    sourceAccuracyNote:
      'Illustrative aerodynamics visual explaining lift via airflow turning, pressure distribution, wing geometry, and angle of attack—explicitly avoiding the oversimplified equal-transit-time myth.',
    fullScript: [
      'A passenger aircraft rolls down the runway, gathers speed, and lifts into the sky. It may weigh hundreds of tonnes. So what keeps it up there?',
      'The answer is the combined effect of airflow, wing shape, speed, and the forces acting on the aircraft.',
      'As the plane moves forward, its wings interact with the air. The wing’s shape and angle of attack help turn the airflow and create a pressure distribution around the wing. The result is lift: an aerodynamic force acting upward.',
      'The engines provide thrust, pushing the aircraft forward. That forward motion keeps air flowing over the wings. Drag acts against the motion, while the aircraft’s weight pulls downward.',
      'In steady level flight, lift balances weight and thrust balances drag. During takeoff, the aircraft accelerates until the wings can generate enough lift for it to climb. During landing, the aircraft reduces speed and uses its control surfaces, flaps, and braking systems to return safely.',
      'Real aerodynamics is more complete than one simple sentence about air moving faster over the top of a wing. Pressure differences, airflow turning, wing geometry, and angle of attack all matter.',
      'An aircraft is not defying gravity. It is managing forces with extraordinary precision.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0a1628', '#1e3a5f', '#38bdf8', '#f59e0b', '#f8fafc'],
      lighting: 'Crisp aerospace wind-tunnel lighting with clean vector streamlines and force callouts.',
      cameraMotif: 'Measured horizontal runway glides and wing cross-section zooms.',
      soundDesign: 'Subtle wind-tunnel rush, turbine harmonic swell, crisp telemetry ticks.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'Hundreds of Tonnes in the Sky',
        kicker: '15 · AEROSPACE',
        durationMs: 16000,
        archetype: 'hero-hook',
        narration:
          'A passenger aircraft rolls down the runway, gathers speed, and lifts into the sky. It may weigh hundreds of tonnes. So what keeps it up there?',
        captionText: 'Hundreds of tonnes lifting cleanly off the runway—what holds it up?',
        visualDirection: 'Aerospace runway takeoff profile with crisp caliper weight/span callout.',
        cameraMove: 'camera-push-in',
        transition: 'whip-pan',
        requiredAssets: ['takeoff-profile'],
        caliperMeasurement: '300+ TONNES',
        caliperLabel: 'WIDEBODY TAKEOFF MASS',
      },
      {
        id: 's2',
        title: 'Airflow, Shape, Speed & Forces',
        kicker: 'THE FOUR INGREDIENTS',
        durationMs: 14000,
        archetype: 'process-flow',
        narration:
          'The answer is the combined effect of airflow, wing shape, speed, and the forces acting on the aircraft.',
        captionText: 'Airflow, wing geometry, airspeed, and balanced forces work together.',
        visualDirection: 'Four aerospace engineering pillars revealed with stepped precision.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['flight-pillars'],
        checklistItems: [
          { text: 'Continuous airflow across the wings', status: 'done' },
          { text: 'Wing cross-section & angle of attack', status: 'done' },
          { text: 'Forward airspeed driven by thrust', status: 'done' },
          { text: 'Precision balance of four forces', status: 'done' },
        ],
      },
      {
        id: 's3',
        title: 'Airflow Turning & Pressure Distribution',
        kicker: 'HOW LIFT FORMS',
        durationMs: 21000,
        archetype: 'cutaway-cross-section',
        narration:
          'As the plane moves forward, its wings interact with the air. The wing’s shape and angle of attack help turn the airflow and create a pressure distribution around the wing. The result is lift: an aerodynamic force acting upward.',
        captionText: 'Wing shape and angle of attack turn airflow and build upward lift.',
        visualDirection: 'Illustrative wind-tunnel wing cross-section showing lower upper-surface pressure, higher underside pressure, and downward airflow turning.',
        cameraMove: 'camera-orbit',
        transition: 'grid-zoom',
        requiredAssets: ['wing-cutaway'],
        cutawayStrata: [
          { label: 'Lower-Pressure Upper Flow', sublabel: 'Accelerated flow over curved upper wing', color: '#0284c7', ratio: 0.34, pattern: 'grid' },
          { label: 'Airfoil Wing Section', sublabel: 'Camber + Angle of Attack turns air downward', color: '#334155', ratio: 0.32, pattern: 'solid' },
          { label: 'Higher-Pressure Lower Flow', sublabel: 'Net upward aerodynamic Lift vector', color: '#f59e0b', ratio: 0.34, pattern: 'circuit' },
        ],
        stampText: 'UPWARD LIFT',
      },
      {
        id: 's4',
        title: 'Thrust, Drag, Lift & Weight',
        kicker: 'THE FOUR FORCES',
        durationMs: 18000,
        archetype: 'comparison-split',
        narration:
          'The engines provide thrust, pushing the aircraft forward. That forward motion keeps air flowing over the wings. Drag acts against the motion, while the aircraft’s weight pulls downward.',
        captionText: 'Thrust counters drag; lift counters weight.',
        visualDirection: 'Two force-pair engineering cards pairing Lift vs Weight and Thrust vs Drag.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['four-forces'],
        comparisonCards: [
          { title: 'Lift ↔ Weight', detail: 'Upward aerodynamic lift balances downward gravity', badge: 'VERTICAL AXIS', color: '#38bdf8' },
          { title: 'Thrust ↔ Drag', detail: 'Forward engine thrust overcomes air resistance', badge: 'HORIZONTAL AXIS', color: '#f59e0b' },
        ],
      },
      {
        id: 's5',
        title: 'Takeoff, Cruise & Landing',
        kicker: 'FLIGHT PHASES',
        durationMs: 21000,
        archetype: 'data-telemetry',
        narration:
          'In steady level flight, lift balances weight and thrust balances drag. During takeoff, the aircraft accelerates until the wings can generate enough lift for it to climb. During landing, the aircraft reduces speed and uses its control surfaces, flaps, and braking systems to return safely.',
        captionText: 'Takeoff builds lift; cruise balances forces; flaps & brakes guide landing.',
        visualDirection: 'Flight-profile altitude and airspeed telemetry across takeoff, level cruise, and controlled descent.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['flight-phases'],
        metricLabel: 'CRUISE ALTITUDE (TYP.)',
        metricFrom: 0,
        metricTo: 11,
        metricUnit: 'km',
        chartData: [
          { label: 'Takeoff', value: 35, color: '#f59e0b' },
          { label: 'Cruise', value: 100, color: '#38bdf8' },
          { label: 'Landing', value: 20, color: '#10b981' },
        ],
      },
      {
        id: 's6',
        title: 'Beyond the One-Sentence Myth',
        kicker: 'REAL AERODYNAMICS',
        durationMs: 16000,
        archetype: 'process-flow',
        narration:
          'Real aerodynamics is more complete than one simple sentence about air moving faster over the top of a wing. Pressure differences, airflow turning, wing geometry, and angle of attack all matter.',
        captionText: 'Pressure distribution, airflow turning, geometry, and angle of attack all matter.',
        visualDirection: 'Clear scientific correction card rejecting the oversimplified equal-transit-time myth.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['aero-accuracy'],
        checklistItems: [
          { text: 'Equal-transit-time myth (oversimplified)', status: 'fail' },
          { text: 'Pressure differences + airflow turning', status: 'done' },
          { text: 'Wing geometry + angle of attack', status: 'done' },
        ],
      },
      {
        id: 's7',
        title: 'Managing Forces With Precision',
        kicker: 'AEROSPACE',
        durationMs: 14000,
        archetype: 'cinematic-finale',
        narration: 'An aircraft is not defying gravity. It is managing forces with extraordinary precision.',
        captionText: 'Not defying gravity—managing forces with extraordinary precision.',
        visualDirection: 'High-altitude horizon silhouette gliding steadily through crisp upper-sky light.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['flight-finale'],
      },
    ],
  },

  {
    number: '16',
    id: 'story-16-where-does-rain-go',
    category: 'general',
    subCategory: 'GENERAL · WATER + CITIES',
    title: 'Where Does the Rain Go After It Hits the Street?',
    hook: 'A heavy rainstorm ends. The water disappears. But where does it actually go?',
    visualDirection:
      'Follow a raindrop from cloud to street, gutter, drain, soil, channel and river. Contrast clear drainage with blocked drains; distinguish stormwater from sewage.',
    recommendedStyleId: 'atmospheric-documentary',
    sourceAccuracyNote: GENERAL_GROUNDING,
    fullScript: [
      'Rain falls on a city street. For a while, the road shines like a mirror. Then the water begins to move. Some flows into gutters. Some disappears into the ground. Some gathers in low places and becomes a flood.',
      'So where does rain go?',
      'Part of it runs across hard surfaces such as roads, rooftops, and pavements. Because concrete and asphalt absorb very little water, runoff can build up quickly. Drainage channels and stormwater systems are designed to carry that water toward larger waterways or designated storage areas.',
      'Another part of the rain soaks into soil. It can be taken up by plants, evaporate back into the atmosphere, or move deeper underground and replenish groundwater.',
      'The balance changes with the environment. A green area with healthy soil can absorb more rain than a densely paved street. A blocked drain can prevent water from leaving a road. If rainfall arrives faster than the drainage system can carry it away, water begins to collect.',
      'Flooding is not only about how much rain falls. It is also about where the rain lands, how quickly it arrives, the condition of the drains, and the way a city is built.',
      'The water has not vanished. It has simply moved into the next part of the system.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0f1c24', '#1e3a4c', '#38bdf8', '#22c55e', '#e2e8f0'],
      lighting: 'Moody post-storm street reflections descending into layered earth and culvert cross-sections.',
      cameraMotif: 'Vertical tracking following rainwater down from wet pavement into underground strata.',
      soundDesign: 'Soft rain patter, distant culvert rush, calm reflective strings.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'When the Street Shines Like a Mirror',
        kicker: '16 · WATER + CITIES',
        durationMs: 18000,
        archetype: 'hero-hook',
        narration:
          'Rain falls on a city street. For a while, the road shines like a mirror. Then the water begins to move. Some flows into gutters. Some disappears into the ground. Some gathers in low places and becomes a flood.',
        captionText: 'Gutters, soil, or low streets—rain never simply vanishes.',
        visualDirection: 'Atmospheric rain-slicked street transitioning into glowing downward water trails.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['rain-street'],
        useLightCone: 'vertical-shaft',
      },
      {
        id: 's2',
        title: 'Where Does Rain Go?',
        kicker: 'URBAN HYDROLOGY',
        durationMs: 11000,
        archetype: 'map-corridor',
        narration: 'So where does rain go?',
        captionText: 'Follow a raindrop from cloud to gutter, soil, channel, and river.',
        visualDirection: 'Simplified city watershed corridor tracing rooftop → gutter → culvert → river.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['watershed-path'],
        caliperMeasurement: 'CLOUD → RIVER',
        caliperLabel: 'STORMWATER PATH',
      },
      {
        id: 's3',
        title: 'Hard Surfaces & Stormwater Channels',
        kicker: 'SURFACE RUNOFF',
        durationMs: 21000,
        archetype: 'cutaway-cross-section',
        narration:
          'Part of it runs across hard surfaces such as roads, rooftops, and pavements. Because concrete and asphalt absorb very little water, runoff can build up quickly. Drainage channels and stormwater systems are designed to carry that water toward larger waterways or designated storage areas.',
        captionText: 'Paved surfaces create fast runoff routed into dedicated stormwater channels.',
        visualDirection: 'Underground street cross-section clearly distinguishing stormwater culvert from sanitary sewer pipe.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['stormwater-cutaway'],
        cutawayStrata: [
          { label: 'Asphalt & Rooftops', sublabel: 'Low absorption → rapid surface runoff', color: '#334155', ratio: 0.28, pattern: 'solid' },
          { label: 'Stormwater Culvert (Rain)', sublabel: 'Carries rain to storage & rivers (separate from sewage)', color: '#0284c7', ratio: 0.38, pattern: 'water' },
          { label: 'Deep Soil & Utility Bed', sublabel: 'Separate sanitary lines below', color: '#1e293b', ratio: 0.34, pattern: 'rock' },
        ],
        fluidLevel: 0.62,
      },
      {
        id: 's4',
        title: 'Soaking Into Living Soil',
        kicker: 'GROUNDWATER RECHARGE',
        durationMs: 12000,
        archetype: 'data-telemetry',
        narration:
          'Another part of the rain soaks into soil. It can be taken up by plants, evaporate back into the atmosphere, or move deeper underground and replenish groundwater.',
        captionText: 'Soil lets plants drink, evaporates moisture, and replenishes groundwater.',
        visualDirection: 'Natural absorption breakdown showing plant uptake, evaporation, and deep aquifer recharge.',
        cameraMove: 'camera-push-in',
        transition: 'match-dissolve',
        requiredAssets: ['soil-infiltration-chart'],
        metricLabel: 'PERMEABLE ABSORPTION',
        metricFrom: 15,
        metricTo: 65,
        metricUnit: '%',
        chartData: [
          { label: 'Plant Uptake', value: 35, color: '#22c55e' },
          { label: 'Evaporation', value: 25, color: '#38bdf8' },
          { label: 'Groundwater', value: 40, color: '#0284c7' },
        ],
      },
      {
        id: 's5',
        title: 'Green Soil vs Blocked Drains',
        kicker: 'WHY STREETS FLOOD',
        durationMs: 22000,
        archetype: 'comparison-split',
        narration:
          'The balance changes with the environment. A green area with healthy soil can absorb more rain than a densely paved street. A blocked drain can prevent water from leaving a road. If rainfall arrives faster than the drainage system can carry it away, water begins to collect.',
        captionText: 'Blocked drains and dense concrete tip the balance toward street flooding.',
        visualDirection: 'Clear split comparing healthy green/clear drain vs blocked grate accumulation.',
        cameraMove: 'camera-pan',
        transition: 'grid-zoom',
        requiredAssets: ['drain-comparison'],
        comparisonCards: [
          { title: 'Green Soil + Clear Drain', detail: 'Absorbs rain & channels excess steadily away', badge: 'BALANCED', color: '#22c55e' },
          { title: 'Paved + Blocked Grate', detail: 'Runoff arrives faster than outlets can clear', badge: 'FLOOD RISK', color: '#f59e0b' },
        ],
      },
      {
        id: 's6',
        title: 'Four Factors Behind Flooding',
        kicker: 'CITY DESIGN MATTERS',
        durationMs: 16000,
        archetype: 'process-flow',
        narration:
          'Flooding is not only about how much rain falls. It is also about where the rain lands, how quickly it arrives, the condition of the drains, and the way a city is built.',
        captionText: 'Where rain lands, rainfall rate, drain health, and city design all matter.',
        visualDirection: 'Four-factor urban hydrology summary board.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['flood-factors'],
        checklistItems: [
          { text: 'Where rain lands (soil vs concrete)', status: 'done' },
          { text: 'How fast the storm arrives', status: 'done' },
          { text: 'Condition & maintenance of drains', status: 'done' },
          { text: 'How the city is built around water', status: 'done' },
        ],
      },
      {
        id: 's7',
        title: 'Moved Into the Next Part of the System',
        kicker: 'WATER + CITIES',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration: 'The water has not vanished. It has simply moved into the next part of the system.',
        captionText: 'Water never vanishes—it moves into the next part of the system.',
        visualDirection: 'Quiet reflective river mouth glowing softly after the rain clears.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['water-finale'],
      },
    ],
  },

  {
    number: '17',
    id: 'story-17-fake-message-steals-password',
    category: 'general',
    subCategory: 'GENERAL · CYBERSECURITY',
    title: 'How Does a Fake Message Steal a Password?',
    hook: 'The most dangerous link may look exactly like the one you were expecting.',
    visualDirection:
      'Show fictional account alert, lookalike page, URL inspection and safe verification. Avoid real brand impersonation or step-by-step phishing instructions.',
    recommendedStyleId: 'dark-noir-suspense',
    sourceAccuracyNote:
      'Cybersecurity awareness visual using strictly fictional account alerts (Northstar Mail / account.example.test). Does not impersonate real brands or show actionable attack steps.',
    fullScript: [
      'A message arrives. It says your account needs attention. There is a familiar logo, a warning, and a button that says act now. You tap it because you think the message is real.',
      'The page looks convincing. It asks you to sign in. You enter your password. But the page is not the service you expected. It is a fake designed to collect what you typed.',
      'This is phishing: an attempt to trick someone into revealing information or taking an unsafe action. The attacker does not always need to break through sophisticated technology. Sometimes they only need a believable story and catch someone at the wrong moment.',
      'The warning signs can be subtle. The sender address may be unfamiliar. The web address may contain a small spelling change. The message may create pressure by claiming your account will be closed or a payment will fail.',
      'A safer habit is to pause before tapping. Open the service through its official app or type its known address yourself. Do not rely on a link inside an unexpected warning. Use unique passwords and multi-factor authentication where available.',
      'If you have already entered your password on a suspicious page, change it through the real service and review your account security.',
      'Urgency is a tool. You are allowed to slow down.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#09090b', '#18181b', '#ef4444', '#22c55e', '#f8fafc'],
      lighting: 'Noir spotlighting with sharp crimson alert accents switching to calm emerald verification.',
      cameraMotif: 'Slow suspenseful push-ins onto subtle spelling differences in a fictional URL bar.',
      soundDesign: 'Subtle alert ping, low suspense pulse, reassuring shield chime.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'An Urgent Fictional Alert',
        kicker: '17 · CYBERSECURITY',
        durationMs: 17000,
        archetype: 'hero-hook',
        narration:
          'A message arrives. It says your account needs attention. There is a familiar logo, a warning, and a button that says act now. You tap it because you think the message is real.',
        captionText: 'An urgent alert pushes you to tap before you check.',
        visualDirection: 'Noir spotlight on a fictional "Northstar Account" warning card with an urgent button.',
        cameraMove: 'camera-push-in',
        transition: 'flash-flare',
        requiredAssets: ['fictional-alert'],
        useLightCone: 'flashlight',
        stampText: 'URGENT? PAUSE.',
      },
      {
        id: 's2',
        title: 'The Lookalike Sign-In Screen',
        kicker: 'DECEPTIVE CLONE',
        durationMs: 17000,
        archetype: 'comparison-split',
        narration:
          'The page looks convincing. It asks you to sign in. You enter your password. But the page is not the service you expected. It is a fake designed to collect what you typed.',
        captionText: 'A convincing lookalike screen captures whatever you type.',
        visualDirection: 'Clean comparison between official account.example.test and a lookalike misspelling.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['lookalike-compare'],
        comparisonCards: [
          { title: 'Real Service (Fictional)', detail: 'https://account.example.test', badge: 'EXPECTED', color: '#22c55e' },
          { title: 'Lookalike Trap (Fictional)', detail: 'https://acc0unt-alert.example.invalid', badge: 'LOOKALIKE', color: '#ef4444' },
        ],
      },
      {
        id: 's3',
        title: 'Social Engineering Over Code',
        kicker: 'WHAT PHISHING IS',
        durationMs: 19000,
        archetype: 'data-telemetry',
        narration:
          'This is phishing: an attempt to trick someone into revealing information or taking an unsafe action. The attacker does not always need to break through sophisticated technology. Sometimes they only need a believable story and catch someone at the wrong moment.',
        captionText: 'Phishing exploits timing and trust rather than breaking encryption.',
        visualDirection: 'Redacted-style suspense reveal highlighting believable story + rushed moment.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['phishing-concept'],
        stampText: 'BELIEVABLE STORY',
      },
      {
        id: 's4',
        title: 'Spot the Subtle Warning Signs',
        kicker: 'INSPECT THE CLUES',
        durationMs: 19000,
        archetype: 'process-flow',
        narration:
          'The warning signs can be subtle. The sender address may be unfamiliar. The web address may contain a small spelling change. The message may create pressure by claiming your account will be closed or a payment will fail.',
        captionText: 'Check the sender, inspect spelling changes, and question artificial urgency.',
        visualDirection: 'Inspection checklist spotlighting three classic phishing clues.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['warning-clues'],
        checklistItems: [
          { text: 'Unfamiliar sender domain', status: 'fail' },
          { text: 'Subtle spelling swap in URL', status: 'fail' },
          { text: 'Artificial threat ("closed in 1 hour")', status: 'fail' },
        ],
      },
      {
        id: 's5',
        title: 'Safer Verification Habits',
        kicker: 'DEFEND YOURSELF',
        durationMs: 14000,
        archetype: 'cutaway-cross-section',
        narration:
          'A safer habit is to pause before tapping. Open the service through its official app or type its known address yourself. Do not rely on a link inside an unexpected warning. Use unique passwords and multi-factor authentication where available.',
        captionText: 'Open the official app directly, use unique passwords, and enable MFA.',
        visualDirection: 'Three layered defense shields replacing alarm red with calm verified control.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['safe-habits'],
        cutawayStrata: [
          { label: '1. Pause Before Tapping', sublabel: 'Never rush from an unexpected warning link', color: '#0f766e', ratio: 0.33, pattern: 'grid' },
          { label: '2. Open Official App Directly', sublabel: 'Type the known web address yourself', color: '#15803d', ratio: 0.34, pattern: 'circuit' },
          { label: '3. Unique Passwords + MFA', sublabel: 'Second factor stops stolen credentials', color: '#1e293b', ratio: 0.33, pattern: 'solid' },
        ],
        stampText: 'VERIFY DIRECTLY',
      },
      {
        id: 's6',
        title: 'If You Already Typed It',
        kicker: 'RECOVERY STEPS',
        durationMs: 13000,
        archetype: 'comparison-split',
        narration:
          'If you have already entered your password on a suspicious page, change it through the real service and review your account security.',
        captionText: 'Already entered it? Change your password on the real site right away.',
        visualDirection: 'Two calm recovery steps: reset password via official app + review active sessions.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['recovery-card'],
        comparisonCards: [
          { title: '1. Change Password', detail: 'Sign in through the real official app or URL', badge: 'IMMEDIATE', color: '#22c55e' },
          { title: '2. Review Security', detail: 'Check active sessions & enable MFA', badge: 'PROTECT', color: '#38bdf8' },
        ],
      },
      {
        id: 's7',
        title: 'You Are Allowed to Slow Down',
        kicker: 'CYBERSECURITY',
        durationMs: 14000,
        archetype: 'cinematic-finale',
        narration: 'Urgency is a tool. You are allowed to slow down.',
        captionText: 'Urgency is a tool. You are allowed to slow down.',
        visualDirection: 'Stark, memorable noir closing title with calm steady light.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['noir-finale'],
      },
    ],
  },

  {
    number: '18',
    id: 'story-18-what-happens-barcode-scanned',
    category: 'general',
    subCategory: 'GENERAL · RETAIL TECHNOLOGY',
    title: 'What Happens When a Barcode Is Scanned?',
    hook: 'A quick beep at the checkout can update much more than the price on a screen.',
    visualDirection:
      'Show barcode scan, code decoding, product database lookup, checkout, payment, receipt and stock update in a retail system.',
    recommendedStyleId: 'stylised-technical-process',
    sourceAccuracyNote: 'For common retail linear identifiers such as GTIN/EAN, the barcode encodes an identifier; point-of-sale software decodes it and retrieves product information from a retailer database. Pricing, tax, inventory and post-sale updates depend on each retailer’s systems and integrations; the workflow shown is illustrative, not universal.',
    fullScript: [
      'A cashier moves a product across a scanner. Beep. The item appears on the screen, the price is added, and the checkout moves on. It looks like the barcode contains the product’s entire story. Usually, it does not.',
      'A barcode is typically an identifier. The scanner reads the pattern and converts it into a number or code. The checkout system uses that identifier to look up a product record in a database.',
      'That record can contain the product name, description, price, tax category, and other information the retailer needs. The checkout then adds the item to the transaction.',
      'After payment is completed, the sale can trigger other updates. The system may reduce the recorded stock quantity, add the transaction to sales reports, and help the store understand which products are moving quickly.',
      'But the scanner alone does not know whether a shelf is empty or whether the database is correct. The quality of the result depends on accurate product records, reliable stock processes, and proper handling of returns, damaged goods, and deliveries.',
      'Modern retail is more than a till and a beep. It is a connection between physical products, identifiers, databases, payments, and inventory operations.',
      'The scanner reads a code. The system behind it turns that code into a business transaction.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0f172a', '#06b6d4', '#f43f5e', '#10b981', '#f8fafc'],
      lighting: 'Crisp studio retail-tech lighting with laser-red scan sweep and cyan database nodes.',
      cameraMotif: 'Snappy linear pans following a barcode ID from checkout laser into inventory ledgers.',
      soundDesign: 'Iconic checkout beep, crisp database lookup tick, clean receipt print swish.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'One Quick Beep at Checkout',
        kicker: '18 · RETAIL TECHNOLOGY',
        durationMs: 17000,
        archetype: 'hero-hook',
        narration:
          'A cashier moves a product across a scanner. Beep. The item appears on the screen, the price is added, and the checkout moves on. It looks like the barcode contains the product’s entire story. Usually, it does not.',
        captionText: 'Beep. The barcode rarely stores the price—it points to a database.',
        visualDirection: 'Macro barcode stripes swept by a crimson optical beam resolving into a numeric ID.',
        cameraMove: 'camera-push-in',
        transition: 'flash-flare',
        requiredAssets: ['barcode-scan'],
        caliperMeasurement: 'GTIN-13 ID',
        caliperLabel: 'PRODUCT IDENTIFIER',
      },
      {
        id: 's2',
        title: 'Pattern → Number → Database Lookup',
        kicker: 'IDENTIFIER LOOKUP',
        durationMs: 17000,
        archetype: 'process-flow',
        narration:
          'A barcode is typically an identifier. The scanner reads the pattern and converts it into a number or code. The checkout system uses that identifier to look up a product record in a database.',
        captionText: 'Scanner converts bars into an ID; the till looks up the product record.',
        visualDirection: 'Three-stage lookup pipeline from optical pattern to database record.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['lookup-flow'],
        checklistItems: [
          { text: '1. Scanner decodes dark & light bars to digits', status: 'done' },
          { text: '2. POS queries retail product database', status: 'done' },
          { text: '3. Matching product record returns to till', status: 'done' },
        ],
      },
      {
        id: 's3',
        title: 'Inside the Product Record',
        kicker: 'DATABASE FIELDS',
        durationMs: 16000,
        archetype: 'cutaway-cross-section',
        narration:
          'That record can contain the product name, description, price, tax category, and other information the retailer needs. The checkout then adds the item to the transaction.',
        captionText: 'Name, description, price, and tax category live in the retailer’s database.',
        visualDirection: 'Clean sectional record cutaway displaying structured retail fields.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['product-record'],
        cutawayStrata: [
          { label: 'Name & Description', sublabel: 'Shown on till screen & customer receipt', color: '#0284c7', ratio: 0.34, pattern: 'grid' },
          { label: 'Price & Tax Category', sublabel: 'Calculated live at checkout', color: '#0d9488', ratio: 0.33, pattern: 'circuit' },
          { label: 'SKU & Stock Link', sublabel: 'Connects sale to branch inventory', color: '#1e293b', ratio: 0.33, pattern: 'solid' },
        ],
      },
      {
        id: 's4',
        title: 'Downstream Updates After Payment',
        kicker: 'POST-SALE RIPPLE',
        durationMs: 19000,
        archetype: 'data-telemetry',
        narration:
          'After payment is completed, the sale can trigger other updates. The system may reduce the recorded stock quantity, add the transaction to sales reports, and help the store understand which products are moving quickly.',
        captionText: 'Payment triggers stock deduction, sales reporting, and demand trends.',
        visualDirection: 'Live counter decrementing stock by 1 while updating sales velocity bars.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['stock-update'],
        metricLabel: 'RECORDED STOCK',
        metricFrom: 48,
        metricTo: 47,
        metricUnit: 'units',
        chartData: [
          { label: 'Inventory -1', value: 94, color: '#06b6d4' },
          { label: 'Sales Report', value: 78, color: '#10b981' },
          { label: 'Velocity Signal', value: 62, color: '#f59e0b' },
        ],
      },
      {
        id: 's5',
        title: 'Why Data Hygiene Still Matters',
        kicker: 'BEYOND THE SCANNER',
        durationMs: 20000,
        archetype: 'comparison-split',
        narration:
          'But the scanner alone does not know whether a shelf is empty or whether the database is correct. The quality of the result depends on accurate product records, reliable stock processes, and proper handling of returns, damaged goods, and deliveries.',
        captionText: 'A scanner cannot see an empty shelf—accurate processes keep records true.',
        visualDirection: 'Comparison between optical scanning alone and disciplined stock/returns hygiene.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['data-hygiene'],
        comparisonCards: [
          { title: 'Scanner Alone', detail: 'Reads digits—cannot verify physical shelf accuracy', badge: 'INPUT ONLY', color: '#64748b' },
          { title: 'Stock Discipline', detail: 'Accurate deliveries, counts, returns & damage logs', badge: 'RELIABLE DATA', color: '#10b981' },
        ],
      },
      {
        id: 's6',
        title: 'Connecting Physical & Digital Retail',
        kicker: 'CONNECTED OPERATIONS',
        durationMs: 16000,
        archetype: 'process-flow',
        narration:
          'Modern retail is more than a till and a beep. It is a connection between physical products, identifiers, databases, payments, and inventory operations.',
        captionText: 'Physical products, identifiers, databases, payments, and inventory linked.',
        visualDirection: 'Five connected operational nodes pulsing cleanly in sequence.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['retail-chain'],
        checklistItems: [
          { text: 'Physical product & barcode identifier', status: 'done' },
          { text: 'Product catalog database & payment till', status: 'done' },
          { text: 'Branch inventory & replenishment operations', status: 'done' },
        ],
      },
      {
        id: 's7',
        title: 'Turning a Code Into a Transaction',
        kicker: 'RETAIL TECHNOLOGY',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration: 'The scanner reads a code. The system behind it turns that code into a business transaction.',
        captionText: 'The scanner reads a code. The system turns it into a transaction.',
        visualDirection: 'Crisp closing frame resolving barcode stripes into a clean verified receipt emblem.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['retail-finale'],
      },
    ],
  },

  {
    number: '19',
    id: 'story-19-can-sunshine-power-city-after-dark',
    category: 'general',
    subCategory: 'GENERAL · CLEAN ENERGY',
    title: 'Can Sunshine Power a City After Dark?',
    hook: 'Solar panels generate electricity in daylight. What happens when the sun goes down?',
    visualDirection:
      'Show rooftop solar at midday, batteries charging, sunset, stored energy discharging, and grid balancing with other generation and transmission.',
    recommendedStyleId: 'flat-storybook-geometric',
    sourceAccuracyNote: GENERAL_GROUNDING,
    fullScript: [
      'At midday, sunlight falls across a rooftop. Solar panels convert some of that light into electricity. Homes use the power, and extra energy may be stored or sent into the grid.',
      'But then evening arrives. The sun drops below the horizon. The panels produce less and eventually stop generating. The city, however, keeps using electricity.',
      'So can sunshine power a city after dark?',
      'It can be part of the answer, but the system needs ways to balance time. Batteries can store some electricity generated during the day and release it later. Other forms of generation can provide power when solar output falls. Electricity networks can connect regions with different weather and demand patterns.',
      'The challenge is not only producing enough energy over a whole day. It is matching supply to demand minute by minute. Homes, offices, factories, and transport systems do not all use electricity at the same time.',
      'A reliable system combines several tools: solar generation, storage, flexible demand, transmission, forecasting, and other sources of electricity. Each has limits, costs, and practical requirements.',
      'Solar power can make a major contribution when paired with the infrastructure needed to manage variability. A city does not run on panels alone.',
      'The future of clean electricity is a coordinated system that makes different sources work together—through the day and through the night.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0f172a', '#f59e0b', '#38bdf8', '#10b981', '#fef3c7'],
      lighting: 'Geometric day-to-dusk sky shifts transitioning from midday gold to illuminated city night.',
      cameraMotif: 'Smooth horizontal time-of-day sweeps across sunlit rooftops, battery banks, and night skylines.',
      soundDesign: 'Warm sunlit synth chord shifting into calm nocturnal electronic pulse.',
      characters: [],
    },
    scenes: [
      {
        id: 's1',
        title: 'Midday Sun on the Rooftops',
        kicker: '19 · CLEAN ENERGY',
        durationMs: 17000,
        archetype: 'hero-hook',
        narration:
          'At midday, sunlight falls across a rooftop. Solar panels convert some of that light into electricity. Homes use the power, and extra energy may be stored or sent into the grid.',
        captionText: 'Midday panels power homes and feed extra electricity to storage and the grid.',
        visualDirection: 'Geometric sunlit rooftops charging glowing golden energy gauges.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['midday-solar'],
        useLightCone: 'vertical-shaft',
        metricLabel: 'MIDDAY OUTPUT',
        metricFrom: 20,
        metricTo: 100,
        metricUnit: '%',
      },
      {
        id: 's2',
        title: 'Sunset Meets Evening Demand',
        kicker: 'THE EVENING QUESTION',
        durationMs: 17000,
        archetype: 'comparison-split',
        narration:
          'But then evening arrives. The sun drops below the horizon. The panels produce less and eventually stop generating. The city, however, keeps using electricity. So can sunshine power a city after dark?',
        captionText: 'Sunset drops solar output to zero while the city stays awake.',
        visualDirection: 'Dusk skyline contrasting falling solar generation with lit evening city windows.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['dusk-demand'],
        comparisonCards: [
          { title: 'Solar Panels at Dusk', detail: 'Output tapers off as the sun sets', badge: 'FALLING', color: '#f59e0b' },
          { title: 'Evening City Demand', detail: 'Homes, transit & lights stay active', badge: 'PEAK LOAD', color: '#38bdf8' },
        ],
      },
      {
        id: 's3',
        title: 'Balancing Time Across the Grid',
        kicker: 'STORAGE & INTERCONNECTION',
        durationMs: 22000,
        archetype: 'cutaway-cross-section',
        narration:
          'It can be part of the answer, but the system needs ways to balance time. Batteries can store some electricity generated during the day and release it later. Other forms of generation can provide power when solar output falls. Electricity networks can connect regions with different weather and demand patterns.',
        captionText: 'Batteries, complementary generation, and regional grids bridge the night.',
        visualDirection: 'Three-layer grid resilience diagram: Battery Storage, Firm Complementary Generation, and Regional Transmission.',
        cameraMove: 'camera-push-in',
        transition: 'grid-zoom',
        requiredAssets: ['time-balance-layers'],
        cutawayStrata: [
          { label: 'Battery Energy Storage', sublabel: 'Charges at midday, discharges after sunset', color: '#10b981', ratio: 0.34, pattern: 'circuit' },
          { label: 'Complementary Generation', sublabel: 'Supplies steady power when sun drops', color: '#0284c7', ratio: 0.33, pattern: 'grid' },
          { label: 'Regional Transmission Links', sublabel: 'Shares power across weather zones', color: '#6366f1', ratio: 0.33, pattern: 'solid' },
        ],
        fluidLevel: 0.78,
      },
      {
        id: 's4',
        title: 'Matching Minute by Minute',
        kicker: 'LOAD PROFILES',
        durationMs: 17000,
        archetype: 'data-telemetry',
        narration:
          'The challenge is not only producing enough energy over a whole day. It is matching supply to demand minute by minute. Homes, offices, factories, and transport systems do not all use electricity at the same time.',
        captionText: 'Supply must match demand minute by minute across homes, offices & transit.',
        visualDirection: 'Multi-sector demand bar visualization across morning, midday, evening, and night.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['minute-demand'],
        chartData: [
          { label: 'Homes', value: 78, color: '#f59e0b' },
          { label: 'Offices', value: 64, color: '#38bdf8' },
          { label: 'Industry', value: 85, color: '#6366f1' },
          { label: 'Transit', value: 52, color: '#10b981' },
        ],
      },
      {
        id: 's5',
        title: 'A Coordinated Toolkit',
        kicker: 'RELIABLE MIX',
        durationMs: 18000,
        archetype: 'process-flow',
        narration:
          'A reliable system combines several tools: solar generation, storage, flexible demand, transmission, forecasting, and other sources of electricity. Each has limits, costs, and practical requirements.',
        captionText: 'Solar, storage, flexible demand, transmission & forecasting work together.',
        visualDirection: 'Balanced systems checklist noting every tool has practical trade-offs.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['energy-toolkit'],
        checklistItems: [
          { text: 'Solar generation + weather forecasting', status: 'done' },
          { text: 'Battery & grid-scale energy storage', status: 'done' },
          { text: 'Flexible demand & regional transmission', status: 'done' },
          { text: 'Complementary firm electricity sources', status: 'done' },
        ],
      },
      {
        id: 's6',
        title: 'Not Panels Alone',
        kicker: 'MANAGING VARIABILITY',
        durationMs: 14000,
        archetype: 'data-telemetry',
        narration:
          'Solar power can make a major contribution when paired with the infrastructure needed to manage variability. A city does not run on panels alone.',
        captionText: 'A city does not run on panels alone—infrastructure manages variability.',
        visualDirection: 'Clean stability readout confirming balanced 24-hour grid supply.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['variability-balance'],
        metricLabel: '24-HOUR GRID CONTINUITY',
        metricFrom: 0,
        metricTo: 24,
        metricUnit: 'hrs',
        stampText: 'COORDINATED GRID',
      },
      {
        id: 's7',
        title: 'Through the Day and Through the Night',
        kicker: 'CLEAN ELECTRICITY',
        durationMs: 15000,
        archetype: 'cinematic-finale',
        narration:
          'The future of clean electricity is a coordinated system that makes different sources work together—through the day and through the night.',
        captionText: 'A coordinated clean grid—through the day and through the night.',
        visualDirection: 'Geometric day-and-night horizon glowing harmoniously across an illuminated skyline.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['solar-finale'],
      },
    ],
  },

  {
    number: '20',
    id: 'story-20-yesterdays-food-tomorrows-energy',
    category: 'general',
    subCategory: 'GENERAL · FOOD + CIRCULAR ECONOMY',
    title: "Can Yesterday's Food Become Tomorrow's Energy?",
    hook: 'Food scraps in a bin may contain energy that can be recovered instead of wasted.',
    visualDirection:
      'Show food scraps entering an anaerobic digestion tank, microbes breaking down material, biogas collection and safe handling of digestate. Include sorting and treatment steps.',
    recommendedStyleId: 'playful-2d-character',
    sourceAccuracyNote: GENERAL_GROUNDING,
    fullScript: [
      'A restaurant closes for the night. Vegetable peelings, leftover food, and other organic scraps are collected and thrown away. But those scraps still contain energy.',
      'In the right system, some food waste can become biogas through anaerobic digestion. It happens inside a sealed tank where microorganisms break down organic material without oxygen.',
      'As the material decomposes, the process produces a gas mixture containing methane and carbon dioxide. The gas can be collected. After appropriate cleaning and treatment, it may be used to produce heat or electricity, or upgraded for other uses depending on the facility.',
      'The remaining material, called digestate, may contain nutrients. It still needs careful treatment and quality checks before it can be used safely as a soil amendment.',
      'This is not a magic bin that turns every leftover into free power. The process needs sorting, reliable collection, controlled conditions, trained operators, and proper management of the gas and by-products.',
      'It also works best as part of a wider waste strategy. Preventing avoidable food waste comes first. Reuse and redistribution may be better for edible food. Anaerobic digestion can help recover value from suitable organic waste that cannot be used in other ways.',
      'Instead of seeing every scrap as something to throw away, we can ask what useful resource remains—and how to recover it responsibly.',
    ].join('\n\n'),
    productionBible: {
      palette: ['#0d2e26', '#10b981', '#f59e0b', '#38bdf8', '#f8fafc'],
      lighting: 'Bright circular-economy botanical greens and warm amber biogas glows.',
      cameraMotif: 'Friendly cross-section descents into a sealed anaerobic digester tank.',
      soundDesign: 'Gentle bubbling tank texture, crisp kitchen chop, warm acoustic pulse.',
      characters: [
        {
          id: 'operator',
          name: 'Chef & Plant Guide (Fictional)',
          role: 'Friendly guide introducing food waste sorting and responsible recovery',
          style: 'playful-cartoon',
          primaryColor: '#10b981',
          secondaryColor: '#0f172a',
          accentColor: '#f59e0b',
          prop: 'clipboard',
        },
      ],
    },
    scenes: [
      {
        id: 's1',
        title: 'Energy Left in the Kitchen Bin',
        kicker: '20 · CIRCULAR ECONOMY',
        durationMs: 16000,
        archetype: 'character-explainer',
        narration:
          'A restaurant closes for the night. Vegetable peelings, leftover food, and other organic scraps are collected and thrown away. But those scraps still contain energy.',
        captionText: 'Organic kitchen scraps still hold recoverable chemical energy.',
        visualDirection: 'Friendly character beside sorted organic kitchen peelings glowing softly.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['kitchen-scraps'],
        characterId: 'operator',
        characterPose: 'present',
        characterExpression: 'curious',
      },
      {
        id: 's2',
        title: 'Inside the Sealed Anaerobic Tank',
        kicker: 'ANAEROBIC DIGESTION',
        durationMs: 18000,
        archetype: 'cutaway-cross-section',
        narration:
          'In the right system, some food waste can become biogas through anaerobic digestion. It happens inside a sealed tank where microorganisms break down organic material without oxygen.',
        captionText: 'Inside a sealed, oxygen-free tank, microbes break down organic waste.',
        visualDirection: 'Illustrative cutaway of a sealed anaerobic digester tank with rising biogas bubbles.',
        cameraMove: 'camera-push-in',
        transition: 'iris-wipe',
        requiredAssets: ['digester-cutaway'],
        cutawayStrata: [
          { label: 'Biogas Dome (CH₄ + CO₂)', sublabel: 'Collected at top of sealed tank', color: '#f59e0b', ratio: 0.28, pattern: 'grid' },
          { label: 'Active Microbial Slurry (No O₂)', sublabel: 'Microorganisms digest organic scraps', color: '#059669', ratio: 0.42, pattern: 'organic' },
          { label: 'Nutrient-Rich Digestate Base', sublabel: 'Sent for treatment & quality checks', color: '#78350f', ratio: 0.3, pattern: 'rock' },
        ],
        fluidLevel: 0.7,
        stampText: 'SEALED · NO OXYGEN',
      },
      {
        id: 's3',
        title: 'Capturing & Cleaning Biogas',
        kicker: 'BIOGAS RECOVERY',
        durationMs: 19000,
        archetype: 'process-flow',
        narration:
          'As the material decomposes, the process produces a gas mixture containing methane and carbon dioxide. The gas can be collected. After appropriate cleaning and treatment, it may be used to produce heat or electricity, or upgraded for other uses depending on the facility.',
        captionText: 'Collected biogas is cleaned and treated before producing heat or power.',
        visualDirection: 'Four-stage treatment pipeline from raw biogas to cleaned energy output.',
        cameraMove: 'camera-pan',
        transition: 'wipe-left',
        requiredAssets: ['biogas-treatment'],
        checklistItems: [
          { text: 'Capture methane + CO₂ gas mixture', status: 'done' },
          { text: 'Clean & scrub impurities safely', status: 'done' },
          { text: 'Generate heat, power, or upgraded fuel', status: 'done' },
        ],
      },
      {
        id: 's4',
        title: 'Safe Handling of Digestate',
        kicker: 'NUTRIENT RECOVERY',
        durationMs: 16000,
        archetype: 'comparison-split',
        narration:
          'The remaining material, called digestate, may contain nutrients. It still needs careful treatment and quality checks before it can be used safely as a soil amendment.',
        captionText: 'Digestate needs treatment and quality checks before safe soil use.',
        visualDirection: 'Side-by-side cards pairing Treated Biogas Output and Quality-Checked Soil Amendment.',
        cameraMove: 'camera-push-in',
        transition: 'slide-up',
        requiredAssets: ['digestate-checks'],
        comparisonCards: [
          { title: 'Raw Digestate', detail: 'Requires treatment & laboratory quality checks', badge: 'TEST FIRST', color: '#f59e0b' },
          { title: 'Checked Soil Amendment', detail: 'Returns nutrients responsibly to soil', badge: 'SAFE USE', color: '#10b981' },
        ],
      },
      {
        id: 's5',
        title: 'Not a Magic Bin',
        kicker: 'REAL-WORLD REQUIREMENTS',
        durationMs: 18000,
        archetype: 'process-flow',
        narration:
          'This is not a magic bin that turns every leftover into free power. The process needs sorting, reliable collection, controlled conditions, trained operators, and proper management of the gas and by-products.',
        captionText: 'Requires sorting, reliable collection, controlled conditions & trained operators.',
        visualDirection: 'Honest operational checklist emphasizing sorting and trained facility control.',
        cameraMove: 'camera-pan',
        transition: 'grid-zoom',
        requiredAssets: ['plant-requirements'],
        checklistItems: [
          { text: 'Clean source sorting (remove plastics)', status: 'done' },
          { text: 'Controlled temperature & sealed safety', status: 'done' },
          { text: 'Trained operators managing gas & by-products', status: 'done' },
        ],
      },
      {
        id: 's6',
        title: 'Prevention Always Comes First',
        kicker: 'WASTE HIERARCHY',
        durationMs: 19000,
        archetype: 'data-telemetry',
        narration:
          'It also works best as part of a wider waste strategy. Preventing avoidable food waste comes first. Reuse and redistribution may be better for edible food. Anaerobic digestion can help recover value from suitable organic waste that cannot be used in other ways.',
        captionText: '1. Prevent waste. 2. Redistribute edible food. 3. Recover scraps via digestion.',
        visualDirection: 'Priority hierarchy bar chart ranking Prevention > Redistribution > Anaerobic Recovery.',
        cameraMove: 'camera-push-in',
        transition: 'match-dissolve',
        requiredAssets: ['waste-hierarchy'],
        chartData: [
          { label: '1. Prevent Waste', value: 100, color: '#10b981' },
          { label: '2. Redistribute', value: 75, color: '#38bdf8' },
          { label: '3. Recover Energy', value: 50, color: '#f59e0b' },
        ],
      },
      {
        id: 's7',
        title: 'Recover Resources Responsibly',
        kicker: 'CIRCULAR ECONOMY',
        durationMs: 14000,
        archetype: 'cinematic-finale',
        narration:
          'Instead of seeing every scrap as something to throw away, we can ask what useful resource remains—and how to recover it responsibly.',
        captionText: 'Ask what useful resource remains—and recover it responsibly.',
        visualDirection: 'Clean circular-economy closing frame linking organic loop and calm warm glow.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: ['circular-finale'],
      },
    ],
  },

  {
    number: '21',
    id: 'story-21-the-accidental-discovery',
    category: 'general',
    subCategory: 'SCIENCE · MEDICAL HISTORY',
    title: 'The Accidental Discovery: The Drug That Wasn’t Supposed to Do That',
    hook: 'A medicine designed for the heart did not deliver the breakthrough researchers expected. Then clinical observations pointed to something no one had set out to find.',
    visualDirection: 'A premium illustrated science documentary tracing sildenafil from an angina research programme through an unexpected clinical observation, a scientific explanation, a research pivot and its March 1998 FDA approval. Use cinematic editorial illustration, archival dossier motifs, precise molecular visualisation and a restrained final blue-tablet reveal. This is an illustrative reconstruction, not archival footage.',
    recommendedStyleId: 'cinematic-illustrated-realism',
    sourceAccuracyNote: 'Historical account grounded in Nature Reviews Drug Discovery (2006), the Canadian court record concerning Pfizer evidence, the FDA NDA 20-895 review, EMA records and the 1998 New England Journal of Medicine clinical trial. Sildenafil research began as a cardiovascular/angina programme. Early clinical studies produced unexpected reports of erections; do not invent a single eureka moment, named patient, dialogue, lab note or exact reconstructed scene. The PDE5/cGMP explanation is a simplified scientific visualisation. FDA approval was 27 March 1998; European authorisation followed later in 1998. All visuals are illustrative, not archival.',
    fullScript: [
      'In the late 1980s, researchers at Pfizer were investigating a new way to treat angina: the chest pain that can happen when the heart does not receive enough oxygen-rich blood.',
      'Their compound, known during development as UK-92,480, was designed to affect an enzyme involved in the chemistry of blood vessels. The hope was a better cardiovascular treatment.',
      'But the results did not deliver the breakthrough the programme had been built to find. Then, during early clinical studies, volunteers reported an unexpected effect: erections.',
      'It was not a joke, and it was not a ready-made medicine. It was a signal worth investigating. Researchers followed the evidence toward a different medical problem.',
      'The biology offered a plausible explanation. By inhibiting PDE5, sildenafil helps preserve cyclic GMP, a signalling molecule involved in smooth-muscle relaxation and increased blood flow.',
      'The research direction changed. A compound developed in a cardiovascular programme was now being studied for erectile dysfunction.',
      'After further clinical testing, the United States approved sildenafil on 27 March 1998. The little blue tablet would become known around the world as Viagra.',
      'Its origin is a lesson in discovery: sometimes progress begins when researchers pay attention to a result they were not looking for.'
    ].join('\n\n'),
    productionBible: {
      palette: ['#071426', '#142b46', '#d7d0c4', '#f4efe6', '#2878c8'],
      lighting: 'Cinematic chiaroscuro with warm archival practicals, cool clinical fill and restrained electric-blue highlights reserved for the final act.',
      cameraMotif: 'Measured documentary push-ins, macro inserts, slow pans across evidence, precise molecular orbits and a single controlled product-reveal orbit.',
      soundDesign: 'Quiet laboratory room tone, paper and glass textures, a restrained low pulse, subtle molecular shimmer and a confident but understated final swell.',
      characters: []
    },
    scenes: [
      {
        id: 's1',
        title: 'The Question Was Angina',
        kicker: '01 · THE ORIGINAL TARGET',
        durationMs: 12000,
        archetype: 'hero-hook',
        narration: 'In the late 1980s, researchers at Pfizer were investigating a new way to treat angina: the chest pain that can happen when the heart does not receive enough oxygen-rich blood.',
        captionText: 'The research began with angina—not erectile dysfunction.',
        beats: [
          { id: 'angina-wide', startOffsetMs: 0, durationMs: 3000, purpose: 'establish', shotType: 'wide', cameraAction: 'push-in', visualEvent: 'Reveal the early research laboratory and establish its warm archival light.', captionChunk: 'The research began with angina.', lensMm: 35, movementSpeed: 'slow', focusTarget: 'research bench', sfxCue: 'ambient-swell' },
          { id: 'heart-medium', startOffsetMs: 3000, durationMs: 3000, purpose: 'detail', shotType: 'medium', cameraAction: 'pan-right', visualEvent: 'Move toward a clear heart and blood-vessel research diagram.', captionChunk: 'A cardiovascular research question.', lensMm: 50, movementSpeed: 'slow', focusTarget: 'heart diagram' },
          { id: 'lab-insert', startOffsetMs: 6000, durationMs: 3000, purpose: 'detail', shotType: 'insert', cameraAction: 'push-in', visualEvent: 'Show glassware and an open research notebook as tangible laboratory evidence.', captionChunk: 'A search for a better treatment.', lensMm: 85, cameraAngle: 'high', movementSpeed: 'slow', focusTarget: 'notebook and glassware', sfxCue: 'paper-flip' },
          { id: 'lab-settle', startOffsetMs: 9000, durationMs: 3000, purpose: 'transition', shotType: 'close-up', cameraAction: 'settle', visualEvent: 'Settle on the research notes before transitioning to the compound.', captionChunk: 'The original target was the heart.', lensMm: 85, movementSpeed: 'slow', focusTarget: 'research notes' }
        ],
        visualDirection: 'Illustrative early-1990s research laboratory at dawn. A clinical diagram of the heart and blood vessels sits beside glassware and a research notebook. Reveal the room from darkness with a narrow warm practical light; build a sense of serious scientific intent.',
        visualModality: 'illustration',
        animationDirection: 'Slow camera push-in; a thin light sweep reveals the heart diagram and laboratory instruments.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: ['microscope', 'medical-capsule', 'document-dossier'],
        environmentPreset: 'clinical-lab',
        timeOfDay: 'archival',
        illustrationPreset: 'microscope',
        titlePlacement: 'editorial-top',
        continuesLocationFromPrev: false,
        worldState: { id: 'research-lab', environmentPreset: 'clinical-lab', timeOfDay: 'archival', atmosphere: 'Quiet, focused early-morning research laboratory', persistentDetails: ['Amber glassware', 'Paper research notes', 'Cool clinical shadows with warm practical light'] }
      },
      {
        id: 's2',
        title: 'A Compound Takes Shape',
        kicker: '02 · UK-92,480',
        durationMs: 12000,
        archetype: 'cutaway-cross-section',
        narration: 'Their compound, known during development as UK-92,480, was designed to affect an enzyme involved in the chemistry of blood vessels. The hope was a better cardiovascular treatment.',
        captionText: 'UK-92,480: developed for a cardiovascular purpose.',
        beats: [
          { id: 'compound-vial', startOffsetMs: 0, durationMs: 3000, purpose: 'establish', shotType: 'wide', cameraAction: 'push-in', visualEvent: 'Introduce one amber research vial against a precise clinical background.', captionChunk: 'A compound takes shape.', lensMm: 50, movementSpeed: 'slow', focusTarget: 'amber vial' },
          { id: 'vial-detail', startOffsetMs: 3000, durationMs: 3000, purpose: 'detail', shotType: 'insert', cameraAction: 'punch-in', visualEvent: 'Move close to the vial label and reveal the development code UK-92,480.', captionChunk: 'UK-92,480.', lensMm: 100, movementSpeed: 'slow', focusTarget: 'vial label', sfxCue: 'typewriter' },
          { id: 'molecule-reveal', startOffsetMs: 6000, durationMs: 3000, purpose: 'reveal', shotType: 'close-up', cameraAction: 'pan-left', visualEvent: 'Transition into an abstract molecular model without inventing a chemical structure.', captionChunk: 'A target in blood-vessel signalling.', lensMm: 85, movementSpeed: 'slow', focusTarget: 'molecular model', threeAnimationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.24 }] },
          { id: 'compound-settle', startOffsetMs: 9000, durationMs: 3000, purpose: 'payoff', shotType: 'medium', cameraAction: 'settle', visualEvent: 'Hold the vial and molecular visual together to connect the compound to its intended cardiovascular purpose.', captionChunk: 'The hope was a cardiovascular treatment.', lensMm: 50, movementSpeed: 'slow', focusTarget: 'vial and molecule' }
        ],
        visualDirection: 'Macro illustrative study of an amber research vial and an elegant molecular model. Move from the vial into a clean scientific cutaway that suggests an enzyme target in blood-vessel signalling without inventing a chemical structure.',
        visualModality: 'realistic-3d',
        animationDirection: 'Slow macro orbit around the vial, then match-cut into a measured molecular rotation.',
        cameraMove: 'camera-orbit',
        transition: 'match-dissolve',
        requiredAssets: ['medical-capsule', 'microscope'],
        environmentPreset: 'microscopic-field',
        timeOfDay: 'clinical',
        illustrationPreset: 'medical-capsule',
        use3DVisual: 'medical-molecule',
        titlePlacement: 'minimal-whisper',
        worldState: { id: 'compound-study', environmentPreset: 'microscopic-field', timeOfDay: 'clinical', atmosphere: 'Precise, controlled scientific visualisation', persistentDetails: ['Amber vial motif', 'Cool blue molecular lighting'] }
      },
      {
        id: 's3',
        title: 'The Expected Breakthrough Did Not Arrive',
        kicker: '03 · THE SETBACK',
        durationMs: 9000,
        archetype: 'process-flow',
        narration: 'But the results did not deliver the breakthrough the programme had been built to find.',
        captionText: 'The cardiovascular programme was not delivering as hoped.',
        beats: [
          { id: 'results-desk', startOffsetMs: 0, durationMs: 3000, purpose: 'establish', shotType: 'overhead', cameraAction: 'pan-right', visualEvent: 'Return to the archival research desk with a clinical folder and unmarked chart.', captionChunk: 'The expected breakthrough did not arrive.', lensMm: 35, cameraAngle: 'overhead', movementSpeed: 'slow', focusTarget: 'research folder' },
          { id: 'paper-detail', startOffsetMs: 3000, durationMs: 3000, purpose: 'detail', shotType: 'insert', cameraAction: 'push-in', visualEvent: 'Track across paper evidence without fabricated data, values or clinical records.', captionChunk: 'The programme was not delivering as hoped.', lensMm: 85, cameraAngle: 'overhead', movementSpeed: 'slow', focusTarget: 'blank chart and notes', sfxCue: 'paper-flip' },
          { id: 'vial-pause', startOffsetMs: 6000, durationMs: 3000, purpose: 'transition', shotType: 'close-up', cameraAction: 'settle', visualEvent: 'Let the light fall away and leave the compound vial as the unresolved question.', captionChunk: 'The research question remained open.', lensMm: 85, movementSpeed: 'slow', focusTarget: 'amber vial' }
        ],
        visualDirection: 'Return to the research table. A chart and clinical folder sit under a cooler pool of light; the camera tracks across the papers and comes to rest on the compound vial. Do not fabricate data, numbers, clinical records or headlines.',
        visualModality: 'illustration',
        animationDirection: 'Slow lateral pan; the light falls away as the camera settles on the vial.',
        cameraMove: 'camera-pan',
        transition: 'fade',
        requiredAssets: ['document-dossier', 'archive-photo'],
        environmentPreset: 'archival-desk',
        timeOfDay: 'archival',
        illustrationPreset: 'document-dossier',
        timelineEvents: [
          { date: '1986', label: 'Sildenafil research begins', highlight: false },
          { date: 'Early 1990s', label: 'Angina programme disappoints', highlight: true }
        ],
        titlePlacement: 'lower-third-accent',
        continuesLocationFromPrev: false
      },
      {
        id: 's4',
        title: 'The Unexpected Observation',
        kicker: '04 · A DIFFERENT SIGNAL',
        durationMs: 13000,
        archetype: 'character-explainer',
        narration: 'Then, during early clinical studies, volunteers reported an unexpected effect: erections. It was not a joke, and it was not a ready-made medicine. It was a signal worth investigating.',
        captionText: 'An unexpected clinical observation changed the question.',
        beats: [
          { id: 'clipboard-establish', startOffsetMs: 0, durationMs: 3200, purpose: 'establish', shotType: 'medium', cameraAction: 'push-in', visualEvent: 'Show an anonymous clinical-study clipboard in a quiet, respectful research setting.', captionChunk: 'An unexpected observation.', lensMm: 50, movementSpeed: 'slow', focusTarget: 'clipboard' },
          { id: 'observation-insert', startOffsetMs: 3200, durationMs: 3300, purpose: 'detail', shotType: 'insert', cameraAction: 'punch-in', visualEvent: 'Focus on a neutral, non-identifying study note; do not depict invented records or dialogue.', captionChunk: 'A result researchers had not set out to find.', lensMm: 85, cameraAngle: 'high', movementSpeed: 'slow', focusTarget: 'study note', sfxCue: 'paper-flip' },
          { id: 'researcher-silhouette', startOffsetMs: 6500, durationMs: 3300, purpose: 'reveal', shotType: 'close-up', cameraAction: 'reframe-up', visualEvent: 'Rack focus from the clipboard to a fully clothed researcher considering the observation.', captionChunk: 'A signal worth investigating.', lensMm: 85, movementSpeed: 'slow', focusTarget: 'researcher silhouette' },
          { id: 'question-shift', startOffsetMs: 9800, durationMs: 3200, purpose: 'transition', shotType: 'wide', cameraAction: 'settle', visualEvent: 'Widen to show the research team returning to the evidence, not staging a eureka moment.', captionChunk: 'The question began to change.', lensMm: 35, movementSpeed: 'slow', focusTarget: 'research workspace' }
        ],
        visualDirection: 'Respectful, non-sexual illustrative reconstruction: a clinical trial clipboard, a researcher pausing to review an observation, and a quiet shift in attention. Keep all people anonymous and fully clothed. No comedy, nudity, sexualised imagery, invented dialogue or fabricated clinical records.',
        visualModality: 'illustration',
        animationDirection: 'Measured push-in on the clipboard, then a gentle rack-focus to the researcher’s thoughtful silhouette.',
        cameraMove: 'camera-push-in',
        transition: 'wipe-left',
        requiredAssets: ['person-doctor', 'document-dossier'],
        environmentPreset: 'clinical-lab',
        timeOfDay: 'clinical',
        illustrationPreset: 'person-doctor',
        titlePlacement: 'editorial-top',
        continuesLocationFromPrev: true
      },
      {
        id: 's5',
        title: 'Follow the Biology',
        kicker: '05 · PDE5 AND cGMP',
        durationMs: 14000,
        archetype: 'cutaway-cross-section',
        narration: 'The biology offered a plausible explanation. By inhibiting PDE5, sildenafil helps preserve cyclic GMP, a signalling molecule involved in smooth-muscle relaxation and increased blood flow.',
        captionText: 'PDE5 inhibition helps preserve the cGMP signal.',
        beats: [
          { id: 'pathway-establish', startOffsetMs: 0, durationMs: 3500, purpose: 'establish', shotType: 'wide', cameraAction: 'push-in', visualEvent: 'Establish a clean molecular signalling pathway with nitric oxide and cGMP labels.', captionChunk: 'Follow the biology.', lensMm: 35, movementSpeed: 'slow', focusTarget: 'signalling pathway' },
          { id: 'cgmp-detail', startOffsetMs: 3500, durationMs: 3500, purpose: 'detail', shotType: 'close-up', cameraAction: 'pan-right', visualEvent: 'Show cGMP signalling molecules moving along the pathway.', captionChunk: 'cGMP carries a signalling message.', lensMm: 85, movementSpeed: 'slow', focusTarget: 'cGMP molecules', threeAnimationBehaviors: [{ type: 'rotate', axis: 'y', speed: 0.2 }] },
          { id: 'pde5-mechanism', startOffsetMs: 7000, durationMs: 3500, purpose: 'contrast', shotType: 'insert', cameraAction: 'punch-in', visualEvent: 'Show PDE5 breaking down cGMP, then make that breakdown route visibly recede when inhibited.', captionChunk: 'PDE5 normally breaks cGMP down.', lensMm: 100, movementSpeed: 'slow', focusTarget: 'PDE5 enzyme', sfxCue: 'radar-ping' },
          { id: 'signal-preserved', startOffsetMs: 10500, durationMs: 3500, purpose: 'payoff', shotType: 'medium', cameraAction: 'settle', visualEvent: 'Show sildenafil inhibiting PDE5 so the cGMP signal persists longer.', captionChunk: 'Sildenafil helps preserve the signal.', lensMm: 50, movementSpeed: 'slow', focusTarget: 'persistent cGMP signal', sfxCue: 'ambient-swell' }
        ],
        visualDirection: 'Clear scientific visualisation: nitric-oxide signalling increases cGMP; PDE5 normally breaks cGMP down; sildenafil inhibits PDE5, allowing the signal to persist longer. Show the pathway as a simple elegant animated molecular system, not a literal anatomical claim.',
        visualModality: 'realistic-3d',
        animationDirection: 'Molecules move along a clean pathway; the PDE5 breakdown route dims while the cGMP signal remains visible.',
        cameraMove: 'camera-orbit',
        transition: 'zoom-cut',
        requiredAssets: ['science-dna', 'medical-capsule', 'microscope'],
        environmentPreset: 'microscopic-field',
        timeOfDay: 'clinical',
        illustrationPreset: 'science-dna',
        use3DVisual: 'medical-molecule',
        titlePlacement: 'integrated-left',
        continuesLocationFromPrev: false
      },
      {
        id: 's6',
        title: 'A New Research Direction',
        kicker: '06 · THE PIVOT',
        durationMs: 9000,
        archetype: 'process-flow',
        narration: 'The research direction changed. A compound developed in a cardiovascular programme was now being studied for erectile dysfunction.',
        captionText: 'The same compound. A new clinical question.',
        beats: [
          { id: 'research-pivot', startOffsetMs: 0, durationMs: 3000, purpose: 'establish', shotType: 'overhead', cameraAction: 'pan-right', visualEvent: 'Show the original cardiovascular research dossier and its familiar amber vial.', captionChunk: 'The research direction changed.', lensMm: 35, cameraAngle: 'overhead', movementSpeed: 'slow', focusTarget: 'original dossier' },
          { id: 'new-question', startOffsetMs: 3000, durationMs: 3000, purpose: 'contrast', shotType: 'insert', cameraAction: 'push-in', visualEvent: 'Introduce a second clinical research folder beside the same vial, making the new research question clear.', captionChunk: 'A new clinical question.', lensMm: 85, cameraAngle: 'overhead', movementSpeed: 'slow', focusTarget: 'new dossier', sfxCue: 'paper-flip' },
          { id: 'same-compound', startOffsetMs: 6000, durationMs: 3000, purpose: 'payoff', shotType: 'medium', cameraAction: 'settle', visualEvent: 'Frame both dossiers around the unchanged vial to make continuity unmistakable.', captionChunk: 'The compound remained the same.', lensMm: 50, movementSpeed: 'slow', focusTarget: 'amber vial' }
        ],
        visualDirection: 'A clean editorial transition from cardiovascular research notes to a new clinical research pathway. Keep the same vial and visual language so the audience understands this is a change in research direction, not a different compound.',
        visualModality: 'illustration',
        animationDirection: 'Camera glides from the original cardiovascular diagram to the new clinical dossier; a restrained blue accent enters.',
        cameraMove: 'camera-pan',
        transition: 'match-dissolve',
        requiredAssets: ['document-dossier', 'medical-capsule'],
        environmentPreset: 'archival-desk',
        timeOfDay: 'archival',
        illustrationPreset: 'document-dossier',
        titlePlacement: 'lower-third-accent',
        continuesLocationFromPrev: false
      },
      {
        id: 's7',
        title: '27 March 1998',
        kicker: '07 · APPROVAL AND AFTERMATH',
        durationMs: 21000,
        archetype: 'cinematic-finale',
        narration: 'After further clinical testing, the United States approved sildenafil on 27 March 1998. The little blue tablet would become known around the world as Viagra. Its origin is a lesson in discovery: sometimes progress begins when researchers pay attention to a result they were not looking for.',
        captionText: '27 March 1998 · FDA approval of Viagra.',
        beats: [
          { id: 'evidence-pages', startOffsetMs: 0, durationMs: 3500, purpose: 'establish', shotType: 'overhead', cameraAction: 'pan-right', visualEvent: 'Reveal regulatory review pages and a restrained date card; do not invent document text.', captionChunk: 'After further clinical testing.', lensMm: 35, cameraAngle: 'overhead', movementSpeed: 'slow', focusTarget: 'regulatory pages' },
          { id: 'approval-date', startOffsetMs: 3500, durationMs: 3500, purpose: 'reveal', shotType: 'close-up', cameraAction: 'push-in', visualEvent: 'Bring the date 27 March 1998 into sharp focus as the FDA approval milestone.', captionChunk: '27 March 1998.', lensMm: 85, movementSpeed: 'slow', focusTarget: 'approval date', sfxCue: 'stamp-thud' },
          { id: 'blue-tablet-reveal', startOffsetMs: 7000, durationMs: 3500, purpose: 'reveal', shotType: 'insert', cameraAction: 'pan-left', visualEvent: 'Only now reveal one small blue tablet on a dark reflective stage, without brand packaging or logo.', captionChunk: 'Sildenafil became known as Viagra.', lensMm: 100, movementSpeed: 'slow', focusTarget: 'single blue tablet' },
          { id: 'tablet-orbit', startOffsetMs: 10500, durationMs: 3500, purpose: 'detail', shotType: 'close-up', cameraAction: 'push-in', visualEvent: 'Make one controlled orbit around the tablet with restrained blue rim light.', captionChunk: 'A different medical purpose.', lensMm: 85, movementSpeed: 'slow', focusTarget: 'tablet edge' },
          { id: 'lesson-wide', startOffsetMs: 14000, durationMs: 3500, purpose: 'payoff', shotType: 'wide', cameraAction: 'pull-out', visualEvent: 'Pull back to connect the tablet, dossier and research notes in one composed historical tableau.', captionChunk: 'Progress can begin with an unexpected result.', lensMm: 50, movementSpeed: 'slow', focusTarget: 'complete tableau' },
          { id: 'final-hold', startOffsetMs: 17500, durationMs: 3500, purpose: 'transition', shotType: 'wide', cameraAction: 'settle', visualEvent: 'Resolve to a quiet final title frame with generous negative space and a subtle blue glow.', captionChunk: 'Pay attention to what the evidence reveals.', lensMm: 50, movementSpeed: 'slow', focusTarget: 'final title space', sfxCue: 'ambient-swell' }
        ],
        visualDirection: 'Evidence-led finale: journal pages and a restrained date card resolve into one iconic blue tablet on a dark reflective stage. The tablet appears only in the final act. End with generous negative space for the title. Do not generate a brand logo or packaging.',
        visualModality: 'illustration',
        animationDirection: 'Slow orbit around the single blue tablet; settle into a still final frame with a subtle blue rim light.',
        cameraMove: 'camera-orbit',
        transition: 'fade',
        requiredAssets: ['archive-photo', 'document-dossier', 'medical-capsule'],
        environmentPreset: 'studio-cyclorama',
        timeOfDay: 'night',
        illustrationPreset: 'medical-capsule',
        timelineEvents: [
          { date: '27 Mar 1998', label: 'FDA approves Viagra', highlight: true },
          { date: '1998', label: 'European authorisation follows', highlight: false }
        ],
        evidenceCards: [
          { title: 'FDA review', subtitle: 'NDA 20-895 · regulatory review', illustrationPreset: 'document-dossier' },
          { title: 'Clinical evidence', subtitle: '1998 peer-reviewed trial publication', illustrationPreset: 'archive-photo' }
        ],
        titlePlacement: 'minimal-whisper',
        continuesLocationFromPrev: false
      }
    ]
  },

];

// ============================================================================
// Creative Direction Enrichment, Natural Narration Pacing & Dual-Aspect Support
// ============================================================================

type CuratedTimeOfDay = NonNullable<MotionAiScenePlan['timeOfDay']>;

interface CuratedSceneDirectionSpec {
  environmentPreset: MotionEnvironmentPreset;
  timeOfDay?: CuratedTimeOfDay;
  illustrationPreset?: MotionIllustrationPreset;
  use3DVisual?: MotionAiScenePlan['use3DVisual'];
}

interface CuratedStoryDirectionSpec {
  defaultEnvironment: MotionEnvironmentPreset;
  defaultTimeOfDay: CuratedTimeOfDay;
  scenes: Record<string, CuratedSceneDirectionSpec>;
}

const CURATED_STORY_CREATIVE_DIRECTION: Record<string, CuratedStoryDirectionSpec> = {
  'story-01-same-medicine-different-prices': {
    defaultEnvironment: 'studio-cyclorama',
    defaultTimeOfDay: 'clinical',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'medical-capsule' },
      s2: { environmentPreset: 'studio-cyclorama', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule' },
      s3: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'document-dossier' },
      s4: { environmentPreset: 'studio-cyclorama', timeOfDay: 'clinical', illustrationPreset: 'document-dossier', use3DVisual: 'product-phone' },
      s5: { environmentPreset: 'studio-cyclorama', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule' },
      s6: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'medical-capsule' },
      s7: { environmentPreset: 'studio-cyclorama', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule' },
    },
  },
  'story-02-phone-tap-to-pharmacy-counter': {
    defaultEnvironment: 'clinical-lab',
    defaultTimeOfDay: 'clinical',
    scenes: {
      s1: { environmentPreset: 'studio-cyclorama', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule', use3DVisual: 'product-phone' },
      s2: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'document-dossier' },
      s3: { environmentPreset: 'studio-cyclorama', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule' },
      s4: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'document-dossier', use3DVisual: 'data-towers' },
      s5: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'clinical-lab', timeOfDay: 'day', illustrationPreset: 'medical-capsule' },
    },
  },
  'story-03-medicine-has-a-history': {
    defaultEnvironment: 'clinical-lab',
    defaultTimeOfDay: 'clinical',
    scenes: {
      s1: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule', use3DVisual: 'medical-molecule' },
      s2: { environmentPreset: 'archival-desk', timeOfDay: 'archival', illustrationPreset: 'document-dossier' },
      s3: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'microscope' },
      s4: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'document-dossier', use3DVisual: 'data-towers' },
      s5: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule' },
      s6: { environmentPreset: 'studio-cyclorama', timeOfDay: 'clinical', illustrationPreset: 'document-dossier' },
      s7: { environmentPreset: 'clinical-lab', timeOfDay: 'dusk', illustrationPreset: 'medical-capsule' },
    },
  },
  'story-04-work-behind-pharmacy-shelf': {
    defaultEnvironment: 'clinical-lab',
    defaultTimeOfDay: 'clinical',
    scenes: {
      s1: { environmentPreset: 'historical-town', timeOfDay: 'dusk', illustrationPreset: 'medical-capsule' },
      s2: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'document-dossier' },
      s3: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule' },
      s4: { environmentPreset: 'studio-cyclorama', timeOfDay: 'clinical', illustrationPreset: 'document-dossier', use3DVisual: 'product-phone' },
      s5: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'microscope' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'medical-capsule' },
    },
  },
  'story-05-when-a-search-isnt-enough': {
    defaultEnvironment: 'clinical-lab',
    defaultTimeOfDay: 'dusk',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'medical-capsule', use3DVisual: 'product-phone' },
      s2: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'document-dossier' },
      s3: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'document-dossier' },
      s4: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'microscope' },
      s5: { environmentPreset: 'studio-cyclorama', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule' },
      s6: { environmentPreset: 'night-storm', timeOfDay: 'night', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'clinical-lab', timeOfDay: 'day', illustrationPreset: 'medical-capsule' },
    },
  },
  'story-06-one-challenge-two-independent-people': {
    defaultEnvironment: 'chamber-hall',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'chamber-hall', timeOfDay: 'day', illustrationPreset: 'gavel-scales' },
      s2: { environmentPreset: 'archival-desk', timeOfDay: 'archival', illustrationPreset: 'document-dossier' },
      s3: { environmentPreset: 'chamber-hall', timeOfDay: 'day', illustrationPreset: 'gavel-scales' },
      s4: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier' },
      s5: { environmentPreset: 'chamber-hall', timeOfDay: 'day', illustrationPreset: 'parliament-dome' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'gavel-scales' },
      s7: { environmentPreset: 'chamber-hall', timeOfDay: 'day', illustrationPreset: 'gavel-scales' },
    },
  },
  'story-07-question-clock-decision': {
    defaultEnvironment: 'industrial-grid',
    defaultTimeOfDay: 'night',
    scenes: {
      s1: { environmentPreset: 'night-storm', timeOfDay: 'night', illustrationPreset: 'radar-beacon' },
      s2: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'radar-beacon' },
      s3: { environmentPreset: 'city-skyline', timeOfDay: 'night', illustrationPreset: 'radio-tower' },
      s4: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'document-dossier', use3DVisual: 'data-towers' },
      s5: { environmentPreset: 'chamber-hall', timeOfDay: 'night', illustrationPreset: 'gavel-scales' },
      s6: { environmentPreset: 'chamber-hall', timeOfDay: 'night', illustrationPreset: 'gavel-scales' },
      s7: { environmentPreset: 'industrial-grid', timeOfDay: 'dusk', illustrationPreset: 'gavel-scales' },
    },
  },
  'story-08-good-question-to-question-bank': {
    defaultEnvironment: 'studio-cyclorama',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'archival-desk', timeOfDay: 'archival', illustrationPreset: 'document-dossier' },
      s2: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier' },
      s3: { environmentPreset: 'chamber-hall', timeOfDay: 'day', illustrationPreset: 'gavel-scales' },
      s4: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier', use3DVisual: 'data-towers' },
      s5: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'gavel-scales' },
      s6: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier' },
      s7: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'medical-capsule' },
    },
  },
  'story-09-what-happens-when-you-press-send': {
    defaultEnvironment: 'industrial-grid',
    defaultTimeOfDay: 'night',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'radio-tower', use3DVisual: 'product-phone' },
      s2: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'wafer-chip' },
      s3: { environmentPreset: 'orbital-space', timeOfDay: 'night', illustrationPreset: 'satellite-orbit' },
      s4: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'neural-network', use3DVisual: 'data-towers' },
      s5: { environmentPreset: 'city-skyline', timeOfDay: 'night', illustrationPreset: 'radio-tower' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'orbital-space', timeOfDay: 'night', illustrationPreset: 'satellite-orbit', use3DVisual: 'globe-3d' },
    },
  },
  'story-10-how-phone-knows-where-you-are': {
    defaultEnvironment: 'orbital-space',
    defaultTimeOfDay: 'night',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'radar-beacon', use3DVisual: 'product-phone' },
      s2: { environmentPreset: 'orbital-space', timeOfDay: 'night', illustrationPreset: 'satellite-orbit', use3DVisual: 'orbital-satellite' },
      s3: { environmentPreset: 'orbital-space', timeOfDay: 'night', illustrationPreset: 'radar-beacon' },
      s4: { environmentPreset: 'orbital-space', timeOfDay: 'night', illustrationPreset: 'satellite-orbit', use3DVisual: 'globe-3d' },
      s5: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radio-tower' },
      s6: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'radio-tower' },
      s7: { environmentPreset: 'orbital-space', timeOfDay: 'night', illustrationPreset: 'satellite-orbit' },
    },
  },
  'story-11-traffic-without-accident': {
    defaultEnvironment: 'city-skyline',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'vehicle-car' },
      s2: { environmentPreset: 'rural-landscape', timeOfDay: 'day', illustrationPreset: 'vehicle-car' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'dusk', illustrationPreset: 'vehicle-car' },
      s4: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'vehicle-car' },
      s5: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'vehicle-car' },
      s6: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'vehicle-car' },
      s7: { environmentPreset: 'coastal-horizon', timeOfDay: 'dusk', illustrationPreset: 'vehicle-car' },
    },
  },
  'story-12-how-electricity-reaches-socket': {
    defaultEnvironment: 'industrial-grid',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'radio-tower' },
      s2: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'radio-tower', use3DVisual: 'industrial-turbine' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radio-tower' },
      s4: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'wafer-chip', use3DVisual: 'industrial-turbine' },
      s5: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'document-dossier' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'dusk', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'city-skyline', timeOfDay: 'night', illustrationPreset: 'radio-tower' },
    },
  },
  'story-13-what-is-inside-a-qr-code': {
    defaultEnvironment: 'studio-cyclorama',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'radar-beacon', use3DVisual: 'none' },
      s2: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier', use3DVisual: 'none' },
      s3: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'radar-beacon', use3DVisual: 'product-phone' },
      s4: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier', use3DVisual: 'none' },
      s5: { environmentPreset: 'night-storm', timeOfDay: 'night', illustrationPreset: 'radar-beacon', use3DVisual: 'none' },
      s6: { environmentPreset: 'clinical-lab', timeOfDay: 'clinical', illustrationPreset: 'document-dossier', use3DVisual: 'none' },
      s7: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier', use3DVisual: 'none' },
    },
  },
  'story-14-how-brain-remembers-a-face': {
    defaultEnvironment: 'microscopic-field',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'neural-network' },
      s2: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'neural-network', use3DVisual: 'medical-molecule' },
      s3: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'neural-network' },
      s4: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'neural-network' },
      s5: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'neural-network' },
      s6: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'microscope' },
      s7: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'neural-network' },
    },
  },
  'story-15-why-airplane-doesnt-fall': {
    defaultEnvironment: 'coastal-horizon',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'coastal-horizon', timeOfDay: 'day', illustrationPreset: 'jet-727' },
      s2: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'jet-727' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'jet-727', use3DVisual: 'industrial-turbine' },
      s4: { environmentPreset: 'coastal-horizon', timeOfDay: 'day', illustrationPreset: 'jet-727' },
      s5: { environmentPreset: 'mountain-valley', timeOfDay: 'dusk', illustrationPreset: 'control-tower' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'coastal-horizon', timeOfDay: 'dusk', illustrationPreset: 'jet-727' },
    },
  },
  'story-16-where-does-rain-go': {
    defaultEnvironment: 'night-storm',
    defaultTimeOfDay: 'dusk',
    scenes: {
      s1: { environmentPreset: 'night-storm', timeOfDay: 'dusk', illustrationPreset: 'storm-cloud', use3DVisual: 'none' },
      s2: { environmentPreset: 'coastal-horizon', timeOfDay: 'dusk', illustrationPreset: 'storm-cloud' },
      s3: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'storm-cloud' },
      s4: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'storm-cloud' },
      s5: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'storm-cloud' },
      s6: { environmentPreset: 'coastal-horizon', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'coastal-horizon', timeOfDay: 'day', illustrationPreset: 'storm-cloud', use3DVisual: 'globe-3d' },
    },
  },
  'story-17-fake-message-steals-password': {
    defaultEnvironment: 'night-storm',
    defaultTimeOfDay: 'night',
    scenes: {
      s1: { environmentPreset: 'night-storm', timeOfDay: 'night', illustrationPreset: 'radar-beacon', use3DVisual: 'product-phone' },
      s2: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'document-dossier' },
      s3: { environmentPreset: 'night-storm', timeOfDay: 'night', illustrationPreset: 'neural-network' },
      s4: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'document-dossier' },
      s5: { environmentPreset: 'chamber-hall', timeOfDay: 'night', illustrationPreset: 'gavel-scales' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'dusk', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'chamber-hall', timeOfDay: 'night', illustrationPreset: 'gavel-scales' },
    },
  },
  'story-18-what-happens-barcode-scanned': {
    defaultEnvironment: 'industrial-grid',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'wafer-chip' },
      s2: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'document-dossier', use3DVisual: 'data-towers' },
      s4: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'wafer-chip' },
      s5: { environmentPreset: 'studio-cyclorama', timeOfDay: 'day', illustrationPreset: 'document-dossier' },
      s6: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'cargo-ship' },
      s7: { environmentPreset: 'industrial-grid', timeOfDay: 'dusk', illustrationPreset: 'wafer-chip' },
    },
  },
  'story-19-can-sunshine-power-city-after-dark': {
    defaultEnvironment: 'city-skyline',
    defaultTimeOfDay: 'day',
    scenes: {
      s1: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'radio-tower' },
      s2: { environmentPreset: 'city-skyline', timeOfDay: 'dusk', illustrationPreset: 'radio-tower' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'dusk', illustrationPreset: 'wafer-chip', use3DVisual: 'industrial-turbine' },
      s4: { environmentPreset: 'city-skyline', timeOfDay: 'night', illustrationPreset: 'radar-beacon' },
      s5: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'radio-tower' },
      s6: { environmentPreset: 'industrial-grid', timeOfDay: 'night', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'city-skyline', timeOfDay: 'day', illustrationPreset: 'radio-tower' },
    },
  },
  'story-20-yesterdays-food-tomorrows-energy': {
    defaultEnvironment: 'historical-town',
    defaultTimeOfDay: 'dusk',
    scenes: {
      s1: { environmentPreset: 'historical-town', timeOfDay: 'dusk', illustrationPreset: 'medical-capsule' },
      s2: { environmentPreset: 'microscopic-field', timeOfDay: 'day', illustrationPreset: 'microscope', use3DVisual: 'industrial-turbine' },
      s3: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s4: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'microscope' },
      s5: { environmentPreset: 'industrial-grid', timeOfDay: 'day', illustrationPreset: 'document-dossier' },
      s6: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'radar-beacon' },
      s7: { environmentPreset: 'mountain-valley', timeOfDay: 'day', illustrationPreset: 'microscope' },
    },
  },
};

function computeNaturalSceneDurationMs(
  narration: string,
  archetype: MotionAiScenePlan['archetype'],
): number {
  const words = narration.trim().split(/\s+/).filter(Boolean).length;
  // Natural clear voiceover pacing (~2.55 words/sec) plus crisp breathing/transition room
  const rawMs = (words / 2.55 + 1.8) * 1000;
  const rounded = Math.round(rawMs / 500) * 500;
  const minMs = 5500;
  const maxMs = archetype === 'cinematic-finale' ? 11500 : 14500;
  return Math.max(minMs, Math.min(maxMs, rounded));
}

function splitNarrationIntoClauses(narration: string, targetCount: number): string[] {
  const sentences = narration
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  if (sentences.length >= targetCount) {
    const groups: string[] = [];
    const step = sentences.length / targetCount;
    for (let i = 0; i < targetCount; i++) {
      const start = Math.floor(i * step);
      const end = i === targetCount - 1 ? sentences.length : Math.floor((i + 1) * step);
      groups.push(sentences.slice(start, Math.max(start + 1, end)).join(' '));
    }
    return groups;
  }

  const words = narration.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 6) {
    return [narration.trim(), narration.trim()];
  }
  const chunks: string[] = [];
  const perChunk = Math.ceil(words.length / targetCount);
  for (let i = 0; i < targetCount; i++) {
    const slice = words.slice(i * perChunk, (i + 1) * perChunk).join(' ').trim();
    if (slice) chunks.push(slice);
  }
  return chunks.length >= 2 ? chunks : [narration.trim(), narration.trim()];
}

function summarizeClauseToOnScreenTag(clause: string, fallback: string): string {
  const cleaned = clause.replace(/[“”"()]/g, '').replace(/\s+/g, ' ').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= 6) return (cleaned || fallback).slice(0, 68);
  return `${words.slice(0, 6).join(' ')}…`.slice(0, 68);
}

function buildCuratedSceneBeats(
  scene: MotionAiScenePlan,
  durationMs: number,
): MotionAiVisualBeat[] {
  if (scene.beats && scene.beats.length >= 2) {
    return scene.beats;
  }
  const beatCount = durationMs >= 11500 ? 4 : durationMs >= 7500 ? 3 : 2;
  const clauses = splitNarrationIntoClauses(scene.narration, beatCount);
  const purposeSequence: MotionAiVisualBeat['purpose'][] = ['establish', 'reveal', 'escalate', 'payoff'];
  const shotSequence: MotionAiVisualBeat['shotType'][] =
    scene.archetype === 'comparison-split'
      ? ['wide', 'split', 'close-up', 'medium']
      : scene.archetype === 'map-corridor'
        ? ['overhead', 'medium', 'close-up', 'wide']
        : ['wide', 'medium', 'close-up', 'insert'];
  const cameraSequence: MotionAiVisualBeat['cameraAction'][] =
    scene.archetype === 'cinematic-finale'
      ? ['push-in', 'pull-out', 'settle', 'pull-out']
      : ['push-in', 'pan-left', 'punch-in', 'settle'];
  const poseSequence: Array<NonNullable<MotionAiVisualBeat['characterPose']>> = [
    scene.characterPose ?? 'present',
    'point',
    'inspect',
    'present',
  ];
  const exprSequence: Array<NonNullable<MotionAiVisualBeat['characterExpression']>> = [
    scene.characterExpression ?? 'curious',
    'neutral',
    'happy',
    'happy',
  ];
  const sfxSequence: Array<NonNullable<MotionAiVisualBeat['sfxCue']>> = [
    'whoosh',
    'chime',
    scene.stampText ? 'stamp-thud' : 'radar-ping',
    'ambient-swell',
  ];

  const totalChars = Math.max(1, clauses.reduce((sum, c) => sum + Math.max(12, c.length), 0));
  let cursorMs = 0;

  return clauses.map((clause, idx) => {
    const weight = Math.max(12, clause.length) / totalChars;
    const isLast = idx === clauses.length - 1;
    const remainingMin = (clauses.length - 1 - idx) * 1600;
    const rawEnd = isLast
      ? durationMs
      : Math.min(durationMs - remainingMin, Math.round((cursorMs + durationMs * weight) / 100) * 100);
    const startOffsetMs = cursorMs;
    const beatDurationMs = Math.max(1200, (isLast ? durationMs : Math.max(startOffsetMs + 1200, rawEnd)) - startOffsetMs);
    cursorMs = startOffsetMs + beatDurationMs;

    const onScreenText =
      idx === 0
        ? scene.title.slice(0, 68)
        : idx === clauses.length - 1 && scene.stampText
          ? scene.stampText.slice(0, 68)
          : summarizeClauseToOnScreenTag(clause, scene.captionText);

    return {
      id: `${scene.id}-b${idx + 1}`,
      startOffsetMs,
      durationMs: beatDurationMs,
      purpose: isLast ? 'payoff' : purposeSequence[idx % purposeSequence.length],
      shotType: shotSequence[idx % shotSequence.length],
      cameraAction: cameraSequence[idx % cameraSequence.length],
      visualEvent: `${scene.visualDirection.slice(0, 190)} — Beat ${idx + 1}/${clauses.length}`,
      subjectFocus: scene.title.slice(0, 100),
      onScreenText,
      captionChunk: clause.slice(0, 108),
      characterPose: poseSequence[idx % poseSequence.length],
      characterExpression: exprSequence[idx % exprSequence.length],
      sfxCue: sfxSequence[idx % sfxSequence.length],
    };
  });
}

function enrichCuratedStory(story: MotionCuratedStory): MotionCuratedStory {
  const dirSpec = CURATED_STORY_CREATIVE_DIRECTION[story.id];
  const enrichedScenes: MotionAiScenePlan[] = story.scenes.map(scene => {
    const sceneDir = dirSpec?.scenes[scene.id];
    const naturalDurationMs = computeNaturalSceneDurationMs(scene.narration, scene.archetype);
    // The sildenafil documentary has an explicit 90-second editorial timing contract.
    // Other catalogue entries use narration-derived pacing so legacy long scene durations
    // cannot create subtitle collisions or overlong beats across the 21-story library.
    const preserveAuthoredDuration = story.id === 'story-21-the-accidental-discovery';
    const resolvedDurationMs = preserveAuthoredDuration && scene.durationMs > 0
      ? scene.durationMs
      : naturalDurationMs;
    const enriched: MotionAiScenePlan = {
      ...scene,
      durationMs: resolvedDurationMs,
      environmentPreset: scene.environmentPreset ?? sceneDir?.environmentPreset ?? dirSpec?.defaultEnvironment ?? 'studio-cyclorama',
      timeOfDay: scene.timeOfDay ?? sceneDir?.timeOfDay ?? dirSpec?.defaultTimeOfDay ?? 'day',
      illustrationPreset: scene.illustrationPreset ?? sceneDir?.illustrationPreset,
      use3DVisual: scene.use3DVisual ?? sceneDir?.use3DVisual,
    };
    enriched.beats = buildCuratedSceneBeats(enriched, resolvedDurationMs);
    return enriched;
  });

  return {
    ...story,
    scenes: enrichedScenes,
  };
}

export const MOTION_CURATED_STORIES: MotionCuratedStory[] = RAW_CURATED_STORIES.map(enrichCuratedStory);

export function getCuratedStoryById(storyId: string): MotionCuratedStory | undefined {
  return MOTION_CURATED_STORIES.find(story => story.id === storyId);
}

export function getCuratedStoryDurationSec(story: MotionCuratedStory): number {
  const totalMs = story.scenes.reduce((sum, s) => sum + s.durationMs, 0);
  return Math.max(15, Math.round(totalMs / 1000));
}

export function buildCuratedStoryStoryboard(
  storyId: string,
  styleOverrideId?: string,
  aspectRatio: '9:16' | '16:9' = '9:16',
): MotionAiStoryboard {
  const story = getCuratedStoryById(storyId) ?? MOTION_CURATED_STORIES[0];
  const primaryStyleId = styleOverrideId ?? story.recommendedStyleId;
  const style = getMotionStyleById(primaryStyleId);
  const durationSec = getCuratedStoryDurationSec(story);
  const safeDims = computeSafeExportDimensionsClient({
    aspectRatio,
    durationSec,
    fps: 30,
  });

  return {
    title: story.title,
    hook: story.hook,
    logline: story.visualDirection,
    resolvedStyleName: style.name,
    primaryStyleId: style.id,
    aspectRatio,
    width: safeDims.width,
    height: safeDims.height,
    fps: safeDims.fps,
    language: 'English',
    sourceStoryId: story.id,
    sourceAccuracyNote: story.sourceAccuracyNote,
    productionBible: story.productionBible,
    scenes: story.scenes.map(scene => ({
      ...scene,
      beats: scene.beats ? scene.beats.map(b => ({ ...b })) : undefined,
    })),
    usageEstimate: {
      model: 'native-template-compiler',
      estimatedCalls: 0,
      estimatedTokens: 0,
      costNotice: 'Built-in curated template compiled locally with Motion Studio native primitives ($0 live AI generation cost).',
      exportBudgetRatio: safeDims.budgetUsageRatio,
      exportBudgetNote: safeDims.note,
    },
  };
}

export function buildCuratedStoryVariants(
  storyId: string,
  projectId?: string,
  styleOverrideId?: string,
): { portrait: MotionProject; landscape: MotionProject } {
  const story = getCuratedStoryById(storyId) ?? MOTION_CURATED_STORIES[0];
  const portraitSb = buildCuratedStoryStoryboard(story.id, styleOverrideId, '9:16');
  const landscapeSb = buildCuratedStoryStoryboard(story.id, styleOverrideId, '16:9');

  const portraitCompiled = compileStoryboardToMotionProject(portraitSb, {
    projectId: projectId ? `${projectId}-9x16` : undefined,
    prompt: `${story.title} — ${story.hook}`,
    modelUsed: 'native-curated-story',
  });
  const landscapeCompiled = compileStoryboardToMotionProject(landscapeSb, {
    projectId: projectId ? `${projectId}-16x9` : undefined,
    prompt: `${story.title} — ${story.hook}`,
    modelUsed: 'native-curated-story',
  });

  return {
    portrait: { ...portraitCompiled.project, templateId: story.id },
    landscape: { ...landscapeCompiled.project, templateId: story.id },
  };
}

export function buildCuratedStoryProject(
  storyId: string,
  projectId?: string,
  styleOverrideId?: string,
  aspectRatio: '9:16' | '16:9' = '9:16',
): MotionProject {
  const story = getCuratedStoryById(storyId) ?? MOTION_CURATED_STORIES[0];
  const primarySb = buildCuratedStoryStoryboard(story.id, styleOverrideId, aspectRatio);
  const alternateRatio: '9:16' | '16:9' = aspectRatio === '9:16' ? '16:9' : '9:16';
  const alternateSb = buildCuratedStoryStoryboard(story.id, styleOverrideId, alternateRatio);

  const primaryCompiled = compileStoryboardToMotionProject(primarySb, {
    projectId,
    prompt: `${story.title} — ${story.hook}`,
    modelUsed: 'native-curated-story',
  });
  const alternateCompiled = compileStoryboardToMotionProject(alternateSb, {
    projectId: projectId ? `${projectId}-${alternateRatio.replace(':', 'x')}` : undefined,
    prompt: `${story.title} — ${story.hook}`,
    modelUsed: 'native-curated-story',
  });

  return {
    ...primaryCompiled.project,
    templateId: story.id,
    aspectVariants: {
      [aspectRatio]: {
        width: primaryCompiled.project.width,
        height: primaryCompiled.project.height,
        scenes: structuredClone(primaryCompiled.project.scenes),
      },
      [alternateRatio]: {
        width: alternateCompiled.project.width,
        height: alternateCompiled.project.height,
        scenes: structuredClone(alternateCompiled.project.scenes),
      },
    },
  };
}

export function buildCuratedStoryBrief(
  storyId: string,
  styleOverrideId?: string,
  aspectRatio: '9:16' | '16:9' = '9:16',
): MotionAiBrief {
  const story = getCuratedStoryById(storyId) ?? MOTION_CURATED_STORIES[0];
  return {
    prompt: `${story.title}\n\nHook: ${story.hook}\n\nVisual direction: ${story.visualDirection}\n\nNarration script:\n${story.fullScript}`,
    primaryStyleId: styleOverrideId ?? story.recommendedStyleId,
    durationSec: getCuratedStoryDurationSec(story),
    aspectRatio,
    fps: 30,
    language: 'English',
    narrationTone: story.category === 'careflux' ? 'editorial' : story.category === 'quizare' ? 'technical' : 'documentary',
    sourceStoryId: story.id,
    sourceAccuracyNote: story.sourceAccuracyNote,
  };
}
