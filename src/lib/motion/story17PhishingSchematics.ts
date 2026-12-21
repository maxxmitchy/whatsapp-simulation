/**
 * Bespoke museum-grade forensic SVG schematics for Story #17:
 * "How Does a Fake Message Steal a Password?"
 *
 * Strictly uses fictional entities only (Northstar Mail / account.example.test vs
 * acc0unt-alert.example.invalid / security@n0rthstar-verify.invalid). Never depicts
 * real brands or actionable phishing instructions. All markup survives sanitizeSvgMarkup.
 */

export type PhishingSchematicLayout = 'landscape' | 'portrait';

/**
 * Act 1: Fictional "Northstar Mail" urgent alert message specimen with subtle
 * forensic annotation brackets highlighting familiar branding, pressure, and the CTA link.
 */
export function buildAct1FictionalAlertSvg(layout: PhishingSchematicLayout): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" fill="none">',
      '  <rect x="8" y="8" width="584" height="384" rx="14" fill="#090e18" fill-opacity="0.90" stroke="#ef4444" stroke-opacity="0.45" stroke-width="1.5"/>',
      '  <rect x="8" y="8" width="584" height="52" rx="14" fill="#141b29" fill-opacity="0.92"/>',
      '  <line x1="8" y1="60" x2="592" y2="60" stroke="#334155" stroke-width="1"/>',
      '  <circle cx="38" cy="34" r="10" fill="#ef4444" fill-opacity="0.22" stroke="#ef4444" stroke-width="1.6"/>',
      '  <path d="M38 28 L38 35 M38 39 L38 40" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/>',
      '  <text x="60" y="39" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">Northstar Account Alert</text>',
      '  <text x="568" y="38" text-anchor="end" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">FICTIONAL SPECIMEN</text>',
      '  <text x="32" y="96" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12.5">FROM: security@n0rthstar-verify.invalid</text>',
      '  <line x1="32" y1="112" x2="568" y2="112" stroke="#1e293b" stroke-width="1"/>',
      '  <text x="32" y="150" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="26" font-weight="700">Your account needs immediate attention</text>',
      '  <text x="32" y="186" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="16">Unusual sign-in activity was flagged. Confirm your</text>',
      '  <text x="32" y="210" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="16">credentials within 60 minutes to avoid suspension.</text>',
      '  <rect x="32" y="242" width="236" height="48" rx="8" fill="#dc2626"/>',
      '  <text x="150" y="272" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">Act Now — Verify Sign-In</text>',
      '  <line x1="286" y1="266" x2="334" y2="266" stroke="#fca5a5" stroke-width="1.5" stroke-dasharray="4 4"/>',
      '  <text x="344" y="262" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">PRESSURE TRIGGER</text>',
      '  <text x="344" y="280" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Urges a tap before inspection</text>',
      '  <line x1="32" y1="324" x2="568" y2="324" stroke="#1e293b" stroke-width="1"/>',
      '  <text x="32" y="356" fill="#f59e0b" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">01 FAMILIAR TONE  ·  02 URGENT WARNING  ·  03 DIRECT BUTTON</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 380" fill="none">',
    '  <rect x="10" y="10" width="620" height="360" rx="14" fill="#090e18" fill-opacity="0.90" stroke="#ef4444" stroke-opacity="0.45" stroke-width="1.5"/>',
    '  <rect x="10" y="10" width="620" height="52" rx="14" fill="#141b29" fill-opacity="0.92"/>',
    '  <line x1="10" y1="62" x2="630" y2="62" stroke="#334155" stroke-width="1"/>',
    '  <circle cx="40" cy="36" r="10" fill="#ef4444" fill-opacity="0.22" stroke="#ef4444" stroke-width="1.6"/>',
    '  <path d="M40 30 L40 37 M40 41 L40 42" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/>',
    '  <text x="62" y="41" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">Northstar Account Alert</text>',
    '  <text x="604" y="40" text-anchor="end" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">FICTIONAL SPECIMEN</text>',
    '  <text x="36" y="98" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="13">FROM: security@n0rthstar-verify.invalid</text>',
    '  <line x1="36" y1="114" x2="604" y2="114" stroke="#1e293b" stroke-width="1"/>',
    '  <text x="36" y="152" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="27" font-weight="700">Your account needs immediate attention</text>',
    '  <text x="36" y="186" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="16">Unusual activity was detected. Confirm your password within</text>',
    '  <text x="36" y="210" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="16">60 minutes to prevent automatic account closure.</text>',
    '  <rect x="36" y="240" width="232" height="46" rx="8" fill="#dc2626"/>',
    '  <text x="152" y="269" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5" font-weight="700">Act Now — Verify Sign-In</text>',
    '  <line x1="284" y1="263" x2="340" y2="263" stroke="#fca5a5" stroke-width="1.5" stroke-dasharray="4 4"/>',
    '  <text x="352" y="259" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">MANUFACTURED URGENCY</text>',
    '  <text x="352" y="278" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Designed to trigger a tap before you verify</text>',
    '  <line x1="36" y1="316" x2="604" y2="316" stroke="#1e293b" stroke-width="1"/>',
    '  <text x="36" y="346" fill="#f59e0b" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">01 FAMILIAR LOGO  ·  02 URGENT WARNING  ·  03 ONE-TAP BUTTON</text>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 2: Forensic Browser & URL Diff dissecting the real fictional service
 * (account.example.test) against the lookalike trap (acc0unt-alert.example.invalid).
 */
