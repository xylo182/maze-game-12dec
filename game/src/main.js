// main.js — game state and loop for The Cartographer's Hedge.
// Smooth cell-to-cell movement (keyboard or click-to-walk pathfinding),
// thorn sprites that patrol and chase by shortest path, pickups, the gate,
// hearts, particles, toasts, pause/help, and five gardens of progression.
// The parchment map inks in wherever the lantern has been; the run ledger
// counts time and steps from the first footfall.
import { LEVELS, TUNING, VIEW } from './config.js';
import { bfsDistances, bfsPath, DIRS, generateGarden } from './maze.js';
import { boardGeometry, buttonRects, draw } from './render.js';
import { applyShot } from './shots.js';
import { ensureAudio, isMuted, setMuted, sfx, startMusic } from './audio.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
document.getElementById('fallback')?.remove();

const state = {
  screen: 'title',
  levelIndex: 0,
  garden: null,
  player: { x: 0, y: 0, px: 0, py: 0, dir: 'e', moving: false, path: [] },
  explored: new Set(),
  trail: [],
  hearts: TUNING.hearts,
  hasKey: false,
  gemsGot: 0,
  steps: 0,
  time: 0,
  started: false,
  score: 0,
  totalTime: 0,
  totalSteps: 0,
  totalGems: 0,
  oilUntil: -1,
  invulnerableUntil: -1,
  toast: null,
  toastUntil: 0,
  toastDuration: 0,
  particles: [],
  paused: false,
  help: false,
  heldDir: null,
};

function loadLevel(index, { keepScore = true } = {}) {
  state.levelIndex = index;
  state.garden = generateGarden(LEVELS[index]);
  const { start } = state.garden;
  state.player = { x: start.x, y: start.y, px: start.x, py: start.y, dir: 'e', moving: false, path: [] };
  state.explored = new Set();
  state.trail = [{ ...start }];
  state.hearts = TUNING.hearts;
  state.hasKey = false;
  state.gemsGot = 0;
  state.steps = 0;
  state.time = 0;
  state.started = false;
  state.oilUntil = -1;
  state.invulnerableUntil = -1;
  state.particles = [];
  state.paused = false;
  state.help = false;
  if (!keepScore) {
    state.score = 0;
    state.totalTime = 0;
    state.totalSteps = 0;
    state.totalGems = 0;
  }
  revealAround(state.player.x, state.player.y);
}

function revealAround(x, y) {
  const radius = TUNING.lanternCells + (state.time < state.oilUntil ? TUNING.oilBonusCells : 0);
  const { cols, rows } = state.garden;
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const gx = x + dx, gy = y + dy;
      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
      if (Math.hypot(dx, dy) <= radius) state.explored.add(gx + ',' + gy);
    }
  }
}

function showToast(label, ms = 3200) {
  state.toast = label;
  state.toastDuration = ms;
  state.toastUntil = performance.now() + ms;
}

function burst(x, y, color, count = 16, spread = 1.6) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const v = (0.4 + Math.random() * 0.9) * spread;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7,
      life: 0.7 + Math.random() * 0.5,
      maxLife: 1.1,
      r: 0.05 + Math.random() * 0.07,
      color,
    });
  }
}

// ---- movement -------------------------------------------------------------
// The player glides between cell centres; a queued path (from a click) or a
// held direction feeds the next step whenever she arrives.

function tryStep(dirName) {
  const { garden, player } = state;
  const dir = DIRS.find((d) => d.name === dirName);
  const cell = garden.cells[player.y * garden.cols + player.x];
  player.dir = dir.wall;
  if (cell.walls[dir.wall]) { sfx.bump(); return false; }
  const nx = player.x + dir.dx, ny = player.y + dir.dy;
  if (nx === garden.gate.x && ny === garden.gate.y && !garden.gate.open) {
    if (state.hasKey) { openGate(); return false; }
    showToast('🔒  The iron gate is locked — find the brass key');
    sfx.bump();
    return false;
  }
  player.x = nx;
  player.y = ny;
  state.steps++;
  state.started = true;
  state.trail.push({ x: nx, y: ny });
  if (state.trail.length > 900) state.trail.splice(0, 200);
  sfx.step();
  revealAround(nx, ny);
  onEnterCell(nx, ny);
  return true;
}

function openGate() {
  state.garden.gate.open = true;
  state.hasKey = false;
  state.score += TUNING.gateScore;
  sfx.gate();
  burst(state.garden.gate.x, state.garden.gate.y, 'rgba(255, 217, 122, A)', 26, 2.2);
  showToast('✦  The iron gate swings open — the arch is beyond!');
}

