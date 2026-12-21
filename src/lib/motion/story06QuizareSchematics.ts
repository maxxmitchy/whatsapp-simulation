/**
 * Bespoke dual-format (landscape 16:9 / portrait 9:16) sanitized SVG schematics for
 * Story #06 ("One Challenge. Two Independent People." — QUIZARE Creator + Reviewer).
 * Every schematic uses crisp architectural hairlines, refined obsidian translucent panels,
 * clean Indigo (Creator) / Teal (Independent Reviewer) / Brass (Revision) / Emerald (Verified)
 * visual semantics, and zero scripts or foreignObject tags.
 */

export type QuizareSchematicLayout = 'landscape' | 'portrait';

const FONT_SANS = "'Plus Jakarta Sans', 'DM Sans', system-ui, sans-serif";
const FONT_MONO = "'IBM Plex Mono', ui-monospace, monospace";

/**
 * ACT 1 — Two-Seat Role Separation Architecture (Creator != Reviewer)
 */
export function buildQuizareAct1SplitRolesSvg(layout: QuizareSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 320" width="590" height="320">
  <defs>
    <linearGradient id="q1pBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1222" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#0a1724" stop-opacity="0.92"/>
    </linearGradient>
    <linearGradient id="q1pDiv" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#6366f1" stop-opacity="0.1"/>
      <stop offset="50%" stop-color="#fbbf24" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#14b8a6" stop-opacity="0.1"/>
    </linearGradient>
  </defs>
  <rect x="8" y="8" width="574" height="304" rx="14" fill="url(#q1pBg)" stroke="#334155" stroke-width="1.4"/>
  <text x="28" y="38" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">PRE-LAUNCH INTEGRITY ARCHITECTURE</text>
  <text x="562" y="38" text-anchor="end" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">2 INDEPENDENT ROLES</text>
  <line x1="28" y1="50" x2="562" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- Seat A: Creator -->
  <rect x="28" y="68" width="234" height="178" rx="10" fill="#111936" stroke="#6366f1" stroke-width="1.6"/>
  <text x="46" y="94" fill="#818cf8" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.4">SEAT A · PERSON 1</text>
  <text x="46" y="120" fill="#f8fafc" font-family="${FONT_SANS}" font-size="19" font-weight="700">Challenge Creator</text>
  <line x1="46" y1="134" x2="244" y2="134" stroke="#312e81" stroke-width="1"/>
  <text x="46" y="158" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13">• Defines rules &amp; schedule</text>
  <text x="46" y="182" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13">• Authors question set</text>
  <text x="46" y="206" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13">• Attaches explanations</text>
  <text x="46" y="230" fill="#a5b4fc" font-family="${FONT_MONO}" font-size="11.5" font-weight="600">STATUS: SUBMITS DRAFT</text>

  <!-- Central architectural barrier -->
  <line x1="295" y1="68" x2="295" y2="248" stroke="url(#q1pDiv)" stroke-width="3" stroke-dasharray="6 4"/>
  <rect x="268" y="138" width="54" height="34" rx="8" fill="#0f172a" stroke="#fbbf24" stroke-width="1.5"/>
  <text x="295" y="160" text-anchor="middle" fill="#fbbf24" font-family="${FONT_MONO}" font-size="15" font-weight="700">≠</text>

  <!-- Seat B: Reviewer -->
  <rect x="328" y="68" width="234" height="178" rx="10" fill="#0c2026" stroke="#14b8a6" stroke-width="1.6"/>
  <text x="346" y="94" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.4">SEAT B · PERSON 2</text>
  <text x="346" y="120" fill="#f8fafc" font-family="${FONT_SANS}" font-size="19" font-weight="700">Independent Reviewer</text>
  <line x1="346" y1="134" x2="544" y2="134" stroke="#134e4a" stroke-width="1"/>
  <text x="346" y="158" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13">• Assigned separately</text>
  <text x="346" y="182" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13">• Checks sources &amp; clarity</text>
  <text x="346" y="206" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13">• Requests fixes or approves</text>
  <text x="346" y="230" fill="#5eead4" font-family="${FONT_MONO}" font-size="11.5" font-weight="600">STATUS: PUBLISH GATE</text>

  <!-- Footer bar -->
  <rect x="28" y="262" width="534" height="34" rx="8" fill="#0f172a" stroke="#1e293b" stroke-width="1"/>
  <text x="295" y="284" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_MONO}" font-size="11.5" font-weight="600">TRUST IS ESTABLISHED BEFORE THE FIRST COUNTDOWN BEGINS</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 310" width="640" height="310">
  <defs>
    <linearGradient id="q1lBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1222" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#0a1724" stop-opacity="0.92"/>
    </linearGradient>
    <linearGradient id="q1lDiv" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#6366f1" stop-opacity="0.1"/>
      <stop offset="50%" stop-color="#fbbf24" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#14b8a6" stop-opacity="0.1"/>
    </linearGradient>
  </defs>
  <rect x="8" y="8" width="624" height="294" rx="14" fill="url(#q1lBg)" stroke="#334155" stroke-width="1.4"/>
  <text x="28" y="38" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">PRE-LAUNCH INTEGRITY ARCHITECTURE</text>
  <text x="612" y="38" text-anchor="end" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">CREATOR ≠ REVIEWER</text>
  <line x1="28" y1="50" x2="612" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- Seat A: Creator -->
  <rect x="28" y="68" width="256" height="172" rx="10" fill="#111936" stroke="#6366f1" stroke-width="1.6"/>
  <text x="48" y="94" fill="#818cf8" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.4">SEAT A · PERSON 1</text>
  <text x="48" y="120" fill="#f8fafc" font-family="${FONT_SANS}" font-size="19.5" font-weight="700">Challenge Creator</text>
  <line x1="48" y1="134" x2="264" y2="134" stroke="#312e81" stroke-width="1"/>
  <text x="48" y="158" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13.5">• Defines subject, rules &amp; schedule</text>
  <text x="48" y="182" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13.5">• Writes questions &amp; explanations</text>
  <text x="48" y="206" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13.5">• Attaches verifiable references</text>
  <text x="48" y="228" fill="#a5b4fc" font-family="${FONT_MONO}" font-size="11" font-weight="600">ROLE: AUTHORS &amp; SUBMITS</text>

  <!-- Central barrier -->
  <line x1="320" y1="68" x2="320" y2="240" stroke="url(#q1lDiv)" stroke-width="3" stroke-dasharray="6 4"/>
  <rect x="292" y="135" width="56" height="34" rx="8" fill="#0f172a" stroke="#fbbf24" stroke-width="1.5"/>
  <text x="320" y="157" text-anchor="middle" fill="#fbbf24" font-family="${FONT_MONO}" font-size="16" font-weight="700">≠</text>

  <!-- Seat B: Reviewer -->
  <rect x="356" y="68" width="256" height="172" rx="10" fill="#0c2026" stroke="#14b8a6" stroke-width="1.6"/>
  <text x="376" y="94" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.4">SEAT B · PERSON 2</text>
  <text x="376" y="120" fill="#f8fafc" font-family="${FONT_SANS}" font-size="19.5" font-weight="700">Independent Reviewer</text>
  <line x1="376" y1="134" x2="592" y2="134" stroke="#134e4a" stroke-width="1"/>
  <text x="376" y="158" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13.5">• Independently assigned reviewer</text>
  <text x="376" y="182" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13.5">• Audits accuracy, sources &amp; clarity</text>
  <text x="376" y="206" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13.5">• Requests edits or grants approval</text>
  <text x="376" y="228" fill="#5eead4" font-family="${FONT_MONO}" font-size="11" font-weight="600">ROLE: VERIFIES &amp; GATES PUBLISH</text>

  <!-- Footer summary -->
  <rect x="28" y="254" width="584" height="34" rx="8" fill="#0f172a" stroke="#1e293b" stroke-width="1"/>
  <text x="320" y="276" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_MONO}" font-size="11.5" font-weight="600">TWO DISTINCT SIGN-OFFS BEFORE THE FIRST QUESTION GOES LIVE</text>
