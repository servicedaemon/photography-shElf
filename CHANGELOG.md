# Changelog

All notable changes to Shelf will be documented here.
Format loosely follows [Keep a Changelog](https://keepachangelog.com/).

## [1.6.1] — 2026-11-30

Fixes found while preparing Shelf's first public posts.

### Fixed

- **Marks made in quick succession are no longer lost.** Rapid K/F/X presses reach the server as several requests within milliseconds, and each one read the marks file before the previous write had landed, so a middle mark could vanish even though the grid showed it. Sort then sent that photo to `UNSORTED`. Marks are now kept in memory and written to disk behind them.
- **Sort takes XMP sidecars along.** Sort, sorting into an existing shoot and Move to Shoot now move Adobe (`DSC_1.xmp`) and darktable (`DSC_1.NEF.xmp`) sidecars with their photos, as dragging onto a folder chip already did. The `DSC_1.xmp` a RAW+JPG pair shares now always goes with the raw, since it holds the raw's edits; dragging used to leave it with whichever file stayed behind, and the first version of this fix gave it to the file sorted last, which for Canon and Sony is the JPEG. An existing sidecar at the destination is never overwritten.
- **Scan for Camera finds cards on Fedora, Arch and openSUSE**, which mount them under `/run/media/<user>`.
- **No more network requests on launch.** The interface fonts (Archivo Narrow, JetBrains Mono) are bundled with the app instead of loaded from Google Fonts, so the README's "no network requests" is now true and the app looks the same offline. Their licenses ship in `licenses/`.

### Added

- **Olympus/OM System (ORF), Panasonic (RW2) and Pentax (PEF) raws** are listed, culled, sorted and converted to DNG. Checked on samples from raw.pixls.us: an OM-5 Mark II, a Panasonic G9 and a Pentax K-3 Mark III.

### Changed

- Every list of supported file types now comes from one module (`server/lib/formats.js`), shared by the server and Electron's main process.
- The README no longer says the Linux folder picker needs zenity; the desktop app uses Electron's own dialog.

## [1.6.0] — 2026-11-29

Drag and drop, a real fix for Nikon High Efficiency NEFs, the painted elf, and a current Electron for the first public-facing release in months.

### Release preparation (2026-11-29)

- **Dropping a folder on the window now works in the desktop app.** It read `File.path`, which Electron removed before Shelf's first build, so drops fell through to the browser-only message. The preload bridge now uses `webUtils.getPathForFile`.
- **Closing the window and clicking the Dock icon no longer starts a second server.** The first one used to survive quitting. The server and IPC handlers now start once per launch, and a failed server start shows an error instead of leaving the app windowless.
- **File menu items work after the window is closed on a Mac.** They used to hold the closed window and fail with "Object has been destroyed"; they now reopen the window and wait for the page to be ready.
- **Only one Shelf runs at a time.** Launching it again focuses the open window instead of starting a second server on the same marks files.
- **Startup failures are visible.** If the server doesn't report ready within 30 seconds, Shelf says so instead of showing a blank window, and quitting during startup no longer shows a false error.
- The window only ever shows Shelf: links elsewhere open in your browser, and only web links.
- **Electron 33 → 45** (electron-builder 25 → 26). Electron 33 no longer gets security fixes. **macOS 13 Ventura is now the minimum.** Folder pickers open in Pictures, then remember the last folder (newer Electron starts them in Downloads). The window background matches the app, so launch no longer flashes a lighter color.
- **Release workflow** moved to current GitHub runners (`macos-14` was retired) and Node 24, and now attaches a `SHA256SUMS.txt` to each release.
- **README** rewritten for 1.6.0: current install steps for macOS 15 and later (Privacy & Security → Open Anyway), the workflow as it is since 1.4.1, Linux settings path and command name, checksums.
- `package.json` gains author, license, repository and bug-tracker fields; `npm run electron:dev` finds the dev server without the local port manager.
- Test fixtures, a comment and old planning docs no longer carry real shoot names or home-folder paths.

### Added

- **Drag to reorder.** Drag a photo (or a shift-selection, or a collapsed stack) to a new spot in the grid; an amber bar shows where it lands. The order is saved per folder in `~/.shelf/orders/` — files are never renamed, so Lightroom catalogs and XMP pairing are untouched. Photos that arrive later slot in after their alphabetical neighbour.
- **Drag onto a folder chip to move.** Drop photos on Keeps / Favorites / Rejects / Unsorted / Edited in the shoot navigator and the files move on disk, XMP sidecars included (Adobe `DSC_1.xmp` and darktable `DSC_1.NEF.xmp`; a sidecar shared by a RAW+JPG pair stays with the file left behind). Cards fade out, chip counts update immediately, and **⌘Z** puts everything back: files, marks, and custom position. Name collisions get the usual `-2` suffix, never an overwrite.
- **Adobe DNG Converter as a second conversion engine.** Used automatically when installed (`brew install --cask adobe-dng-converter`): for files dnglab can't decode, and as a fallback when dnglab fails.
- **Painted elf.** The hand-painted elf from the "Ode to a Black Hole" video now greets you on the welcome screen and appears while loading, converting, after sorting, in empty folders, and in the new DNG note. Click her to change poses. The pixel elf keeps the header corner, where she reacts to marks.

### Fixed

- **Convert to DNG failed on every Nikon High Efficiency / High Efficiency\* NEF** (Z5 II, Z6 III, Z8, Z9…) with only an error count shown. No open-source decoder exists for that codec. A new `/api/convert-preflight` checks `NEFCompression` first: with Adobe DNG Converter installed those files go to it; without, a modal explains (Lightroom reads them natively), offers the install command, and can convert the remaining raws. Real error messages now surface instead of counts, and a failed conversion never leaves a partial `.DNG` behind.
- **Every shoot under one long path prefix shared a single marks file.** The per-folder state key was `base64(path).slice(0, 40)`, i.e. the first 30 bytes, so all of `~/media/photography/2…` collided. Keys are now a SHA-1 of the full path; pre-1.6 marks are still read from the old file until a folder's first write.
- **Toasts sent over the event bus were never shown** (Empty Rejects results, among others). Nothing listened for `EVENTS.TOAST`.
- **The folder-drop overlay ("DROP FOLDER TO LOAD") fired on any drag.** It now only reacts to real Finder drags.
- Loading screen content no longer tucks under the header (the grid's 1px rows pushed centered content upward).

### Changed

- The shoot navigator chip row is sticky under the header so folders stay reachable as drop targets in a long shoot.
- Mark syncing: `flush()` now waits for a batch already in flight and captures its source folder synchronously, so a mark made just before a drag or a folder switch lands in the right place first.
- Grid re-renders for resize, reorder, and drag-out skip the staggered entry animation.

### Under the hood

- New `lib/order.js` (pure `applyOrder`), `lib/move.js` (`movePhoto`, `revertMoves`, `sidecarsFor`), `lib/unique-dest.js` (moved out of the sorting routes to break a circular import).
- New endpoints: `POST /api/order`, `POST /api/move-to-folder`, `GET /api/convert-preflight`. `/api/undo` understands move entries and reports how many photos actually went back.
- A refresh already in flight no longer paints over a drop that landed after it started (grid version counter).
- Vite dev proxy targets `127.0.0.1` to match the localhost-only server bind.
- Sonnet two-stage pair review (spec + quality) before ship; both rounds' findings fixed. 127 server tests pass, lint clean.

## [1.5.1] — 2026-05-11

Four real-session fixes after Ava's first cull on v1.5.0 with a fresh card. All four traced back to layouts and workflows we hadn't covered.

### Fixed

- **Scan-for-Camera missed her second camera's card.** `detectCameraDrives` required a literal `DCIM/` folder at the volume root. When that didn't exist (some drones, action cams, hand-organized cards), the volume was invisible. Now falls back to a shallow image-folder scan up to 3 levels deep, surfacing any image-bearing directory. Same fallback added to Windows and Linux paths for parity. The system volume is skipped to avoid scanning the whole disk.
- **"Choose Folder" on a camera card returned "No images or shoots found."** When `/api/list-dir` encountered a top-level subdirectory with no images directly and no canonical shoot subfolders, it stopped. Now it walks up to 2 levels deeper and surfaces any image-bearing descendants as pickable folders with `DCIM/100EOS5D`-style relative names. Pointing the picker at `/Volumes/Card/` now lands you on the camera roll directly via the single-folder smart auto-load.
- **Sort button hidden until photos were marked.** Pre-1.5.1 the action bar gated Sort behind `total > 0` marks. Camera-card-import flow wants to dump everything into UNSORTED without marking first. Gate changed to `images.length > 0` so the button appears as soon as any photos are loaded. Sort modal already routes unmarked photos to UNSORTED, so this is safe.
- **Sort modal "Create as a new shoot" was disabled + unchecked.** v1.4.3's auto-merge logic unchecked the new-shoot checkbox when an existing shoot match was found; v1.3.5's `if (!insideShoot) check.disabled = true` kept it disabled. Result: a user outside a shoot saw a disabled checkbox sitting unchecked, with only "merge into existing" available. Fixed: disable only when there's truly no alternative (`!insideShoot && !canMerge`). When merge is also possible, the box stays enabled and toggleable.

### Under the hood

- New `server/lib/image-discovery.js` consolidates `IMAGE_RE`, `countImages`, `hasImages`, and `findImageFolders` (the recursive image-folder walker). Both `lib/drives.js` and `routes/config.js` use it now; the duplicated walkers from the in-progress edits were unified before ship.
- 13 new tests in `server/test/image-discovery.test.js` cover the DCIM layout, multi-camera-roll cards, depth limits, Apple metadata trees (`.Spotlight-V100`, `.fseventsd`, `.Trashes`) being skipped, image-bearing folders being treated as a pickable unit (not recursed into), hidden directories, empty inputs, and clean relative-name formatting.
- Walker's depth semantics clarified: `rootPath` is depth 0, children are depth 1, etc. `maxDepth=N` means image folders can sit up to N levels below root.
- Sonnet two-stage pair review (spec compliance + quality) before ship — flagged the maxDepth off-by-one as brittle, fixed before commit.
- 96 server tests pass, lint clean.

### Known follow-ups

- `/api/list-dir` integration test deferred — the route handler's wiring (the path that actually broke pre-1.5.1) has no end-to-end test. Logic is tested via `findImageFolders` in isolation. Task spawned to refactor the route body into a pure `listDirectory()` helper and cover it.
- In `lib/drives.js` macOS branch, the standard DCIM path takes all subdirs unconditionally; empty subfolders from card reformats can show as zero-image entries in the drive picker. Pre-existing, but inconsistent with the post-1.5.1 fallback that filters by image count. Folded into the same follow-up task.

## [1.5.0] — 2026-05-04

Jagged grid + eager loading. The grid finally shows photos at their natural shape — vertical tall, horizontal wide, square square. No more 3:2 cropping.

### Added

- **Jagged grid layout.** Each card sized to its image's natural aspect ratio via `grid-row-end: span N`. Vertical photos render tall, panoramic photos render short and wide, square photos render square. Column count remains uniform so up/down keyboard nav works the same way.
- **Server returns image dimensions on `/api/images`** and `/api/folder/:folder/images`. Read once via `sharp(thumbPath).metadata()` (cached on disk after first read). Falls back to `{width: 3, height: 2}` on any failure so legacy paths keep working.
- **`ResizeObserver` on the grid container** re-runs the span math when the window resizes or the thumb-size slider changes. Without this, cropping appeared as the column count shifted and old spans went stale.

### Changed

- **`IntersectionObserver` lazy loading removed.** All thumbnails load on shoot open. The server's 8-concurrent semaphore in `lib/thumbnails.js` provides the right backpressure; per-thumbnail JPEG bytes are small (~50KB) so total memory is reasonable. This also fixes the "wave of loads on first stack expand" issue — `display: none` cards still receive their `src` and load in the background.
- **Card aspect-ratio CSS dropped.** Replaced with per-card span math + `grid-auto-rows: 1px` + `row-gap: 0` (row-gap MUST be 0 — `gap: 8px` would otherwise add 8px between every 1px-tall row, blowing card heights out by 200×). Column-gap stays at 8px so adjacent cards still breathe.
- **Loading message** updated to set expectations on cold-cache CR3 shoots: "First load of a raw shoot reads each file's dimensions for the layout. This takes a moment — subsequent loads of the same shoot are instant."

### Under the hood

- The `colWidth` calculation subtracts `paddingLeft + paddingRight` from `clientWidth` before dividing into cols. Without this fix spans ran ~17% too tall (single-column case: clientWidth=328, padding=40 → real colWidth=288 not 328).
- Verified: 6 distinct aspect ratios produce 6 distinct row spans matching their image ratios (3:2 / 2:3 / 1:1 / 3:1 / 4:3 / 1:2). After thumb-size slider change, spans recompute via `ResizeObserver` and ratios stay matched.
- 76 server tests pass. Lint clean.
- Sonnet code-review caught the resize-staleness issue ahead of ship — fixed before tag.

### Known follow-ups

- Cold-cache latency on a fresh 500-photo CR3 shoot can be 30+ seconds (8 concurrent × ~600ms per RAW preview extract). Loading message communicates this. Real progress UI deferred to v1.5.1+ if needed.
- `getGridColumns()` whitespace robustness — works fine in current Chromium but a more defensive `.trim().split(/\s+/).filter(Boolean)` would be safer. Filed as follow-up.
- The dimension prefetch block is duplicated between `/api/images` and `/folder/:folder/images`. Worth extracting to a shared helper next time the route logic changes.

## [1.4.3] — 2026-05-04

Naming-scheme preset + smart sort modal. Set the way you like to name shoots once; Shelf pre-fills the new-shoot input and recognizes existing matching shoots automatically.

### Added

- **Naming-scheme preset** in the File menu → "Set Naming Scheme…". Define a template like `{YYYY} - {MM} - {NAME}`. Tokens supported: `{YYYY}`, `{MM}` (zero-padded), `{NAME}` (cursor anchor). Live preview updates as you type. Save persists to `config.json`. Leave blank to disable.
- **Smart sort modal pre-fill.** When a scheme is set, the new-shoot name input opens with the rendered prefix already filled (e.g. `2026 - 05 - `) and the cursor positioned at the end. Type the shoot name and hit Sort.
- **Smart auto-select for merge mode.** When sorting from a fresh card AND the library has existing shoots whose names start with the rendered prefix:
  - Exactly one match → merge mode auto-selected, that shoot pre-picked. Just hit Sort.
  - Multiple matches → merge mode auto-expanded, you pick from the matching set.
  - Zero matches → "Create as new shoot" mode with prefix pre-filled.
- **Scheme hint** under the new-shoot name input: "Scheme: 2026 - 05 - <Shoot Name> — change in File → Set Naming Scheme…"

### Under the hood

- Pure `renderTemplate(tpl, date)` helper produces `{full, prefix, preview}` triple. Used by both the settings modal's live preview and the sort modal's pre-fill + auto-select logic.
- `/api/config` allow-list extended with `namingScheme`. No new API routes.
- Sonnet QA caught a focus-trap edge case (toggling from auto-merge back to new-shoot mode lost cursor positioning) — fixed before ship.
- 76 server tests pass, lint clean.

### Coming next

- v1.5+ — jagged grid (per-image aspect ratio), full eager-loading, optional `{DD}` token + multiple-preset support if it surfaces

## [1.4.2] — 2026-05-04

Cleaner subfolder casing for new shoots.

### Changed

- **New shoots create UPPERCASE subfolders.** Sorting a card now produces `<shoot>/UNSORTED`, `KEEPS`, `FAVORITES`, `REJECTS` instead of mixed lowercase. Visually distinct in Finder, easier to scan in column view, consistent across the four roles. Existing shoots with lowercase subfolders continue to work — the forgiving subfolder matcher (introduced in v1.3.2) recognizes any casing variant via `normalizeSubfolderRole`.
- **Sort modal explainer** updated to match: "Creates a new shoot folder under … with UNSORTED/KEEPS/FAVORITES/REJECTS subfolders."
- **README** updated to reflect the new convention.

### Under the hood

- `/api/sort` creates uppercase shoot subfolders.
- `/api/sort-in-place` `findOrMakeSub` preferred-case params now uppercase. When the route encounters an existing shoot with lowercase folders, it reuses them (preserves on-disk casing within a shoot via the normalizer match). New folders within an existing shoot get uppercase.
- `/api/move-to-shoot` uses `findExistingSubfolder` to reuse any on-disk variant of the unsorted folder; falls back to creating `UNSORTED` only when the destination is brand new.
- Lint clean, 76 server tests pass.
- Sonnet QA caught 3 polish items (UI explainer + README casing, redundant mkdirSync) — all fixed before ship.

### Coming next

- v1.4.3 — naming-scheme preset (`YYYY - MM - <name>` template) + smart sort modal that auto-selects existing matching shoots

## [1.4.1] — 2026-05-04

Action-bar simplification. The buttons that show up while you're culling are now driven by what's actually possible right now, not by a detected workflow stage — and the duplicative "Promote to Favorites" button is gone.

### Changed

- **Action bar shows buttons based on present state, not workflow stage.** Pre-1.4.1 the bar gated each button on `stage === 'CULL' / 'PICKS' / 'FINAL'` — useful when stages were teaching scaffolding, prescriptive once you knew the flow. Now: "Sort to Folders" appears whenever there are marks, "Convert to DNG" whenever there are convertible raws, "Edit Favorites in Lightroom" whenever a Favorites sibling exists. The welcome screen workflow chip row still teaches the flow as orientation.

### Removed

- **"Promote to Favorites" button + endpoints.** The Promote action was a special-case subset of what Sort already does — both move favorite-marked files to the destination favorites folder, but Sort also routes any other marks at the same time. Promote also kept its own parallel mark-state in `.favorites-state.json` next to the photos, which duplicated the per-source state file in `~/.shelf/states/`. Cutting the redundant path:
  - One button gone from the action bar
  - `/api/promote-favorites` and `/api/folder-mark` endpoints removed
  - `.favorites-state.json` files no longer written (existing ones are harmless and ignored)
  - `handlePromoteFavorites`, `showPromoteBridge`, `showConfirmModal` (only caller) deleted from client
  - `bus.on('action:promote-favorites', ...)` wiring removed

  When you mark favorites mid-cull and want to move them to the Favorites folder, just hit Sort — same end state, fewer concepts to learn.

### Under the hood

- 76 server tests still pass. Lint clean.
- Sonnet QA caught the action-bar refactor edge cases ahead of ship — most surfaced as "no problem" once verified.

### Coming next

- v1.4.2 — uppercase subfolder naming (UNSORTED / KEEPS / FAVORITES / REJECTS / EDITED) for new shoots
- v1.4.3 — naming-scheme preset (`YYYY - MM - <name>` template) + smart sort modal that auto-selects an existing matching shoot

## [1.4.0] — 2026-05-04

UX cleanup. Two small wins from the v1.3.x feedback dump.

### Changed

- **Welcome screen no longer shows duplicate buttons.** The "Scan Card" and "New Shoot" buttons that lived in the center of the welcome screen are gone — they were duplicates of the buttons in the top bar. Welcome copy updated to point users to the top bar + drop-folder affordance.
- **Workflow stage `HEROES` renamed to `PICKS`.** "Heroes" was confusing jargon. "Picks" reads as plain English: you finished the cull, now you're picking your favorites. The CULL → PICKS → FINAL workflow chip row reflects this. Internal stage value (`detectStage` return), CSS classes, action-bar conditions, and unit tests all updated together. No persisted state to migrate — stage is recomputed fresh on every shoot load.

### Under the hood

- 76 server tests pass. Lint clean.
- Sonnet code-review caught two follow-ups: the e2e test in `test/e2e/stages.spec.js` was still asserting `HEROES` (now `PICKS`); `docs/WINDOWS-QA.md` referenced HEROES in its tester instructions (now `PICKS`). Both fixed.
- One pre-existing issue surfaced during QA: `.stage-pill` CSS class is defined but no JS applies it. Filed as a separate task — either render the pill in the header per the original UX intent, or delete the dead CSS + e2e tests.

### Coming next

- v1.4.1+ — top-bar restructure (#7), mark-behavior clarification (#11)
- v1.5.0 — jagged grid, full eager loading

## [1.3.5] — 2026-05-04

The multi-camera workflow. Two photographers, two cards, one shoot — sort each card and merge into the same destination, with mark routing preserved (keeps go to keeps, favorites to favorites, etc.).

### Added

- **"Merge into an existing shoot" sort option.** When sorting from a card that's NOT already inside a shoot, the sort modal now shows a second checkbox below "Create as a new shoot." Checking it reveals a scrollable picker of existing shoots under your library root. Pick one, hit Sort, and the marked files route into that shoot's `keeps/favorites/rejects/` folders alongside whatever was already there.
- **Filename collision safety on merge.** When two cameras both shoot `IMG_1234.CR3`, the second one becomes `IMG_1234-2.CR3` in the destination via `uniqueDest` — no overwrites, no errors.
- **Server: `targetShoot` body parameter on `/api/sort-in-place`.** When set, the route uses the explicit target as the shoot root instead of computing from the source's parent. Targets must be inside libraryRoot (403 otherwise — same containment check used by the rest of the v1.3.x security surface).

### Changed

- **Sort modal layout.** The new merge checkbox appears only when applicable (source is outside a shoot AND library has at least one mergeable shoot). New-shoot and merge are mutually exclusive — toggling one clears the other. When neither is checked AND the source is inside a shoot, the existing "sort in place" path runs as before.

### Under the hood

- The merge mode reuses 95% of the existing `/api/sort-in-place` handler. Only the `shootRoot` resolution branches; `findOrMakeSub`, the file move loop, state cleanup, and response shape are unchanged.
- 76 server tests still pass. (Route-level integration tests for the merge path are deferred — TODO comment in `sorting.test.js` flags it; sonnet QA + manual preview verification covered the surface for v1.3.5.)
- Sonnet code-review: zero critical, zero important blockers. One follow-up flagged for v1.3.6 — the merge path doesn't show progress for large operations like the new-shoot path does. Easy to wire the same SSE plumbing from v1.3.4.

### Coming next

- v1.3.6 — SSE progress for `/api/sort-in-place` (merge gets the same progress modal as new-shoot sort)
- v1.4.0 — welcome cleanup, top-bar restructure, HEROES → PICKS rename
- v1.5.0 — jagged grid, full eager loading

## [1.3.4] — 2026-05-04

Sort progress feedback. The sort operation used to be a 5-30 second silent freeze; now you can see exactly how far along it is, and the operation is interruptible without aborting.

### Added

- **Real-time progress modal during sort.** Click Sort and the modal transitions immediately into a progress state with a smooth amber-gradient bar and an `N of M` counter. No filename scrolling — that pattern (used by Lightroom and Photo Mechanic) is visual noise on sequential CR3 names. A calm count + smooth bar is more dignified at the tens-of-seconds scale.
- **Escape allowed mid-sort.** Pressing Escape dismisses the modal but the sort continues server-side — closing the modal does NOT abort. A toast confirms: "Sort continues in the background — done when grid refreshes." The grid auto-updates when complete.
- **Renamed count surfaced in bridge modal.** When `uniqueDest` auto-suffixes a file (multi-camera shoots commonly produce `IMG_1234.CR3` from both bodies), the bridge now shows: "N filenames renamed (duplicate names from another card)."
- **Server: `?stream=1` opt-in branch on `/api/sort`** that emits SSE events: `data: {processed,total}\n\n` per file, ends with `event: done\ndata: {final}`. Default behavior (no query param) preserves the original synchronous JSON response.

### Changed

- **Modal lifecycle is now flicker-free.** Old flow: sort modal closes → fetch awaits → bridge modal opens. There was a flash of empty overlay between transitions. New flow: same overlay element, content swaps in-place from sort modal → progress modal → bridge modal.
- **Smart bridge-after-Escape.** If the user dismissed the modal mid-sort and the sort completes later, the bridge does NOT pop on top of whatever they're doing now. Instead: silent grid refresh + a calm completion toast.

### Fixed (sonnet code-review catches before ship)

- **Escape keydown listener leak on normal completion.** The progress modal's Escape handler was attached to `document` and only removed on dismiss — not on the bridge transition path. A leftover listener could fire on the next Escape press anywhere in the app. Now: handler is module-scoped and detached on every hide path.
- **Bridge appearing after dismiss.** Originally the bridge would pop even if the user had Escaped out of the progress modal — jarring. Now: dismissed flag is checked, silent toast replaces bridge in that case.

### Implementation notes

- Stream parser is ~30 lines, no library. Splits on `\n\n`, walks lines for `event:` / `data:` prefixes.
- DOM updates are throttled via `requestAnimationFrame` so a 500-file sort animates smoothly even with per-file SSE ticks.
- 76 server tests pass, lint baseline clean.
- Sonnet-paired through both design and implementation. Two QA-flagged Important issues (listener leak, bridge-after-Escape) were fixed before ship.

## [1.3.3] — 2026-05-04

Real-shoot bug fixes from a 250-photo session that crashed Shelf at ~80%. Memory leak fix is the headline; everything else is the cluster of stack-related weirdness Ava ran into while culling.

### Fixed

- **Renderer crash during long lightbox sessions.** Each arrow-key press in the lightbox preloaded a hi-res preview via `new Image()` and never aborted the previous in-flight load. Rapid navigation through ~200 photos piled up that many concurrent in-flight Image objects, each holding a multi-MB CR3 preview, until the renderer ran out of memory and force-closed. Now: a `cancelPendingHiRes()` helper nulls the prior load's `onload`/`onerror` and clears its `src` before starting a new one. Stress-tested through 50 rapid navigations: heap stays flat (20.3 MB → 19.9 MB), final image always matches final state.
- **Lightbox didn't update when K/F/X marked through it.** `keepAndAdvance` and friends moved the GRID's `selectedIndex` but the lightbox's separate `currentIndex` stayed stuck on the prior frame, so marking felt like nothing was happening. `setSelectedIndex` now emits `SELECTION_CHANGED` with the new index; the lightbox listens and syncs `currentIndex` + re-renders. Verified live: marking IMG_1442 (collapsed-stack cover, 5 frames) now correctly advances the lightbox past the stack to IMG_1449.
- **`K` jumped to the bottom of expanded stacks.** `advanceToNextUnmarked` walked raw `images[]` indices without checking `isImageVisible()`, so it could land on a hidden member of a different collapsed stack. Now: skips hidden frames. Same fix for `advancePastStack`.
- **No visual indicator that a stack was collapsed in the lightbox.** The badge showed "(collapsed)" only in its hover-tooltip — invisible without mouseover. Now the badge text itself flips: `◈ N ▾` when collapsed, `◈ N ▴` when expanded. The collapsed badge gets a distinct `.lb-stack-badge-collapsed` class so future styling can diverge.
- **`?` shortcuts panel was bigger than viewport.** With the stack/zoom/sort sections added, the panel grew past short laptop screens with no scroll fallback. Added `max-height: calc(100vh - 48px)` + `overflow-y: auto` so it always fits.
- **Click-then-space opened the lightbox at the wrong card.** `toggleLightbox` used the lightbox's stale `currentIndex` instead of the grid's `selectedIndex`. Now uses the grid selection.

### Changed

- **IntersectionObserver `rootMargin` bumped 200px → 1500px** so thumbnails for cards near the viewport (including newly-revealed members of just-expanded stacks) load preemptively. Reduces the "wave of loads" Ava saw on first stack expand.

### Under the hood

- 76 server tests still pass, lint baseline clean.
- Sonnet-paired through diagnosis (crash root-cause was its top hypothesis given the repro of "spacebar mode, ~80% deep, 250-photo shoot") and triage of the 12-item feedback dump.
- Sort progress indicator (#6) deferred to v1.3.4 — needs server-side SSE/streaming, separate scope.

## [1.3.2] — 2026-05-04

Forgiving subfolder matching everywhere. Shoots in the wild that have non-canonical folder names — `Favorites ` (trailing space), `Keep` (singular), `Favs` (abbreviated) — now register correctly across every code path.

### Fixed

- **Shoots with hand-renamed subfolders no longer show empty in the picker.** Previously `/api/list-dir` did `name.toLowerCase()` and compared exact-string against `['unsorted', 'keeps', 'rejects', 'favorites', 'edited']` — so a shoot with `Favorites ` (trailing space) failed every check and the directory came up empty. Now goes through `normalizeSubfolderRole`, which trims, lowercases, and accepts singular/plural plus common abbreviations (`fav`/`favs` → favorites, `unmarked` → unsorted, etc.).
- **Sort-in-place no longer scatters files across canonical + non-canonical duplicate folders.** `findOrMakeSub` now uses the same forgiving matcher, so files routed to `favorites` land in your existing `Favorites ` folder instead of creating a fresh `favorites/` alongside it.
- **Promote-favorites detects nested layout via the normalizer.** `looksLikeNestedKeeps` and `findExistingSubfolder` are pure exported helpers, so a `Keeps ` (trailing space) source correctly identifies its peer `Favorites ` instead of falling through to legacy flat-layout handling.
- **Stage detection uses the normalizer too.** `detectStageFromPath` and `detectStageFromShoot` both go through `normalizeSubfolderRole` instead of exact-string comparisons, so non-canonical names produce the right stage label.
- **Client-side path constructions resolve via shoot-context.** `actions.js` (`checkFavoritesFolder`), `main.js` (`handleOpenEditor`, "Open Favorites" bridge button), and `shootRootOf` all now read the actual on-disk favorites path from `/api/shoot-context` instead of hardcoding `+ '/Favorites'`.

### Added

- **Pure helpers** in `server/lib/stages.js` (`normalizeSubfolderRole`) and `server/routes/sorting.js` (`looksLikeNestedKeeps`, `findExistingSubfolder`) — exported and unit-tested.
- **Aliases recognized:** singular forms (`keep`, `reject`, `favorite`, `edit`, `unmarked`), abbreviations (`fav`, `favs`, `edits`), and case/whitespace variants of the canonical names. Conservative — multi-word strings ("favorites of last week", "keep me") still return null to avoid false positives.

### Under the hood

- 83 server tests pass (was 67), lint baseline 0 warnings/errors.
- Two rounds of sonnet code review. Round 1 caught data-scatter risk in `/sort-in-place`; round 2 caught the same category bug in `/promote-favorites` plus three client `+ '/Favorites'` path constructions. Both rounds resolved before ship.

## [1.3.1] — 2026-04-29

Stack-aware UI inside the lightbox. The keys already worked; now you can see them work.

### Added

- **Stack badge in the lightbox.** When the current image is part of a burst, a `◈ N` pill appears in the top-right corner showing the stack size. Hover for a tooltip with the stack-key hints (`S to toggle, P to set cover`). The pill amber-pulses whenever you press `S`, `Shift+S`, or `P` in the lightbox so you have visible confirmation that the keypress did something — previously the underlying state changed silently behind the lightbox.
- **Position-in-burst in the info bar.** The filename line now reads `IMG_1442.CR3 (4/57 · burst 1/5)` when the photo is part of a stack — singletons stay clean at `(4/57)`. The burst index is anchored to the stack's group definition (capture order) via `getStackMembers().indexOf(filename) + 1`.
- **Cover-frame dot.** A small amber dot in the top-left corner of the filmstrip thumb that's the current stack's cover. Press `P` on any frame to promote it to cover and watch the dot move. Only the current stack's cover is dotted — other stacks' covers don't display the marker, keeping the filmstrip uncluttered.
- **`STACK_TOGGLED` and `COVER_PROMOTED` events** on the bus. `grid.js` now emits these from the three stack-mutation functions; lightbox listens and refreshes its UI in response. Future surfaces (e.g. a "burst completion" toast) can hook the same events without re-wiring grid internals.

### Changed

- **`.lb-status-slot` is now a flex column.** The status pill (when present) and stack badge stack vertically with a 6px gap, both right-aligned. Either or both render without coordination — the slot positions, children flow.
- **Filmstrip thumbs are now wrapped** in `.filmstrip-thumb-wrap` divs to support the cover-dot overlay. The img still carries `.filmstrip-thumb` and `data-index`, so click delegation and existing CSS rules are unchanged. Pointer-events on the dot are disabled so clicks fall through to the image beneath.

### Under the hood

- 67 server tests pass, lint baseline 0 warnings/errors.
- Sonnet code review: no blockers, no critical issues. The pulse lifecycle, DOM delegation, wrapper structure, and badge pointer-events inheritance all verified correct. Shipped without changes from review.

## [1.3.0] — 2026-04-28

Two features for real culling work: zoom that survives stack navigation, and a settable library root so new shoots land where you actually keep your photos.

### Added

- **Zoom persists across stack siblings.** Open a burst, double-click (or press `Z`) to zoom into the subject's eyes, then arrow through the burst — the zoom stays put so you can compare focus and sharpness frame-by-frame at the same magnification. Zoom resets when you cross a stack boundary or navigate to a non-stack image, since that's where the comparison frame of reference ends.
- **`Z` keybinding for lightbox zoom.** Plain `Z` (no modifier) toggles zoom when the lightbox is open. `Cmd/Ctrl+Z` is still global undo.
- **Settable library root.** `File → Set Library Root…` opens a folder picker and persists your choice. Every new shoot you sort goes into that root.
- **`/api/promote-favorites` and `/api/folder-mark`** — path-based replacements for the legacy `/folder/:folder/*` routes. They work for both nested and flat layouts and require the source to be inside the configured library root (path-traversal containment). The legacy routes still exist for back-compat with anyone in mid-flight.

### Changed

- **Nested per-shoot layout for new sorts.** Sorting now creates `<libraryRoot>/<shoot name>/{unsorted, keeps, favorites, rejects}/` instead of the flat `<sortDir>/{Keeps, Favorites, Rejects, Unsorted} - MM-YYYY - <name>/` siblings. Shoots are now self-contained folders that read naturally in Finder and match the convention every external photo workflow already uses.
- **Default library root is now `~/Pictures/Shelf/`** for fresh installs (was `~/Pictures/sorted/`). Reads naturally to a stranger; lives in the standard macOS Pictures dir.
- **Existing configs migrate automatically.** On first launch of v1.3.0, your old `sortDir` value is moved to `libraryRoot` so nothing breaks. The migration is a one-time write; the new key sticks from then on.
- **Filename collisions get a numeric suffix** (`IMG_1234-2.CR3`, `-3`, …) instead of overwriting silently.
- **Sort modal explainer reads the actual library root** and points to the menu item for changing it. The "dated" wording is gone — folder names no longer carry a `MM-YYYY` prefix.

### Fixed

- **`handlePromoteFavorites` works under nested layout.** The old code extracted just the leaf basename of the source path and passed it to `/api/folder/:folder/*`, which silently 404'd for `<shoot>/keeps/` because the leaf was just `keeps`. The new path-based endpoints handle both layouts and detect nested-vs-flat by checking peer subfolders.
- **Layout detection is conservative.** Standalone folders named "keeps" without peer status subfolders are no longer false-positive routed as nested shoots. Requires a sibling `favorites/`, `rejects/`, or `unsorted/` to trust the nested heuristic.
- **`/api/folder-mark` and `/api/promote-favorites` reject sources outside the library root** with a 403, consistent with the legacy `/folder/:folder/*` containment check.
- **Promote-favorites surfaces non-2xx responses** as toasted errors. Was: `fetch().then(r => r.json())` swallowed 4xx/5xx silently.

### Under the hood

- 10 new unit tests in `server/test/sorting.test.js` covering `uniqueDest` collision handling and layout detection edge cases. 67 total server tests.
- `server/lib/state.js` migration writes through `atomicWrite` directly inside `getConfig()` — single round-trip, cache + disk consistent before any concurrent caller can race it.
- Lint baseline still 0 warnings, 0 errors.

### Known follow-ups (not blocking)

- `setState` debounce in `server/lib/state.js` can lose marks under sub-100ms rapid sequential `/api/mark` calls. Real culling is keystroke-paced (>100ms between marks) so this isn't user-visible, but worth tightening.
- Display label in `showPromoteBridge` for flat-layout sources reads slightly oddly ("photography/Keeps - 04-2026 - Name"); fine for nested. Cosmetic.
- Legacy `/folder/:folder/*` endpoints can be deleted in a future version after a deprecation window.

## [1.2.3] — 2026-04-26

Stack interaction polish + lightbox filmstrip rewrite. Hover the collapsed-stack badge to learn the hotkey. The cover acts like the stack on every action. The filmstrip stays put when you navigate.

### Changed

- **Plain `K` / `F` / `X` / `U` on a collapsed-stack cover now marks the whole stack.** Matches what rotate (`⌥←`/`⌥→`) and tag already do — when only the cover is visible, "what you see is what you affect." `Shift+K/F/X/U` still always marks the whole stack regardless of collapse state. Closes a documented inconsistency in the original mark design (the `markCurrentStack` design note explicitly noted plain mark was the odd one out).

### Added

- **Hover tooltip on collapsed-stack badges** — hover the `◈N` badge on a collapsed cover to see the expand hotkey (`S TO EXPAND`). Glass background, amber hairline, mono uppercase — matches the coach-marks aesthetic. Only appears on collapsed covers; expanded stacks keep the existing native-title fallback.

### Fixed

- **Lightbox filmstrip no longer jumps to the start on every navigation.** Pressing arrow keys in the lightbox used to snap the bottom thumbnail bar to scrollLeft=0, then smooth-scroll back to the new active thumb — looking like the filmstrip was "reloading" on every key press. Root cause: `renderLightbox()` was rebuilding the entire `lightboxEl.innerHTML` on every navigation, replacing the filmstrip DOM and resetting its scroll. Refactored into `buildLightboxShell()` (one-time per shoot) + `updateLightboxFrame()` (lightweight per-navigation: just toggles classes on existing thumbs, swaps the main image src, updates info text). Filmstrip scroll position is now preserved between navigations, no thumbnail re-fetch flicker, and a `frameId` counter guards against stale hi-res preloads firing after rapid navigation.
- **Release artifact filenames now consistent across releases.** v1.2.2 shipped `Shelf.Setup.1.2.2.exe` (periods between words) and `photography-shelf_1.2.2_amd64.deb` (verbose package-name prefix) due to electron-builder's defaults. Added explicit `nsis.artifactName` and `deb.artifactName` overrides so v1.2.3+ ships clean `Shelf-Setup-1.2.3.exe` and `shelf_1.2.3_amd64.deb` like v1.2.1 did.

### CI

- macOS x64 (Intel) build dropped from the release matrix in v1.2.2 — five consecutive releases never produced an Intel artifact and the `macos-13` runner queue was unreliable. Apple Silicon Mac users still get a native build; Intel Mac users can run the arm64 DMG via Rosetta 2.

## [1.2.2] — 2026-04-25

Visual hotfix: welcome-screen workflow chips now render on a single row at every viewport width.

### Fixed

- **Welcome workflow chips wrapping to multiple rows** — even at full screen, the `CULL → HEROES → FINAL` row was breaking onto separate lines. Root cause: container had `max-width: 720px; flex-wrap: wrap` plus chips had `min-width: 160px`, and the long descriptions ("Convert to DNG, hand off to Lightroom") pushed the row past 720px no matter how wide the viewport was. The viewport never got a vote — the inner constraint forced wrap.
- Chips now use `flex: 1 1 0; min-width: 0` so they share whatever horizontal space is available equally and shrink uniformly. Container is `flex-wrap: nowrap` to forbid wrapping. Descriptions tightened to "Mark every photo" / "Pick your best" / "Convert + hand off" to fit comfortably down to ~600px viewports.
- `text-overflow: ellipsis` on the description span now correctly works as a fallback at extreme narrow viewports — needs `display: block` + `width: 100%` on a span for the clip to actually fire (sonnet review catch).

## [1.2.1] — 2026-04-24

Pre-public-launch polish pass. No new features — fewer rough edges, cleaner code, more tests, friendlier first-run.

### Fixed

- **MARK_ROLLBACK was emitted but never handled** — when the mark queue's network flush failed, the UI was already optimistically updated and the failure was silent, leaving the grid out of sync with disk. Now refreshes from server on flush failure with an explicit toast. Also catches non-2xx responses (fetch only throws on network errors).
- **DNG-not-installed UX** is now an actionable modal with platform-detected install command, copy-to-clipboard button, and a link to dnglab releases — not a buried error toast. The most common first-run wall is now friendly.
- **Recent-shoots leak** — older versions sometimes pushed sub-folder paths (`shoot/keeps`, `shoot/Favorites`) into the recent list. `getRecentShoots()` now normalizes + dedupes on load so legacy entries are cleaned up automatically.
- **Latent bug in `sorting.js`** — `VALID_FILENAME` was used in four places but never imported. Code paths hitting those filters would have thrown at runtime. Now imported from the canonical `lib/validate.js`.

### Polished

- **First-run discoverability**:
  - Welcome screen shows a `CULL → HEROES → FINAL` workflow chip row so new users have orientation before they touch anything.
  - Coach marks now include `Shift+K stack` — the v1.2.0 headline feature was previously invisible during onboarding.
  - The `?` help button gets a subtle amber pulse for the first session per machine, fading after first click. Returning users don't see it.
  - README leads the macOS install section with a clear "you'll see a security dialog" callout. The `xattr` workaround is collapsed into a `<details>` block so it doesn't scare normal users.

### Under the hood

- Lint baseline: **0 errors, 0 warnings** (was 7 warnings + 4 errors).
- Removed dead code: 6 unused event constants, `getStage` import, `stageTooltip` ghost function, `showInputModal` complete-but-dead modal, vestigial `lastClickIndex` + `source` in selection.js, `getStacks` import in keyboard.js.
- Extracted to testable libs: `server/lib/orientation.js` (EXIF Orientation transition map) and `server/lib/keywords.js` (read-merge-write logic for the CR3 tag fix). Both come with full unit tests.
- 57 server tests pass (was 37). 20 new tests cover orientation cycle invariants and keyword merge edge cases.
- Prettier formatting applied across 22 files — repo opens cleanly for new contributors.

## [1.2.0] — 2026-04-24

Stacks — full-featured burst grouping. v1.1.0 shipped the detection + badge; v1.2.0 is the full interaction set.

### New

- **Rename burst → stack.** "Stack" is the generalizable concept — time-clustered bursts are one detection strategy, HDR brackets and manual groupings can populate the same structure in v1.3+.
- **Collapse / expand** — `S` toggles the current stack, `Shift+S` toggles all. Stacks default to collapsed on load (scannability win — 2000-photo wedding becomes 400 stacks + singletons).
- **Promote cover frame** — `P` on any frame promotes it to be the stack's cover when collapsed. Session-only; resets per-launch.
- **Jump between stacks** — `G` / `Shift+G` navigates next/previous stack's cover. Toasts "No stacks in this shoot" when there aren't any.
- **Group mark + auto-advance past stack** — `Shift+K/F/X/U` marks every frame in the focused stack and advances to the first unmarked photo AFTER the stack. An N-frame burst cull = 1 keypress.
- **Batch rotate + batch tag** — Option+Arrow rotation and sidebar tagging both compose with the current selection. Range active → applies to range. Collapsed stack cover focused → applies to whole stack. Else → single focused photo. Tag sidebar shows amber "TAG APPLIES TO THIS STACK (5)" helper.
- **Lightbox stack siblings** — when viewing any stack member in the lightbox, filmstrip thumbnails belonging to the same stack get an amber underline. See adjacent burst frames at a glance.
- **Header stats** — "N stacks · M frames" shows next to SHELF when at least one stack exists. Hover for shortcut summary.
- **First-run hint** — one-time toast on first shoot load with stacks: "N stacks detected — press S to expand."

### Fixed (pre-existing CR3 tag bug, surfaced by batch)

- The `/api/metadata/tag` endpoint previously used exiftool's `Keywords+` append syntax, which silently no-ops on CR3 files (exiftool writes the append to XMP/IPTC which doesn't merge back into the CR3 container). Server now does read-merge-write internally — reads current keywords, computes the merged set, writes with plain `Keywords: [...]`. Works uniformly across DNG/JPEG/TIFF/CR3. Legacy API shape (`Keywords`, `Keywords+`, `Keywords-`) still accepted.

### Under the hood

- Unified selection model: single / range / stack as three shapes of "the current selection." Batch operations (mark, rotate, tag) each read the context and act accordingly. Range selection wins over stack when both apply (explicit user intent beats implicit stack membership).
- Arrow keys skip hidden (collapsed-stack non-cover) cards via `nextVisibleIndex` — navigation feels natural with collapsed stacks.
- New `grid.js` exports: `getStacks`, `getStackIdFor`, `getStackSize`, `getStackMembers`, `getStackIndices`, `getStackSpanForIndex`, `isStackCollapsed`, `coverFilenameFor`, `isImageVisible`, `nextVisibleIndex`, `jumpToNextStack`, `toggleStackAtCurrent`, `toggleAllStacks`, `promoteCoverAtCurrent`.
- Shortcuts overlay (`?` key) now includes a dedicated "Stacks" section documenting every new keybinding.
- 37/37 server tests pass (no regressions).

### Deferred to v1.3+

- Manual stacks (user groups arbitrary photos) — needs `.shelf/stacks.json` disk persistence + new UX
- HDR bracket / focus-stack auto-detection via exposure/focus EXIF clustering
- Persistent cover frame across sessions
- Sharpness-based "best pick" indicator (wrong too often on portraits to ship)

## [1.1.0] — 2026-04-23

Burst grouping. One decision per group instead of N.

### New

- **Burst grouping** — photos taken within 5 seconds of each other are detected automatically via EXIF `DateTimeOriginal` + `SubSecTimeOriginal`. Cards in a burst get a `◈N` badge showing the group size. Hover any burst card and all its siblings light up in amber so you can compare the group and pick the best one with one decision.
- **Chain clustering** — if A-B are within 5 seconds and B-C are within 5 seconds, all three cluster together even though A-C may span 8+ seconds. Matches how Canon-style burst mode writes frames.

### How the detection works

Shelf batch-reads EXIF timestamps when you load a shoot (cached per folder until any file changes). A pure `groupImages()` function does the clustering — 12 unit tests cover empty input, singletons, chain clustering, gap breaks, boundary cases, and real-shoot data from a confirmed IMG_1445/1446/1447 burst in one of Ava's sessions.

### Why not ML?

A CLIP-vs-DINOv2-vs-timestamp spike on 14 real photos from 4 shoots found timestamp clustering at 5s gap had **F1 = 1.00** — identical accuracy to DINOv2-small at cosine 0.80, and strictly better than CLIP ViT-B/32 (F1=0.88). Timestamps are free; ML was 111ms/photo and required a 22MB bundled model. Design brainstorm + pressure-test notes are in `docs/design/`. The ML path is still reachable via a clean `groupImages()` seam if retake detection (same setup, long gap) ever surfaces as real friction.

### Under the hood

- `server/lib/grouping.js` — pure clustering function (12 tests)
- `server/lib/exif-cache.js` — batch EXIF read with per-folder mtime cache. Exports `exifToTimestamp()` as a testable pure fn (11 more tests) that correctly handles 1-digit, 2-digit, and 3-digit `SubSecTimeOriginal` values — the naive `parseInt × 10` formula (which would have shipped) would have silently corrupted timestamps on Sony / Nikon cameras that emit different digit counts.
- `/api/images` response extended with a `bursts` field (array of filename arrays, one per group).
- 37 server tests pass.

## [1.0.5] — 2026-04-22

Three-theme system + README visuals.

### New

- **Light + Grey themes** — Shelf now ships three themes instead of dark-only. Toggle in the header cycles `D / G / L`.
  - **Dark** (default) — the original deep-black darkroom, unchanged.
  - **Grey** (new) — neutral 18% mid-tone (≈#787878, the photographer's grey card / Zone V). Exists specifically so bright/white-heavy photos can be judged against a perceptually neutral background rather than pure black or pure white.
  - **Light** (new) — warm off-white with darker ink and desaturated amber. For photos that look right against a light page (portraits, flat lay).
- Theme persists to `~/.shelf/config.json` (or `%APPDATA%\shelf\config.json` on Windows) and restores on launch.
- **Screenshots in README** — hero welcome-screen image plus a 2×2 gallery of grid / lightbox / shoot picker / favorites.

### Under the hood

- Theme system lives in CSS custom properties. `:root` holds dark defaults; `[data-theme='grey']` and `[data-theme='light']` override the surfaces, glass tints, hairlines, and atmospherics. Status hues (keep / favorite / reject) keep the same recognizable colors across all three themes, with only deep-bg tints adjusted for contrast.
- Lightbox stays pure black across all three themes by design (cinematic full-screen photo viewing).
- `.card .badge` now uses `var(--badge-text)` rather than `var(--bg)`, so the on-amber/on-steel badge text stays dark in all themes.
- `openFolderInLightroom()`'s toast fix from v1.0.4 carried forward.

## [1.0.4] — 2026-04-22

Linux support — Shelf now runs on a third platform.

### New

- **Linux builds** — `Shelf-1.0.4.AppImage` (portable, any distro) and `shelf_1.0.4_amd64.deb` (Debian/Ubuntu) ship alongside the existing macOS DMG and Windows NSIS installer.
- **Platform-aware "Edit in Lightroom" toast** — the success toast now reflects what actually opened. On macOS it reads _"Opening Favorites in Lightroom..."_; on Windows/Linux it reads _"Opened Favorites — drag into Lightroom from here."_ (since the OS opens the folder in Explorer / file manager rather than auto-handing it to Lightroom).

### Under the hood

- `openFolderInLightroom()` now returns `'lightroom' | 'filemanager'` so callers can phrase accurate user feedback.
- CI workflow gained a `build-linux` job (`ubuntu-latest` runner, `fakeroot` for .deb packaging). Build matrix is now macOS arm64 + x64, Windows x64, Linux x64.

## [1.0.3] — 2026-04-22

Hotfix for three bugs caught during live culling on a real shoot.

### Fixed

- **"Failed to load metadata" after adding a single tag** — exiftool returns `Keywords` as a string when a tag has one value, an array when multiple. The sidebar's `.map()` crashed on the string. Server now coerces single-value tags to arrays before responding.
- **Adding a second tag wiped the first** — `addTag` was writing `Keywords: [tag]`, which exiftool treats as REPLACE. Switched to the `Keywords+` append-suffix so tags accumulate as expected.
- **"Unable to find application named 'Adobe Lightroom CC'"** — `/Applications/Adobe Lightroom CC/` is the container folder, not the app; the actual app inside is `Adobe Lightroom.app`. `openFolderInLightroom` now targets by bundle ID (`com.adobe.lightroomCC`) with named-app fallbacks, so the handoff works across Lightroom CC and Classic installs.
- **Filename appeared twice on broken thumbnails** — `<img alt="filename">` caused the browser to render the filename inside the broken-image box, on top of the existing label. Switched image alts to `alt=""` (decorative) since filename is conveyed by the label/info region below.

### Under the hood

- Cleaned up unused `VALID_FILENAME` constant in `server/lib/platform.js`
- Added `dist-electron/` to the eslint ignore list (was linting built artifacts)

## [1.0.2] — 2026-04-22

Hotfix for macOS install friction.

### Fixed

- **macOS "Shelf is damaged" error on first launch** — added ad-hoc codesigning in the build (`codesign --force --deep --sign -` via `afterPack` hook). macOS Sequoia was flagging the unsigned downloaded app as damaged, which blocked users from even getting to the right-click-Open bypass. Now the app has a valid ad-hoc signature, so users see the normal "unidentified developer" flow that they can click through.
- README troubleshooting for the rare case where macOS still flags the app: `xattr -cr /Applications/Shelf.app` clears the download-quarantine attribute.

## [1.0.1] — 2026-04-22

First rapid-polish release after real-world use. Everything under the hood works; this is the sweep that makes it feel right.

### New

- **Windows (x64)** installer added to releases — Shelf now ships as a Mac DMG and a Windows NSIS installer from one codebase
- **Shoot folder navigator** — chip row above the grid showing all of a shoot's sub-folders with counts (Unsorted · Keeps · Favorites · Rejects · Edited); click to jump between them without leaving the app
- **Empty Rejects** button — moves reject images to system Trash (recoverable), not hard delete
- **Move to Shoot** — shift+click a range, move photos to another shoot (existing or new) as unsorted
- **Exit Shoot** button in the header — close a shoot without navigating back through sort flows

### Changed

- **Sort to Folders unified into one dialog** with a "Create as a new dated shoot instead" checkbox. Default behavior: inside an existing shoot → sort in place (marks route into the shoot's own folders); loose folder / fresh card → create a new dated bundle
- **Folder picker** now surfaces one row per shoot (with a summary like "12 unsorted · 40 keeps · 8 favorites") rather than exploding every shoot into sub-folder chips
- **Stage detection** now reflects the shoot's overall state, not the specific sub-folder you're viewing — stage stays stable as you toggle between Keeps / Favorites / Rejects via the nav
- **Filter row** labeled "Filter" + color-tinted inactive pills to distinguish from shoot-nav chips
- **Removed redundant header stats row** (per-session per-sub-folder counts conflicted with the filesystem-wide chip counts below)
- `K` is now the "keep" key (was `P`) — more mnemonic

### Fixed

- Rotation on DNG / CR3 files now actually updates the visible thumbnail (was writing EXIF but sharp was reading from the pre-rotated embedded preview)
- Exit Shoot no longer leaks stale grid state (space bar used to open lightbox against the previous shoot)
- Empty folders show a "nothing here yet" state inside the grid, not the welcome screen
- Escape reliably closes modals (handler no longer leaks on overlay-click dismissal)
- Option+click peek preview + Option+Arrow rotate (Cmd+combos were being eaten by the browser / treated as right-click on macOS)
- Inline-shoot stage detection (`keeps/` sub-folder inside `2026-03 - Name/` now detected correctly)
- Cross-platform path handling (forward-slash and backslash both work server-side and in client path operations)

### Under the hood

- Cleanup pass: removed dead CSS selectors from the old picker, tightened stale comments, audited for unused code
- Accessibility: filter group gets `role="group"` + `aria-label`; focus-visible rings throughout
- 13 server tests + 9 Playwright E2E tests, all passing

## [1.0.0] — 2026-04-21

First public release 🌟

### Workflow

- Three-stage model: `CULL` / `HEROES` / `FINAL`, auto-detected from folder path
- Dedicated marking keys: `K` keep, `F` favorite, `X` reject, `U` unmark (auto-advance)
- Range selection via Shift+click + bulk mark via any key
- Drag-and-drop folder ingest, recent-shoots menu on welcome
- Post-sort bridge card with "Pick Heroes" → one-click to heroes stage
- Post-promote bridge card with "Open Favorites"
- Sort in Place — routes leftovers into an existing shoot's sibling folders
- Move to Shoot — send a range to another shoot (new or existing) as `unsorted/`
- Shoot folder navigator chip row with per-folder image counts
- Empty Rejects — moves reject photos to system Trash (recoverable)

### Photography pipeline

- CR3 / CR2 / ARW / NEF / RAF → DNG conversion via `dnglab`
- Optionally move originals to `originals/` subfolder after conversion
- One-click "Edit Favorites in Lightroom" opens Lightroom CC
- EXIF inspector sidebar (camera, lens, exposure, tags)
- EXIF-orientation rotation with Option+Arrow

### Design & feel

- "Darkroom + pixel workshop" aesthetic: deep black + amber safelight
- Archivo Narrow display + JetBrains Mono body
- Pixel elf mascot reacts to events (sparkle on favorite, confused on reject, scribbling during conversion, waving on promote)
- Cards pulse on mark, stagger on folder load
- Cinematic lightbox with crossfade and filmstrip
- First-run coach marks, persistent `?` help button
- Window-state persistence, multi-display clamping

### Packaging

- Electron 33 + electron-builder
- macOS Apple Silicon DMG build
- Native menu (File / Edit / View / Window / Help)
- Native notifications on long operations (when app unfocused)
- Dock progress bar during DNG conversion

### Quality

- 9 Playwright E2E tests (launch, marking, stages, rotation, lightroom handoff)
- Node built-in tests for server stage detection
- Path scoping on file-listing endpoint
- Image-extension validation on trash IPC
- Optimistic marking with debounced batch sync

### Known limitations

- App isn't code-signed — first launch requires right-click → Open
- `Convert to DNG` requires `brew install dnglab` separately
- Windows and Intel Mac builds not yet published (build from source works)
- No auto-updater yet — rebuild or download new releases manually