function onEnterCell(x, y) {
  const { garden } = state;
  for (const gem of garden.gems) {
    if (!gem.taken && gem.x === x && gem.y === y) {
      gem.taken = true;
      state.gemsGot++;
      state.score += TUNING.gemScore;
      sfx.gem();
      burst(x, y, 'rgba(127, 227, 255, A)', 18);
      showToast(`◆  Moon-gem ${state.gemsGot} of ${garden.gems.length}  ·  +${TUNING.gemScore}`, 1800);
    }
  }
  for (const oil of garden.oils) {
    if (!oil.taken && oil.x === x && oil.y === y) {
      oil.taken = true;
      state.oilUntil = state.time + TUNING.oilSeconds;
      sfx.oil();
      burst(x, y, 'rgba(255, 179, 71, A)', 16);
      showToast('🪔  Lantern oil — your light widens for 25s');
      revealAround(x, y);
    }
  }
  const key = garden.brassKey;
  if (!key.taken && key.x === x && key.y === y) {
    key.taken = true;
    state.hasKey = true;
    state.score += TUNING.keyScore;
    sfx.key();
    burst(x, y, 'rgba(255, 217, 122, A)', 24, 2);
    showToast('✦  Brass key found — now the iron gate!');
  }
  if (x === garden.exit.x && y === garden.exit.y) finishLevel();
}

function finishLevel() {
  state.score += state.hearts * TUNING.heartScore;
  const par = state.garden.solutionLength * TUNING.parSecondsPerCell;
  if (state.time < par) state.score += Math.round((par - state.time) * 10);
  state.totalTime += state.time;
  state.totalSteps += state.steps;
  state.totalGems += state.gemsGot;
  sfx.win();
  burst(state.garden.exit.x, state.garden.exit.y, 'rgba(255, 224, 150, A)', 42, 2.8);
  state.screen = state.levelIndex >= LEVELS.length - 1 ? 'atlas-done' : 'level-done';
}

function hurt() {
  if (state.time < state.invulnerableUntil || state.screen !== 'playing') return;
  state.hearts--;
  sfx.hurt();
  burst(state.player.x, state.player.y, 'rgba(255, 120, 200, A)', 22, 2.2);
  if (state.hearts <= 0) {
    state.screen = 'game-over';
    sfx.lose();
    return;
  }
  showToast(`✿  A thorn sprite pricks you! ${state.hearts} ${state.hearts === 1 ? 'heart' : 'hearts'} left`);
  state.invulnerableUntil = state.time + 2.2;
  const { start } = state.garden;
  state.player.x = start.x;
  state.player.y = start.y;
  state.player.px = start.x;
  state.player.py = start.y;
  state.player.path = [];
  revealAround(start.x, start.y);
}

// ---- sprites --------------------------------------------------------------

function updateSprites(dt) {
  const { garden, player } = state;
  const distToPlayer = bfsDistances(garden.cells, garden.cols, garden.rows, player, garden.gate);
  for (const sprite of garden.sprites) {
    const here = distToPlayer.get(sprite.x + ',' + sprite.y);
    sprite.chasing = here !== undefined && here <= TUNING.spriteSightCells;
    // Glide toward the current cell centre.
    const speed = sprite.chasing ? TUNING.spriteChaseCellsPerSecond : TUNING.spriteCellsPerSecond;
    const dx = sprite.x - sprite.px, dy = sprite.y - sprite.py;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.001) {
      const step = Math.min(dist, speed * dt);
      sprite.px += (dx / dist) * step;
      sprite.py += (dy / dist) * step;
    } else if (state.started) {
      // Arrived: pick the next cell — chase by shortest path, else wander.
      if (sprite.wait > 0) { sprite.wait -= dt; }
      else {
        let next = null;
        if (sprite.chasing) {
          const path = bfsPath(garden.cells, garden.cols, garden.rows, sprite, player, garden.gate);
          if (path.length > 1) next = path[1];
        }
        if (!next) {
          const rng = makeRng(sprite.seed + Math.floor(state.time * 2));
          const cell = garden.cells[sprite.y * garden.cols + sprite.x];
          const options = DIRS.filter((d) => !cell.walls[d.wall])
            .map((d) => ({ x: sprite.x + d.dx, y: sprite.y + d.dy }))
            .filter((p) => !(p.x === garden.gate.x && p.y === garden.gate.y && !garden.gate.open));
          if (options.length) next = rng.pick(options);
          sprite.wait = rng.range(0.15, 0.7);
        }
        if (next) { sprite.x = next.x; sprite.y = next.y; }
      }
    }
    if (Math.hypot(sprite.px - player.px, sprite.py - player.py) < 0.55) hurt();
  }
}

// ---- main loop ------------------------------------------------------------

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (state.screen === 'playing' && !state.paused && !state.help) update(dt);
  // Particles always settle, even behind a panel.
  for (const part of state.particles) {
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += 2.4 * dt;
    part.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  draw(ctx, state, now);
  requestAnimationFrame(frame);
}

