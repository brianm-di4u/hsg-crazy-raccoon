# Crazy Raccoon: Gator Farm Dash: release report (v1.0.0, 2026-11-01)

An original lane-crossing arcade game at the Arkansas Alligator Farm and Petting Zoo in Hot Springs.
- **Content:** 15 campaign levels in 5 zones, plus the endless Moonlight Run with a top-10 table.
- **Mechanics:** six gator behaviours, lure tosses, washing snacks in the springs, tail-ring lives, a streak multiplier, three stars per level, a hidden ball in every level and a Farm Notebook of sourced facts.
- **Platforms:** desktop and touch phones, with keyboard, touch and gamepad input.

## Fix: panel button row overflowed narrow screens (2026-12-11, branch `fix/map-panel-overflow`)

**Problem.** On every platform, at widths up to 520 px (phones held upright), the sticky button row at the foot of a panel
kept the wide panel's side margins (-22 px) while the narrow panel's padding is 14 px. The row reached 8 px past each side of
the panel, so the panel scrolled 8 px sideways under a finger, and 4 px past its bottom (its `bottom` and bottom margin were
-18 px against a 14 px padding). It showed on the farm map (the case the Android fix noted) and on every panel with such a
row: How to Play, Settings, Farm Notebook, Credits, Moonlight Run scores, Records, Trophies, and the level won and lost
panels. The pause panel and the title have no such row.

**Change** (`src/styles/main.css`, one rule in the existing `@media (max-width: 520px)` block): the row's side and bottom
margins and its sticky `bottom` match the narrow padding (`bottom: -14px; margin: 14px -14px -14px`), and its side padding
goes from 12 px to 4 px so the space for its buttons stays exactly as wide and they wrap as before.

**Measured** (Chromium, 13 scenes each, Android class off and on):

| Size | Before | After |
|---|---|---|
| 360x780, 390x844, 412x915 | every panel with a button row scrolls 8 px sideways; Credits, Scores, Fail (and Win at 412) scroll 4 px down | 0 px sideways, 0 px extra down; the buttons keep their x and width, and sit 4 px higher (2 px on panels centred on screen) |
| 915x412, 863x256, 844x300, 1280x800, 1440x900 | | every button, panel and heading box identical to `origin/main` (130 of 130 screens) |

**Short landscape, checked, not changed** (863x256 and 844x300; nothing reaches past a side there): the title at 863x256 is
51 px taller than the frame, so Credits sits 9 px below the fold behind the "scroll for more" cue (S2-10); the pause panel at
863x256 shows Resume and Restart and scrolls to Help, Settings and Quit (Settings and Quit at 844x300), with the panel's
"scroll for more" cue; the map, Settings and Trophies scroll their lists under the sticky Back row as at every size. All
are reachable by scrolling; fitting them would need a compact short-landscape layout, outside this change.

**Tests.** `tests/android-edge.test.mjs`: android-01's map check is absolute again (nothing overflows sideways, with no
allowance for the same screen without the insets); new android-06 opens all eleven panels at 360x780, 390x844, 412x915,
863x256 and 844x300 with Android off and on and checks no sideways overflow, every panel inside the viewport and the button
row inside its panel.

## Fix: Android Back gesture could leave the game (2026-12-10, branch `fix/android-edge-back`)

