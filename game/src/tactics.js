// Cinderfall Tactics — the rules. Pure state and logic, no drawing and no
// input here: the renderer reads this state, input calls these functions.
// A game is a board of tiles, a list of units, and a phase ('player' or
// 'enemy'). Each unit moves once and acts once per round.

import {
  BOARD, CLASSES, EMBER_SCORCH, ENEMY_SPAWNS, FOREST_DEF_BONUS,
  HEAL_AMOUNT, MAGE_SPLASH, MISSIONS, PLAYER_SPAWNS, SCORE,
} from './config.js';
import { intBetween, makeRng, shuffled } from './random.js';

export const TILE = { plain: 0, forest: 1, rock: 2, ember: 3 };

let nextUnitId = 1;

/** Chebyshev distance between two tiles (diagonals count as one step). */
export function dist(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function makeUnit(kind, side, x, y) {
  const def = CLASSES[kind];
  return {
    id: nextUnitId++, kind, side, x, y,
    hp: def.hp, maxHp: def.hp,
    moved: false, acted: false,
    name: def.label,
  };
}

/** Build one mission's map: rocks block, forests shelter, embers scorch. */
export function buildTerrain(missionIndex) {
  const mission = MISSIONS[missionIndex];
  const rng = makeRng(mission.seed);
  const tiles = [];
  for (let y = 0; y < BOARD.rows; y++) {
    const row = [];
    for (let x = 0; x < BOARD.cols; x++) row.push(TILE.plain);
    tiles.push(row);
  }
  // Keep the two spawn columns and the middle corridor clear.
  const clear = (x, y) => x <= 2 || x >= 9 || (x >= 5 && x <= 6 && y >= 3 && y <= 5);
  const scatter = (kind, count) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < 400) {
      const x = intBetween(rng, 0, BOARD.cols - 1);
      const y = intBetween(rng, 0, BOARD.rows - 1);
      if (clear(x, y) || tiles[y][x] !== TILE.plain) continue;
      tiles[y][x] = kind;
      placed++;
    }
  };
  scatter(TILE.forest, 7 + missionIndex);
  scatter(TILE.rock, 4 + Math.floor(missionIndex / 2));
  scatter(TILE.ember, 4 + missionIndex);
  return tiles;
}

/** Start a fresh run: mission 1, full squad, zero score. */
export function newRun(seed = 7) {
  nextUnitId = 1;
  const run = {
    seed,
    missionIndex: 0,
    round: 1,
    phase: 'player',
    score: 0,
    kills: 0,
    damageDealt: 0,
    units: [],
    terrain: buildTerrain(0),
    log: [],
    floats: [],
    screen: 'title', // title | play | help | paused | clear | win | lose
    banner: null, // { text, sub, until } — a transient message over the board
    winner: null,
  };
  spawnMission(run);
  return run;
}

function spawnMission(run) {
  const mission = MISSIONS[run.missionIndex];
  const squad = ['knight', 'archer', 'mage', 'cleric'];
  // Survivors carry their health into the next mission; the fallen stay fallen.
  const survivors = run.units.filter((u) => u.side === 'player');
  const fresh = [];
  squad.forEach((kind, i) => {
    const old = survivors.find((u) => u.kind === kind);
    const spot = PLAYER_SPAWNS[i];
    if (old) {
      old.x = spot.x; old.y = spot.y; old.moved = false; old.acted = false;
      fresh.push(old);
    } else if (run.missionIndex === 0) {
      fresh.push(makeUnit(kind, 'player', spot.x, spot.y));
    }
  });
  const foes = mission.foes.map((kind, i) => {
    const spot = ENEMY_SPAWNS[i % ENEMY_SPAWNS.length];
    return makeUnit(kind, 'enemy', spot.x, spot.y);
  });
  run.units = [...fresh, ...foes];
  run.terrain = buildTerrain(run.missionIndex);
  run.round = 1;
  run.phase = 'player';
}

export function missionOf(run) {
  return MISSIONS[run.missionIndex];
}

export function unitAt(run, x, y) {
  return run.units.find((u) => u.x === x && u.y === y && u.hp > 0) ?? null;
}

export function inBounds(x, y) {
  return x >= 0 && x < BOARD.cols && y >= 0 && y < BOARD.rows;
}

export function isRock(run, x, y) {
  return run.terrain[y][x] === TILE.rock;
}

export function tileDefBonus(run, x, y) {
  return run.terrain[y][x] === TILE.forest ? FOREST_DEF_BONUS : 0;
}

/** Tiles the unit can walk to this turn (BFS, blocked by rock and units). */
export function moveRange(run, unit) {
  const cls = CLASSES[unit.kind];
  const seen = new Map();
  const key = (x, y) => `${x},${y}`;
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  seen.set(key(unit.x, unit.y), 0);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny) || isRock(run, nx, ny)) continue;
      if (unitAt(run, nx, ny)) continue;
      const nk = key(nx, ny);
      if (seen.has(nk)) continue;
      if (cur.cost + 1 > cls.move) continue;
      seen.set(nk, cur.cost + 1);
      queue.push({ x: nx, y: ny, cost: cur.cost + 1 });
    }
  }
  seen.delete(key(unit.x, unit.y));
  return [...seen.keys()].map((k) => {
    const [x, y] = k.split(',').map(Number);
    return { x, y };
  });
}

