// Cinderfall Tactics — every tuning number, colour and mission in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

// The board is 12 columns by 9 rows of 64px tiles, with a margin around it.
export const BOARD = { cols: 12, rows: 9, tile: 64, x: 24, y: 56 };

// The side panel on the right holds the turn order, the selected unit's card,
// the score and the battle log.
export const PANEL = { x: 816, y: 24, width: 440, height: 672 };

export const COLOURS = {
  bg: '#17120e',
  boardEdge: '#3a2c22',
  tileA: '#2b2118',
  tileB: '#251d15',
  grid: '#171009',
  forest: '#2c4426',
  forestEdge: '#4a7a38',
  rock: '#4b4640',
  ember: '#5a2408',
  emberGlow: '#ff7a1a',
  moveTile: 'rgba(84, 160, 255, 0.45)',
  attackTile: 'rgba(255, 64, 48, 0.5)',
  healTile: 'rgba(74, 222, 128, 0.5)',
  cursor: '#ffd166',
  panel: '#211a13',
  panelEdge: '#4a3a28',
  text: '#f3e9d7',
  dim: '#b8a88f',
  faint: '#7d6f5c',
  knight: '#5aa9e6',
  archer: '#7bc96f',
  mage: '#b388eb',
  cleric: '#ffd166',
  grunt: '#e05d44',
  bowman: '#e08a3c',
  brute: '#c0392b',
  hexer: '#9b59b6',
  playerRing: '#ffffff',
  enemyRing: '#ff5544',
  floatDamage: '#ff6b5e',
  floatHeal: '#7be495',
  floatMiss: '#cfd6dd',
};

// One entry per class. hp is the starting health; move is tiles per turn;
// range is the attack/heal reach in tiles (Chebyshev distance); dmg is the
// base damage; def soaks that much of each hit; splash is extra damage the
// Mage deals to enemies standing next to her target; heal is the Cleric's
// mend. speed breaks ties in the turn-order list.
export const CLASSES = {
  knight: { label: 'Knight', hp: 26, move: 3, range: 1, dmg: 7, def: 1, speed: 5, colour: COLOURS.knight, glyph: 'K', blurb: 'A shield-wall veteran. Holds the line and hits hard up close.' },
  archer: { label: 'Archer', hp: 17, move: 3, range: 4, dmg: 6, def: 0, speed: 7, colour: COLOURS.archer, glyph: 'A', blurb: 'Long bow, longer sight. Picks off targets from four tiles away.' },
  mage: { label: 'Mage', hp: 15, move: 3, range: 3, dmg: 5, def: 0, speed: 6, colour: COLOURS.mage, glyph: 'M', blurb: 'Cinder magic. Her bolts splash embers onto enemies beside the target.' },
  cleric: { label: 'Cleric', hp: 19, move: 3, range: 3, dmg: 3, def: 0, speed: 4, colour: COLOURS.cleric, glyph: 'C', blurb: 'Keeps the squad standing. Mends allies for 6 health from three tiles.' },
  grunt: { label: 'Grunt', hp: 15, move: 3, range: 1, dmg: 5, def: 0, speed: 5, colour: COLOURS.grunt, glyph: 'g', blurb: 'An ember-ash foot soldier. Weak alone, dangerous in a pack.' },
  bowman: { label: 'Bowman', hp: 13, move: 3, range: 3, dmg: 4, def: 0, speed: 6, colour: COLOURS.bowman, glyph: 'b', blurb: 'Shoots burning arrows from behind the front line.' },
  brute: { label: 'Brute', hp: 28, move: 2, range: 1, dmg: 8, def: 1, speed: 3, colour: COLOURS.brute, glyph: 'B', blurb: 'A mountain of cinders. Slow, armoured, and very hard to stop.' },
  hexer: { label: 'Hexer', hp: 13, move: 2, range: 3, dmg: 5, def: 0, speed: 6, colour: COLOURS.hexer, glyph: 'h', blurb: 'Curses from the dark. Its bolts ignore half your armour.' },
};

export const HEAL_AMOUNT = 6;
export const MAGE_SPLASH = 2;
export const EMBER_SCORCH = 2; // HP lost when a unit ends its move on an ember tile.
export const FOREST_DEF_BONUS = 1;

export const SCORE = { damage: 1, kill: 100, mission: 250, survivor: 50 };
export const BEST_KEY = 'cinderfall-tactics-best';

// The five missions. `foes` lists enemy classes in spawn order; `terrain`
// is the seed the map generator uses, so each mission's forest, rock and
// ember tiles are the same every run.
export const MISSIONS = [
  { name: 'First Cinders', seed: 11, foes: ['grunt', 'grunt', 'bowman'], brief: 'Ember raiders crossed the ash line. Drive them back.' },
  { name: 'Ashen Crossing', seed: 23, foes: ['grunt', 'grunt', 'bowman', 'hexer'], brief: 'Hold the ford while the hexer picks at your line.' },
  { name: 'The Burning Mill', seed: 37, foes: ['grunt', 'bowman', 'bowman', 'brute', 'hexer'], brief: 'A brute guards the mill. Break through before the fires spread.' },
  { name: 'Ember Gate', seed: 51, foes: ['grunt', 'grunt', 'bowman', 'brute', 'hexer', 'hexer'], brief: 'Two hexers chant behind the gate. Silence them first.' },
  { name: 'The Cinder Lord', seed: 77, foes: ['grunt', 'bowman', 'brute', 'brute', 'hexer', 'hexer', 'brute'], brief: 'The Cinder Lord himself waits in the ash. End this.' },
];

// Player spawn squares, left side of the board, in squad order.
export const PLAYER_SPAWNS = [
  { x: 1, y: 2 }, { x: 1, y: 4 }, { x: 1, y: 6 }, { x: 2, y: 4 },
];

// Enemy spawn squares, right side of the board.
export const ENEMY_SPAWNS = [
  { x: 10, y: 1 }, { x: 10, y: 3 }, { x: 10, y: 5 }, { x: 10, y: 7 },
  { x: 9, y: 2 }, { x: 9, y: 4 }, { x: 9, y: 6 }, { x: 8, y: 4 },
];