**Cause.** Android with gesture navigation reads a touch that starts in the outer ~24 dp of either side edge and moves inward
as Back (a CSS px is a dp in Android Chrome). Back leaves the page, and when the game was the tab's first page it closes the
tab, which a player reads as the browser exiting. A scan in Chromium emulating Android found two kinds of exposure here:
- **Buttons in the strip.** In play the pause button sat 10 px from the right edge at 412x915, 915x412 and 863x256 (the
  site player's landscape frame), so a tap on it that drifted was taken as Back. The Lure button sat 12 px from its edge. On
  the sideways title at 863x256 the right-hand menu column (Play, Daily Run, Farm Notebook, Settings, Credits) was 12 px from
  the right edge.
- **The swipe surface.** Hops are swipes (or taps) that may start anywhere on the full-screen farm (`initTouch` in
  `src/js/ui/input.js`). A hop to the right that starts near the left edge is exactly the Back gesture, and that surface
  cannot be moved out of its way.

iOS has no side-edge Back gesture, so this is Android only.

**Fixes.**
- **Edge insets, Android only** (`src/styles/main.css`). At startup `html.android` is set from the user agent. Under it
  (`--edge-guard: 32px`) the HUD rows, the Lure button (either side) and the menu and panel layer (`.screens`) keep 32 px
  clear at both side edges, with the `env(safe-area-inset-*)` terms kept. iOS and desktop pixels are unchanged.

  | Control | Before | After (Android) |
  |---|---|---|
  | Pause button, in play, all three sizes | 10 px from the right | 32 px |
  | Tail-ring pill (left of the HUD row) | 10 px | 32 px |
  | Lure button (right, or left with the left-hand setting) | 12 px | 32 px |
  | Title menu column at 863x256, and every panel (map, pause, results) | 12 px | 32 px |

- **Back guard, Android only, while a run is live** (`src/js/main.js`). A run counts as live in play, with the run's phase
  still `play` and no level card up; the title, the map, the level card and the results panels are never guarded. The first
  press (`pointerup`, `click` or `keydown`, trusted events only) in a live run pushes one history entry. A Back then lands on it:
  - an open panel (pause, or Settings or How to Play opened from it) closes the way Esc closes it (the pause panel resumes);
  - otherwise the run pauses on its normal pause panel and a notice says "Go back again to leave the game." The touch in
    progress is dropped, so a hop the swipe queued does not happen.
  The entry is never put back on its own, so the next Back leaves as usual, and the next press arms it again. When a run ends
  (level won or lost, Moonlight Run over) or the game returns to the title or the map, the game steps off an armed entry, so
  no dead entry is left. Inside the site player the entry belongs to the game frame's joint session history.
- **Canvas context loss.** The farm is drawn on one 2D canvas, but the renderer keeps pre-scaled copies of the painted art in
  offscreen canvases (`Renderer.scaled`), which come back blank when Chrome's GPU process restarts. The canvas now listens for
  `contextlost` (pause the run, stop drawing) and `contextrestored` (and checks `isContextLost()` when the tab becomes visible
  again): it drops the scaled copies, sizes the canvas again and redraws.
- **Clipped controls.** None found at the three sizes; nothing changed for it.
- **Not changed here.** On every platform the farm map's sticky Back row reached 8 px past a panel narrower than 520 px. It
  predated this fix and was fixed on 2026-12-11 (section above); android-01 now checks that nothing overflows sideways.

**Tests.** New `tests/android-edge.test.mjs` (android-01..05): button insets at 412x915, 915x412 and 863x256 with
`html.android` on the title, the map, in play (Lure on either side) and on the pause panel, with no sideways overflow and the
HUD row not overlapping; off Android the pause button keeps its 10 px and no control is clipped; the Back guard (Back closes
the pause panel without a notice, a stray Back is caught once with the run paused and untouched and the notice shown, and the
next Back leaves the page); the guard stays down on the title and the level card, arms from Go, and steps off when the run
goes to the title, a level is won or a Moonlight Run ends; the run pauses on a context loss and recovers once on restore. New
hooks: `backGuard()`, `canvasLoss()` (MECHANICS §13).

## Acceptance criteria
All 37 PRD criteria are covered by the test matrix in `DEV-PLAN.md`.

| Area | ACs | Status | Evidence |
|---|---|---|---|
| Boot and shell | AC1–AC4 | Pass | m1 (http and `file://`), layout checks in every shot test, m4 touch-target sizes |
| Core loop | AC5–AC11 | Pass | `tests-node/kinds` and `items`, m2 (hop, splash, ride, chomp, swept, respawn, solver replay, camera) |
| Content | AC12–AC23 | Pass | `check-levels` (15 levels solved, par set), 500 endless seeds × 12 chunks crossable, m3, `check-facts` |
| Presentation | AC24–AC30 | Pass | m4 (art manifest, `?art=0` fallback, squash frame, audio, reduced motion, text 150%, HUD contrast, pause on blur) |
| Input | AC31–AC32 | Pass | m4 touch swipes, tap, Lure and pause; injected gamepad |
| Robustness | AC33–AC35 | Pass | storage-throws boot, reload, Node and browser hashes agree, rules and state fuzzers, interaction sweep |
| Performance | AC36 | Pass (GPU) | See below. The budget is the real-GPU number. Software-raster numbers are logged, not enforced. |
| Balance | AC37 | Pass | `tools/balance.mjs` (see below) |

## Test results (final build)
- **Node** (`npm run sim`): **42/42** pass. Kinds, items, levels, the solver, endless, determinism and fuzz.
- **Browser** (`node shared/test-harness/run.mjs . --milestone final`, desktop 1280×800 and mobile 390×844): **62/63**.
  - The one failure was the mobile boot taking 2,118 ms against a 2,000 ms budget. Another session's test suites were loading the machine at the time.
  - The same test passed 3 of 3 on rerun.
  - No console errors, and no external requests.
- **`--file-url`:** the offline `file://` boot passes 7/7.
- **Visual review captures:** 15 scenes (plus r11b) at both viewports, every one inspected.
  - Contact sheets are in `screenshots/review-5/` and `screenshots/release/`.
  - Screenshots are git-ignored and regenerated by `--file review`.

## Performance
| Measure | Desktop | Mobile | Budget |
|---|---|---|---|
| Frame cost on GPU, noon level | 2.2 ms | 2.0 ms | 8 / 12 ms |
| Frame cost on GPU, every zone (day, barn, night, boss, endless) | 2.1–3.0 ms | 1.7–2.5 ms | 8 / 12 ms |
| Mobile at 4× CPU throttle (GPU) | n/a | 2.6 ms, 53 fps | — |
| Software raster (headless default) | 21 ms | 23 ms | logged |
| `index.html` / assets | 229 KB / 1.9 MB (55 WebP) | | ≤ 2 MB / ≤ 6 MB |
| Interactive (hooks ready) | 0.5 s typical | | ≤ 2 s |
| Heap | 9.5 MB | | ≤ 60 MB |

Software-raster cost swings 50% or more with machine load. During the final runs, Furious Squirrels (13–17 ms on record) measured 23 ms on this machine. The game now follows that project's practice: the budget is enforced with `--gpu`, and software numbers are logged.

Defects 13, 16 and 21 in `DEV-PLAN.md` record three passes that cut software raster work:
- a pre-scaled sprite cache
- removing a full-screen `soft-light` pass
- baking lane overlays into cached strips and batching about 140 strokes per frame down to about 50

## Balance
Measured with `node tools/balance.mjs --src --runs 30`. A casual bot with human-like reaction delay plays the real sim code.

| Zone | Clear rate |
|---|---|
| 1 | 100% |
| 2 | 100% |
| 3 | 87–93% |
| 4 | 77–100% (l10 is the barn tutorial) |
| 5 | 73–80% |

- **Deaths per run:** about 0.4 in zone 1, rising to 1.3–2.5 in zones 3–5.
- **Moonlight Run:** median 5 chunks.
- **Assist:** slows the gators, lengthens warnings and adds two rings.

## Visual review (5 loops, blind Claude and Codex critics, a judge)
| Loop | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Judged total (of 80) | 45.0 | 47.5 | 50.0 | 52.5 | **53.5** |

**Final scores:**
- **Met the gate (5 of 8):** characters 7.5, UI 7.0, juice 6.5, mobile 7.0, authenticity 6.5.
- **Still short:** environment 6.0/7, depth 6.5/7, readability 6.5/7.

The review stopped at the protocol maximum of five loops. `reviews/HISTORY.md` has every loop, its backlog, and the claims the judge did not credit.

The art came in six Codex batches over Blender block-outs, every prompt logged in `art-src/PROMPTS-*.md`:
- the style pilot
- gators, Bandit and items
- lane strips, props and backdrops
- Bandit menu poses and farm props
- a three-quarter in-play Bandit
- a bruiser gator variant, signposts, an egg incubator and a boardwalk railing

## Known gaps (post-release polish)
From the final judge, in rank order:
1. **Readability (S):** warning badges can still stack in crowded endless rows. A badge solver should space them and pin each to its mouth.
2. **Depth (S):** finish the barn interior: stall dividers, and lamp pools on the hay rows.
3. **Juice (S):** anchor the landing ring at Bandit's feet, and fade the takeoff puffs sooner.
4. **Environment (M):** turn the lane stripes into farm-pen banks (mossy stone, reeds, roots), and restore more noon set dressing.
5. **Depth (M):** stronger 2.5D on day and noon rows and curbs.
6. **Mobile (M):** frame Old Ruthless in portrait. The camera leans toward his head, but most of his body stays off screen.

Also:
- The review shot script still puts Bandit on the start row in the mobile boss and endless shots. This is a capture-script quirk, not a game bug.
- Whippers share the paddler's silhouette apart from their tail bands.

## Harness requests (shared/test-harness)
- **`//index.html` bug:** `run.mjs` built the game URL as `//index.html` when the game sits at the served root. Assets then resolved as a protocol-relative host and 404'd. Patched in this game's copy (line 397); the shared copy needs the same fix.
- **`--gpu` default:** a `--gpu` default (or a per-test opt-in) for 2D-canvas performance tests. Software-raster frame cost is too noisy to enforce on a shared machine.
- **Profiling note:** document that `getImageData`-based profiling needs the page served over http (`file://` taints the canvas).

## Research
The new shared file is `research/alligator-farm.md`. It covers:
- history and ownership
- feeding shows and layout
- Jaws, the Merman legend and the 1906 tombstone
- prices and hours, marked unverified

It also extends five existing files: `fish-and-wildlife.md` (raccoon and alligator natural history, Arkansas's alligator restoration), `other-attractions.md`, `SOURCES.md`, `game-hooks.md` and `visual-style-guide.md`. Every fact card in the game passes `tools/check-facts.mjs` and shows its source.

## Update: repainted backgrounds (v1.2.0, 2026-11-02)

The title key art and the day and night backdrop panoramas were repainted. The old key art, which the batch prompts
name as their style reference, is kept as `art-src/pilot-keyart-old.png`. The new source PNGs replace the
`art-src/art.json` sources (git-ignored; the workspace keeps copies of the old and new paintings in
`reference/backgrounds/`) and were packed with the usual tools.

`npm test`: 62/62 passed.

## Update: how far the Moonlight Run is proven crossable (wave 4, S3-09)

`node tools/check-levels.mjs --endless N --chunks C` builds N seeded Moonlight Runs of C chunks (six rows each) and asks the
solver to cross every one, ignoring the lantern. The default is still 12 chunks (row 74); the release proof above is 500 seeds
at that depth. Players reach well past it, so a deeper run was made on this branch:

| Seeds | Chunks | Rows | Result | Time |
|---|---|---|---|---|
| 1 to 10 | 30 | about 180 | 10 of 10 crossable | 1,666 s on a busy machine (about 170 s a seed) |
| 1 to 12 (council probe, `evidence/seat-3-endless-deep.txt`) | 24 | about 146 | 12 of 12 crossable | not recorded |

The proposed 200 seeds at 30 chunks would take about nine hours at that rate, so it was not run. Chunk 29 holds Old Ruthless,
so the 30-chunk runs include three boss chunks (9, 19 and 29). To go deeper, run the command above in a quiet moment.
