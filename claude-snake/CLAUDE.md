# Claude Snake

Grid snake in the terminal style. The orange `✻` head drags a body of code characters (it spells out
`CODE` as it grows); eat `{ }` tokens, avoid your tail, the walls added each level and the wandering bug.
Shared style and tech rules are in `../CLAUDE.md`. First version, built to be refined with the user.

## Code map

Everything is in `index.html`, inside one `<script>` block, split by `// ---------- … ----------`
section comments:

| Section | What's there |
|---|---|
| constants & state | `WH`, board `COLS`×`ROWS` of `CELL` px at y `BY`, palette `C`, `CODE`, `PUPS`, `DIRS`/`KEYDIR`, `resize()` (board centred at `bx`) |
| storage | `load`/`save`, `best` (`{classic, wrap}`), `muted`, `top5` (validated on load) |
| audio | `audio()`, `tone()`, the `sfx` table, `toggleMute()` |
| helpers | `key()`, `cx()`/`cy()` cell centres, `interval()`, `burst()`, `float()`, `nextChar()` |
| world | `reset()`, `occupied()`, `spawnAt(away)`, `addWalls()` |
| game flow | `begin(mode)`/`toMenu`/`pause`/`resume`, `turn()` (queue), `step()` (one move), `moveBug()`, `die()` |
| input | key handler; pointer swipe (24 px) and tap (turns towards the tapped side of the head) |
| drawing | `text()`, `button()`, `segPos()` (slide between cells), `drawBoard()`, `drawWorld()`, `drawLogo()`, `drawMenu()`, `drawScores()`, `drawOverlays()`, `draw()` |
| loop | `tick()`: timers, discrete moves on `interval()`, countdown, HUD; `frame()` wraps it in try/catch |

## Mechanics

- **Board:** fixed 28×17 cells of 26 px so scores compare; the shared landscape layout (`WH = 540`,
  `MIN_VIEW_W = BW + 24`).
- **Moves:** one cell per `interval()` = `max(0.05, 0.135 × 0.9^(lvl−1))` s, doubled by `[nice]`. Drawing
  slides each segment from its last cell (`prev`) by `moveF` (no slide across a wrap, none under reduced
  motion).
- **Turns:** `turn()` queues up to two headings, ignoring repeats and reversals of the last queued one.
- **Food:** `{ }` gives `10 × lvl` and +1 length; every 5th token spawns a `</>` bonus (`50 × lvl`, 6 s,
  with a shrinking ring). Spawns keep away from the head (`spawnAt`).
- **Power-ups** (14% chance per token after 3, one at a time, 9 s on the board): `[nice]` half speed 6 s,
  `[--ghost]` pass through yourself 5 s, `[gc]` drops up to 5 tail segments (never below 3).
- **Levels:** every `PER_LVL` (10) tokens. Each adds `min(3 + lvl, 9)` short wall pieces (up to 70 cells in
  all), at least 5 cells from the head and never in the 8 cells straight ahead. From lvl 3 a `¤` bug
  wanders every 0.5 s (70% straight on); touching it either way kills.
- **Modes:** `classic` (edges kill, solid border) and `--wrap` (edges wrap, dashed cyan border,
  `/dev/torus`). Walls kill in both.
- **Deaths:** `hit /dev/wall`, `bit your own tail`, `caught a bug`.

## Controls

| Screen | Controls |
|---|---|
| Play | arrows / WASD / swipe / tap to turn; P / Esc pause; M mute |
| Ready | a direction (key or swipe) starts at once and turns; Space skips |
| Paused | P / Esc / Space / a click resumes; Q quits to the menu |
| Dead | Space / Enter / a click restarts (after 0.4 s); Esc / Q menu |
| Menu | ↑↓ select, Space / Enter run; Esc or the `exit` row goes to `../index.html#games` |

## Storage keys

- `claude-snake-best`: `{classic, wrap}` best scores.
- `claude-snake-mute`: boolean.
- `claude-snake-top`: the top 5 runs of both modes, as `{score, length, lvl, mode, date}`.

## Verification

A scratch CDP script (patched copy exposing `window.__t = s => eval(s)` after the last `reset();`) covers
the turn queue and reversal, eating, level-up walls, ghost/gc/nice, self-bite, edge and bug deaths, wrap,
saving per mode, a greedy bot, pause, swipe and tap turns, portrait and reduced motion.
