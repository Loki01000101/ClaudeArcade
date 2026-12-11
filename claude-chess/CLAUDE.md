# Claude Chess

Chess on a black-and-white pixel board: Claude (white, orange) vs ChatGPT (black). The kings are the two
icons, a ✻ Claude star and a ChatGPT-style knot. The other pieces are classic pixel-art shapes stamped
with each side's motif: a spark for Claude, a hex knot for ChatGPT. Modes are hot-seat (2p) and vs the
computer at three difficulties, with either side playable, and either can start from a position
arranged on the setup screen. Shared style and tech rules are in
`../CLAUDE.md`.

## Look (decided with the user)

- **Board:** strictly black and white: light `#c9d1d9`, dark `#101215`, each with a faint dot dither. It
  is rendered once per size into `boardCache`. Colour comes only from the pieces and the UI marks:
  - orange: selection
  - cyan: legal-move dots and capture rings
  - yellow: last move
  - red: check glow
  - green dashed: keyboard cursor
- **Kings:** the two icons, filling the whole 16×16 grid with no base.
  - Claude: 8 teardrop spokes, matching the `✻` used across the arcade.
  - ChatGPT: an *original* pixel take on the knot (six lobes, a hex hole, pinwheel link lines in the
    mid-grey `x` tone). It is not a copy of the trademarked mark.
- **Other pieces:** the user picked classic silhouettes plus a side motif (`EMB`) over Unicode glyphs
  or renamed "AI" pieces. Keep them readable as chess.
- **Palettes (`PAL`):**
  - Claude: orange body, light top-left edge, dark bottom-right edge, cream motif, near-black outline.
  - ChatGPT: near-black body, light grey `#d0d7de` outline (so it reads on dark squares), grey motif.
- **Checking sprites:** to look at them large, draw `sprite(t, side, 6)` onto an overlay canvas (see
  Verification).

## Code map

Everything is in `index.html`, inside one `<script>` block, split by `// ---------- … ----------`
section comments:

| Section | What's there |
|---|---|
| engine | `Engine()`: pure rules and search with no DOM (see below). It is called once as `E`, and its source is also stringified into the AI Web Worker, so it must stay self-contained |
| constants & state | `WH`/`S`/`BW`, palette `C`, `NAME`/`SHORT`, `resize()`, `layout()` (wide: board plus side panel; narrow, under 860 world px: centred board plus a button row) |
| storage | `load`/`save`, `muted`, `opts`, `rec`, `loadSetup()` (each validated on load) |
| audio | `tone()`, the `sfx` table, `toggleMute()` |
| pieces | `BMP` (16×16 bitmaps), `EMB`/`EMB_AT` (side motifs), `PAL`, `kingGrid()` (procedural kings), `sprite()` (an offscreen canvas per piece, side and device-pixel cell size, cleared on resize), `drawPiece()` |
| game state | `newGame(start?)` (keeps `g.start` for `rematch`), `begin(mode, start?)`, `toMenu`, `play(m)` (SAN, history, sounds, end check), `finish`, `tryMove` (opens the promotion picker), `undo`, `resign`, `flip`, `toggleView` |
| setup | `setup = {b, turn, tool, err}` is the board being edited. `syncSetup()` mirrors it into a move-less `g` so `drawBoard` can show it. Also `paintSq`, `setupTurn`/`setupClear`/`setupInitial`, and `startFromSetup(mode)`, which checks `E.validate` and then calls `begin` |
| computer opponent | the Blob-URL Worker, the `thinkHere()` main-thread fallback, `startAI`/`cancelAI` (stale replies are ignored by request id) |
| board geometry | `sqCenter`, `sqAt` (both respect `flipped`), `moveCursor` (screen directions), `clickSquare` |
| menu / input | menu rows (7) and options; key and pointer handlers (tap-tap and drag-drop); `setupKey()`; `paint` strokes |
| drawing | `boardImage()` (squares cached per size), `drawBoard`, `drawPromo`, `card`/`drawPanel`, `tile`/`drawSetupUI` (palette and actions: a side panel when wide, a strip when narrow), `statusLine`, `drawPlay` (pause and game-over boxes, view-board row), `drawLogo`/`drawMenu`, `draw` |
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
- **Notation:** `san()` writes full SAN, with disambiguation, `=Q` and `+`/`#`. `toFEN`/`fromFEN` round-trip positions.
- **Set-up positions:**
  - `castleFrom(b)` gives rights only to kings and rooks on their home squares.
  - `validate(s)` returns why a position can't be played, or null. It checks for exactly one king a side, no pawns on rank 1 or 8, the side not to move not in check, and that the position isn't already mate, stalemate or dead.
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
| Over | Space / Enter rematch; Esc / Q menu; U undo the last move; F flip; V view board (hides the result box, V or a click on the board brings it back) |
| Setup | pick a palette tile, then click or drag-paint empty squares; clicking a piece paints it, or removes it if it's the same piece; dragging a piece moves it, and off the board deletes it. Keys: arrows/WASD cursor; P N B R Q K place claude, Shift+letter chatgpt; X / Del / Backspace erase; Space/Enter paint; T side to move; C clear; I initial; F flip; H play hot-seat; V play vs cpu; Esc menu (the setup is kept) |
| Menu | ↑↓ select, ←→ change difficulty / side, Space / Enter run; Esc or the `exit` row goes to `../index.html#games` |

