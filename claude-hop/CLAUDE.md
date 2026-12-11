# Claude Hop

An endless vertical jumper. A small orange Claude figure bounces all the time; steer it left and right
up a column of platforms, shoot code nuggets at monsters shaped like other AI models' logos, and don't
fall into `/dev/null`. It's an original game in the "auto-bounce, climb forever" genre: own name, art and
look, no copied characters or sketchbook style. Shared style and tech rules are in `../CLAUDE.md`.

## Code map

Everything is in `index.html`, inside one `<script>` block, split by `// ---------- … ----------`
section comments:

| Section | What's there |
|---|---|
| constants & state | `WW`/`VH`, physics constants, palette `C`, `NUGGETS`, `PUPS`, the player bitmap `FIG`, monster bitmaps `MON`, `resize()` |
| storage | `load`/`save`, `best`, `muted`, `top5` (validated on load) |
| audio | `audio()`, `tone()`, the `sfx` table, `toggleMute()` |
| helpers | `heightAt()`, `diff()`, `height()`/`score()`/`curLvl()`, `wrapDx()`, `flying()`, `burst()`, `float()` |
| world | `mkPlat()`, `reset()`, `generate()` (path platforms plus extras, decoys, holes, monsters; culls below the view), `spawnMonster()`, `moveMonster()` |
| input | `begin`/`toMenu`/`pause`/`resume`, `fire()`, key handlers, pointer handlers (mouse follow, touch drag and tap) |
| physics | `steer()`, `land()`, `killMonster()`, `step(dt)`, `die()` |
| drawing | `text()`, `button()`, `bitmap()`, `drawPlat()`, `drawFigure()`, `drawWorld()`, `drawLogo()`, `drawMenu()`, `drawGutters()`, `drawHud()`, `drawOverlays()`, `draw()` |
| loop | `tick()`: fixed-step physics, countdown, camera, generation, HUD; `frame()` schedules the next frame first and wraps `tick` in try/catch |

## Layout (differs from the shared rule)

The world is a **portrait column**, not the shared landscape `WH = 540` world. `WW = 400` world px wide,
`VH = 640` visible. `scale = min(h / VH, w / WW)`; the column is centred (`colX`) and the rest is gutter.
The `.screen` is taller than Swing's (`clamp(420px, 100vh - 150px, 780px)`). With gutters at least 150
world px wide (desktop) the HUD sits in the left gutter and a `git log` ticker scrolls in the right one; on
narrow screens the HUD goes inside the column. World y grows downwards; `camY` only ever decreases.

## Mechanics

- **Bouncing:** gravity `G` 1400. Landing on a platform while falling sets `vy = -JUMP` (820, about a 240 px
  apex). Platforms are one-way: they only catch you while falling, when the feet cross their top.
- **Steering, last-used wins** (`ctrl`): a steering key sets `keys`; a mouse that moves 3 px from where the
  keys took over, or a touch drag over 10 px, sets `pointer`.
  - Keys accelerate at `ACC` to `MAXVX` (380) with friction when released.
  - Pointer: follow `ptrX` exactly when within `MAXVX · dt`, else at `MAXVX` towards it. It goes the direct
    way, never across the wrap.
  - x always wraps at the column edges (`wrapDx()` for every horizontal distance check), and the figure is
    drawn twice near a seam.
- **Firing:** Space / Enter / ↑ / W, a left click, or a short touch tap (under 250 ms, without dragging)
  fires a random nugget from `NUGGETS` straight up at `SHOT_V`. Cooldown `SHOT_CD`, at most `MAX_SHOTS`
  on screen; held keys don't autofire.
- **Platforms:** normal (green `═`), moving (cyan `<═>`), `tmp` (yellow, gone after one bounce),
  `deprecated` (grey dashes, crumbles and falls when landed on, no bounce). Springs `^` on normal platforms
  give `SPRING` (1180).
- **Generation:** one path platform per step, at most `MAXGAP` (205) above the last, so it's always
  reachable. Extras (more early on) and deprecated decoys (more later) go in between. `/dev/null` holes
  appear after 300 m, at least 130 px to the side of the path platform above and 90 px from the one below,
  and clear the non-path platforms round them.
- **Monsters** (`MON`): each logo bitmap is the body; `drawMonster()` adds a red glow, angry eyes that
  track the player, slanted brows and a snapping toothy mouth (placed by `face`), plus horns and spider
  legs on the knot and tentacles on the infinity. `sparkle` (gemini, 1 hp, 100 pts) sweeps side to side; `knot` (gpt, 2 hp, 200 pts)
  bobs, after `diff > 0.08`; `inf` (meta, 3 hp, 300 pts) drifts in a loop, after `diff > 0.2`. The first
  spawns at 150 m; until `diff` reaches 0.3 there's only one at a time. Landing on one from above stomps it;
  touching one otherwise kills you, unless `[sudo]` is armed or you're flying.
- **Power-ups** (sit on a platform, one in the world at a time, after 150 m): `[--force]` rockets up for
  3 s, `[async]` lifts more slowly for 4 s (both ignore platforms, kill monsters on contact and
  pass over holes), `[sudo]` is a one-hit shield, and `[nice]` gives half-speed time for 5 s.
- **Death:** falling below the view, a hole, or a monster.
- **Score:** height in metres (10 px per metre) plus monster bonuses. One level per 500 m (`LVL_M`), with a
  `[warn] difficulty → lvl N` message.
- **Difficulty:** `diff(y) = 1 - exp(-metres / 2000)` sets gap sizes, platform widths, the shares of
  moving, tmp and deprecated platforms, moving speed, holes, monster spacing and speed, and fewer springs
  and extras.
- **Ready countdown:** 3 s, while the figure bounces on the start platform. Any key, steering key or click
  skips it.

## Controls

| Screen | Controls |
|---|---|
| Play | ←→ / A D or the mouse (touch: drag) to steer; Space / Enter / ↑ / W / click / tap to fire; P / Esc pause; M mute |
| Paused | P / Esc / a fire key / a click resumes; Q quits to the menu |
| Dead | a fire key or a click restarts (after 0.4 s); Esc / Q menu |
| Menu | ↑↓ select, Space / Enter run; Esc or the `exit` row goes to `../index.html#games` |
| Any screen | the red title-bar dot is a link back to the hub's game select |

## Storage keys

- `claude-hop-best`: the best score (number).
- `claude-hop-mute`: boolean.
- `claude-hop-top`: the top 5 runs, as `{score, height, kills, lvl, date}`. Entries of the wrong shape
  are dropped on load.

## Verification

Besides the hub walkthrough (which opens Hop and checks its three ways back), a scratch CDP script that
loads a patched copy exposing `window.__t = s => eval(s)` (inserted after the last `reset();` line) covers:
steering and wrapping with keys, the capped mouse follow, switching mid-run, killing a monster with shots,
`--force`, springs, a bot climbing for 15 s, path gaps under `MAXGAP`, falling death and saving, pause and
quit, touch drag and tap, and reduced motion. Keep the patched copy and the script outside the repo, or
delete them afterwards.