export function buildAct2LookalikeBrowserSvg(layout: PhishingSchematicLayout): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 720" fill="none">',
      // Top panel: Official Expected Service
      '  <rect x="12" y="10" width="616" height="292" rx="14" fill="#08131d" fill-opacity="0.92" stroke="#10b981" stroke-opacity="0.48" stroke-width="1.5"/>',
      '  <text x="36" y="44" fill="#34d399" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.4">01 / EXPECTED OFFICIAL SERVICE (FICTIONAL)</text>',
      '  <rect x="36" y="64" width="568" height="52" rx="8" fill="#0c1b29" stroke="#10b981" stroke-opacity="0.45" stroke-width="1.2"/>',
      '  <path d="M58 94 L64 100 L76 85" stroke="#34d399" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
      '  <text x="94" y="96" fill="#ecfdf5" font-family="IBM Plex Mono, monospace" font-size="18" font-weight="600">https://account.example.test</text>',
      '  <text x="36" y="156" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="17" font-weight="600">Northstar Mail — Official Sign-In</text>',
      '  <rect x="36" y="176" width="568" height="40" rx="6" fill="#0f172a" stroke="#334155" stroke-width="1"/>',
      '  <text x="52" y="201" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="14">user@example.test</text>',
      '  <rect x="36" y="230" width="568" height="40" rx="6" fill="#0f172a" stroke="#10b981" stroke-opacity="0.4" stroke-width="1"/>',
      '  <text x="52" y="255" fill="#34d399" font-family="IBM Plex Mono, monospace" font-size="14">Password goes only to the verified host</text>',
      // Divider VS
      '  <line x1="36" y1="336" x2="260" y2="336" stroke="#334155" stroke-width="1"/>',
      '  <text x="320" y="342" text-anchor="middle" fill="#f59e0b" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.6">VS LOOKALIKE</text>',
      '  <line x1="380" y1="336" x2="604" y2="336" stroke="#334155" stroke-width="1"/>',
      // Bottom panel: Lookalike Credential Trap
      '  <rect x="12" y="370" width="616" height="338" rx="14" fill="#170b10" fill-opacity="0.94" stroke="#ef4444" stroke-opacity="0.6" stroke-width="1.5"/>',
      '  <text x="36" y="404" fill="#f87171" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.4">02 / LOOKALIKE CLONE PAGE (FICTIONAL)</text>',
      '  <rect x="36" y="424" width="568" height="58" rx="8" fill="#220e15" stroke="#ef4444" stroke-opacity="0.65" stroke-width="1.4"/>',
      '  <path d="M56 446 L70 460 M70 446 L56 460" stroke="#f87171" stroke-width="2.4" stroke-linecap="round"/>',
      '  <text x="86" y="459" fill="#fecaca" font-family="IBM Plex Mono, monospace" font-size="17" font-weight="600">https://acc</text>',
      '  <rect x="202" y="435" width="22" height="34" rx="4" fill="#dc2626"/>',
      '  <text x="213" y="459" text-anchor="middle" fill="#ffffff" font-family="IBM Plex Mono, monospace" font-size="18" font-weight="800">0</text>',
      '  <text x="228" y="459" fill="#fecaca" font-family="IBM Plex Mono, monospace" font-size="17" font-weight="600">unt-alert.example.invalid</text>',
      '  <line x1="213" y1="470" x2="213" y2="512" stroke="#f87171" stroke-width="1.5" stroke-dasharray="3 3"/>',
      '  <text x="226" y="508" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">SUBTLE ZERO SWAP + UNFAMILIAR DOMAIN</text>',
      '  <rect x="36" y="534" width="568" height="44" rx="6" fill="#0f172a" stroke="#ef4444" stroke-opacity="0.5" stroke-width="1"/>',
      '  <text x="52" y="562" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="16">••••••••••••••</text>',
      '  <text x="588" y="561" text-anchor="end" fill="#f87171" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">CAPTURED</text>',
      '  <path d="M320 584 L320 622" stroke="#ef4444" stroke-width="2" stroke-dasharray="4 4"/>',
      '  <rect x="36" y="628" width="568" height="56" rx="8" fill="#2a0f18" stroke="#ef4444" stroke-opacity="0.55" stroke-width="1.2"/>',
      '  <text x="320" y="652" text-anchor="middle" fill="#fecaca" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">DESTINATION: ATTACKER CREDENTIAL COLLECTOR</text>',
      '  <text x="320" y="672" text-anchor="middle" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="13.5">Identical visual layout — completely different destination</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1160 360" fill="none">',
    // Left column: Official Service
    '  <rect x="10" y="10" width="548" height="340" rx="14" fill="#08131d" fill-opacity="0.92" stroke="#10b981" stroke-opacity="0.5" stroke-width="1.5"/>',
    '  <text x="34" y="44" fill="#34d399" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.4">01 / EXPECTED OFFICIAL SERVICE (FICTIONAL)</text>',
    '  <rect x="34" y="64" width="500" height="54" rx="8" fill="#0c1b29" stroke="#10b981" stroke-opacity="0.45" stroke-width="1.2"/>',
    '  <path d="M54 92 L60 98 L72 84" stroke="#34d399" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    '  <text x="88" y="97" fill="#ecfdf5" font-family="IBM Plex Mono, monospace" font-size="17.5" font-weight="600">https://account.example.test</text>',
    '  <text x="34" y="156" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700">Northstar Mail — Official Sign-In</text>',
    '  <rect x="34" y="176" width="500" height="44" rx="6" fill="#0f172a" stroke="#334155" stroke-width="1"/>',
    '  <text x="50" y="203" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="14">user@example.test</text>',
    '  <rect x="34" y="234" width="500" height="44" rx="6" fill="#0f172a" stroke="#10b981" stroke-opacity="0.45" stroke-width="1"/>',
    '  <text x="50" y="261" fill="#34d399" font-family="IBM Plex Mono, monospace" font-size="14">••••••••••••••   (Verified destination)</text>',
    '  <text x="34" y="318" fill="#94a3b8" font-family="Plus Jakarta Sans, sans-serif" font-size="14">Exact known domain · opened directly from official app</text>',
    // Center hairline divider
    '  <line x1="580" y1="24" x2="580" y2="336" stroke="#334155" stroke-width="1" stroke-dasharray="4 4"/>',
    // Right column: Lookalike Trap
    '  <rect x="602" y="10" width="548" height="340" rx="14" fill="#170b10" fill-opacity="0.94" stroke="#ef4444" stroke-opacity="0.6" stroke-width="1.5"/>',
    '  <text x="626" y="44" fill="#f87171" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.4">02 / LOOKALIKE CREDENTIAL TRAP (FICTIONAL)</text>',
    '  <rect x="626" y="64" width="500" height="54" rx="8" fill="#220e15" stroke="#ef4444" stroke-opacity="0.65" stroke-width="1.4"/>',
    '  <path d="M644 84 L658 98 M658 84 L644 98" stroke="#f87171" stroke-width="2.4" stroke-linecap="round"/>',
    '  <text x="672" y="97" fill="#fecaca" font-family="IBM Plex Mono, monospace" font-size="15.5" font-weight="600">https://acc</text>',
    '  <rect x="774" y="74" width="20" height="34" rx="4" fill="#dc2626"/>',
    '  <text x="784" y="97" text-anchor="middle" fill="#ffffff" font-family="IBM Plex Mono, monospace" font-size="16.5" font-weight="800">0</text>',
    '  <text x="798" y="97" fill="#fecaca" font-family="IBM Plex Mono, monospace" font-size="15.5" font-weight="600">unt-alert.example.invalid</text>',
    '  <line x1="784" y1="108" x2="784" y2="146" stroke="#f87171" stroke-width="1.5" stroke-dasharray="3 3"/>',
    '  <text x="798" y="142" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">ZERO REPLACES "O" + FAKE HOST</text>',
    '  <rect x="626" y="176" width="500" height="44" rx="6" fill="#0f172a" stroke="#334155" stroke-width="1"/>',
    '  <text x="642" y="203" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="14">user@example.test</text>',
    '  <rect x="626" y="234" width="500" height="44" rx="6" fill="#240e16" stroke="#ef4444" stroke-opacity="0.7" stroke-width="1.2"/>',
    '  <text x="642" y="261" fill="#fecaca" font-family="IBM Plex Mono, monospace" font-size="14">••••••••••••••   → COLLECTED BY ATTACKER</text>',
    '  <text x="626" y="318" fill="#fca5a5" font-family="Plus Jakarta Sans, sans-serif" font-size="14">Convincing clone designed to harvest whatever you type</text>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 3: Social Engineering vs Technical Intrusion architectural schematic.
 */
