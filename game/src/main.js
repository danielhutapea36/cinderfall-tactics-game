// Cinderfall Tactics — wiring. Owns the canvas, the animation loop, the
// screen-reader status line, and the ?shot= staging hook. All rules live in
// tactics.js, all drawing in render.js, all input in input.js.

import { BEST_KEY, VIEW } from './config.js';
import { checkEnd, newRun } from './tactics.js';
import { draw } from './render.js';
import { clickTile, handleKey, makeUi, tileFromEvent } from './input.js';
import { shotFromUrl, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const SEED = 7;
let run = newRun(SEED);
let ui = makeUi();

// A ?shot= URL stages a deterministic moment for screenshots.
const staged = shotFromUrl(new URL(window.location.href));
if (staged) {
  run = stageShot(staged.shot, staged.seed);
  ui = makeUi();
  const first = run.units.find((u) => u.side === 'player' && u.hp > 0);
  if (first && run.screen === 'play') {
    ui.selected = first;
    ui.cursor = { x: first.x, y: first.y };
  }
  document.title = `Cinderfall Tactics — shot ${staged.shot}`;
} else {
  log('Welcome to Cinderfall Tactics. Press Space to begin.');
}

function announce(text) {
  statusEl.textContent = text;
}

function log(text) {
  run.log.push(text);
  if (run.log.length > 7) run.log.shift();
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

canvas.addEventListener('click', (event) => {
  if (run.screen === 'title') {
    run.screen = 'play';
    announce('Mission 1: First Cinders. Your move.');
    return;
  }
  if (run.screen === 'win' || run.screen === 'lose') {
    restart();
    return;
  }
  clickTile(run, ui, tileFromEvent(canvas, event), announce);
});

canvas.addEventListener('mousemove', (event) => {
  const tile = tileFromEvent(canvas, event);
  if (tile) ui.cursor = tile;
});

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', ' '].includes(event.key)) {
    event.preventDefault();
  }
  const result = handleKey(run, ui, event, announce);
  if (result === 'restart') restart();
});

function restart() {
  run = newRun(SEED);
  ui = makeUi();
  run.screen = 'play';
  announce('A new run begins. Mission 1: First Cinders.');
}

// Floats rise and fade; the loop also keeps the best score stored.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const f of run.floats) f.life -= dt * 1.4;
  run.floats = run.floats.filter((f) => f.life > 0);
  if (run.banner && Date.now() > run.banner.until) {
    run.banner = null;
    if (run.screen === 'clear') run.screen = 'play';
  }
  const best = Number(localStorage.getItem(BEST_KEY) || 0);
  if (run.score > best) localStorage.setItem(BEST_KEY, String(run.score));
  draw(ctx, run, ui, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for headless play-tests: the test drives the game through these.
window.__cinderfall = {
  get run() { return run; },
  get ui() { return ui; },
  clickTile(tile) { clickTile(run, ui, tile, announce); },
  key(key) { return handleKey(run, ui, { key, preventDefault() {} }, announce); },
  restart,
  checkEnd() { return checkEnd(run); },
};
