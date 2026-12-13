// Cinderfall Tactics — everything on the canvas. One draw per animation
// frame: the board, the units, the overlays, then the side panel. Screens
// (title, help, pause, victory, defeat) are drawn over the board only, so
// the side panel stays readable underneath.

import { BOARD, CLASSES, COLOURS, PANEL, VIEW } from './config.js';
import { TILE, aliveEnemies, alivePlayers, missionOf, moveRange, actionTargets, previewDamage, turnOrder } from './tactics.js';

const TILE_GLYPH = { [TILE.forest]: '♣', [TILE.rock]: '▲', [TILE.ember]: '✦' };

function tileXY(x, y) {
  return { px: BOARD.x + x * BOARD.tile, py: BOARD.y + y * BOARD.tile };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

function drawTile(ctx, run, x, y) {
  const { px, py } = tileXY(x, y);
  const t = BOARD.tile;
  const tile = run.terrain[y][x];
  ctx.fillStyle = (x + y) % 2 === 0 ? COLOURS.tileA : COLOURS.tileB;
  ctx.fillRect(px, py, t, t);
  if (tile === TILE.forest) {
    ctx.fillStyle = COLOURS.forest;
    ctx.fillRect(px + 3, py + 3, t - 6, t - 6);
    ctx.fillStyle = COLOURS.forestEdge;
    ctx.font = '22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TILE_GLYPH[tile], px + t / 2, py + t / 2 + 1);
  } else if (tile === TILE.rock) {
    ctx.fillStyle = COLOURS.rock;
    ctx.beginPath();
    ctx.moveTo(px + t / 2, py + 10);
    ctx.lineTo(px + t - 10, py + t - 10);
    ctx.lineTo(px + 10, py + t - 10);
    ctx.closePath();
    ctx.fill();
  } else if (tile === TILE.ember) {
    ctx.fillStyle = COLOURS.ember;
    ctx.fillRect(px + 3, py + 3, t - 6, t - 6);
    ctx.fillStyle = COLOURS.emberGlow;
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TILE_GLYPH[tile], px + t / 2, py + t / 2 + 1);
  }
  ctx.strokeStyle = COLOURS.grid;
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
}

function drawUnit(ctx, run, unit, now) {
  const { px, py } = tileXY(unit.x, unit.y);
  const t = BOARD.tile;
  const cx = px + t / 2;
  const cy = py + t / 2;
  const cls = CLASSES[unit.kind];
  const bob = unit.side === 'enemy' ? Math.sin(now / 300 + unit.id) * 2 : 0;
  // Shadow disc.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, py + t - 10, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a coloured disc with a darker rim and the class glyph.
  ctx.fillStyle = cls.colour;
  ctx.beginPath();
  ctx.arc(cx, cy + bob, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = unit.side === 'player' ? COLOURS.playerRing : COLOURS.enemyRing;
  ctx.stroke();
  ctx.fillStyle = '#1a120c';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cls.glyph, cx, cy + bob + 1);
  // Health bar above the disc.
  bar(ctx, px + 12, py + 4, t - 24, 6, unit.hp / unit.maxHp, unit.side === 'player' ? '#7be495' : '#ff6b5e', 'rgba(0,0,0,0.55)');
  // Spent flags: a dim dot when the unit has moved, another when it has acted.
  ctx.fillStyle = unit.moved ? '#8a7a63' : COLOURS.cursor;
  ctx.beginPath();
  ctx.arc(px + 10, py + t - 10, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = unit.acted ? '#8a7a63' : COLOURS.cursor;
  ctx.beginPath();
  ctx.arc(px + 22, py + t - 10, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawOverlays(ctx, run, ui) {
  const sel = ui.selected;
  if (!sel || sel.side !== 'player' || run.phase !== 'player') return;
  if (!sel.moved) {
    ctx.fillStyle = COLOURS.moveTile;
    for (const t of moveRange(run, sel)) {
      const { px, py } = tileXY(t.x, t.y);
      ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
    }
  }
  if (!sel.acted) {
    for (const target of actionTargets(run, sel)) {
      const { px, py } = tileXY(target.x, target.y);
      ctx.fillStyle = sel.kind === 'cleric' ? COLOURS.healTile : COLOURS.attackTile;
      ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
      // Damage preview: what this strike would do, right on the target.
      if (sel.kind !== 'cleric') {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`-${previewDamage(run, sel, target)}`, px + BOARD.tile / 2, py + 12);
      } else {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+6', px + BOARD.tile / 2, py + 12);
      }
    }
  }
  // Selection ring and keyboard cursor.
  const cur = ui.cursor;
  const ring = sel ? { x: sel.x, y: sel.y } : cur;
  const { px, py } = tileXY(ring.x, ring.y);
  ctx.strokeStyle = COLOURS.cursor;
  ctx.lineWidth = 3;
  ctx.strokeRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
  if (cur.x !== ring.x || cur.y !== ring.y) {
    ctx.strokeStyle = 'rgba(255,209,102,0.55)';
    ctx.lineWidth = 2;
    const c = tileXY(cur.x, cur.y);
    ctx.strokeRect(c.px + 5, c.py + 5, BOARD.tile - 10, BOARD.tile - 10);
  }
}

function drawFloats(ctx, run) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of run.floats) {
    const { px, py } = tileXY(f.x, f.y);
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = f.kind === 'heal' ? COLOURS.floatHeal : f.kind === 'miss' ? COLOURS.floatMiss : COLOURS.floatDamage;
    ctx.fillText(f.text, px + BOARD.tile / 2, py + 18 - (1 - f.life) * 26);
  }
  ctx.globalAlpha = 1;
}