/** Enemies (or allies, for the Cleric) the unit can act on from its tile. */
export function actionTargets(run, unit) {
  const cls = CLASSES[unit.kind];
  return run.units.filter((u) => {
    if (u.hp <= 0) return false;
    if (unit.kind === 'cleric') return u.side === 'player' && u.id !== unit.id && u.hp < u.maxHp;
    return u.side !== unit.side;
  }).filter((u) => dist(unit, u) <= cls.range);
}

/** Predicted damage of `attacker` hitting `target`, before it happens. */
export function previewDamage(run, attacker, target) {
  const cls = CLASSES[attacker.kind];
  let dmg = cls.dmg;
  if (attacker.kind === 'hexer') {
    // A hex bolt eats through half the target's armour.
    dmg -= Math.floor((CLASSES[target.kind].def + tileDefBonus(run, target.x, target.y)) / 2);
  } else {
    dmg -= CLASSES[target.kind].def + tileDefBonus(run, target.x, target.y);
  }
  return Math.max(1, dmg);
}

function addFloat(run, x, y, text, kind) {
  run.floats.push({ x, y, text, kind, life: 1 });
}

export function log(run, text) {
  run.log.push(text);
  if (run.log.length > 7) run.log.shift();
}

/** Move a unit to a tile in its move range. Returns true when it moved. */
export function moveUnit(run, unit, x, y) {
  if (run.phase !== 'player' || unit.side !== 'player' || unit.moved) return false;
  if (!moveRange(run, unit).some((t) => t.x === x && t.y === y)) return false;
  unit.x = x;
  unit.y = y;
  unit.moved = true;
  if (run.terrain[y][x] === TILE.ember) {
    unit.hp = Math.max(0, unit.hp - EMBER_SCORCH);
    addFloat(run, x, y, `-${EMBER_SCORCH} ember`, 'damage');
    log(run, `${unit.name} is scorched by the embers (-${EMBER_SCORCH}).`);
    if (unit.hp <= 0) log(run, `${unit.name} falls to the embers.`);
  }
  return true;
}

/** Strike or mend. Returns a short description of what happened, or null. */
export function actOn(run, unit, target) {
  if (run.phase !== 'player' || unit.side !== 'player' || unit.acted) return null;
  if (!actionTargets(run, unit).some((u) => u.id === target.id)) return null;
  unit.acted = true;
  if (unit.kind === 'cleric' && target.side === 'player') {
    const healed = Math.min(HEAL_AMOUNT, target.maxHp - target.hp);
    target.hp += healed;
    addFloat(run, target.x, target.y, `+${healed}`, 'heal');
    const text = `Cleric mends ${target.name} for ${healed}.`;
    log(run, text);
    return text;
  }
  const dmg = previewDamage(run, unit, target);
  target.hp = Math.max(0, target.hp - dmg);
  run.score += dmg * SCORE.damage;
  run.damageDealt += dmg;
  addFloat(run, target.x, target.y, `-${dmg}`, 'damage');
  let text = `${unit.name} struck ${target.name} for ${dmg}.`;
  if (unit.kind === 'mage') {
    // Embers splash onto enemies standing beside the target.
    for (const other of run.units) {
      if (other.id === target.id || other.side !== 'enemy' || other.hp <= 0) continue;
      if (dist(other, target) === 1) {
        other.hp = Math.max(0, other.hp - MAGE_SPLASH);
        addFloat(run, other.x, other.y, `-${MAGE_SPLASH}`, 'damage');
        text += ` (splash ${MAGE_SPLASH} to ${other.name})`;
      }
    }
  }
  if (target.hp <= 0) {
    run.kills++;
    run.score += SCORE.kill;
    text += ` ${target.name} falls!`;
  }
  log(run, text);
  return text;
}

/** The unit waits: done moving and acting this round. */
export function waitUnit(run, unit) {
  unit.moved = true;
  unit.acted = true;
}

export function alivePlayers(run) {
  return run.units.filter((u) => u.side === 'player' && u.hp > 0);
}

export function aliveEnemies(run) {
  return run.units.filter((u) => u.side === 'enemy' && u.hp > 0);
}

function refreshTurn(run) {
  for (const u of run.units) {
    u.moved = false;
    u.acted = false;
  }
}

/** End the player's phase: the enemy warband takes its turn, then a new round. */
export function endPlayerTurn(run) {
  if (run.phase !== 'player') return;
  run.phase = 'enemy';
  enemyTurn(run);
  // A mission cleared by the enemy's own ember scorch still ends the round
  // cleanly: the 'clear' screen is a banner over the board, not a stop.
  if (run.screen === 'play' || run.screen === 'clear') {
    if (run.screen === 'clear') run.screen = 'play';
    run.phase = 'player';
    run.round++;
    refreshTurn(run);
    log(run, `— Round ${run.round} — your move.`);
  }
}

