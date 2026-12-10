# Claude Arcade

A collection of small, original browser games. Each one looks like a program running in a terminal
window. Every game is a single self-contained HTML file, hosted on GitHub Pages.

- Repo: https://github.com/Loki01000101/ClaudeArcade (branch `main`)
- Live: https://loki01000101.github.io/ClaudeArcade/ (hub), `/claude-swing/` (Claude Swing)

## Repo layout

```
claude-arcade/
  index.html            arcade hub: lists every game (`ls -l ~/games`)
  CLAUDE.md             this file: shared conventions
  claude-<name>/
    index.html          the game, fully self-contained
    CLAUDE.md           game-specific notes: mechanics, tuning, known issues
```

- One folder per game, named `claude-<name>` in kebab-case, with `index.html` as its entry point.
- Every game gets a row in the hub's `.ls` list. Link to `claude-<name>/index.html` (not the bare folder)
  so the link also works when the file is opened locally.
- Read the game's own `CLAUDE.md` before changing it.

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

Every page is a terminal emulator window. Copy the shell from `claude-swing/index.html` (CSS at the top)
or the hub.

- **Page:** background `light-dark(#cfd4da, #050607)`. The window is centred with padding `clamp(8px,3vw,32px)`.
- **Window `.term`:** `width: min(1100px, 100%)`, background `#0d0f12`, `border-radius: 10px`, shadow
  `0 30px 80px -20px #000a, 0 0 0 1px #ffffff14`.
- **Title bar `.bar`:** background `#1c1f24` with a `#000` bottom border. Three 12px "traffic light" dots
  (`#ff5f57`, `#febc2e`, `#28c840`), then a centred title `claude@<game>: ~/games — zsh`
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

- **No test suite.** Verify every change by:
  1. Syntax-checking the script. Run from the repo root in Git Bash, changing the game folder as needed:
     ```bash
     sed -n '/^<script>$/,/^<\/script>$/p' claude-swing/index.html | sed '1d;$d' > "$TEMP/check.js" && node --check "$TEMP/check.js"
     ```
  2. Playing it in Chrome: desktop, plus a narrow or portrait window; keyboard, mouse and touch emulation.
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
  5. Add a hub row and update the hub's "N games installed" count.
  6. Add the game's `CLAUDE.md`.
