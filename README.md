# WhatsApp Conversation Studio

**A universal creative studio for designing, directing, animating and exporting fictional messaging experiences.**

The product is web-first and serves creators, educators, healthcare professionals, marketers, trainers and businesses. It is a creative simulation tool, not a real messaging client and not affiliated with WhatsApp or Meta.

## Product direction

- Build conversations manually or start from an editable AI-generated draft.
- Design participants, messages and rich media.
- Direct timing and animation with a shared timeline.
- Preview and export correctly labelled creative assets.
- Save, organise and reuse projects.

## Repository status

This repository currently contains an early React + TypeScript prototype. The premium SaaS blueprint and initial static audit are documented here:

- [Product blueprint](docs/PRODUCT_BLUEPRINT.md)
- [Technical audit](docs/TECHNICAL_AUDIT.md)
- [Engineering roadmap](docs/ENGINEERING_ROADMAP.md)

The source audit identified a critical issue: Gemini credentials are currently made available to browser-executed code through the Vite build configuration. Do not deploy this prototype with a real provider key until the AI calls have moved behind a secure server-side API boundary. Rotate any real key that may have been exposed in a client build.

## Local development

Prerequisites: a current Node.js LTS release and npm.

```bash
npm ci
npm run dev
```

Available scripts:

```bash
npm run lint   # TypeScript check (current script)
npm run build  # Production frontend build
npm run preview
```

There is no automated test script in the current package manifest. Tests and CI are part of the first engineering foundation increment; see the roadmap.

## Product and engineering principles

- Keep provider credentials server-side.
- Keep the conversation document versioned and runtime-validated.
- Make preview and export consume the same deterministic timeline.
- Preserve user work with autosave and project migrations.
- Clearly label fictional simulations and respect platform trademarks and media rights.
- All development for this programme lands directly on `main`, in focused commits with checks recorded honestly.

## Current limitations

This is a prototype, not a production-ready SaaS. The existing exporter supports browser WebM recording and a static PNG path; true animated GIF and production MP4 export are not yet established. Cloud accounts, durable projects, billing, usage metering and a secure backend are not yet part of the verified baseline.
