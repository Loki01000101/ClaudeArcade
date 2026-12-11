# Claude Swing

A side-scrolling grappling game. Hold to throw a rope at the nearest node, swing the orange `✻` forward,
tap fast to climb, and don't touch the `/dev/null` floor. It has an endless mode and a level select
(1–10). Shared style and tech rules are in `../CLAUDE.md`.

## Code map

Everything is in `index.html`, inside one `<script>` block, split by `// ---------- … ----------`
section comments:

| Section | What's there |
|---|---|
| constants & state | `WH`, physics constants, palette `C`, `PUPS`, `resize()` and scaling, global run state |
| storage | `load`/`save`, `best`, `muted`, `top5` |
| audio | `audio()` (lazy AudioContext), `tone()`, the `sfx` table, `toggleMute()` |
| helpers | `diff()` difficulty curve, `metres()`, `curLvl()`, `burst()`, `float()` |
| world | `reset(lvl)`, `generate()` (procedural nodes, walls, trampolines, lasers, pickups, culled behind the camera) |
| input | `press`/`release`/`dropRope`/`grab` (the `inputs` Set), `begin`/`toMenu`/`pause`/`resume`, key and pointer handlers |
| physics | `collideRect()`, `step(dt)`: rope, walls, lasers, floor, trampolines, pickups; `die()` |
| drawing | `text()`, `button()`, `drawWorld()`, `drawLogo()`, `drawMenu()`, `drawScores()`, `drawOverlays()`, `draw()` |
| loop | `frame()`: timers, fixed-step physics, camera, generation, ready countdown, HUD |

## Mechanics

- **Rope**
  - **Targeting:** `findTarget()` picks the best node within range, scored as `dist − 0.4 × forward distance`.
    Nodes behind the player and the node just released are skipped.
  - **Range:** `BASE_RANGE` is 340, or `BIG_RANGE` 480 with `--range`.
  - **Climbing:** each grab shortens the rope by `CLIMB` (26).
  - **Re-hooking:** re-grabbing within 0.3 s re-hooks the same node and reuses its old length, so mashing
    climbs.
  - **Second input:** a press while another input is already held acts as a tap (release, then grab).
- **Swinging:** gravity `G` is 1500 and the tangential `BOOST` is 260 while the rope is taut. Speed is capped
  at `MAXV` (1150).
- **Walls:** pressed against a wall at low speed for `STUCK_WAIT` (1 s), the rope auto-reels (`reeling...`)
  until the player clears the wall. It gives up after 2.5 s.
- **Hazards**
  - walls: hanging, standing, a gap pair, or moving
  - moving nodes
  - crumbling nodes `[~]`, which break 1 s after the first grab
  - `rm -rf` lasers on a 2.5 s cycle: on for 1.1 s, then off, with a flashing warning in the last 0.4 s
  - the `/dev/null` floor, which kills
- **Helpers**
  - **Trampolines:** bounce at 780 and slow you to 0.8× horizontal speed. One sits under the spawn point.
  - **`{ }` tokens:** worth 25 × the multiplier.
  - **Power-ups:**
    - `[sudo]`: a one-time shield against a laser or the floor
    - `[--range]`: a long rope for 10 s
    - `[nice]`: half-speed time for 5 s
- **Scoring**
  - **Distance:** 1 pt per metre (10 px) × the multiplier.
  - **Combo:** +1 per new node grabbed. The multiplier is `min(4, 1 + floor(combo / 6))`.
  - **Combo breaks:** hitting a wall, any bounce, or 1.5 s in the air without a rope.
- **Difficulty**
  - `diff(x)` rises smoothly with distance and sets node spacing and height, and the odds of walls, moving
    and crumbling parts, lasers and trampolines.
  - A level is 500 m (5000 px; this is hard-coded in `curLvl`, `reset` and the menu text).
  - The level select starts the curve at that offset.
- **Cheat:** typing `4924` toggles a bouncy floor and harmless lasers (`/dev/bounce`). Cheat runs aren't
  saved.
- **Ready countdown:** 3 s. Holding (more than 0.25 s, not tapping) skips it and hooks on at once.

## Controls

| Screen | Controls |
|---|---|
| Play | Space / Enter / ↑ / W / click / tap to grab; P / Esc pause; M mute |
| Paused | a grab input resumes and holds on; P / Esc resume with the rope kept; Q quit |
| Dead | grab input restarts; Esc / Q menu |
| Menu | ↑↓ select, ←→ level, Space / Enter run; Esc or the `exit` row goes to `../index.html#games` |
| Any screen | the red title-bar dot is a link back to the hub's game select |

## Tuning constants (top of the script)

| Constant | Value | Meaning |
|---|---|---|
| `WH` | 540 | world height |
| `FLOOR` | 500 | floor y |
| `CEIL` | 8 | ceiling y |
| `R` | 10 | player radius |
| `MIN_VIEW_W` | 700 | minimum visible world width |
| `G` | 1500 | gravity |
| `BOOST` | 260 | tangential swing boost |
| `MAXV` | 1150 | speed cap |
| `BASE_RANGE` | 340 | normal rope range |
| `BIG_RANGE` | 480 | rope range with `--range` |
| `CLIMB` | 26 | rope shortened per grab |
| `STUCK_WAIT` | 1 | seconds against a wall before auto-reel |
| `READY` | 3 | countdown seconds |

## Storage keys

- `claude-swing-best`: best endless score (number).
- `claude-swing-mute`: boolean.
- `claude-swing-top`: the top 5 runs, as `{score, dist, lvl, start, mode, date}`. Validate on load: a bad
  entry currently throws inside the loop.

## Known issues (from the Dec 2026 review; review items 1–7 are fixed)

- `pointerdown` doesn't check `e.button`, so a right-click grabs and the rope can stick if the context
  menu swallows `pointerup`.
- The first sound may be silent on touch devices. Also call `audio()` on `pointerup`.
- Flashing ignores reduced motion: the laser warning (about 8 Hz), the level-up message and the death blink.
- The `C.dim` text contrast is about 3:1. The canvas has no `role`/`aria-label`, and the help text only
  names keys.
- **Performance:** `generate()` filters six arrays every frame. There are about 950 grid `fillRect`s per
  frame, many `ctx.font`/`shadowBlur` changes, and full redraws while paused or in the menu. The trampoline
  squash runs in the drawing code, so it depends on frame rate.
- One exception stops the rAF loop for good (`requestAnimationFrame` is the last line of `frame`).
- **Cleanup:** add `'use strict'`; make the 500 m level length one constant; remove the dead code (the
  `[data-theme]` CSS, the empty `if` in the pointerdown handler, and the unused `time` parameter of
  `drawMenu`). `lvlMsgT`/`multPop` count down while paused.
- **By design:** resuming with P or Esc keeps the rope attached with no input held, until the next grab
  press and release.