function update(dt) {
  if (state.started) state.time += dt;
  const { player } = state;
  // Glide to the current cell, then take the next queued or held step.
  const dx = player.x - player.px, dy = player.y - player.py;
  const dist = Math.hypot(dx, dy);
  player.moving = dist > 0.001;
  if (player.moving) {
    const step = Math.min(dist, TUNING.playerCellsPerSecond * dt);
    player.px += (dx / dist) * step;
    player.py += (dy / dist) * step;
    revealAround(Math.round(player.px), Math.round(player.py));
  } else {
    let stepped = false;
    while (player.path.length && !stepped) {
      const next = player.path[0];
      const dir = DIRS.find((d) => player.x + d.dx === next.x && player.y + d.dy === next.y);
      player.path.shift();
      if (dir) stepped = tryStep(dir.name);
    }
    if (!stepped && state.heldDir) tryStep(state.heldDir);
  }
  updateSprites(dt);
}

// ---- input ----------------------------------------------------------------

const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

window.addEventListener('keydown', (event) => {
  ensureAudio();
  startMusic();
  if (KEY_DIRS[event.code]) {
    event.preventDefault();
    state.heldDir = KEY_DIRS[event.code];
    if (state.screen === 'playing' && !state.paused) state.player.path = [];
    return;
  }
  if (event.code === 'KeyM') { setMuted(!isMuted()); showToast(isMuted() ? '🔇  Sound off' : '🔊  Sound on', 1400); }
  if (event.code === 'KeyH') state.help = !state.help;
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (state.help) state.help = false;
    else if (state.screen === 'playing') state.paused = !state.paused;
  }
  if (event.code === 'KeyR' && (state.screen === 'playing' || state.screen === 'game-over')) {
    loadLevel(state.levelIndex, { keepScore: state.screen === 'playing' });
    state.screen = 'playing';
    showToast('↺  Garden re-charted from the entrance');
  }
  if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    primaryAction();
  }
});
window.addEventListener('keyup', (event) => {
  if (KEY_DIRS[event.code] && state.heldDir === KEY_DIRS[event.code]) state.heldDir = null;
});

function primaryAction() {
  ensureAudio();
  startMusic();
  sfx.click();
  if (state.help) { state.help = false; return; }
  if (state.paused) { state.paused = false; return; }
  if (state.screen === 'title') {
    loadLevel(0, { keepScore: false });
    state.screen = 'playing';
    showToast('✦  Chart the garden — find the brass key');
  } else if (state.screen === 'level-done') {
    loadLevel(state.levelIndex + 1);
    state.screen = 'playing';
    showToast(`✦  ${LEVELS[state.levelIndex].name}`);
  } else if (state.screen === 'atlas-done') {
    loadLevel(0, { keepScore: false });
    state.screen = 'playing';
  } else if (state.screen === 'game-over') {
    loadLevel(state.levelIndex);
    state.screen = 'playing';
    showToast('🪔  Lantern relit — chart it again');
  }
}

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  startMusic();
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * VIEW.w;
  const py = ((event.clientY - rect.top) / rect.height) * VIEW.h;
  if (state.help) { state.help = false; return; }
  const btn = buttonRects.primary;
  if (state.screen !== 'playing' || state.paused) {
    if (btn && px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) primaryAction();
    return;
  }
  // Click a path: walk there by the shortest charted route.
  const geo = boardGeometry(state.garden);
  const gx = Math.floor((px - geo.x) / geo.cell);
  const gy = Math.floor((py - geo.y) / geo.cell);
  const { garden, player } = state;
  if (gx < 0 || gy < 0 || gx >= garden.cols || gy >= garden.rows) return;
  if (gx === garden.gate.x && gy === garden.gate.y && !garden.gate.open) {
    // Walk up to the gate; stepping in with the key opens it.
    const approach = bfsPath(garden.cells, garden.cols, garden.rows, player, { x: gx, y: gy }, { ...garden.gate, open: true });
    if (approach.length > 1) player.path = approach.slice(1);
    return;
  }
  const path = bfsPath(garden.cells, garden.cols, garden.rows, player, { x: gx, y: gy }, garden.gate);
  if (path.length > 1) {
    player.path = path.slice(1);
    burst(gx, gy, 'rgba(255, 224, 150, A)', 6, 0.9);
  } else if (path.length === 0) {
    showToast('🌿  No path there — the hedge (or the gate) is in the way', 2000);
  }
});

// ---- boot -----------------------------------------------------------------

loadLevel(0, { keepScore: false });
const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(state, shot, loadLevel);
requestAnimationFrame(frame);