export function buildAct3SocialEngineeringSvg(layout: PhishingSchematicLayout): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360" fill="none">',
      '  <rect x="8" y="8" width="584" height="344" rx="12" fill="#090d16" fill-opacity="0.88" stroke="#334155" stroke-width="1.2"/>',
      '  <text x="32" y="42" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.4">HOW PHISHING BYPASSES HARDENED DEFENSES</text>',
      '  <line x1="32" y1="58" x2="568" y2="58" stroke="#1e293b" stroke-width="1"/>',
      // Row 1: Encryption intact
      '  <rect x="32" y="80" width="536" height="84" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1"/>',
      '  <text x="52" y="110" fill="#64748b" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">TECHNICAL BARRIER · ENCRYPTION &amp; SERVERS</text>',
      '  <text x="52" y="142" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="17" font-weight="600">Often untouched — attacker does not break the vault</text>',
      // Row 2: Human trust equation
      '  <rect x="32" y="190" width="536" height="136" rx="8" fill="#1d0d13" stroke="#ef4444" stroke-opacity="0.55" stroke-width="1.4"/>',
      '  <text x="52" y="220" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">THE HUMAN PATH · SOCIAL ENGINEERING</text>',
      '  <text x="52" y="264" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="25" font-weight="700">Believable Story  ×  Rushed Moment</text>',
      '  <text x="52" y="300" fill="#fda4af" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5">Tricks the account holder into handing over the key</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" fill="none">',
    '  <rect x="10" y="10" width="620" height="340" rx="12" fill="#090d16" fill-opacity="0.88" stroke="#334155" stroke-width="1.2"/>',
    '  <text x="34" y="44" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.4">WHY PHISHING SUCCEEDS WITHOUT BREAKING ENCRYPTION</text>',
    '  <line x1="34" y1="60" x2="606" y2="60" stroke="#1e293b" stroke-width="1"/>',
    '  <rect x="34" y="84" width="572" height="86" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1"/>',
    '  <text x="56" y="114" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12" font-weight="700">01 / ENCRYPTED INFRASTRUCTURE (BYPASSED)</text>',
    '  <text x="56" y="148" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="17" font-weight="600">No code exploit required when someone signs in willingly</text>',
    '  <rect x="34" y="196" width="572" height="128" rx="8" fill="#1d0d13" stroke="#ef4444" stroke-opacity="0.55" stroke-width="1.4"/>',
    '  <text x="56" y="226" fill="#fca5a5" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700">02 / THE PHISHING EQUATION</text>',
    '  <text x="56" y="268" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="27" font-weight="700">Believable Story  ×  Wrong Moment</text>',
    '  <text x="56" y="302" fill="#fda4af" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5">Timing and trust substitute for breaking sophisticated security</text>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 4: Forensic three-clue inspection ledger (unfamiliar sender, URL spelling swap, artificial urgency).
 */
