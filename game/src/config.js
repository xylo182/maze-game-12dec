// config.js — the five gardens, the palette and every tuning number.
// The Cartographer's Hedge: chart each hedge maze by lantern light, find the
// brass key, open the iron gate, gather moon-gems, keep clear of the thorn
// sprites, and walk out through the arch. Your parchment map fills in as you
// explore; the run is timed and every step is counted.

export const VIEW = { w: 1280, h: 480 };
// The maze board occupies the left of the canvas; the cartographer's desk
// (parchment map, run ledger, controls) occupies the right rail.
export const BOARD = { x: 18, y: 64, w: 880, h: 398 };
export const RAIL = { x: 918, y: 18, w: 344, h: 444 };

export const LEVELS = [
  { name: 'Garden I · The Seedling Rows', cols: 21, rows: 13, seed: 1201, gems: 5, sprites: 1, braid: 0.10,
    blurb: 'A gentle first chart. Learn the lantern, the map and the gate.' },
  { name: 'Garden II · The Rosemary Turns', cols: 25, rows: 15, seed: 2718, gems: 7, sprites: 2, braid: 0.08,
    blurb: 'Longer turns, a second thorn sprite on patrol.' },
  { name: 'Garden III · The Night Orchard', cols: 29, rows: 17, seed: 3141, gems: 9, sprites: 2, braid: 0.07,
    blurb: 'Moon-gems hide in the dead ends. The key is never near the gate.' },
  { name: 'Garden IV · The Drowned Parterre', cols: 33, rows: 19, seed: 4242, gems: 11, sprites: 3, braid: 0.06,
    blurb: 'Three sprites, thin lantern oil, and a map worth filling.' },
  { name: 'Garden V · The Cartographer’s Hedge', cols: 37, rows: 21, seed: 5555, gems: 13, sprites: 4, braid: 0.05,
    blurb: 'The last garden. Chart it whole and the atlas is yours.' },
];

export const TUNING = {
  hearts: 3,
  lanternCells: 4.6,        // fog reveal radius, in cells
  oilBonusCells: 1.6,       // extra radius while a flask of oil lasts
  oilSeconds: 25,
  playerCellsPerSecond: 7.5,
  spriteCellsPerSecond: 3.1,
  spriteChaseCellsPerSecond: 3.9,
  spriteSightCells: 5,      // path distance at which a sprite gives chase
  gemScore: 150,
  keyScore: 250,
  gateScore: 250,
  heartScore: 400,          // per heart left at the arch
  parSecondsPerCell: 1.15,  // par time = solution length × this
};

export const PALETTE = {
  ink: '#1d2b22',
  parchment: '#efdfae',
  parchmentDark: '#d9c184',
  brass: '#d9a441',
  brassBright: '#ffd97a',
  hedgeDeep: '#173d28',
  hedge: '#22603c',
  hedgeLight: '#3d8a55',
  leaf: '#57a86b',
  path: '#cbb98a',
  pathDark: '#b3a075',
  stone: '#8d927f',
  night: '#0e2118',
  fog: 'rgba(8, 20, 15, 0.88)',
  gem: '#7fe3ff',
  heart: '#e4574d',
  sprite: '#5b2a6e',
  spriteEye: '#ffb3ff',
  cream: '#f7ecd0',
  muted: '#b9c4a8',
};
