# Claude Chess

Chess on a black-and-white pixel board: Claude (white, orange) vs ChatGPT (black). The kings are the two
icons, a ✻ Claude star and a ChatGPT-style knot. The other pieces are classic pixel-art shapes stamped
with each side's motif: a spark for Claude, a hex knot for ChatGPT. Modes are hot-seat (2p) and vs the
computer at three difficulties, with either side playable. Shared style and tech rules are in
`../CLAUDE.md`.

## Code map

Everything is in `index.html`, inside one `<script>` block, split by `// ---------- … ----------`
section comments:

| Section | What's there |
|---|---|
| engine | `Engine()`: pure rules and search with no DOM (see below). It is called once as `E`, and its source is also stringified into the AI Web Worker, so it must stay self-contained |
| constants & state | `WH`/`S`/`BW`, palette `C`, `NAME`/`SHORT`, `resize()`, `layout()` (wide: board plus side panel; narrow, under 860 world px: centred board plus a button row) |
| storage | `load`/`save`, `muted`, `opts`, `rec` (each validated on load) |
| audio | `tone()`, the `sfx` table, `toggleMute()` |
| pieces | `BMP` (16×16 bitmaps), `EMB`/`EMB_AT` (side motifs), `PAL`, `kingGrid()` (procedural kings), `sprite()` (an offscreen canvas per piece, side and device-pixel cell size, cleared on resize), `drawPiece()` |
| game state | `newGame`, `begin`, `toMenu`, `play(m)` (SAN, history, sounds, end check), `finish`, `tryMove` (opens the promotion picker), `undo`, `resign`, `flip` |
| computer opponent | the Blob-URL Worker, the `thinkHere()` main-thread fallback, `startAI`/`cancelAI` (stale replies are ignored by request id) |
| board geometry | `sqCenter`, `sqAt` (both respect `flipped`), `moveCursor` (screen directions), `clickSquare` |
| menu / input | menu rows and options; key and pointer handlers (tap-tap and drag-drop) |
| drawing | `boardImage()` (squares cached per size), `drawBoard`, `drawPromo`, `card`/`drawPanel`, `statusLine`, `drawPlay` (pause and game-over boxes), `drawLogo`/`drawMenu`, `draw` |
| loop | `frame()`: animation timers, AI trigger and apply, particles, HUD, draw. `?perft` self-test at the bottom |

## Engine

- **Board:** squares `0..63`, with `0` = a8 and `63` = h1. Pieces are `PNBRQK` (white/claude) and `pnbrqk`
  (black/chatgpt). The state is `{b, turn, cs: {K,Q,k,q}, ep, half, full}` and it is immutable: `make()`
  returns a new state.
- **Moves:** `{f, t, p, cap, promo?, flag?}`, with flags `d` (double push), `e` (en passant), `K`/`Q`
  (castling).
- **Move generation:** `pseudo()` builds pseudo-legal moves, then `legal()` filters out any that leave the
  king attacked. Castling checks the king's start square, the square it passes and the square it lands on.
- **Game end:** `status(s, keys)` returns `mate`, `stalemate`, `fifty`, `repetition` (threefold, from
  `key()` strings) or `material`.
- **Notation:** `san()` writes full SAN, with disambiguation, `=Q` and `+`/`#`.
- **Search:** `think(s, lvl)` is negamax with alpha-beta, MVV-LVA ordering and quiescence (captures and
  promotions), run with iterative deepening under a time budget.
  - The evaluation is material plus piece-square tables, with an endgame king table once non-pawn
    material is ≤ 1300.
  - `LV` sets the levels: easy is depth 1 with ±140 cp jitter, normal is depth 3 with 18 cp, hard is
    depth 5 with no jitter and a 2.5 s cap.
  - An unfinished depth is thrown away.
  - The AI's reply is shown no sooner than 0.45 s after it starts thinking, so instant replies don't feel
    abrupt.
- **Verification:** `index.html?perft` checks the start position, kiwipete and two other standard
  positions against known node counts, logs them and sets `window.perftResult`. The hub walkthrough
  checks it.

## Controls

| Screen | Controls |
|---|---|
| Play | click a piece then a target, or drag and drop; arrows/WASD cursor + Space/Enter select and place; U undo; F flip; R twice resign; P pause; Esc deselects, then pauses; M mute |
| Promotion | Q/R/B/N or 1–4, ↑↓ + Enter, or click; Esc or a click elsewhere cancels |
| Paused | P / Esc / Space / Enter / click resume; Q menu |
| Over | Space / Enter rematch; Esc / Q menu; U undo the last move; F flip |
| Menu | ↑↓ select, ←→ change difficulty / side, Space / Enter run; Esc or the `exit` row goes to `../index.html#games` |

Undo takes back one ply in hot-seat. Against the computer it goes back to the human's last turn, and it
cancels a search that is still running.

## Storage keys

- `claude-chess-mute`: boolean.
- `claude-chess-opts`: `{diff: 0|1|2, side: 'w'|'b'}`.
- `claude-chess-record`: `{w, l, d}` vs the computer, from the human's side. A game is counted once, even
  if it is undone and finished again.

## Known issues / next features

- **AI fallback:** if the Blob Worker can't start, the AI runs on the main thread inside a `setTimeout`.
  It works, but freezes the page for up to the time budget.
- **Repetition:** the search doesn't detect repetition, so the AI can walk into a threefold draw when
  it's winning.
- **Game-over box:** it covers the middle of the board. There is no "view board" toggle yet; U undoes
  instead.
- **Ideas for later:** clocks, move history navigation, PGN export, a hint key, settings for themes and
  sounds, an opening book, smarter AI personalities.
