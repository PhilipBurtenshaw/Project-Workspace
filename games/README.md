# Games

A collection of small browser games with a shared hub. Nothing to install: open
`index.html` in a browser.

## Games

| Game | File | Saved stat |
|---|---|---|
| Snake | `snake.html` | High score |
| Tetris | `tetris.html` | High score |
| Breakout | `breakout.html` | High score |
| Brickfall | `brickfall.html` | High score |
| Connect 4 | `connect4.html` | Wins (beating the AI) |
| Wordle | `wordle.html` | Wins (plus played / win % / streaks, kept in its own `wordle-stats` key) |
| Hangman | `hangman-standalone.html` | Wins |
| Corrib Air, Daily Grind Café, Sitter Mayhem | `corrib-air.html`, `daily-grind-cafe.html`, `sitter-mayhem.html` | Play count only |
| Pocket Pal, Rubik's Cube | `pocket-pal.html`, `rubiks-cube.html` | Not tracked yet |

Other files: `hangman-server.html` (the same game, loading words from `words.js`),
`build-log.html` (a separate project tracker where you break projects into tasks and earn XP; it isn't a game and isn't in the hub).

## Hub features

- **`index.html`**: cards for every game with your saved high score or win count, and a
  "Reset all scores" button.
- **Navigation**: every game gets a ⌂ ALL GAMES link plus previous and next game links.
- **Pause**: in the real-time games (Snake, Tetris, Breakout, Brickfall, Corrib Air, Daily Grind
  Café, Sitter Mayhem) press **P** or **Esc**, or tap the overlay, to pause and resume. They also
  pause automatically when you switch tabs, so you don't lose a life while away. Wordle and
  Hangman don't use pause, since P is a letter there.
- **Reduced motion**: shared code can read your system's "reduce motion" setting
  (`GameHub.reducedMotion`), but only some pages use it so far.

## Connect 4 AI

A real minimax search (negamax with alpha-beta pruning and iterative deepening), not a
rule of thumb.

| Level | Search depth | Notes |
|---|---|---|
| Easy | 2 moves | Plays a random move 20% of the time |
| Medium | 4 moves | Rarely blunders |
| Hard | up to 8 moves | Stops after 0.9 seconds per move |

Hard blocks and takes forced wins, prefers the centre column and, in test games, did not lose
to Medium or to a random player.

## How the shared code works

`shared.js` is loaded by every game and adds a `GameHub` object:

```js
GameHub.recordScore('snake', 120)    // -> { best, isNew }
GameHub.recordWin('connect4')        // -> wins so far
GameHub.recordPlay('corrib-air')     // count a play without a score or win
GameHub.best('snake')                // high score
GameHub.pausable({ isRunning, pause, resume })   // real-time games register this once
```

Scores are stored in your browser's local storage under one key (`gamehub:v1`). They stay in
that browser only and survive blocked or private storage by simply not saving.

To add a game: put its HTML in this folder, add an entry to the list at the top of
`shared.js` (id, file, title, whether it records a score or wins, one-line blurb), include
`<script src="shared.js"></script>`, and call `GameHub.recordScore`, `recordWin` or `recordPlay` when it ends (or starts).

## Known limits

- Brickfall also keeps its old `brickfall-best` score key for compatibility.
- Pocket Pal and the Rubik's Cube have navigation only: no pause, because they have no game loop
  to stop.
- Tetris's on-screen buttons and the Rubik's Cube drag use pointer events, so touch, mouse and pen
  all work. Tetris only shows its on-screen buttons on touch-first (coarse pointer) devices.
- In Connect 4, two-player games update the on-screen score for both players but only count as a
  play in the hub; hub wins are for beating the AI.
- Scores aren't shared between browsers or devices.

## Ideas

- A real score table (top 10) per game and per-day streaks.
- High scores for Corrib Air, Daily Grind Café and Sitter Mayhem (they only record plays with `GameHub.recordPlay` so far).
- One shared stylesheet, since each game currently carries its own.