/** The greedy enemy AI: hit the weakest target in reach, else walk closer. */
export function enemyTurn(run) {
  const rng = makeRng(run.seed * 1000 + run.missionIndex * 97 + run.round);
  const foes = shuffled(rng, aliveEnemies(run));
  for (const foe of foes) {
    if (foe.hp <= 0) continue;
    const cls = CLASSES[foe.kind];
    const inReach = alivePlayers(run).filter((p) => dist(foe, p) <= cls.range);
    if (inReach.length > 0) {
      // Strike the weakest target in range.
      const target = inReach.sort((a, b) => a.hp - b.hp || a.id - b.id)[0];
      const dmg = previewDamage(run, foe, target);
      target.hp = Math.max(0, target.hp - dmg);
      addFloat(run, target.x, target.y, `-${dmg}`, 'damage');
      log(run, `${foe.name} struck ${target.name} for ${dmg}.`);
      if (target.hp <= 0) log(run, `${target.name} falls!`);
      continue;
    }
    // Walk toward the nearest player unit, as far as the move allows.
    const players = alivePlayers(run);
    if (players.length === 0) break;
    const nearest = players.sort((a, b) => dist(foe, a) - dist(foe, b) || a.id - b.id)[0];
    const steps = reachableSteps(run, foe, nearest);
    if (steps.length > 0) {
      const step = steps[steps.length - 1];
      foe.x = step.x;
      foe.y = step.y;
      if (run.terrain[step.y][step.x] === TILE.ember) {
        foe.hp = Math.max(0, foe.hp - EMBER_SCORCH);
        addFloat(run, step.x, step.y, `-${EMBER_SCORCH} ember`, 'damage');
        if (foe.hp <= 0) log(run, `${foe.name} is scorched by the embers.`);
      }
      // A foe that walked into range strikes at once.
      if (dist(foe, nearest) <= cls.range && nearest.hp > 0) {
        const dmg = previewDamage(run, foe, nearest);
        nearest.hp = Math.max(0, nearest.hp - dmg);
        addFloat(run, nearest.x, nearest.y, `-${dmg}`, 'damage');
        log(run, `${foe.name} struck ${nearest.name} for ${dmg}.`);
        if (nearest.hp <= 0) log(run, `${nearest.name} falls!`);
      }
    }
  }
}

/** The shortest walkable path (BFS) from a foe toward a target tile. */
function reachableSteps(run, foe, target) {
  const cls = CLASSES[foe.kind];
  const key = (x, y) => `${x},${y}`;
  const prev = new Map();
  const queue = [{ x: foe.x, y: foe.y }];
  prev.set(key(foe.x, foe.y), null);
  let best = null;
  while (queue.length > 0) {
    const cur = queue.shift();
    const d = dist(cur, target);
    if (best === null || d < best.d) best = { ...cur, d };
    if (Math.abs(cur.x - foe.x) + Math.abs(cur.y - foe.y) >= cls.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny) || isRock(run, nx, ny) || prev.has(key(nx, ny))) continue;
      if (unitAt(run, nx, ny) && !(nx === foe.x && ny === foe.y)) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!best || (best.x === foe.x && best.y === foe.y)) return [];
  const path = [];
  let cur = best;
  while (cur && !(cur.x === foe.x && cur.y === foe.y)) {
    path.unshift(cur);
    cur = prev.get(key(cur.x, cur.y));
  }
  return path.slice(0, cls.move);
}

/** Check whether the mission (or the run) has ended; advance if it has. */
export function checkEnd(run) {
  if (aliveEnemies(run).length === 0) {
    const survivors = alivePlayers(run).length;
    run.score += SCORE.mission + survivors * SCORE.survivor;
    log(run, `Mission clear! +${SCORE.mission} and +${survivors * SCORE.survivor} for survivors.`);
    if (run.missionIndex >= MISSIONS.length - 1) {
      run.screen = 'win';
      run.winner = 'player';
    } else {
      run.missionIndex++;
      spawnMission(run);
      run.screen = 'clear';
      run.banner = { text: missionOf(run).name, sub: missionOf(run).brief, until: Date.now() + 2600 };
    }
    return true;
  }
  if (alivePlayers(run).length === 0) {
    run.screen = 'lose';
    run.winner = 'enemy';
    return true;
  }
  return false;
}

/** Units in turn order: players first by speed, then enemies by speed. */
export function turnOrder(run) {
  const bySpeed = (a, b) => CLASSES[b.kind].speed - CLASSES[a.kind].speed || a.id - b.id;
  const players = alivePlayers(run).sort(bySpeed);
  const enemies = aliveEnemies(run).sort(bySpeed);
  return [...players, ...enemies];
}
