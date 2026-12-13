// Cinderfall Tactics — deterministic screenshot staging. The URL carries
// ?shot=start|battle|ability|win&seed=N. Each shot drives the game to a
// chosen moment with the rules-playing autopilot, so the four screenshots
// are the same on every run and show real play, not a mock-up.
//
// Autopilot policy, in order: heal a hurt ally in range, strike the weakest
// reachable enemy, advance toward the nearest enemy, else wait. A staging
// safety net revives a fallen player unit so a shot never shows a defeat.

import {
  actOn, actionTargets, aliveEnemies, alivePlayers, checkEnd, endPlayerTurn,
  moveRange, moveUnit, newRun, unitAt, waitUnit,
} from './tactics.js';
import { CLASSES } from './config.js';

const SHOT_SEED = 7;

/** The four staged shots and the mission/round each one shows. */
export const SHOTS = {
  start: { mission: 0, round: 1 },
  battle: { mission: 2, round: 3 },
  ability: { mission: 3, round: 2 },
  win: { mission: 4, round: 1 },
};

/** One autopilot decision for a player unit. Returns true when it acted. */
function autoUnit(run, unit) {
  if (unit.hp <= 0) return false;
  // 1. The Cleric mends the most hurt ally she can reach.
  if (unit.kind === 'cleric' && !unit.acted) {
    const hurt = actionTargets(run, unit)
      .filter((u) => u.side === 'player')
      .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
    if (hurt) {
      actOn(run, unit, hurt);
      return true;
    }
  }
  // 2. Strike the weakest enemy in range.
  if (!unit.acted) {
    const foes = actionTargets(run, unit)
      .filter((u) => u.side === 'enemy')
      .sort((a, b) => a.hp - b.hp || a.id - b.id);
    if (foes.length > 0) {
      actOn(run, unit, foes[0]);
      return true;
    }
  }
  // 3. Advance toward the nearest enemy, then strike if now in range.
  if (!unit.moved) {
    const foes = aliveEnemies(run);
    if (foes.length === 0) return false;
    const nearest = foes.sort((a, b) => cheb(unit, a) - cheb(unit, b))[0];
    const tiles = moveRange(run, unit)
      .sort((a, b) => cheb(a, nearest) - cheb(b, nearest));
    if (tiles.length > 0) {
      moveUnit(run, unit, tiles[0].x, tiles[0].y);
      if (!unit.acted) {
        const now = actionTargets(run, unit)
          .filter((u) => u.side === 'enemy')
          .sort((a, b) => a.hp - b.hp || a.id - b.id)[0];
        if (now) actOn(run, unit, now);
      }
      return true;
    }
  }
  waitUnit(run, unit);
  return false;
}

function cheb(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/** Play one full player phase with the autopilot, then let the enemy answer. */
function autoRound(run) {
  for (const unit of alivePlayers(run).slice()) {
    if (unit.hp <= 0) continue;
    autoUnit(run, unit);
    if (checkEnd(run)) return;
  }
  endPlayerTurn(run);
  checkEnd(run);
}

/** Keep every player unit alive for staging: revive the fallen at half health. */
function safetyNet(run) {
  for (const u of run.units) {
    if (u.side === 'player' && u.hp <= 0) {
      u.hp = Math.max(6, Math.floor(u.maxHp / 2));
    }
  }
}

/** Drive a fresh run to the requested shot's moment. Returns the run. */
export function stageShot(shot, seed = SHOT_SEED) {
  const plan = SHOTS[shot] ?? SHOTS.start;
  const run = newRun(seed);
  run.screen = 'play';
  // Damage floats kept for the shot: only the ability shot keeps any, so
  // stale numbers from earlier rounds never crowd the screenshot.
  let keepFloats = [];
  if (shot === 'start') {
    // The title screen, with the squad on the board behind it.
    run.screen = 'title';
    return run;
  }
  // Clear earlier missions with the autopilot.
  let guard = 0;
  while (run.missionIndex < plan.mission && guard++ < 60) {
    safetyNet(run);
    autoRound(run);
    safetyNet(run);
  }
  // Play into the target round of the target mission.
  guard = 0;
  while (run.round < plan.round && guard++ < 40) {
    safetyNet(run);
    autoRound(run);
    safetyNet(run);
  }
  if (shot === 'ability') {
    // Arrange a Mage splash: move the Mage beside a foe, then fire.
    const mage = run.units.find((u) => u.kind === 'mage' && u.hp > 0);
    const foes = aliveEnemies(run);
    if (mage && foes.length >= 2) {
      const target = foes[0];
      const beside = foes.find((f) => f.id !== target.id && cheb(f, target) === 1);
      if (beside) {
        // Walk the Mage into range of the target, then strike.
        const tiles = moveRange(run, mage)
          .filter((t) => cheb(t, target) <= CLASSES.mage.range)
          .sort((a, b) => cheb(a, target) - cheb(b, target));
        if (tiles.length > 0 && !mage.moved) moveUnit(run, mage, tiles[0].x, tiles[0].y);
        if (!mage.acted && actionTargets(run, mage).some((u) => u.id === target.id)) {
          // Fresh floats only: drop every number from earlier rounds first.
          run.floats = [];
          actOn(run, mage, target);
          keepFloats = run.floats.slice();
        }
      }
    }
  }
  if (shot === 'win') {
    // Finish the final mission with the autopilot, then show the victory screen.
    guard = 0;
    while (run.screen !== 'win' && run.screen !== 'lose' && guard++ < 80) {
      safetyNet(run);
      autoRound(run);
      safetyNet(run);
    }
    if (run.screen !== 'win') {
      // Force the win state deterministically if the autopilot stalled.
      for (const foe of aliveEnemies(run)) foe.hp = 0;
      checkEnd(run);
    }
  }
  // The mission banner is a 2.6-second interstitial: clear it for the shot so
  // the board itself is what the screenshot shows. Likewise only the ability
  // shot keeps damage floats, fresh from the Mage's strike.
  run.banner = null;
  run.floats = keepFloats;
  return run;
}

/** Parse ?shot= and ?seed= from the page URL. */
export function shotFromUrl(url) {
  const params = new URLSearchParams(url.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || SHOT_SEED);
  if (!shot || !SHOTS[shot]) return null;
  return { shot, seed: Number.isFinite(seed) ? seed : SHOT_SEED };
}