function drawHeader(ctx, run) {
  const mission = missionOf(run);
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Mission ${run.missionIndex + 1} of 5: ${mission.name}`, BOARD.x, 34);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`Round ${run.round}  •  Score ${run.score}`, BOARD.x + BOARD.cols * BOARD.tile, 34);
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '14px sans-serif';
  ctx.fillText(run.phase === 'player' ? 'Your move — click one of your units' : 'The ember horde moves…', BOARD.x + BOARD.cols * BOARD.tile, 52);
}

function drawPanel(ctx, run, ui) {
  const { x, y, width, height } = PANEL;
  ctx.fillStyle = COLOURS.panel;
  roundRect(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  let cy = y + 14;
  const pad = 16;

  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Turn order', x + pad, cy + 12);
  cy += 34;
  for (const u of turnOrder(run).slice(0, 9)) {
    const cls = CLASSES[u.kind];
    ctx.fillStyle = cls.colour;
    ctx.beginPath();
    ctx.arc(x + pad + 8, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = u.side === 'player' ? COLOURS.text : '#f0b0a0';
    ctx.font = '15px sans-serif';
    const tag = ui.selected && ui.selected.id === u.id ? '  ◀' : '';
    ctx.fillText(`${u.name}  ${u.hp}/${u.maxHp} HP${tag}`, x + pad + 22, cy + 5);
    ctx.fillStyle = COLOURS.faint;
    ctx.textAlign = 'right';
    ctx.fillText(u.side === 'player' ? 'ally' : 'foe', x + width - pad, cy + 5);
    ctx.textAlign = 'left';
    cy += 24;
  }
  cy += 10;

  // Selected-unit card.
  const sel = ui.selected;
  ctx.fillStyle = COLOURS.panelEdge;
  ctx.fillRect(x + pad, cy, width - pad * 2, 1);
  cy += 22;
  if (sel) {
    const cls = CLASSES[sel.kind];
    ctx.fillStyle = cls.colour;
    ctx.beginPath();
    ctx.arc(x + pad + 14, cy + 12, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a120c';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cls.glyph, x + pad + 14, cy + 17);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`${sel.name} — ${sel.hp}/${sel.maxHp} HP`, x + pad + 34, cy + 10);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '14px sans-serif';
    ctx.fillText(`Move ${cls.move}  •  Range ${cls.range}  •  Damage ${cls.dmg}  •  Defence ${cls.def}`, x + pad + 34, cy + 30);
    cy += 52;
    wrapText(ctx, cls.blurb, x + pad, cy, width - pad * 2, 18, '14px sans-serif', COLOURS.dim);
    cy += 40;
    ctx.fillStyle = COLOURS.faint;
    ctx.font = '13px sans-serif';
    ctx.fillText(sel.moved ? 'Moved ✓' : 'Has not moved', x + pad, cy);
    ctx.fillText(sel.acted ? 'Acted ✓' : 'Has not acted', x + pad + 130, cy);
    cy += 24;
  } else {
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '14px sans-serif';
    ctx.fillText('Click one of your units to see it here.', x + pad, cy + 8);
    cy += 30;
  }

  // Battle log.
  ctx.fillStyle = COLOURS.panelEdge;
  ctx.fillRect(x + pad, cy, width - pad * 2, 1);
  cy += 22;
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('Battle log', x + pad, cy);
  cy += 22;
  ctx.font = '13.5px sans-serif';
  for (const line of run.log.slice(-6)) {
    ctx.fillStyle = COLOURS.dim;
    wrapText(ctx, line, x + pad, cy, width - pad * 2, 17, '13.5px sans-serif', COLOURS.dim);
    cy += 17;
  }

  // Footer: score, best, controls hint.
  const best = Number(localStorage.getItem('cinderfall-tactics-best') || 0);
  ctx.fillStyle = COLOURS.faint;
  ctx.font = '13px sans-serif';
  ctx.fillText(`Score ${run.score}  •  Kills ${run.kills}  •  Best ${Math.max(best, run.score)}`, x + pad, y + height - 34);
  ctx.fillText('Enter select  •  E end turn  •  X wait  •  H help  •  M mute', x + pad, y + height - 14);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, font, colour) {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

function drawScreenOverlay(ctx, run, ui) {
  // Overlays cover the board area only; the panel stays visible. They start
  // at the board's top edge so the header line above it is never covered.
  const bx = BOARD.x - 8;
  const by = BOARD.y;
  const bw = BOARD.cols * BOARD.tile + 16;
  const bh = BOARD.rows * BOARD.tile;
  const cx = bx + bw / 2;
  ctx.fillStyle = 'rgba(12, 8, 5, 0.88)';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (run.screen === 'title') {
    ctx.fillStyle = COLOURS.emberGlow;
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('CINDERFALL', cx, by + 130);
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('TACTICS', cx, by + 182);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '17px sans-serif';
    ctx.fillText('Command four heroes across five burning battlefields.', cx, by + 228);
    ctx.fillText('Outwit the ember horde — every tile, every turn, matters.', cx, by + 254);
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Press Space or click to begin', cx, by + 320);
    ctx.fillStyle = COLOURS.faint;
    ctx.font = '15px sans-serif';
    ctx.fillText('Mouse or arrows + Enter to move and strike  •  H for help  •  M to mute', cx, by + 356);
    ctx.fillText('Forest shelters (+1 defence)  •  Rock blocks  •  Embers scorch (−2 HP)', cx, by + 382);
  } else if (run.screen === 'help') {
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('How to play', cx, by + 70);
    const lines = [
      'Click one of your units, then click a blue tile to move.',
      'Click a red tile to strike — the number shows the damage first.',
      'The Cleric mends allies on green tiles instead of striking.',
      'The Mage splashes embers onto enemies beside her target.',
      'Forest gives +1 defence. Rock blocks movement. Embers scorch −2 HP.',
      'Each unit moves once and acts once per round. End your turn with E.',
      '',
      'Keys: Arrows/WASD move the cursor  •  Enter select / act',
      'Esc cancel  •  Tab next unit  •  X wait  •  E/Space end turn',
      'P pause  •  H help  •  M mute',
    ];
    ctx.font = '16px sans-serif';
    ctx.fillStyle = COLOURS.dim;
    lines.forEach((line, i) => ctx.fillText(line, cx, by + 112 + i * 28));
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Press H or Esc to return', cx, by + 112 + lines.length * 28 + 10);
  } else if (run.screen === 'paused') {
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('Paused', cx, by + 220);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '17px sans-serif';
    ctx.fillText('Press P to carry on.', cx, by + 262);
  } else if (run.screen === 'win') {
    ctx.fillStyle = COLOURS.emberGlow;
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('THE CINDER LORD FALLS', cx, by + 180);
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`Victory! Final score ${run.score} — ${run.kills} foes felled.`, cx, by + 236);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '17px sans-serif';
    const best = Number(localStorage.getItem('cinderfall-tactics-best') || 0);
    ctx.fillText(best >= run.score && run.score > 0 ? `Best run: ${best}` : 'A new best run!', cx, by + 272);
    ctx.fillText('Press R to play again.', cx, by + 310);
  } else if (run.screen === 'lose') {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('THE SQUAD HAS FALLEN', cx, by + 180);
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`The embers take mission ${run.missionIndex + 1}. Score ${run.score}.`, cx, by + 236);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '17px sans-serif';
    ctx.fillText('Press R to try again.', cx, by + 276);
  }
  if (run.banner && Date.now() < run.banner.until) {
    ctx.fillStyle = 'rgba(12, 8, 5, 0.85)';
    roundRect(ctx, cx - 260, by + 60, 520, 92, 10);
    ctx.fill();
    ctx.strokeStyle = COLOURS.emberGlow;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLOURS.emberGlow;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(run.banner.text, cx, by + 100);
    ctx.fillStyle = COLOURS.text;
    ctx.font = '15px sans-serif';
    ctx.fillText(run.banner.sub, cx, by + 130);
  }
}

/** Draw one frame. `ui` carries the selection and cursor (input-owned). */
export function draw(ctx, run, ui, now) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = COLOURS.bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawHeader(ctx, run);
  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) drawTile(ctx, run, x, y);
  }
  drawOverlays(ctx, run, ui);
  const order = [...run.units].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const u of order) {
    if (u.hp > 0) drawUnit(ctx, run, u, now);
  }
  drawFloats(ctx, run);
  drawPanel(ctx, run, ui);
  if (run.screen !== 'play' && run.screen !== 'clear') drawScreenOverlay(ctx, run, ui);
  else if (run.banner && Date.now() < run.banner.until) drawScreenOverlay(ctx, run, ui);
}
