# Claude Arcade

A collection of small, original browser games. Each one looks like a program running in a terminal
window. Every game is a single self-contained HTML file, hosted on GitHub Pages.

- Repo: https://github.com/Loki01000101/ClaudeArcade (branch `main`)
- Live: https://loki01000101.github.io/ClaudeArcade/ (hub), `/claude-swing/` (Claude Swing), `/claude-chess/` (Claude Chess), `/claude-hop/` (Claude Hop),
  `/claude-snake/` (Claude Snake), `/claude-lanes/` (Claude Lanes)

## Repo layout

```
claude-arcade/
  index.html            arcade hub: pixel-art cabinet whose screen is the terminal menu + game select
  CLAUDE.md             this file: shared conventions
  tests/hub-walkthrough.mjs   headless Chrome walkthrough of the hub, the way back from each game, chess perft
  screenshots/          written by the walkthrough (git-ignored)
  claude-<name>/
    index.html          the game, fully self-contained
    CLAUDE.md           game-specific notes: mechanics, tuning, known issues
```

- One folder per game, named `claude-<name>` in kebab-case, with `index.html` as its entry point.
- **Every new game must be added to the hub, with a preview.** A game isn't finished until it has an
  entry in the hub's `GAMES` array, with a `preview` function that draws a looping attract scene in the
  game's own look (see "Adding a game" under "Hub intro"). Its `href` points to
  `claude-<name>/index.html` (not the bare folder), so the link also works when the file is opened
  locally. Run `node tests/hub-walkthrough.mjs` afterwards.
- Read the game's own `CLAUDE.md` before changing it.

## Hub intro

The hub (`index.html`) opens on a dark room with an 80s arcade cabinet, unplugged. Its CRT screen *is*
the terminal menu, which is the same terminal-window shell as the games.

### Scene
- **SVG:** one inline SVG (`viewBox="360 40 740 770"`, `meet`). The room's wall and floor extend far
  past the `viewBox`, so any aspect ratio still shows a room.