</svg>`;
}

/**
 * ACT 2 — Structured Challenge Dossier Blueprint (Authoring with Verifiable Citations)
 */
export function buildQuizareAct2AuthoringDossierSvg(layout: QuizareSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 320" width="590" height="320">
  <rect x="8" y="8" width="574" height="304" rx="14" fill="#0c1222" fill-opacity="0.93" stroke="#312e81" stroke-width="1.5"/>
  <text x="28" y="38" fill="#818cf8" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">STEP 01 · CREATOR DOSSIER PACKAGE</text>
  <text x="562" y="38" text-anchor="end" fill="#cbd5e1" font-family="${FONT_MONO}" font-size="11">CHECKABLE BY DESIGN</text>
  <line x1="28" y1="50" x2="562" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- 2x2 structured package blocks -->
  <rect x="28" y="66" width="256" height="92" rx="10" fill="#131c34" stroke="#4f46e5" stroke-width="1.3"/>
  <text x="44" y="90" fill="#818cf8" font-family="${FONT_MONO}" font-size="11" font-weight="700">01 · SUBJECT &amp; RULES</text>
  <text x="44" y="114" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Clear Scope &amp; Format</text>
  <text x="44" y="138" fill="#94a3b8" font-family="${FONT_SANS}" font-size="12.5">Topic, description &amp; entry rules</text>

  <rect x="306" y="66" width="256" height="92" rx="10" fill="#131c34" stroke="#4f46e5" stroke-width="1.3"/>
  <text x="322" y="90" fill="#818cf8" font-family="${FONT_MONO}" font-size="11" font-weight="700">02 · LIVE SCHEDULE</text>
  <text x="322" y="114" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Timed Launch Window</text>
  <text x="322" y="138" fill="#94a3b8" font-family="${FONT_SANS}" font-size="12.5">Start date, round pacing &amp; close</text>

  <rect x="28" y="174" width="256" height="92" rx="10" fill="#131c34" stroke="#4f46e5" stroke-width="1.3"/>
  <text x="44" y="198" fill="#818cf8" font-family="${FONT_MONO}" font-size="11" font-weight="700">03 · QUESTION SET</text>
  <text x="44" y="222" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Unambiguous Prompts</text>
  <text x="44" y="246" fill="#94a3b8" font-family="${FONT_SANS}" font-size="12.5">Single verified answer per item</text>

  <rect x="306" y="174" width="256" height="92" rx="10" fill="#17213e" stroke="#fbbf24" stroke-width="1.6"/>
  <text x="322" y="198" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11" font-weight="700">04 · EVIDENCE ATTACHED</text>
  <text x="322" y="222" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Explanations &amp; Citations</text>
  <text x="322" y="246" fill="#fde68a" font-family="${FONT_SANS}" font-size="12.5">Sources attached for auditability</text>

  <text x="295" y="294" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_MONO}" font-size="11.5">QUESTIONS ARE BUILT TO BE VERIFIED — NOT ACCEPTED ON APPEARANCE</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 310" width="640" height="310">
  <rect x="8" y="8" width="624" height="294" rx="14" fill="#0c1222" fill-opacity="0.93" stroke="#312e81" stroke-width="1.5"/>
  <text x="28" y="38" fill="#818cf8" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">STEP 01 · CREATOR DOSSIER PACKAGE</text>
  <text x="612" y="38" text-anchor="end" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11">CHECKABLE BY DESIGN</text>
  <line x1="28" y1="50" x2="612" y2="50" stroke="#1e293b" stroke-width="1"/>

  <rect x="28" y="66" width="282" height="90" rx="10" fill="#131c34" stroke="#4f46e5" stroke-width="1.3"/>
  <text x="46" y="90" fill="#818cf8" font-family="${FONT_MONO}" font-size="11" font-weight="700">01 · SUBJECT &amp; RULES</text>
  <text x="46" y="114" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">Clear Scope &amp; Eligibility</text>
  <text x="46" y="138" fill="#94a3b8" font-family="${FONT_SANS}" font-size="12.5">Topic brief, description &amp; competition rules</text>

  <rect x="330" y="66" width="282" height="90" rx="10" fill="#131c34" stroke="#4f46e5" stroke-width="1.3"/>
  <text x="348" y="90" fill="#818cf8" font-family="${FONT_MONO}" font-size="11" font-weight="700">02 · LIVE SCHEDULE</text>
  <text x="348" y="114" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">Defined Countdown Window</text>
  <text x="348" y="138" fill="#94a3b8" font-family="${FONT_SANS}" font-size="12.5">Published timing, round lock &amp; duration</text>

  <rect x="28" y="170" width="282" height="90" rx="10" fill="#131c34" stroke="#4f46e5" stroke-width="1.3"/>
  <text x="46" y="194" fill="#818cf8" font-family="${FONT_MONO}" font-size="11" font-weight="700">03 · QUESTION SET</text>
  <text x="46" y="218" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">Structured Prompts &amp; Keys</text>
  <text x="46" y="242" fill="#94a3b8" font-family="${FONT_SANS}" font-size="12.5">Clear wording with unambiguous answers</text>

  <rect x="330" y="170" width="282" height="90" rx="10" fill="#17213e" stroke="#fbbf24" stroke-width="1.6"/>
  <text x="348" y="194" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11" font-weight="700">04 · VERIFIABLE EVIDENCE</text>
  <text x="348" y="218" fill="#f8fafc" font-family="${FONT_SANS}" font-size="15.5" font-weight="700">Explanations &amp; Citations</text>
  <text x="348" y="242" fill="#fde68a" font-family="${FONT_SANS}" font-size="12.5">References attached so every claim is checkable</text>

  <text x="320" y="286" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_MONO}" font-size="11.5">READY FOR SUBMISSION TO AN INDEPENDENT REVIEWER</text>
</svg>`;
}

