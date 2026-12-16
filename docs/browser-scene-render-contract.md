# Browser scene rendering and MP4 frame contract

## Purpose

A browser simulation is a sequence of deterministic mobile-browser states, not a collection of editor screenshots. Each scene is rendered at the selected device's native CSS viewport, captured by Chromium, and composed into the output canvas only after the browser frame has been validated.

## Frame invariants

1. **Native viewport first.** Render the `.chrome-screen` at the selected mobile preset dimensions. The editor's fit-to-panel transform is presentation-only and must never be present in export capture.
2. **Capture the real browser surface.** The preferred path is the dedicated Playwright/Chromium worker capturing `.browser-device-frame`. The browser's actual layout, font shaping, responsive breakpoints, image decode and scrolling must be preserved.
3. **Deterministic time.** For a scene of duration D, render at 15 FPS with progress p in [0,100]. Map progress to scene elapsed time D × p / 100. Never depend on wall-clock React playback timers to construct an export frame.
4. **Validate before composition.** Verify the captured browser viewport contains visible scene pixels before adding advert media, advert copy or background fills. A failed/blank scene capture must fail the export, not produce an advert-only video.
5. **Compose once.** Place the validated browser/device frame into the configured main region; render the advert region separately; then encode the final frame. Do not rasterize the final advert composition as if it were browser content.
6. **Stable scene boundaries.** Scenes use hard cuts unless a transition is explicitly part of the timeline. The first and final frames of every scene must represent progress 0 and 100 respectively.
7. **Complete content before first frame.** Wait for fonts and media to load. In render mode, bypass scroll-triggered pagination and include all configured items so scrolling is deterministic.

## Scene-to-frame specification

| Scene type | What the frame contains | Progress across the scene |
|---|---|---|
| New Tab | Chrome toolbar, Google wordmark, search/URL field, AI Mode and Incognito pills, shortcut grid, Discover cards | Stable composition. A future action timeline may add shortcut taps or address-bar focus, but these are not inferred from scene progress. |
| Search Entry | Search field, cursor/focus state, recent search history | Stable history list. Typing belongs in a dedicated Live Search Autocomplete scene. |
| Live Search Autocomplete | Focused search field, progressively revealed query, caret, ordered suggestions | Query is revealed progressively from empty/partial to full text; suggestions remain aligned and readable. |
| Search Home | Google wordmark, search field, configured suggestions and search actions | Stable unless explicit type/tap actions are added to the action timeline. |
| Search Results | Google results header, query field, category rail, AI Overview, configured result modules and organic results | Scroll the page using eased progress; keep module spacing, card widths and text wrapping stable. Include all configured result items before scrolling. |
| Image Search | Search field, category rail, sponsored products and image grid | Scroll the image-results surface; include all configured images and product cards before frame 0. Missing media must use an intentional labelled placeholder, never a misleading globe. |
| Image Preview | Source header, selected image, title, source actions and related images | Hold the selected image clearly in frame; related items may scroll only when a scene scroll policy is explicitly enabled. |
| Incognito | Incognito mark, heading, explanatory copy, privacy details and primary action | Stable centered composition. |
| Browser Menu | Current page behind the open Chrome menu, menu toolbar, ordered menu rows and separators | Stable overlay. It must retain the underlying page, not replace it with an empty menu background. |
| Tab Overview | Tab manager toolbar, search, groups, tab cards, page-aware thumbnails, close controls and tab count | Stable overview. Each card preview must reflect its referenced scene rather than a generic globe. |
| History | History title/search/filter and ordered history rows or empty state | Stable list; scroll only if an explicit scroll policy is configured. |
| Bookmarks | Bookmarks title/search and ordered bookmark rows or empty state | Stable list; scroll only if an explicit scroll policy is configured. |
| Website | Browser toolbar plus the creator-authored responsive website sections | Scroll from top toward the bottom using eased progress. Product/category cards must wrap instead of clipping; missing product imagery must be clearly identified. |

## Typography and layout rules

- Text is sized for the native phone viewport, not for the outer editor canvas.
- Body text must keep normal word spacing and readable line height. Do not use fixed heights that clip variable creator text.
- Every horizontal row that can overflow must either scroll horizontally (category rails/carousels) or wrap; it must not compress adjacent labels together.
- Use `min-width: 0` on flex/grid children that contain text, plus `overflow-wrap: anywhere` only where long tokens genuinely need it.
- Image, video and product tiles must reserve a predictable aspect ratio. Do not let an absent image collapse or stretch the rest of a card.
- Website heroes with no image must become a single-column, full-width layout.
- The device frame and the browser viewport are different layers: device bezel belongs to the frame layer; browser content belongs to the viewport layer.

## Implemented action and composition contract

The selected scene's Timeline panel stores the following actions in absolute milliseconds from the start of the scene:

- `tap` clicks the target CSS selector once when its timestamp is reached.
- `type` progressively enters its text over the configured duration.
- `scroll` interpolates the target scroll position from the position at action start to the requested offset.
- `expand` opens a native `details` region or activates an `aria-expanded` control.
- `wait` reserves a hold interval; it does not add time beyond the scene's configured duration.
- `navigate` cuts to the referenced scene at the action timestamp. That destination remains visible for the remainder of the current scene interval; its own scene interval is still rendered in project order.

Preview and the dedicated renderer use the same timeline math. The worker uses one global frame clock at 15 FPS across all scenes, rather than rounding each scene independently. This keeps scene boundaries on a single output time base.

The dedicated worker receives the saved advert media through the authenticated API. The API validates its media type, byte count and identity against the advert reference stored in the project before forwarding it to the worker. Chromium decodes an image once or seeks a video to the timestamp associated with each output frame; the final phone/advert canvas is composed inside the Chromium page before FFmpeg encoding.

## Remaining constraints

- A scene currently supports at most one navigation cut. Action targets are CSS selectors in the rendered browser document. Coordinate taps, pointer gestures, hover events and arbitrary keyboard sequences are not yet part of the action schema.
- `wait` is a timeline hold marker, not a separate delay added to the project duration.
- The Chromium worker is a separate service and must be provisioned with sufficient memory/CPU and configured through `APP_PUBLIC_URL`, `CHROMIUM_RENDERER_URL` and `CHROMIUM_RENDERER_TOKEN`. The existing free-only web deployment does not automatically deploy that worker.
- Real search-result images, short-video thumbnails and product pack shots must be supplied by the project or uploaded by the creator. CSS can make missing-media states deliberate, but cannot create authentic source media.

## Acceptance checks

- Every exported scene has a nonblank browser viewport region before advert composition.
- A website/search-results/image-search scene at 0%, 50% and 100% progress has the expected scroll position.
- Search results, images, products and website cards remain inside their parent viewport with no text overlap or horizontal overflow.
- Tab Overview thumbnails identify the referenced page.
- The encoded video contains the configured number of frames at the target 15 FPS and has the expected duration.
- A decoded MP4/WebM sample is inspected at the beginning, middle and end; the main browser region and advert region are checked separately.