- **Pixel-art cabinet:** an original take on a modern upright (shape only, no real game's art), drawn by
  `buildCabinet()` on the 4-unit grid with `shape-rendering="crispEdges"`.
  - **Projection:** oblique 3D, `P(x, y, z) = (x + 0.9z, y - 0.2z)` with z going back, so the right side and
    the top show. `pixels()` fills polygons cell by cell (a 4×4 cell is in if its centre is), so curves and
    slopes come out as pixel stairs, then merges each row into runs of `<rect>`s.
  - **Side panels:** `PROFILE` is the side outline as `[z, y]`. Its front edge (`FRONT`, rounded with
    `chaikin()`) runs: marquee, a deep curve back into the screen recess, the screen, the jutting control
    panel and its lip, the notch under it, the base. The black front edges (t-molding), the left panel's
    inner face and the right panel's outer face are all made from it. Change the shape there.
  - **Front faces:** plain rectangles shifted by their depth (`face(z, yTop, yBottom)`): the marquee box,
    the recessed screen plane with the bezel, the lower front with the coin door, and the control panel
    front with cream start buttons. The control panel top is a sloped polygon with two red joysticks and
    blue/amber/orange buttons.
  - **Art:** `bandArt(y)` gives night-sky bands and racing stripes shared by the side and the lower front.
    `sideArt(z, y)` adds a Claude Swing scene on the side: a cyan `[o]` node, a dotted rope and a big
    orange star.
  - **Powered-on lights:** `#cabLit` (`.coin-lit`) holds the lit buttons, the magenta control panel trim
    and the coin lights. The blue underglow is a blurred polygon on the floor. `.marq-lit` lights the
    marquee.
  - **Screen:** the CRT `#glass` sits on the screen plane. `layoutGlass()` gives every `.gl` rect the
    browser window's aspect ratio, fitted inside `GBOX` (216×192, centred at (672, 268)), so the zoomed
    terminal fills the window with no bars. `computeT()` calls it, so resizing keeps it in step.
- **Plug and cord:** the plug is the button (`#plug`, `role="button"`, with a 46-unit hit circle).
  `setPlug(x, y, angle)` moves it and redraws the cord as a bezier snapped to the 4-unit grid, giving
  pixel stairs.

### States
The flow is `off → plugging → powering → zoomin → zoomed`. From `zoomed`, exit goes
`zoomout → on`, and pulling the plug goes `unplugging → off`.

- `body[data-state]` mirrors the state for CSS: hints, skip button, cursor.
- All timers go through `later()`, so `clearTimers()` can cancel the sequence.
- **Plug-in:** about 380 ms, with sparks. Then power-on: the marquee flickers, the coin lights come on and
  the CRT beam expands, then the terminal fades in on the glass. The zoom starts at about 1.9 s and lasts
  1.4 s.
- **`on` (zoomed out but powered):** the screen (`#screenBtn`) zooms back in. Pulling the plug powers
  down: the CRT collapses to a line, then a dot (`.powerdown`, `crtoff`).

### The terminal on the screen (`#tv`)
- **Mechanism:**
  - `#tv` is a viewport-sized layer inside `.stage`.
  - `computeT()` gives the zoom transform `T` that makes `#glass` cover the viewport.
  - `placeTv(T)` gives `#tv` the inverse, `T⁻¹`, so while unzoomed it sits inside the glass. As `.stage`
    animates from identity to `T`, the terminal grows to full-screen without ever being swapped.
- **Zoomed in:** `finishZoomIn()` clears both transforms together. The result looks identical but
  renders crisp.
- **Measuring:** `computeT()` must measure with the stage untransformed. When moving the stage, compute
  `T` first and pass it to `placeTv(T)`.
- **Red light:** the hub's red title-bar dot (`#close`) is exit, like the `exit` row.
- **Inert while unzoomed:** `#tv` is `inert` unless the state is `zoomed`.
- **Seamless edges:** `#screenGrad` (the lit glass) matches `--lit` (the zoomed background). Keep the
  two in sync.

### Menu views (one terminal, `section.view[data-view]`)
- **main:** `start` / `settings` / `exit` rows in the games' `> ` caret style.
  - ↑↓/W/S move the selection; Enter or Space activates.
  - Esc on main exits.
  - Power-on resets the selection to `start`.
- **settings:** a placeholder `~/.arcaderc`. Replace it when real settings exist.
- **games:** a 2×2 grid of boxes between `#prev`/`#next`.
  - The arrows are lit (`aria-disabled="false"`) only when another page exists. ←/→ at the grid's edge
    also turns the page.
  - **Game boxes:** a live canvas preview (the game's `preview(ctx, w, h, t)` function), an orange
    `blockSVG(title)` title, then the id and blurb.
  - **Empty slots:** padding up to a multiple of 4, filled with under-construction scenes from `SCENES`
    (three pixel-art designs, in rotation). Picking one shakes the box and prints
    `Permission denied (under construction)`.
- **Keys:** handled by `viewKey()`. Enter on a focused button is clicked there (not left to the
  browser).

### Adding a game
Append an entry to `GAMES`, in this shape:
`{id: 'claude-<name>', title: 'NAME', href: 'claude-<name>/index.html', blurb: '…', preview: drawName}`.

- `title` uses the block font (A–Z in `GLYPHS`).
- `preview` draws one attract-loop frame. See `drawSwing`, which keeps to the game's own look in a few
  lines, and `drawChess` (a scripted scholar's mate on a mini board, using its own tiny 8×8 piece
  bitmaps because games share no code).
- **Keep the top centre clear.** The box draws its block title over roughly the top third of the
  canvas, so put the scene below it or to its sides. The preview must also look sane at the portrait
  box size, which is very small.
- The prompt line's "N games installed" count, the paging and the construction padding all update
  automatically.

### Other behaviour
- **Skipping:** Esc or `[esc] skip` in the room jumps straight to the zoomed menu. Enter or Space with
  nothing focused plugs the cabinet in (or skips once it's running). `index.html#menu` starts zoomed in
  on the main menu, and `index.html#games` on the game select.
- **Way back from a game:** every game links to `../index.html#games` from an `exit` row on its menu,
  Esc on its menu, and its red title-bar dot (an `<a class="close">`).
- **Reduced motion:** no flicker, sparks, zoom or preview animation. Without JavaScript, a `<noscript>`
  style shows the terminal with a direct link to the game.
- **Sound:** the same WebAudio `tone()`/`sfx` pattern as the games. Mute is stored as `claude-arcade-mute`;
  toggle it with M or `[M]`.
- **Block letters:** never use `█` text, which renders unevenly; use `blockRects()`/`blockSVG()`.

## Tech rules

- **One file per game.** Inline CSS and JS. No build step, frameworks or npm packages. The only
  external request is the JetBrains Mono font from Google Fonts.
- Vanilla JS wrapped in a block `{ … }` so nothing leaks to `window`. Prefer adding `'use strict';`.
- **Rendering:** Canvas 2D at a fixed world height (`WH = 540`). Use `scale = min(h / WH, w / MIN_VIEW_W)`
  with vertical letterboxing (`offY`), so narrow or portrait screens still show enough of the world.
  Cap DPR at 2 and resize with a `ResizeObserver`. Skip resizing at zero size.
- **Loop:** `requestAnimationFrame`, with `dt` capped at 0.05 s and physics on a fixed 1/120 s
  accumulator step. Drawing code must not change game state (keep it frame-rate independent).
- **State machine:** use plain strings. Swing's are `menu → ready → play ⇄ paused → dead → (restart | menu)`,
  plus `scores`.
- **Input:** use Pointer Events (not separate mouse and touch handlers) plus the keyboard. Track held inputs
  in a `Set` keyed by `e.code` or `'p' + pointerId`, and treat the action as released only when the set is
  empty. The play area has `touch-action: none`. Call `preventDefault` on Space and the arrow keys. Ignore
  `e.repeat` for actions.
- **Audio:** WebAudio oscillator beeps (square, triangle or sawtooth), all through one `sfx` table. Create the
  `AudioContext` lazily on a user gesture. Mute is stored in localStorage.
- **Storage:** localStorage keys are prefixed with the game's name (e.g. `claude-swing-best`). Store JSON
  through try/catch `load`/`save` helpers, and validate the shape of loaded data before using it.

## Terminal style (the house look)

Every game is a terminal emulator window, and so is the hub's menu, which is shown on the cabinet's CRT
(the room around the cabinet is the one exception). Copy the shell from `claude-swing/index.html` (CSS
at the top) or from the hub's `#tv`.

- **Page:** background `light-dark(#cfd4da, #050607)`. The window is centred with padding `clamp(8px,3vw,32px)`.
- **Window `.term`:** `width: min(1100px, 100%)`, background `#0d0f12`, `border-radius: 10px`, shadow
  `0 30px 80px -20px #000a, 0 0 0 1px #ffffff14`.
- **Title bar `.bar`:** background `#1c1f24` with a `#000` bottom border. Three 12px "traffic light" dots
  (`#ff5f57`, `#febc2e`, `#28c840`); the red one is a close link back to the hub's game select. Then a centred title `claude@<game>: ~/games — zsh`
  (13px, `#8b949e`).
- **Screen:** the game canvas (or content), with a CRT overlay on `::after`:
  `repeating-linear-gradient(#0000 0 2px, #0000002e 2px 3px)` scanlines plus a radial vignette to `#0007`.
- **Prompt line `.prompt`:** the HUD sits below the screen, written as a shell prompt:
  `claude@<game>:~$`, with the user in green `#87d75f`, the path in blue `#5fafff`, live values in bold
  orange `#d97757`, and a blinking block cursor `.cur` (no blinking under reduced motion).

## Palette

Colour carries meaning, so keep it consistent across games (the `C` object in the code):

| Name | Hex | Use |
|---|---|---|
| bg | `#0d0f12` | screen background |
| grid | `#ffffff0b` | faint parallax dot grid |
| ink | `#c9d1d9` | normal text |
| dim | `#5c6370` | decorative only (about 3:1 contrast). Use `#8b949e` for readable secondary text |
| orange | `#d97757` | Claude orange: the player, selection, key values |
| cyan | `#5fd7d7` | interactive or grabbable things |
| green | `#87d75f` | safe, bouncy, helpful; prompt user |
| red | `#ff5f5f` | danger, death |
| yellow | `#e5c07b` | score, combos, warnings |
| magenta | `#c678dd` | power-ups |
| wall | `#4b525c` | solid obstacles |

## Type

- **Font:** JetBrains Mono 400 and 700, falling back to `ui-monospace, Consolas, monospace`. Everything is
  monospace.
- **Canvas sizes (world px):**
  - 11–14 for UI and HUD text
  - 18 for menu rows
  - 22 for headings
  - 64 for the countdown
- **Titles:** use the 5×5 bitmap block-letter logo (`GLYPHS` in Swing; the hub uses the same letters as `█`
  text) in orange, with a `#7a3b26` offset shadow.

## Visual language

- **Glyphs:** the world is drawn with ASCII and Unicode glyphs via `fillText`, not sprites:
  - player `✻` (the Claude star)
  - nodes `[o]`, and `>o<` when targeted
  - walls `▓`
  - tokens `{ }`
  - ceiling `─`, floor `~^`
  - particles `*` `·` `#`
- **Effects:**
  - Glow with `shadowBlur`, always reset to 0 afterwards.
  - The faint dot grid scrolls at half the camera speed (parallax).
- **Reduced motion:** honour `prefers-reduced-motion`. No screen shake, pulsing, speed lines or fast flashing.

## Voice and copy

A playful hacker toy. Copy is terse and lowercase, and every UI moment is a Unix joke:

- **Menus and commands:** `$ ./claude-swing --menu`, `$ cat ~/.claude_swing_history`
- **Countdown:** `$ sleep 3 && ./claude-swing --endless`
- **Pause:** `^Z` / `[1]+  Stopped    ./claude-swing`
- **Death:** `segfault (core dumped)` / `exited: 120 pts · 340m · lvl 2`
- **Warnings:** `[warn] difficulty increased → lvl 3`
- **Power-ups as commands and flags:** `[sudo]`, `[--range]`, `[nice]`
- **Hazards and places:** `rm -rf` lasers, a `/dev/null` floor, `/dev/bounce` with the cheat on
- **Buttons:** labels name their key, e.g. `[P] resume`, `[esc] menu`, `[space] restart`

## Shared controls

| Action | Keys |
|---|---|
| Main action | Space / Enter / ↑ / W / click / tap |
| Pause, resume | P / Esc |
| Quit to menu | Q |
| Mute | M, on every screen |
| Menus | arrows / WASD |

Every game must be fully playable by keyboard only and by touch only.

## Accessibility

- Honour `prefers-reduced-motion`.
- Text contrast must be at least 4.5:1.
- Give the canvas `role="img"` and an `aria-label`.
- Keep HUD values in real DOM text (the prompt line), not only on the canvas.

## Originality

Games are original concepts with their own names, art and levels. Don't recreate an existing game, even
renamed.

## Workflow

- **Hub walkthrough:** `node tests/hub-walkthrough.mjs` drives the hub (paging, and every game's way back, plus Chess's perft) in
  headless Chrome, prints one line per check and saves screenshots to `screenshots/`. Run it after
  changing the hub or a game's menu. Keep test and screenshot output inside this folder.
- **Otherwise no test suite.** Verify every change by:
  1. Syntax-checking the script. Run from the repo root in Git Bash, changing the game folder as needed:
     ```bash
     sed -n '/^<script>$/,/^<\/script>$/p' claude-swing/index.html | sed '1d;$d' > "$TEMP/check.js" && node --check "$TEMP/check.js"
     ```
  2. Playing it in Chrome: desktop, plus a narrow or portrait window; keyboard, mouse and touch emulation.
     Scripted play works well: a scratch CDP script (kept outside the repo, e.g. in the session
     scratchpad) reuses the walkthrough's helpers and loads a patched copy of the game that exposes a
     `window.__t` hook. See `claude-chess/CLAUDE.md` → Verification.
- **Line endings:** files are LF in the working tree (`core.autocrlf=true` warns about CRLF on add;
  that's fine). Python's text mode on this Windows machine writes CRLF, so always open files with
  `newline=''` when scripting edits, or run `sed -i 's/\r$//'` afterwards. A CRLF file breaks the
  `sed` syntax-check line and exact-match test patches.
- **Git:**
  - Work on `main`, one commit per logical change.
  - Subjects are imperative ("Keep the rope through pause…"), and the body explains the bug and the fix.
  - Commits use the GitHub noreply email (set globally). Never commit with a personal email.
  - Push only when asked.
- **New game checklist:**
  1. Create a `claude-<name>/` folder.
  2. Copy the terminal shell.
  3. Set the title bar to `claude@<name>: ~/games — zsh` and the prompt line HUD.
  4. Pick the localStorage prefix `claude-<name>-`.
  5. Add an `exit` menu row, Esc on the menu and a red close link, all to `../index.html#games`.
  6. Add a `GAMES` entry in the hub, with a `preview` function (see "Adding a game"), and give its way back
     checks in `tests/hub-walkthrough.mjs` (the locked-slot check targets the first empty slot).
  7. Add the game's `CLAUDE.md`.

## Roadmap / parked decisions

- **Games:** Claude Swing, Claude Chess, Claude Hop, Claude Snake and Claude Lanes (an original
  lane-crosser). Hop and Lanes use a portrait column world, an exception to the `WH = 540` rule (see
  `claude-hop/CLAUDE.md`). Snake and Lanes are first versions the user wants to refine together.
- **Five games fill page 1** of the hub's game select; the walkthrough's locked-slot check uses the
  first empty slot (slot 6, on page 2). Paging keeps the row, so → from the top right of page 1 lands
  on slot 5. The user builds games in rounds: core first, then features.
  The chess "ideas for later" list is in `claude-chess/CLAUDE.md`.
- **User accounts are parked** (requested and deferred on 2026-12-11). The request:
  - pressing start on the hub's first menu prints `sign in? Y/N`
  - users have a short username and a 4-digit PIN
  - high scores, win records and stats are saved per user across all games
  - N plays as a guest whose data lasts only for the session (sessionStorage, gone when the tab
    closes)
- **Before building accounts,** settle the open storage question with the user. They pictured a file in
  this folder, which a static Pages site can't write. The options offered were localStorage plus a
  users.json export/import (recommended), a cloud backend, or Chrome's file picker. They haven't chosen.
- **If accounts are built:** each game stays self-contained (no shared JS file). Copy a small user
  helper into the hub and each game, and keep the signed-in user under one arcade-wide key, e.g.
  `claude-arcade-user`.
