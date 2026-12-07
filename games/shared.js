/* Shared Games Hub library: game registry, nav, high scores, pause.
 *
 *   <script src="shared.js"></script>            (before the game's own script)
 *
 *   GameHub.recordScore('snake', 120)  -> { best, isNew }   (higher is better)
 *   GameHub.recordWin('connect4')      -> wins so far
 *   GameHub.best('snake') / GameHub.wins('connect4')
 *   GameHub.pausable({ isRunning, pause, resume })          (real-time games)
 *
 * Everything is stored in localStorage under one key and survives blocked/private storage.
 */
(function () {
  'use strict';

  const KEY = 'gamehub:v1';
  // metric: 'score' = high score, 'wins' = win count, null = no tracking
  const GAMES = [
    { id: 'snake',        file: 'snake.html',               title: 'Snake',          metric: 'score', blurb: 'Eat, grow, and keep clear of your own tail.' },
    { id: 'tetris',       file: 'tetris.html',              title: 'Tetris',         metric: 'score', blurb: 'Stack, clear lines, survive the speed-up.' },
    { id: 'breakout',     file: 'breakout.html',            title: 'Breakout',       metric: 'score', blurb: 'Smash every brick with power-ups in play.' },
    { id: 'brickfall',    file: 'brickfall.html',           title: 'Brickfall',      metric: 'score', blurb: 'Falling bricks, rising levels.' },
    { id: 'connect4',     file: 'connect4.html',            title: 'Connect 4',      metric: 'wins',  blurb: 'Four in a row, solo against a minimax AI or with a friend.' },
    { id: 'wordle',       file: 'wordle.html',              title: 'Wordle',         metric: 'wins',  blurb: 'Six guesses to find the five-letter word.' },
    { id: 'hangman',      file: 'hangman-standalone.html',  title: 'Hangman',        metric: 'wins',  blurb: 'Guess the word before the drawing is complete.' },
    { id: 'corrib-air',   file: 'corrib-air.html',          title: 'Corrib Air',     metric: null,    blurb: 'Fly the Corrib.' },
    { id: 'daily-grind',  file: 'daily-grind-cafe.html', title: 'Daily Grind Café', metric: null, blurb: 'Keep the orders moving.' },
    { id: 'sitter-mayhem', file: 'sitter-mayhem.html',      title: 'Sitter Mayhem',  metric: null,    blurb: 'Chaos with the kids.' },
    { id: 'pocket-pal',   file: 'pocket-pal.html',          title: 'Pocket Pal',     metric: null,    blurb: 'A pocket pet to look after.' },
    { id: 'rubiks-cube',  file: 'rubiks-cube.html',         title: "Rubik's Cube",   metric: null,    blurb: 'A 3D cube to twist.' }
  ];

  /* ── storage ─────────────────────────────────────────────── */
  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); return d && typeof d === 'object' ? d : {}; }
    catch (e) { return {}; }
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage unavailable */ } }
  const rec = (d, id) => d[id] || (d[id] = { best: 0, wins: 0, plays: 0, last: 0 });

  const GameHub = {
    GAMES,
    href: g => encodeURI(g.file),
    get: id => GAMES.find(g => g.id === id) || null,
    best: id => (load()[id] || {}).best || 0,
    wins: id => (load()[id] || {}).wins || 0,
    plays: id => (load()[id] || {}).plays || 0,

    /** Record a finished run. Returns { best, isNew } so the game can show a "new best" badge. */
    recordScore(id, score) {
      score = Math.floor(Number(score) || 0);
      const d = load(), r = rec(d, id);
      r.plays++; r.last = Date.now();
      const isNew = score > r.best;
      if (isNew) r.best = score;
      save(d);
      return { best: r.best, isNew };
    },
    recordWin(id) {
      const d = load(), r = rec(d, id);
      r.wins++; r.plays++; r.last = Date.now();
      save(d);
      return r.wins;
    },
    recordPlay(id) { const d = load(), r = rec(d, id); r.plays++; r.last = Date.now(); save(d); },
    reset(id) { const d = load(); if (id) delete d[id]; else Object.keys(d).forEach(k => delete d[k]); save(d); },
    reducedMotion: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches),
    paused: false
  };

  /* ── shared nav ──────────────────────────────────────────── */
  function currentGame() {
    const file = decodeURIComponent(location.pathname.split('/').pop() || '').normalize('NFC');
    return GAMES.find(g => g.file.normalize('NFC') === file) || null;
  }
  function renderNav() {
    const nav = document.querySelector('nav.game-nav');
    if (!nav) return;
    const cur = currentGame(), i = cur ? GAMES.indexOf(cur) : -1;
    const link = (href, text) => {
      const a = document.createElement('a');
      a.className = 'nav-btn'; a.href = href; a.textContent = text;
      return a;
    };
    nav.replaceChildren(link('index.html', '⌂ ALL GAMES'));
    if (i >= 0) {
      const prev = GAMES[(i + GAMES.length - 1) % GAMES.length], next = GAMES[(i + 1) % GAMES.length];
      nav.append(link(GameHub.href(prev), '◀ ' + prev.title.toUpperCase()), link(GameHub.href(next), next.title.toUpperCase() + ' ▶'));
    }
  }

  /* ── pause (real-time games) ─────────────────────────────── */
  let hooks = null, overlay = null;
  function ensureOverlay() {
    if (overlay) return overlay;
    const style = document.createElement('style');
    style.textContent = '#gh-pause{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;flex-direction:column;gap:10px;' +
      'background:rgba(0,0,0,.72);color:#fff;font:14px/1.4 "Press Start 2P",monospace;text-align:center;cursor:pointer}' +
      '#gh-pause b{font-size:22px;letter-spacing:.1em}#gh-pause span{font-size:10px;opacity:.8}';
    document.head.appendChild(style);
    overlay = document.createElement('div');
    overlay.id = 'gh-pause';
    overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-label', 'Game paused');
    overlay.innerHTML = '<b>PAUSED</b><span>Press P or Esc, or tap, to resume</span>';
    overlay.addEventListener('click', () => GameHub.resume());
    document.body.appendChild(overlay);
    return overlay;
  }
  GameHub.pause = function () {
    if (!hooks || GameHub.paused || !hooks.isRunning()) return;
    GameHub.paused = true; hooks.pause(); ensureOverlay().style.display = 'flex';
  };
  GameHub.resume = function () {
    if (!hooks || !GameHub.paused) return;
    GameHub.paused = false; hooks.resume(); ensureOverlay().style.display = 'none';
  };
  GameHub.togglePause = () => (GameHub.paused ? GameHub.resume() : GameHub.pause());

  /** Register pause behaviour: { isRunning(): bool, pause(): void, resume(): void } */
  GameHub.pausable = function (h) {
    hooks = h;
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); GameHub.togglePause(); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) GameHub.pause(); });
    addEventListener('blur', () => GameHub.pause());
  };

  window.GameHub = GameHub;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderNav);
  else renderNav();
})();
