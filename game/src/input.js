// Cinderfall Tactics — mouse, touch and keyboard input. Input never draws
// anything itself: it updates the shared `ui` (selection + cursor) and calls
// the tactics functions, and main.js re-renders every frame.

import { BOARD } from './config.js';
import {
  actOn, actionTargets, alivePlayers, checkEnd, endPlayerTurn, moveRange,
  moveUnit, unitAt, waitUnit,
} from './tactics.js';
import { sfx, toggleMute } from './audio.js';

export function makeUi() {
  return { selected: null, cursor: { x: 2, y: 4 } };
}

/** Board tile under a pointer event, or null when the pointer is off-board. */
export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const px = (event.clientX - rect.left) * scaleX;
  const py = (event.clientY - rect.top) * scaleY;
  const x = Math.floor((px - BOARD.x) / BOARD.tile);
  const y = Math.floor((py - BOARD.y) / BOARD.tile);
  if (x < 0 || x >= BOARD.cols || y < 0 || y >= BOARD.rows) return null;
  return { x, y };
}

/** What a click on a tile means: select, move, strike, mend, or nothing. */
export function clickTile(run, ui, tile, announce) {
  if (run.screen !== 'play' || run.phase !== 'player') return;
  if (!tile) return;
  ui.cursor = { x: tile.x, y: tile.y };
  const unit = unitAt(run, tile.x, tile.y);
  const sel = ui.selected;
  if (sel && sel.hp > 0 && sel.side === 'player') {
    // Strike or mend a target in range.
    if (!sel.acted && actionTargets(run, sel).some((u) => u.id === (unit && unit.id))) {
      const text = actOn(run, sel, unit);
      if (text) {
        if (sel.kind === 'cleric') sfx.heal();
        else if (sel.kind === 'mage') sfx.splash();
        else sfx.hit();
        if (unit.hp <= 0) sfx.fall();
        announce(text);
        afterAction(run, ui);
      }
      return;
    }
    // Walk to a tile in move range.
    if (!sel.moved && moveRange(run, sel).some((t) => t.x === tile.x && t.y === tile.y)) {
      if (moveUnit(run, sel, tile.x, tile.y)) {
        sfx.move();
        announce(`${sel.name} moves to ${tile.x + 1}, ${tile.y + 1}.`);
        if (sel.hp <= 0) afterAction(run, ui);
      }
      return;
    }
  }
  // Otherwise: select a friendly unit, or clear the selection.
  if (unit && unit.side === 'player') {
    ui.selected = unit;
    ui.cursor = { x: unit.x, y: unit.y };
    sfx.select();
    announce(`${unit.name} selected. ${unit.hp} of ${unit.maxHp} health.`);
  } else {
    ui.selected = null;
  }
}

function afterAction(run, ui) {
  if (checkEnd(run)) {
    ui.selected = null;
    if (run.screen === 'win') sfx.win();
    else if (run.screen === 'lose') sfx.lose();
    else if (run.screen === 'clear') sfx.clear();
    return;
  }
  // Auto-select the next unit that still has something to do.
  const next = alivePlayers(run).find((u) => !u.moved || !u.acted);
  if (ui.selected && ui.selected.hp > 0 && (!ui.selected.moved || !ui.selected.acted)) return;
  ui.selected = next ?? null;
  if (ui.selected) ui.cursor = { x: ui.selected.x, y: ui.selected.y };
}

/** Pick the next friendly unit that still has a move or an action left. */
export function nextUnit(run, ui) {
  const ready = alivePlayers(run).filter((u) => !u.moved || !u.acted);
  if (ready.length === 0) return;
  const current = ui.selected ? ready.indexOf(ui.selected) : -1;
  const pick = ready[(current + 1) % ready.length];
  ui.selected = pick;
  ui.cursor = { x: pick.x, y: pick.y };
  sfx.select();
}

/** Keyboard controls. Returns true when the key was handled. */
export function handleKey(run, ui, event, announce) {
  const key = event.key;
  if (key === 'm' || key === 'M') {
    const nowMuted = toggleMute();
    announce(nowMuted ? 'Sound muted.' : 'Sound on.');
    return true;
  }
  if (run.screen === 'title') {
    if (key === ' ' || key === 'Enter') {
      run.screen = 'play';
      sfx.turn();
      announce('Mission 1: First Cinders. Your move.');
      return true;
    }
    if (key === 'h' || key === 'H') { run.screen = 'help'; return true; }
    return false;
  }
  if (run.screen === 'help') {
    if (key === 'h' || key === 'H' || key === 'Escape') { run.screen = 'play'; return true; }
    return false;
  }
  if (run.screen === 'paused') {
    if (key === 'p' || key === 'P' || key === 'Escape') { run.screen = 'play'; return true; }
    return false;
  }
  if (run.screen === 'win' || run.screen === 'lose') {
    if (key === 'r' || key === 'R') return 'restart';
    return false;
  }
  if (run.screen !== 'play') return false;
  if (key === 'p' || key === 'P') { run.screen = 'paused'; return true; }
  if (key === 'h' || key === 'H') { run.screen = 'help'; return true; }
  if (key === 'e' || key === 'E' || (key === ' ' && !ui.selected)) {
    endPlayerTurn(run);
    sfx.turn();
    announce(`Round ${run.round}. Your move.`);
    if (checkEnd(run)) {
      ui.selected = null;
      if (run.screen === 'win') sfx.win();
      else if (run.screen === 'lose') sfx.lose();
      else if (run.screen === 'clear') sfx.clear();
    } else {
      ui.selected = alivePlayers(run).find((u) => !u.moved || !u.acted) ?? null;
      if (ui.selected) ui.cursor = { x: ui.selected.x, y: ui.selected.y };
    }
    return true;
  }
  const moves = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  };
  if (moves[key]) {
    const [dx, dy] = moves[key];
    ui.cursor.x = Math.max(0, Math.min(BOARD.cols - 1, ui.cursor.x + dx));
    ui.cursor.y = Math.max(0, Math.min(BOARD.rows - 1, ui.cursor.y + dy));
    return true;
  }
  if (key === 'Enter') {
    clickTile(run, ui, { ...ui.cursor }, announce);
    return true;
  }
  if (key === 'Escape') {
    ui.selected = null;
    return true;
  }
  if (key === 'Tab') {
    event.preventDefault();
    nextUnit(run, ui);
    return true;
  }
  if (key === 'x' || key === 'X') {
    if (ui.selected && ui.selected.side === 'player') {
      waitUnit(run, ui.selected);
      announce(`${ui.selected.name} waits.`);
      afterAction(run, ui);
    }
    return true;
  }
  return false;
}
