# cinderfall-tactics-game

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/danielhutapea36/cinderfall-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/danielhutapea36/cinderfall-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Cinderfall Tactics** — a turn-based tactics game: command a squad of four
heroes (Knight, Archer, Mage, Cleric) across five burning battlefields
against the ember horde. Original 2D canvas game, no dependencies, no network
requests, all art and sound made in code.

## How it plays

- 12×9 grid, five missions from **First Cinders** to **The Cinder Lord**.
- Each unit moves once and acts once per round. Blue tiles are moves, red
  tiles are strikes (with a damage preview on the target), green tiles are
  the Cleric's mends.
- Terrain changes the plan: forest gives +1 defence, rock blocks movement,
  ember tiles scorch −2 HP to anyone who ends a move on them.
- The Mage's bolts splash embers onto enemies beside her target; the Hexer
  eats through half your armour. A greedy enemy AI strikes the weakest
  target in range, or walks up to the nearest hero.
- Score for damage, kills, cleared missions and surviving heroes; your best
  run is kept in localStorage.

## Controls

Mouse/touch click, or keyboard: Arrows/WASD move the cursor, Enter
select/act, Esc cancel, Tab next unit, X wait, E/Space end turn, P pause,
H help, M mute, R restart after victory or defeat.

## Play it

Serve `game/` with any static server — no build step:

```sh
node serve.ts   # then open http://localhost:8080
```

Screenshots are staged deterministically with `?shot=start|battle|ability|win&seed=7`
(see `shots.json`); a rules-playing autopilot drives the game to each moment.

## Files

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output`
  and writes `/output/dossier.json` with the kit's `buildDossier`.
- `game/index.html`, `game/src/*.js` — the game itself (config, tactics,
  render, input, audio, shots, main).
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `screenshots/` — four real renders of the game running in a browser.