export function buildAct4WarningCluesSvg(layout: PhishingSchematicLayout): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 560" fill="none">',
      '  <rect x="8" y="8" width="604" height="544" rx="14" fill="#090d16" fill-opacity="0.90" stroke="#475569" stroke-opacity="0.55" stroke-width="1.4"/>',
      '  <text x="34" y="44" fill="#f59e0b" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.6">FORENSIC INSPECTION · THREE SUBTLE CLUES</text>',
      '  <line x1="34" y1="62" x2="586" y2="62" stroke="#1e293b" stroke-width="1"/>',
      // Clue 1
      '  <text x="34" y="106" fill="#f87171" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">01 / UNFAMILIAR SENDER ADDRESS</text>',
      '  <text x="34" y="138" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="17" font-weight="600">security@n0rthstar-verify.invalid</text>',
      '  <text x="34" y="168" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5">Display name looks familiar, but the actual domain does not match.</text>',
      '  <line x1="34" y1="202" x2="586" y2="202" stroke="#1e293b" stroke-width="1"/>',
      // Clue 2
      '  <text x="34" y="246" fill="#f87171" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">02 / SMALL SPELLING CHANGE IN WEB ADDRESS</text>',
      '  <text x="34" y="278" fill="#f8fafc" font-family="IBM Plex Mono, monospace" font-size="17" font-weight="600">https://acc0unt-alert.example.invalid</text>',
      '  <text x="34" y="308" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5">Swapped characters and extra words hide a counterfeit host.</text>',
      '  <line x1="34" y1="342" x2="586" y2="342" stroke="#1e293b" stroke-width="1"/>',
      // Clue 3
      '  <text x="34" y="386" fill="#f59e0b" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">03 / ARTIFICIAL TIME PRESSURE</text>',
      '  <text x="34" y="422" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="24" font-weight="700">“Account closes in 1 hour — payment failed”</text>',
      '  <text x="34" y="456" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5">Panic narrows your attention so subtle errors go unnoticed.</text>',
      '  <line x1="34" y1="490" x2="586" y2="490" stroke="#1e293b" stroke-width="1"/>',
      '  <text x="34" y="524" fill="#94a3b8" font-family="IBM Plex Mono, monospace" font-size="12.5">RULE OF THUMB · ONE CLUE IS ENOUGH TO STOP</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 350" fill="none">',
    '  <rect x="8" y="8" width="1104" height="334" rx="14" fill="#090d16" fill-opacity="0.90" stroke="#475569" stroke-opacity="0.55" stroke-width="1.4"/>',
    '  <text x="34" y="44" fill="#f59e0b" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.6">FORENSIC INSPECTION · THREE SUBTLE WARNING SIGNS</text>',
    '  <line x1="34" y1="62" x2="1086" y2="62" stroke="#1e293b" stroke-width="1"/>',
    // Column 1
    '  <text x="34" y="106" fill="#f87171" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">01 / SENDER ADDRESS</text>',
    '  <text x="34" y="146" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="24" font-weight="700">Unfamiliar Domain</text>',
    '  <rect x="34" y="168" width="318" height="42" rx="6" fill="#1d0d13" stroke="#ef4444" stroke-opacity="0.45"/>',
    '  <text x="48" y="194" fill="#fecaca" font-family="IBM Plex Mono, monospace" font-size="12.5">n0rthstar-verify.invalid</text>',
    '  <text x="34" y="242" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">Display name looks familiar,</text>',
    '  <text x="34" y="266" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">but the sender host does not.</text>',
    // Divider 1
    '  <line x1="378" y1="84" x2="378" y2="314" stroke="#1e293b" stroke-width="1"/>',
    // Column 2
    '  <text x="404" y="106" fill="#f87171" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">02 / WEB ADDRESS</text>',
    '  <text x="404" y="146" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="24" font-weight="700">Spelling Swap</text>',
    '  <rect x="404" y="168" width="318" height="42" rx="6" fill="#1d0d13" stroke="#ef4444" stroke-opacity="0.45"/>',
    '  <text x="418" y="194" fill="#fecaca" font-family="IBM Plex Mono, monospace" font-size="12.5">acc0unt-alert.example.invalid</text>',
    '  <text x="404" y="242" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">A single swapped character or</text>',
    '  <text x="404" y="266" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">extra word signals a lookalike.</text>',
    // Divider 2
    '  <line x1="748" y1="84" x2="748" y2="314" stroke="#1e293b" stroke-width="1"/>',
    // Column 3
    '  <text x="774" y="106" fill="#f59e0b" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">03 / EMOTIONAL LEVER</text>',
    '  <text x="774" y="146" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="24" font-weight="700">Artificial Pressure</text>',
    '  <rect x="774" y="168" width="312" height="42" rx="6" fill="#1e150b" stroke="#f59e0b" stroke-opacity="0.5"/>',
    '  <text x="788" y="194" fill="#fde68a" font-family="IBM Plex Mono, monospace" font-size="12.5">“Closes in 1 hour · Pay failed”</text>',
    '  <text x="774" y="242" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">Threats rush your judgment so</text>',
    '  <text x="774" y="266" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5">you skip checking the source.</text>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 5: Three calm architectural defense habits shifting from crimson alarm to verified control.
 */