Rematch replays the game's own start position, the set-up one included. Undo takes back one ply in hot-seat. Against the computer it goes back to the human's last turn, and it
cancels a search that is still running.

## Storage keys

- `claude-chess-mute`: boolean.
- `claude-chess-opts`: `{diff: 0|1|2, side: 'w'|'b'}`.
- `claude-chess-record`: `{w, l, d}` vs the computer, from the human's side. A game is counted once, even
  if it is undone and finished again. Games from set-up positions count too.
- `claude-chess-setup`: the last setup board as a FEN string. It is saved on leaving setup and on starting from it, and checked on load (64 squares, known pieces, side to move).

## Known issues / next features

- **AI fallback:** if the Blob Worker can't start, the AI runs on the main thread inside a `setTimeout`.
  It works, but freezes the page for up to the time budget.
- **Repetition:** the search doesn't detect repetition, so the AI can walk into a threefold draw when
  it's winning.
- **Portrait setup:** the palette tiles are about 19 CSS px on a phone. They work, but are small for
  touch.
- **Ideas for later:** clocks, move history navigation, PGN export, a hint key, settings for themes and
  sounds, an opening book, smarter AI personalities.

## Verification

1. **Syntax check:** the `sed … | node --check` line from `../CLAUDE.md`, with `claude-chess/index.html`.
2. **Perft:** in Node, extract the engine with
   `sed -n '/^function Engine() {$/,/^const E = Engine();$/p' claude-chess/index.html` and run `E.perft`.
   Or open `index.html?perft` and read `window.perftResult`. The hub walkthrough also does this.
3. **`node tests/hub-walkthrough.mjs`:** it covers the chess box, the red close, the exit row (6×
   ArrowDown on the menu), Esc, and perft.
4. **Gameplay:** drive it with a scratch CDP script (outside the repo), built on the helpers in
   `tests/hub-walkthrough.mjs`.
   - Load a *patched copy* of the page that replaces `g = newGame();\nrequestAnimationFrame(frame);`
     with the same plus `window.__t = {...}`. That hook exposes `sqCenter`→page coordinates and the
     values of `g`, `state`, `setup`, `promo` and `viewBoard`, so clicks can target squares.
   - Scenarios that have passed before:
     - scholar's mate by clicks and a drag, then V view board and undo
     - promotion picker (N), and O-O by keyboard
     - vs cpu: it replies; undo takes back 2 plies
     - playing as black: the cpu opens
     - R R resigns
     - setup: C, K, Shift+K, drag a piece, the validation errors, start hot-seat, mate, rematch replays
       the setup
     - the setup survives a reload; T then V makes the cpu move first
     - portrait screenshots