/**
 * ACT 3 — Separation of Duties: Why Self-Approval Fails vs. Dual-Person Gate
 */
export function buildQuizareAct3SeparationBoundarySvg(layout: QuizareSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 470" width="600" height="470">
  <rect x="8" y="8" width="584" height="454" rx="14" fill="#0b1120" fill-opacity="0.94" stroke="#334155" stroke-width="1.4"/>
  <text x="30" y="42" fill="#94a3b8" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.6">SEPARATION OF DUTIES · GOVERNANCE BOUNDARY</text>
  <line x1="30" y1="56" x2="570" y2="56" stroke="#1e293b" stroke-width="1"/>

  <!-- Top Card: Self-Approved (Blocked) -->
  <rect x="30" y="76" width="540" height="162" rx="12" fill="#1f1218" stroke="#ef4444" stroke-width="1.5"/>
  <text x="52" y="106" fill="#f87171" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.4">BLOCKED PATTERN · SINGLE-PERSON SELF-APPROVAL</text>
  <text x="548" y="106" text-anchor="end" fill="#ef4444" font-family="${FONT_MONO}" font-size="13" font-weight="700">✕ PROHIBITED</text>
  <rect x="52" y="124" width="160" height="44" rx="8" fill="#2a151e" stroke="#f87171" stroke-width="1.2"/>
  <text x="132" y="151" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Same Creator</text>
  <line x1="218" y1="146" x2="292" y2="146" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 4"/>
  <rect x="300" y="124" width="248" height="44" rx="8" fill="#2a151e" stroke="#ef4444" stroke-width="1.2"/>
  <text x="424" y="151" text-anchor="middle" fill="#fca5a5" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Direct Publish (No Second Check)</text>
  <text x="52" y="210" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13.5">Blind spots, unclear phrasing, and unverified references slip straight to live play.</text>

  <!-- Bottom Card: QUIZARE Dual-Person Model -->
  <rect x="30" y="258" width="540" height="178" rx="12" fill="#0d1e26" stroke="#14b8a6" stroke-width="1.8"/>
  <text x="52" y="288" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.4">QUIZARE STANDARD · INDEPENDENT TWO-PERSON GATE</text>
  <text x="548" y="288" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="13" font-weight="700">✓ ENFORCED</text>

  <rect x="52" y="308" width="146" height="54" rx="8" fill="#171f42" stroke="#6366f1" stroke-width="1.5"/>
  <text x="125" y="331" text-anchor="middle" fill="#a5b4fc" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">PERSON A</text>
  <text x="125" y="351" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Creator Submits</text>

  <line x1="204" y1="335" x2="232" y2="335" stroke="#fbbf24" stroke-width="2.2"/>
  <polygon points="232,330 242,335 232,340" fill="#fbbf24"/>

  <rect x="248" y="308" width="154" height="54" rx="8" fill="#0f2b30" stroke="#14b8a6" stroke-width="1.5"/>
  <text x="325" y="331" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">PERSON B</text>
  <text x="325" y="351" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Reviewer Audits</text>

  <line x1="408" y1="335" x2="436" y2="335" stroke="#10b981" stroke-width="2.2"/>
  <polygon points="436,330 446,335 436,340" fill="#10b981"/>

  <rect x="452" y="308" width="96" height="54" rx="8" fill="#0d2c24" stroke="#10b981" stroke-width="1.5"/>
  <text x="500" y="331" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">CLEARED</text>
  <text x="500" y="351" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Publish</text>

  <text x="52" y="402" fill="#e2e8f0" font-family="${FONT_SANS}" font-size="13.5">Authoring and approval are structurally locked to two separate accounts.</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 264" width="1120" height="264">
  <rect x="8" y="8" width="1104" height="248" rx="14" fill="#0b1120" fill-opacity="0.94" stroke="#334155" stroke-width="1.4"/>
  <text x="32" y="38" fill="#94a3b8" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.6">SEPARATION OF DUTIES · WHY CREATORS NEVER SELF-APPROVE</text>
  <line x1="32" y1="50" x2="1088" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- Left panel: Blocked Self-Approval -->
  <rect x="32" y="68" width="474" height="164" rx="12" fill="#1f1218" stroke="#ef4444" stroke-width="1.5"/>
  <text x="54" y="96" fill="#f87171" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.3">BLOCKED · SELF-APPROVAL</text>
  <text x="484" y="96" text-anchor="end" fill="#ef4444" font-family="${FONT_MONO}" font-size="12" font-weight="700">✕ NOT ALLOWED</text>
  <rect x="54" y="114" width="164" height="46" rx="8" fill="#2a151e" stroke="#f87171" stroke-width="1.2"/>
  <text x="136" y="142" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Creator Writes</text>
  <line x1="224" y1="137" x2="278" y2="137" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 4"/>
  <rect x="284" y="114" width="200" height="46" rx="8" fill="#2a151e" stroke="#ef4444" stroke-width="1.2"/>
  <text x="384" y="142" text-anchor="middle" fill="#fca5a5" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Same Person Publishes</text>
  <text x="54" y="196" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="13.5">No independent check on factual accuracy, wording, or sources.</text>

  <!-- Right panel: Enforced Dual-Person Gate -->
  <rect x="530" y="68" width="558" height="164" rx="12" fill="#0d1e26" stroke="#14b8a6" stroke-width="1.8"/>
  <text x="552" y="96" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.3">QUIZARE · TWO INDEPENDENT PEOPLE</text>
  <text x="1066" y="96" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="12" font-weight="700">✓ ENFORCED GATE</text>

  <rect x="552" y="114" width="152" height="48" rx="8" fill="#171f42" stroke="#6366f1" stroke-width="1.5"/>
  <text x="628" y="134" text-anchor="middle" fill="#a5b4fc" font-family="${FONT_MONO}" font-size="10" font-weight="700">PERSON A</text>
  <text x="628" y="152" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Creator Submits</text>

  <line x1="710" y1="138" x2="736" y2="138" stroke="#fbbf24" stroke-width="2.2"/>
  <polygon points="736,133 746,138 736,143" fill="#fbbf24"/>

  <rect x="752" y="114" width="166" height="48" rx="8" fill="#0f2b30" stroke="#14b8a6" stroke-width="1.5"/>
  <text x="835" y="134" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10" font-weight="700">PERSON B</text>
  <text x="835" y="152" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Reviewer Checks</text>

  <line x1="924" y1="138" x2="950" y2="138" stroke="#10b981" stroke-width="2.2"/>
  <polygon points="950,133 960,138 950,143" fill="#10b981"/>

  <rect x="966" y="114" width="100" height="48" rx="8" fill="#0d2c24" stroke="#10b981" stroke-width="1.5"/>
  <text x="1016" y="134" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="10" font-weight="700">APPROVED</text>
  <text x="1016" y="152" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Publish</text>

  <text x="552" y="196" fill="#e2e8f0" font-family="${FONT_SANS}" font-size="13.5">An assigned independent reviewer validates readiness before launch.</text>
</svg>`;
}

/**
 * ACT 4 — Closed-Loop Independent Review & Revision Workflow
 */
export function buildQuizareAct4RevisionLoopSvg(layout: QuizareSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 320" width="590" height="320">
  <rect x="8" y="8" width="574" height="304" rx="14" fill="#09161e" fill-opacity="0.93" stroke="#134e4a" stroke-width="1.5"/>
  <text x="28" y="38" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">STEP 02 · INDEPENDENT REVIEW CYCLE</text>
  <text x="562" y="38" text-anchor="end" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11">4 AUDIT DIMENSIONS</text>
  <line x1="28" y1="50" x2="562" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- 4 inspection lenses -->
  <rect x="28" y="66" width="124" height="58" rx="8" fill="#0f252c" stroke="#14b8a6" stroke-width="1.2"/>
  <text x="90" y="90" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">ACCURACY</text>
  <text x="90" y="110" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">Fact-checked</text>

  <rect x="164" y="66" width="124" height="58" rx="8" fill="#0f252c" stroke="#14b8a6" stroke-width="1.2"/>
  <text x="226" y="90" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">SOURCES</text>
  <text x="226" y="110" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">Citations open</text>

  <rect x="300" y="66" width="124" height="58" rx="8" fill="#0f252c" stroke="#14b8a6" stroke-width="1.2"/>
  <text x="362" y="90" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">CLARITY</text>
  <text x="362" y="110" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">Zero ambiguity</text>

  <rect x="436" y="66" width="126" height="58" rx="8" fill="#0f252c" stroke="#14b8a6" stroke-width="1.2"/>
  <text x="499" y="90" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">SUITABILITY</text>
  <text x="499" y="110" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="11.5">Topic-aligned</text>

  <!-- Revision Feedback Loop -->
  <rect x="28" y="144" width="154" height="62" rx="10" fill="#171f42" stroke="#6366f1" stroke-width="1.4"/>
  <text x="105" y="170" text-anchor="middle" fill="#a5b4fc" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">CREATOR</text>
  <text x="105" y="191" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Submits / Revises</text>

  <line x1="186" y1="164" x2="216" y2="164" stroke="#6366f1" stroke-width="2"/>
  <polygon points="216,159 225,164 216,169" fill="#6366f1"/>
  <line x1="225" y1="188" x2="195" y2="188" stroke="#fbbf24" stroke-width="2" stroke-dasharray="4 3"/>
  <polygon points="195,183 186,188 195,193" fill="#fbbf24"/>

  <rect x="230" y="144" width="166" height="62" rx="10" fill="#1f1a10" stroke="#fbbf24" stroke-width="1.5"/>
  <text x="313" y="170" text-anchor="middle" fill="#fbbf24" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">REQUEST CHANGES</text>
  <text x="313" y="191" text-anchor="middle" fill="#fef3c7" font-family="${FONT_SANS}" font-size="13" font-weight="700">Flags Wording Fix</text>

  <line x1="400" y1="175" x2="430" y2="175" stroke="#10b981" stroke-width="2.2"/>
  <polygon points="430,170 439,175 430,180" fill="#10b981"/>

  <rect x="444" y="144" width="118" height="62" rx="10" fill="#0d2c24" stroke="#10b981" stroke-width="1.6"/>
  <text x="503" y="170" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">VERIFIED</text>
  <text x="503" y="191" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Approved</text>

  <!-- Audit log strip -->
  <rect x="28" y="228" width="534" height="62" rx="10" fill="#0d1826" stroke="#1e293b" stroke-width="1.2"/>
  <text x="46" y="254" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11" font-weight="700">EXAMPLE REVIEW NOTE · Q04 REVISION</text>
  <text x="46" y="276" fill="#e2e8f0" font-family="${FONT_SANS}" font-size="13">“Tighten distractor B wording &amp; attach primary reference” → Revised &amp; Approved</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 310" width="640" height="310">
  <rect x="8" y="8" width="624" height="294" rx="14" fill="#09161e" fill-opacity="0.93" stroke="#134e4a" stroke-width="1.5"/>
  <text x="28" y="38" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">STEP 02 · INDEPENDENT REVIEW &amp; REVISION LOOP</text>
  <text x="612" y="38" text-anchor="end" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11">SOURCES CHECKED</text>
  <line x1="28" y1="50" x2="612" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- 4 Audit criteria -->
  <rect x="28" y="66" width="136" height="58" rx="8" fill="#0f252c" stroke="#14b8a6" stroke-width="1.2"/>
  <text x="96" y="90" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">01 · ACCURACY</text>
  <text x="96" y="110" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="12">Facts confirmed</text>

  <rect x="177" y="66" width="136" height="58" rx="8" fill="#0f252c" stroke="#14b8a6" stroke-width="1.2"/>
  <text x="245" y="90" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">02 · SOURCES</text>
  <text x="245" y="110" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="12">Citations verified</text>

  <rect x="326" y="66" width="136" height="58" rx="8" fill="#0f252c" stroke="#14b8a6" stroke-width="1.2"/>
  <text x="394" y="90" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">03 · CLARITY</text>
  <text x="394" y="110" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="12">Fair phrasing</text>

  <rect x="475" y="66" width="137" height="58" rx="8" fill="#0f252c" stroke="#14b8a6" stroke-width="1.2"/>
  <text x="543" y="90" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">04 · SUITABILITY</text>
  <text x="543" y="110" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="12">Scope appropriate</text>

  <!-- Loop diagram -->
  <rect x="28" y="142" width="166" height="64" rx="10" fill="#171f42" stroke="#6366f1" stroke-width="1.4"/>
  <text x="111" y="168" text-anchor="middle" fill="#a5b4fc" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">CREATOR</text>
  <text x="111" y="190" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Submits &amp; Revises</text>

  <line x1="198" y1="162" x2="232" y2="162" stroke="#6366f1" stroke-width="2.2"/>
  <polygon points="232,157 242,162 232,167" fill="#6366f1"/>
  <line x1="242" y1="186" x2="208" y2="186" stroke="#fbbf24" stroke-width="2.2" stroke-dasharray="5 3"/>
  <polygon points="208,181 198,186 208,191" fill="#fbbf24"/>

  <rect x="248" y="142" width="182" height="64" rx="10" fill="#1f1a10" stroke="#fbbf24" stroke-width="1.5"/>
  <text x="339" y="168" text-anchor="middle" fill="#fbbf24" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">CHANGES REQUESTED</text>
  <text x="339" y="190" text-anchor="middle" fill="#fef3c7" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Re-inspect Resubmission</text>

  <line x1="436" y1="174" x2="468" y2="174" stroke="#10b981" stroke-width="2.4"/>
  <polygon points="468,169 478,174 468,179" fill="#10b981"/>

  <rect x="484" y="142" width="128" height="64" rx="10" fill="#0d2c24" stroke="#10b981" stroke-width="1.6"/>
  <text x="548" y="168" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">REVIEW GATE</text>
  <text x="548" y="190" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14" font-weight="700">Approved ✓</text>

  <!-- Revision note bar -->
  <rect x="28" y="224" width="584" height="58" rx="10" fill="#0d1826" stroke="#1e293b" stroke-width="1.2"/>
  <text x="48" y="248" fill="#fbbf24" font-family="${FONT_MONO}" font-size="11" font-weight="700">LIVE AUDIT TRAIL · QUESTION REVISION EXAMPLE</text>
  <text x="48" y="269" fill="#e2e8f0" font-family="${FONT_SANS}" font-size="13">Reviewer flags ambiguous wording → Creator revises &amp; cites source → Reviewer signs off</text>
</svg>`;
}