export function buildAct5DefenseLayersSvg(layout: PhishingSchematicLayout): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 370" fill="none">',
      '  <rect x="8" y="8" width="584" height="354" rx="14" fill="#06141a" fill-opacity="0.90" stroke="#10b981" stroke-opacity="0.45" stroke-width="1.4"/>',
      '  <text x="34" y="42" fill="#34d399" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.5">THREE LAYERED VERIFICATION HABITS</text>',
      '  <line x1="34" y1="58" x2="566" y2="58" stroke="#13353e" stroke-width="1"/>',
      '  <text x="34" y="100" fill="#6ee7b7" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">01 / PAUSE BEFORE TAPPING</text>',
      '  <text x="34" y="128" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="16">Do not rely on links embedded inside unexpected warnings.</text>',
      '  <line x1="34" y1="154" x2="566" y2="154" stroke="#13353e" stroke-width="1"/>',
      '  <text x="34" y="194" fill="#6ee7b7" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">02 / OPEN THE OFFICIAL APP DIRECTLY</text>',
      '  <text x="34" y="222" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="16">Type the known web address yourself or launch the app.</text>',
      '  <line x1="34" y1="248" x2="566" y2="248" stroke="#13353e" stroke-width="1"/>',
      '  <text x="34" y="288" fill="#6ee7b7" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">03 / UNIQUE PASSWORDS + MFA</text>',
      '  <text x="34" y="316" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="16">A second factor protects you even if a password leaks.</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" fill="none">',
    '  <rect x="8" y="8" width="624" height="344" rx="14" fill="#06141a" fill-opacity="0.90" stroke="#10b981" stroke-opacity="0.45" stroke-width="1.4"/>',
    '  <text x="34" y="42" fill="#34d399" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.5">THREE LAYERED VERIFICATION HABITS</text>',
    '  <line x1="34" y1="58" x2="606" y2="58" stroke="#13353e" stroke-width="1"/>',
    '  <text x="34" y="98" fill="#6ee7b7" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">01 / PAUSE BEFORE TAPPING</text>',
    '  <text x="34" y="126" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="16">Never trust a link inside an unexpected urgent alert.</text>',
    '  <line x1="34" y1="150" x2="606" y2="150" stroke="#13353e" stroke-width="1"/>',
    '  <text x="34" y="190" fill="#6ee7b7" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">02 / OPEN THE OFFICIAL APP OR TYPE THE URL</text>',
    '  <text x="34" y="218" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="16">Navigate independently to the genuine service you know.</text>',
    '  <line x1="34" y1="242" x2="606" y2="242" stroke="#13353e" stroke-width="1"/>',
    '  <text x="34" y="282" fill="#6ee7b7" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">03 / UNIQUE PASSWORDS + MULTI-FACTOR AUTH</text>',
    '  <text x="34" y="310" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="16">Hardware keys and MFA stop stolen passwords cold.</text>',
    '</svg>',
  ].join('\n');
}

