# Claude Lanes

An endless lane-crosser: hop the small orange Claude figure forward one cell at a time across bus lanes,
deploy tracks and `/dev/null` streams. It's an original game in the genre (own name, top-down ASCII look,
no voxel art or copied characters). Shared style and tech rules are in `../CLAUDE.md`. First version,
built to be refined with the user.

## Code map

Everything is in `index.html`, inside one `<script>` block, split by `// ---------- … ----------`
section comments:

| Section | What's there |
|---|---|
| constants & state | `CELL`/`COLS`/`WW`/`VH`, `HOP_T`, `MARGIN`, `TRAIN_V`, `IDLE_MAX`, palette `C`, `PUPS`, `CARS`, the figure `FIG`, `resize()` |
| storage | `load`/`save`, `best`, `muted`, `top5` (validated on load) |
| audio | `audio()`, `tone()`, the `sfx` table, `toggleMute()` |
| helpers | `diff(row)`, `colAt()`/`rowY()`, `curLvl()`, `slow()`, `burst()`, `float()` |
| world | `fillLoop()`, `makeLane(type, r)`, `nextRun()`, `generate()` (rows ahead of the camera, culls behind), `reset()` |
| game flow | `begin`/`toMenu`/`pause`/`resume`, `hop()`, `landed()`, `hitBy()`, `updateLanes()`, `step()`, `die()` |
| input | key handler (`KEYHOP`); pointer swipe (24 px) hops that way, a tap or click hops forward |
| drawing | `text()`, `button()`, `slab()`, `drawLane()`, `drawFigure()`, `drawWorld()`, `drawLogo()`, `drawMenu()`, `drawGutters()`, `drawHud()`, `drawOverlays()`, `draw()` |
| loop | `tick()`: fixed 1/120 s steps, countdown, camera and creep, generation, HUD; `frame()` wraps it in try/catch |

## Layout

Claude Hop's portrait column: 11 columns of 40 px (`WW = 440`), 16 rows visible (`VH = 640`), centred at
`colX`, with a traffic-log ticker in the right gutter and the HUD in the left one when there's room.
Rows count up from 0 at the start; a row's centre is at world y `-r × CELL`.

## Mechanics

- **Hops:** one cell per input over `HOP_T` (0.12 s) with an arc; one hop pressed mid-hop is buffered.
  Racks (`▤`) and the column edges block (a bump, no move). Back and sideways hops are allowed.
- **Collisions:** in the row you're leaving until halfway through a hop, then the row you're landing in.
- **Lanes** come in runs (`nextRun`): a run of 1–5 bus lanes, 1–4 streams or 1–2 tracks, then 1–2 safe
  strips. The first rows are safe. Streams and tracks get more likely with `diff`.
  - **safe:** up to 5 racks, never leaving fewer than 3 columns open straight through from a safe lane
    below. `{ }` coins (6% of open cells) and rare power-ups.
  - **bus:** vehicles from `CARS` (`pkt`, `==` requests, `404` trucks) on a loop `WW + 2 × MARGIN` wide, at
    one speed and direction per lane; gaps shrink and trucks get commoner with `diff`.
  - **stream:** `PR #n` blocks to ride. Landing within 6 px of a block counts and pulls you fully onto it;
    otherwise you drown. Being carried past the edge drowns too.
  - **deploy track:** a countdown; the `!` lights flash (and a bell rings if it's on screen) for 1.1 s, then
    a 9-cell train crosses at `TRAIN_V`.
- **Camera:** follows the player up (never down) and, once you've left row 0, creeps by itself at
  10–34 px/s with `diff`. **Watchdog:** idling `IDLE_MAX` (8) s or falling off the bottom kills; a red
  bar shows in the HUD after 4 s idle.
- **Power-ups** (safe lanes after row 20): `[sudo]` survives one hit (1.2 s grace), `[nice]` halves
  traffic, stream, train timers and creep for 5 s.
- **Score:** the furthest row; coins are counted separately (tie-break in the top 5). A level every
  `LVL_ROWS` (50) rows. `diff(r) = 1 − exp(−r / 250)`.

## Controls

| Screen | Controls |
|---|---|
| Play | arrows / WASD / swipe to hop; Space / Enter / tap / click hop forward; P / Esc pause; M mute |
| Ready | any hop starts the run at once |
| Paused | P / Esc / Space / a click resumes; Q quits to the menu |
| Dead | Space / Enter / a click restarts (after 0.5 s); Esc / Q menu |
| Menu | ↑↓ select, Space / Enter run; Esc or the `exit` row goes to `../index.html#games` |

## Storage keys

- `claude-lanes-best`: the best row (number).
- `claude-lanes-mute`: boolean.
- `claude-lanes-top`: the top 5 runs, as `{score, coins, lvl, date}`.

## Verification

A scratch CDP script (patched copy exposing `window.__t = s => eval(s)` after the last `reset();`) covers
hops, coins, rack and edge blocking, buffering, truck hits and saving, sudo, riding and drowning, being
carried off, the train warning and hit, both watchdog deaths, a bot crossing 40+ rows, the open-column
rule, pause, tap and swipe, portrait and reduced motion. It replaces lanes with `makeLane()` to set up
each case.