/**
 * ACT 5 — Dual-Track Governance: Publishing Gate + Separate Platform Safety Oversight
 */
export function buildQuizareAct5GovernanceGatesSvg(layout: QuizareSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 590 320" width="590" height="320">
  <rect x="8" y="8" width="574" height="304" rx="14" fill="#0a1220" fill-opacity="0.94" stroke="#334155" stroke-width="1.5"/>
  <text x="28" y="38" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">PUBLISHING PIPELINE · ZERO SHORTCUTS</text>
  <line x1="28" y1="50" x2="562" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- Track 1: Ordinary Publishing Workflow -->
  <text x="28" y="76" fill="#94a3b8" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" letter-spacing="1.3">TRACK 1 · ORDINARY PUBLISHING WORKFLOW</text>
  <rect x="28" y="88" width="156" height="66" rx="10" fill="#171f42" stroke="#6366f1" stroke-width="1.4"/>
  <text x="106" y="114" text-anchor="middle" fill="#a5b4fc" font-family="${FONT_MONO}" font-size="10" font-weight="700">STAGE 1</text>
  <text x="106" y="136" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Sourced Draft</text>

  <line x1="188" y1="121" x2="210" y2="121" stroke="#64748b" stroke-width="2"/>
  <polygon points="210,116 218,121 210,126" fill="#64748b"/>

  <rect x="222" y="88" width="174" height="66" rx="10" fill="#0d2c2c" stroke="#14b8a6" stroke-width="1.8"/>
  <text x="309" y="114" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10" font-weight="700">MANDATORY GATE</text>
  <text x="309" y="136" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Reviewer Approval</text>

  <line x1="400" y1="121" x2="422" y2="121" stroke="#10b981" stroke-width="2"/>
  <polygon points="422,116 430,121 422,126" fill="#10b981"/>

  <rect x="434" y="88" width="128" height="66" rx="10" fill="#0d2c24" stroke="#10b981" stroke-width="1.4"/>
  <text x="498" y="114" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="10" font-weight="700">STAGE 3</text>
  <text x="498" y="136" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Go Live</text>

  <!-- Firewall Separator -->
  <line x1="28" y1="176" x2="562" y2="176" stroke="#fbbf24" stroke-width="1.4" stroke-dasharray="6 4"/>
  <text x="295" y="196" text-anchor="middle" fill="#fbbf24" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">SEPARATE RESPONSIBILITY · NEVER A BYPASS AROUND QUESTION REVIEW</text>

  <!-- Track 2: Platform Safety & Integrity -->
  <rect x="28" y="210" width="534" height="80" rx="10" fill="#131c2e" stroke="#38bdf8" stroke-width="1.4"/>
  <text x="48" y="238" fill="#38bdf8" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.4">TRACK 2 · PLATFORM-WIDE SAFETY &amp; INTEGRITY OVERSIGHT</text>
  <text x="48" y="264" fill="#e2e8f0" font-family="${FONT_SANS}" font-size="13">Protects community standards, FairPlay, and abuse prevention independently of editorial review.</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 310" width="640" height="310">
  <rect x="8" y="8" width="624" height="294" rx="14" fill="#0a1220" fill-opacity="0.94" stroke="#334155" stroke-width="1.5"/>
  <text x="28" y="38" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11.5" font-weight="700" letter-spacing="1.6">DUAL-TRACK GOVERNANCE · NO SHORTCUTS</text>
  <line x1="28" y1="50" x2="612" y2="50" stroke="#1e293b" stroke-width="1"/>

  <text x="28" y="76" fill="#94a3b8" font-family="${FONT_MONO}" font-size="10.5" font-weight="700" letter-spacing="1.3">TRACK 1 · ORDINARY PUBLISHING WORKFLOW</text>

  <rect x="28" y="88" width="166" height="66" rx="10" fill="#171f42" stroke="#6366f1" stroke-width="1.4"/>
  <text x="111" y="114" text-anchor="middle" fill="#a5b4fc" font-family="${FONT_MONO}" font-size="10" font-weight="700">STAGE 1 · CREATOR</text>
  <text x="111" y="136" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Sourced Question Set</text>

  <line x1="198" y1="121" x2="226" y2="121" stroke="#64748b" stroke-width="2.2"/>
  <polygon points="226,116 235,121 226,126" fill="#64748b"/>

  <rect x="240" y="88" width="188" height="66" rx="10" fill="#0d2c2c" stroke="#14b8a6" stroke-width="1.8"/>
  <text x="334" y="114" text-anchor="middle" fill="#5eead4" font-family="${FONT_MONO}" font-size="10" font-weight="700">MANDATORY REVIEW GATE</text>
  <text x="334" y="136" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Independent Approval</text>

  <line x1="432" y1="121" x2="460" y2="121" stroke="#10b981" stroke-width="2.2"/>
  <polygon points="460,116 469,121 460,126" fill="#10b981"/>

  <rect x="474" y="88" width="138" height="66" rx="10" fill="#0d2c24" stroke="#10b981" stroke-width="1.5"/>
  <text x="543" y="114" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="10" font-weight="700">STAGE 3</text>
  <text x="543" y="136" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="13.5" font-weight="700">Publish Live</text>

  <!-- Firewall Separator -->
  <line x1="28" y1="176" x2="612" y2="176" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="6 4"/>
  <text x="320" y="196" text-anchor="middle" fill="#fbbf24" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">SEPARATE RESPONSIBILITY · NOT A SHORTCUT AROUND INDEPENDENT REVIEW</text>

  <!-- Track 2: Platform Safety & Integrity -->
  <rect x="28" y="210" width="584" height="76" rx="10" fill="#131c2e" stroke="#38bdf8" stroke-width="1.4"/>
  <text x="48" y="236" fill="#38bdf8" font-family="${FONT_MONO}" font-size="11" font-weight="700" letter-spacing="1.4">TRACK 2 · PLATFORM-WIDE SAFETY &amp; INTEGRITY OVERSIGHT</text>
  <text x="48" y="262" fill="#e2e8f0" font-family="${FONT_SANS}" font-size="13.5">Safeguards platform integrity, FairPlay, and compliance without bypassing editorial review.</text>
</svg>`;
}

/**
 * ACT 6 — 100% Independently Reviewed Readiness Gauge & Credibility Readout
 */
export function buildQuizareAct6CredibilityReadoutSvg(layout: QuizareSchematicLayout): string {
  if (layout === 'portrait') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 470" width="600" height="470">
  <rect x="8" y="8" width="584" height="454" rx="14" fill="#0a1320" fill-opacity="0.93" stroke="#134e4a" stroke-width="1.5"/>
  <text x="30" y="42" fill="#34d399" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.6">PRE-PUBLISH CREDIBILITY AUDIT</text>
  <text x="570" y="42" text-anchor="end" fill="#10b981" font-family="${FONT_MONO}" font-size="12" font-weight="700">APPROVED TO PUBLISH</text>
  <line x1="30" y1="56" x2="570" y2="56" stroke="#1e293b" stroke-width="1"/>

  <!-- Hero 100% Gauge -->
  <circle cx="154" cy="176" r="82" fill="none" stroke="#1e293b" stroke-width="14"/>
  <circle cx="154" cy="176" r="82" fill="none" stroke="#10b981" stroke-width="14" stroke-dasharray="515 515" stroke-linecap="round"/>
  <text x="154" y="172" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="40" font-weight="800">100%</text>
  <text x="154" y="198" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">REVIEWED</text>

  <!-- Right summary column -->
  <text x="276" y="128" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">EVERY QUESTION VERIFIED</text>
  <text x="276" y="160" fill="#f8fafc" font-family="${FONT_SANS}" font-size="22" font-weight="700">Zero Unchecked Items</text>
  <text x="276" y="188" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="14">Credible competitions depend on</text>
  <text x="276" y="210" fill="#cbd5e1" font-family="${FONT_SANS}" font-size="14">verified questions and clear rules.</text>

  <!-- 4 Verified Criteria Bars -->
  <rect x="30" y="286" width="540" height="36" rx="8" fill="#111d2e" stroke="#1e293b" stroke-width="1"/>
  <text x="48" y="309" fill="#e2e8f0" font-family="${FONT_SANS}" font-size="13.5" font-weight="600">Factual Accuracy &amp; Answer Keys</text>
  <text x="552" y="309" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="12" font-weight="700">VERIFIED ✓</text>

  <rect x="30" y="330" width="540" height="36" rx="8" fill="#111d2e" stroke="#1e293b" stroke-width="1"/>
  <text x="48" y="353" fill="#e2e8f0" font-family="${FONT_SANS}" font-size="13.5" font-weight="600">Explanations &amp; Source Citations</text>
  <text x="552" y="353" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="12" font-weight="700">VERIFIED ✓</text>

  <rect x="30" y="374" width="540" height="36" rx="8" fill="#111d2e" stroke="#1e293b" stroke-width="1"/>
  <text x="48" y="397" fill="#e2e8f0" font-family="${FONT_SANS}" font-size="13.5" font-weight="600">Clarity, Suitability &amp; Fair Rules</text>
  <text x="552" y="397" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="12" font-weight="700">VERIFIED ✓</text>

  <text x="300" y="444" text-anchor="middle" fill="#94a3b8" font-family="${FONT_MONO}" font-size="11.5">INDEPENDENT SIGN-OFF RECORDED PRIOR TO LIVE COUNTDOWN</text>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 264" width="1120" height="264">
  <rect x="8" y="8" width="1104" height="248" rx="14" fill="#0a1320" fill-opacity="0.93" stroke="#134e4a" stroke-width="1.5"/>
  <text x="32" y="38" fill="#34d399" font-family="${FONT_MONO}" font-size="12" font-weight="700" letter-spacing="1.6">PRE-PUBLISH CREDIBILITY AUDIT · 100% INDEPENDENT REVIEW</text>
  <text x="1088" y="38" text-anchor="end" fill="#10b981" font-family="${FONT_MONO}" font-size="12" font-weight="700">APPROVED TO PUBLISH ✓</text>
  <line x1="32" y1="50" x2="1088" y2="50" stroke="#1e293b" stroke-width="1"/>

  <!-- Left 100% Radial Gauge -->
  <circle cx="152" cy="152" r="72" fill="none" stroke="#1e293b" stroke-width="13"/>
  <circle cx="152" cy="152" r="72" fill="none" stroke="#10b981" stroke-width="13" stroke-dasharray="452 452" stroke-linecap="round"/>
  <text x="152" y="148" text-anchor="middle" fill="#f8fafc" font-family="${FONT_SANS}" font-size="36" font-weight="800">100%</text>
  <text x="152" y="172" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">REVIEWED</text>

  <!-- Right 4 Verification Bars (2x2 grid) -->
  <rect x="270" y="72" width="394" height="72" rx="10" fill="#111d2e" stroke="#1e293b" stroke-width="1.2"/>
  <text x="292" y="99" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">01 · FACTUAL ACCURACY</text>
  <text x="292" y="124" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Answer keys &amp; logic independently checked</text>
  <text x="644" y="99" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">PASS ✓</text>

  <rect x="686" y="72" width="402" height="72" rx="10" fill="#111d2e" stroke="#1e293b" stroke-width="1.2"/>
  <text x="708" y="99" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">02 · VERIFIABLE SOURCES</text>
  <text x="708" y="124" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Explanations &amp; citations inspected</text>
  <text x="1068" y="99" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">PASS ✓</text>

  <rect x="270" y="160" width="394" height="72" rx="10" fill="#111d2e" stroke="#1e293b" stroke-width="1.2"/>
  <text x="292" y="187" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">03 · CLARITY &amp; FAIRNESS</text>
  <text x="292" y="212" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Ambiguous wording revised before launch</text>
  <text x="644" y="187" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">PASS ✓</text>

  <rect x="686" y="160" width="402" height="72" rx="10" fill="#111d2e" stroke="#1e293b" stroke-width="1.2"/>
  <text x="708" y="187" fill="#2dd4bf" font-family="${FONT_MONO}" font-size="10.5" font-weight="700">04 · INDEPENDENT SIGN-OFF</text>
  <text x="708" y="212" fill="#f8fafc" font-family="${FONT_SANS}" font-size="14.5" font-weight="700">Creator &amp; Reviewer separation enforced</text>
  <text x="1068" y="187" text-anchor="end" fill="#34d399" font-family="${FONT_MONO}" font-size="11.5" font-weight="700">PASS ✓</text>
</svg>`;
}