/**
 * Act 6: Calm two-step recovery protocol if credentials were already entered.
 */
export function buildAct6RecoveryProtocolSvg(layout: PhishingSchematicLayout): string {
  if (layout === 'portrait') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 350" fill="none">',
      '  <rect x="8" y="8" width="584" height="334" rx="14" fill="#07131d" fill-opacity="0.92" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="1.4"/>',
      '  <text x="34" y="42" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.5">IMMEDIATE RECOVERY PROTOCOL</text>',
      '  <line x1="34" y1="58" x2="566" y2="58" stroke="#162d42" stroke-width="1"/>',
      '  <text x="34" y="102" fill="#34d399" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">STEP 01 · CHANGE YOUR PASSWORD IMMEDIATELY</text>',
      '  <text x="34" y="134" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="24" font-weight="700">Sign in via the real service only</text>',
      '  <text x="34" y="164" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5">Replace the exposed password and any reused copies elsewhere.</text>',
      '  <line x1="34" y1="194" x2="566" y2="194" stroke="#162d42" stroke-width="1"/>',
      '  <text x="34" y="236" fill="#38bdf8" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">STEP 02 · REVIEW ACCOUNT SECURITY</text>',
      '  <text x="34" y="268" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="24" font-weight="700">Audit active sessions &amp; enable MFA</text>',
      '  <text x="34" y="298" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5">Sign out unknown devices and verify recovery contact details.</text>',
      '</svg>',
    ].join('\n');
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 350" fill="none">',
    '  <rect x="8" y="8" width="624" height="334" rx="14" fill="#07131d" fill-opacity="0.92" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="1.4"/>',
    '  <text x="34" y="42" fill="#7dd3fc" font-family="IBM Plex Mono, monospace" font-size="12.5" font-weight="700" letter-spacing="1.5">IMMEDIATE RECOVERY PROTOCOL</text>',
    '  <line x1="34" y1="58" x2="606" y2="58" stroke="#162d42" stroke-width="1"/>',
    '  <text x="34" y="102" fill="#34d399" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">STEP 01 · RESET PASSWORD THROUGH THE REAL SERVICE</text>',
    '  <text x="34" y="136" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="25" font-weight="700">Change it immediately on the official site</text>',
    '  <text x="34" y="166" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5">Update any other account where that password was reused.</text>',
    '  <line x1="34" y1="196" x2="606" y2="196" stroke="#162d42" stroke-width="1"/>',
    '  <text x="34" y="236" fill="#38bdf8" font-family="IBM Plex Mono, monospace" font-size="13" font-weight="700">STEP 02 · REVIEW ACCOUNT SECURITY &amp; SESSIONS</text>',
    '  <text x="34" y="270" fill="#f8fafc" font-family="Playfair Display, Georgia, serif" font-size="25" font-weight="700">Inspect active sign-ins &amp; enable MFA</text>',
    '  <text x="34" y="300" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="15.5">Revoke unfamiliar devices and lock down recovery channels.</text>',
    '</svg>',
  ].join('\n');
}
