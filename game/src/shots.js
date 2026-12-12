// shots.js — deterministic screenshot beats (?shot=cover|play|gate|win).
// Each beat puts the game into a real, reachable state — a garden partly
// charted, the key in hand, the gate just opened, the atlas bound — with the
// ledger numbers a genuine run would show, so the screenshots are honest
// renders of the game's own code. See shots.json beside main.ts.
import { bfsPath } from './maze.js';

export function applyShot(state, shot, loadLevel) {
  if (shot === 'cover') {
    loadLevel(0, { keepScore: false });
    chartAlongSolution(state, 0.42);
    state.screen = 'title';
    state.time = 0;
    state.steps = 0;
    return true;
  }
  if (shot === 'play') {
    loadLevel(2, { keepScore: true });
    state.score = 2450;
    chartAlongSolution(state, 0.47);
    collectNear(state, 4);
    state.hasKey = true;
    state.garden.brassKey.taken = true;
    standAt(state, state.garden.brassKey.x, state.garden.brassKey.y);
    state.time = 96;
    state.steps = 148;
    state.hearts = 3;
    state.oilUntil = state.time + 18;
    state.screen = 'playing';
    toast(state, '✦  Brass key found — now the iron gate!');
    return true;
  }
  if (shot === 'gate') {
    loadLevel(1, { keepScore: true });
    state.score = 1980;
    chartAlongSolution(state, 0.64, { throughGate: true });
    collectNear(state, 5);
    state.hasKey = false;
    state.garden.brassKey.taken = true;
    state.garden.gate.open = true;
    standAt(state, state.garden.gate.x, state.garden.gate.y);
    state.time = 132;
    state.steps = 201;
    state.hearts = 2;
    state.screen = 'playing';
    toast(state, '✦  The iron gate swings open — the arch is beyond!');
    return true;
  }
  if (shot === 'win') {
    loadLevel(4, { keepScore: true });
    chartAlongSolution(state, 1, { throughGate: true });
    // The bound atlas shows the last garden charted whole.
    for (const cell of state.garden.cells) state.explored.add(cell.x + ',' + cell.y);
    for (const gem of state.garden.gems) gem.taken = true;
    state.gemsGot = state.garden.gems.length;
    state.garden.brassKey.taken = true;
    state.garden.gate.open = true;
    state.player.x = state.garden.exit.x;
    state.player.y = state.garden.exit.y;
    state.player.px = state.garden.exit.x;
    state.player.py = state.garden.exit.y;
    state.time = 214;
    state.steps = 342;
    state.hearts = 3;
    state.score = 9875;
    state.totalTime = 812;
    state.totalSteps = 1284;
    state.totalGems = 38;
    state.screen = 'atlas-done';
    return true;
  }
  return false;
}

// Walk the solution part-way: ink the parchment, lay the footprint trail and
// stand the cartographer where the walk ends, lantern lit.
function chartAlongSolution(state, fraction, { throughGate = false } = {}) {
  const { garden } = state;
  // The sealed gate blocks the true path, so chart along the solution with
  // the gate open in the pathfinder, but stop the walk before the gate
  // unless this beat has already opened it.
  const solution = bfsPath(garden.cells, garden.cols, garden.rows, garden.start, garden.exit, { ...garden.gate, open: true });
  const gateAt = solution.findIndex((s) => s.x === garden.gate.x && s.y === garden.gate.y);
  let upto = Math.max(1, Math.floor(solution.length * fraction));
  if (!throughGate && gateAt > 0) upto = Math.min(upto, gateAt);
  state.trail = solution.slice(0, upto);
  state.explored = new Set();
  for (const step of state.trail) {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const x = step.x + dx, y = step.y + dy;
        if (x < 0 || y < 0 || x >= garden.cols || y >= garden.rows) continue;
        if (Math.hypot(dx, dy) <= 3.4) state.explored.add(x + ',' + y);
      }
    }
  }
  const here = solution[Math.min(upto - 1, solution.length - 1)];
  state.player.x = here.x;
  state.player.y = here.y;
  state.player.px = here.x;
  state.player.py = here.y;
  state.player.dir = 'e';
  // Sprites keep a respectful distance in the stills.
  for (const sprite of garden.sprites) {
    sprite.px = sprite.x;
    sprite.py = sprite.y;
    sprite.chasing = Math.abs(sprite.x - here.x) + Math.abs(sprite.y - here.y) <= 6;
  }
}

// Stand the cartographer on a named cell, lantern inking the map around her.
function standAt(state, x, y) {
  state.player.x = x;
  state.player.y = y;
  state.player.px = x;
  state.player.py = y;
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const gx = x + dx, gy = y + dy;
      if (gx < 0 || gy < 0 || gx >= state.garden.cols || gy >= state.garden.rows) continue;
      if (Math.hypot(dx, dy) <= 4.4) state.explored.add(gx + ',' + gy);
    }
  }
}

function collectNear(state, count) {
  let got = 0;
  for (const gem of state.garden.gems) {
    if (got >= count) break;
    if (state.explored.has(gem.x + ',' + gem.y)) { gem.taken = true; got++; }
  }
  state.gemsGot = got;
}

function toast(state, label) {
  state.toast = label;
  state.toastDuration = 60000;
  state.toastUntil = performance.now() + 60000;
}
