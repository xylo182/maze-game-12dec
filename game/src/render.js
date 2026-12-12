// render.js — all art is drawn in code on one 1280×480 canvas: hedge walls
// with leaves and night flowers, gravel paths, a lantern-lit cartographer,
// thorn sprites, the iron gate, the exit arch, lantern fog, and on the right
// rail the parchment map that fills in as you explore plus the run ledger
// (time, steps, gems, hearts, key). No image files anywhere.
import { BOARD, LEVELS, PALETTE, RAIL, TUNING, VIEW } from './config.js';
import { cellHash } from './random.js';

export function boardGeometry(garden) {
  const cell = Math.min(BOARD.w / garden.cols, BOARD.h / garden.rows);
  const w = cell * garden.cols, h = cell * garden.rows;
  return { cell, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
}
const cx = (geo, x) => geo.x + (x + 0.5) * geo.cell;
const cy = (geo, y) => geo.y + (y + 0.5) * geo.cell;

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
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

function text(ctx, str, x, y, { size = 16, color = PALETTE.cream, align = 'left', weight = 'normal', font = 'Georgia, serif', spacing = 0 } = {}) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function draw(ctx, state, now) {
  drawBackdrop(ctx, now);
  drawHeader(ctx, state);
  const geo = boardGeometry(state.garden);
  drawBoard(ctx, state, geo, now);
  drawRail(ctx, state, now);
  if (state.toast && now < state.toastUntil) drawToast(ctx, state, now);
  if (state.screen === 'title') drawTitle(ctx, state, now);
  if (state.screen === 'level-done') drawLevelDone(ctx, state);
  if (state.screen === 'atlas-done') drawAtlasDone(ctx, state);
  if (state.screen === 'game-over') drawGameOver(ctx, state);
  if (state.paused && state.screen === 'playing') drawPause(ctx, state);
  if (state.help) drawHelp(ctx);
}

function drawBackdrop(ctx, now) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#1b3a2a');
  g.addColorStop(0.55, '#122a1e');
  g.addColorStop(1, '#0a1a12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Fireflies drifting over the night garden.
  for (let i = 0; i < 42; i++) {
    const fx = cellHash(i, 7) * VIEW.w + Math.sin(now / 1600 + i * 1.7) * 14;
    const fy = cellHash(i, 13) * VIEW.h + Math.cos(now / 2100 + i * 2.3) * 10;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 900 + i));
    ctx.fillStyle = `rgba(255, 230, 150, ${0.16 * tw})`;
    ctx.beginPath(); ctx.arc(fx, fy, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  // A pale crescent moon tucked between the title and the objective.
  ctx.fillStyle = 'rgba(247, 236, 208, 0.85)';
  ctx.beginPath(); ctx.arc(492, 30, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b3a2a';
  ctx.beginPath(); ctx.arc(498, 26, 9.5, 0, Math.PI * 2); ctx.fill();
}

function drawHeader(ctx, state) {
  text(ctx, 'THE CARTOGRAPHER’S HEDGE', 20, 26, { size: 25, weight: 'bold', color: PALETTE.parchment, spacing: 2 });
  text(ctx, LEVELS[state.levelIndex].name, 21, 49, { size: 15, color: PALETTE.muted, font: 'italic Georgia, serif' });
  // Objective, right-aligned over the board.
  const objective = state.hasKey
    ? 'Key in hand — open the iron gate, then reach the arch ✦'
    : state.garden.gate.open
      ? 'The gate stands open — walk out through the arch ✦'
      : 'Find the brass key · open the gate · reach the arch ✦';
  text(ctx, objective, BOARD.x + BOARD.w, 28, { size: 15.5, color: PALETTE.brassBright, align: 'right' });
  text(ctx, 'WASD / arrows or click a path · P pause · H help · M mute', BOARD.x + BOARD.w, 49,
    { size: 12.5, color: PALETTE.muted, align: 'right' });
}

function drawBoard(ctx, state, geo, now) {
  const { garden } = state;
  // Frame and gravel bed.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.5)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, geo.x - 8, geo.y - 8, geo.w + 16, geo.h + 16, 12);
  ctx.fillStyle = '#08160f';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(217,164,65,.55)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, geo.x - 8, geo.y - 8, geo.w + 16, geo.h + 16, 12);
  ctx.stroke();

  ctx.save();
  roundRect(ctx, geo.x, geo.y, geo.w, geo.h, 6);
  ctx.clip();

  // Gravel paths with per-cell speckle and stepping stones.
  for (const cell of garden.cells) {
    const px = geo.x + cell.x * geo.cell, py = geo.y + cell.y * geo.cell;
    const shade = cellHash(cell.x, cell.y, 3);
    ctx.fillStyle = shade > 0.5 ? PALETTE.path : PALETTE.pathDark;
    ctx.fillRect(px, py, geo.cell + 1, geo.cell + 1);
    ctx.fillStyle = 'rgba(90, 78, 52, 0.35)';
    for (let i = 0; i < 3; i++) {
      const sx = px + cellHash(cell.x, cell.y, 10 + i) * geo.cell;
      const sy = py + cellHash(cell.x, cell.y, 20 + i) * geo.cell;
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(1, geo.cell * 0.045), 0, Math.PI * 2); ctx.fill();
    }
    if (cellHash(cell.x, cell.y, 31) > 0.86) {
      ctx.fillStyle = 'rgba(141, 146, 127, 0.8)';
      ctx.beginPath();
      ctx.ellipse(px + geo.cell / 2, py + geo.cell / 2, geo.cell * 0.3, geo.cell * 0.2, cellHash(cell.x, cell.y, 32) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Footprint trail: the charted route so far.
  ctx.fillStyle = 'rgba(70, 54, 30, 0.5)';
  for (const step of state.trail) {
    ctx.beginPath();
    ctx.arc(cx(geo, step.x), cy(geo, step.y), Math.max(1.4, geo.cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  drawExitArch(ctx, state, geo, now);
  drawPickups(ctx, state, geo, now);
  drawGate(ctx, state, geo, now);
  drawHedges(ctx, state, geo, now);
  for (const sprite of garden.sprites) drawSprite(ctx, sprite, geo, now);
  drawPlayer(ctx, state, geo, now);
  drawParticles(ctx, state, geo);
  drawFog(ctx, state, geo, now);
  ctx.restore();
}

function drawHedges(ctx, state, geo, now) {
  const { garden } = state;
  const t = Math.max(4.5, geo.cell * 0.34);
  ctx.lineCap = 'round';
  const segments = [];
  for (const cell of garden.cells) {
    const x0 = geo.x + cell.x * geo.cell, y0 = geo.y + cell.y * geo.cell;
    const x1 = x0 + geo.cell, y1 = y0 + geo.cell;
    if (cell.walls.n) segments.push([x0, y0, x1, y0, cell.x, cell.y, 1]);
    if (cell.walls.w) segments.push([x0, y0, x0, y1, cell.x, cell.y, 2]);
    if (cell.y === garden.rows - 1 && cell.walls.s) segments.push([x0, y1, x1, y1, cell.x, cell.y, 3]);
    if (cell.x === garden.cols - 1 && cell.walls.e) segments.push([x1, y0, x1, y1, cell.x, cell.y, 4]);
  }
  // Three passes: deep shadow, body, lit crest.
  for (const [color, width, dy] of [[PALETTE.hedgeDeep, t * 1.25, t * 0.22], [PALETTE.hedge, t, 0], [PALETTE.hedgeLight, t * 0.45, -t * 0.16]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [ax, ay, bx, by] of segments) { ctx.moveTo(ax, ay + dy); ctx.lineTo(bx, by + dy); }
    ctx.stroke();
  }
  // Leaves and night flowers scattered along the crests.
  for (const [ax, ay, bx, by, gx, gy, salt] of segments) {
    for (let i = 0; i < 3; i++) {
      const f = cellHash(gx, gy, salt * 10 + i);
      const lx = ax + (bx - ax) * f, ly = ay + (by - ay) * f - t * 0.18;
      ctx.fillStyle = i === 0 ? PALETTE.leaf : 'rgba(87,168,107,.75)';
      ctx.beginPath();
      ctx.ellipse(lx, ly, t * 0.34, t * 0.2, f * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    if (cellHash(gx, gy, salt * 77) > 0.82) {
      const f = cellHash(gx, gy, salt * 78);
      const fx = ax + (bx - ax) * f, fy = ay + (by - ay) * f - t * 0.3;
      ctx.fillStyle = cellHash(gx, gy, salt * 79) > 0.5 ? '#f2c6d8' : '#ffe9a8';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + now / 4000;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * t * 0.22, fy + Math.sin(a) * t * 0.22, t * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.brass;
      ctx.beginPath(); ctx.arc(fx, fy, t * 0.13, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawExitArch(ctx, state, geo, now) {
  const { exit } = state.garden;
  const x = cx(geo, exit.x), y = cy(geo, exit.y), c = geo.cell;
  const pulse = 0.5 + 0.5 * Math.sin(now / 420);
  // Beacon of light so the way out is always worth finding.
  const beam = ctx.createLinearGradient(x, y - c * 2.6, x, y);
  beam.addColorStop(0, 'rgba(255, 217, 122, 0)');
  beam.addColorStop(1, `rgba(255, 217, 122, ${0.34 + 0.2 * pulse})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - c * 0.16, y - c * 2.6);
  ctx.lineTo(x + c * 0.16, y - c * 2.6);
  ctx.lineTo(x + c * 0.52, y + c * 0.4);
  ctx.lineTo(x - c * 0.52, y + c * 0.4);
  ctx.closePath(); ctx.fill();
  // Stone arch with a brass star.
  ctx.strokeStyle = '#a8ad98';
  ctx.lineWidth = Math.max(3, c * 0.2);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - c * 0.36, y + c * 0.42);
  ctx.lineTo(x - c * 0.36, y - c * 0.1);
  ctx.quadraticCurveTo(x, y - c * 0.62, x + c * 0.36, y - c * 0.1);
  ctx.lineTo(x + c * 0.36, y + c * 0.42);
  ctx.stroke();
  ctx.fillStyle = PALETTE.brassBright;
  drawStar(ctx, x, y - c * 0.52, c * (0.2 + 0.03 * pulse));
  text(ctx, 'WAY OUT', x, y + c * 0.68, { size: Math.max(8, c * 0.34), color: '#5d4d22', align: 'center', weight: 'bold' });
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

function drawPickups(ctx, state, geo, now) {
  const { garden } = state;
  const c = geo.cell;
  for (const gem of garden.gems) {
    if (gem.taken) continue;
    const x = cx(geo, gem.x), y = cy(geo, gem.y) + Math.sin(now / 380 + gem.x * 2 + gem.y) * c * 0.06;
    const r = c * 0.3;
    ctx.fillStyle = 'rgba(127, 227, 255, 0.25)';
    ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.gem;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.72, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.72, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.72, y); ctx.lineTo(x, y);
    ctx.closePath(); ctx.fill();
  }
  for (const oil of garden.oils) {
    if (oil.taken) continue;
    const x = cx(geo, oil.x), y = cy(geo, oil.y);
    ctx.fillStyle = '#7a4a21';
    roundRect(ctx, x - c * 0.16, y - c * 0.3, c * 0.32, c * 0.58, c * 0.1); ctx.fill();
    ctx.fillStyle = '#ffb347';
    roundRect(ctx, x - c * 0.11, y - c * 0.05, c * 0.22, c * 0.28, c * 0.06); ctx.fill();
    ctx.fillStyle = '#5d3717';
    ctx.fillRect(x - c * 0.07, y - c * 0.42, c * 0.14, c * 0.14);
    text(ctx, 'OIL', x, y + c * 0.48, { size: Math.max(7, c * 0.3), color: '#5d4d22', align: 'center', weight: 'bold' });
  }
  const key = garden.brassKey;
  if (!key.taken) {
    const x = cx(geo, key.x), y = cy(geo, key.y) + Math.sin(now / 300) * c * 0.05;
    const pulse = 0.5 + 0.5 * Math.sin(now / 300);
    ctx.fillStyle = `rgba(255, 217, 122, ${0.22 + 0.16 * pulse})`;
    ctx.beginPath(); ctx.arc(x, y, c * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = Math.max(2.4, c * 0.13);
    ctx.beginPath(); ctx.arc(x - c * 0.2, y, c * 0.19, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - c * 0.02, y); ctx.lineTo(x + c * 0.38, y);
    ctx.moveTo(x + c * 0.26, y); ctx.lineTo(x + c * 0.26, y + c * 0.18);
    ctx.moveTo(x + c * 0.38, y); ctx.lineTo(x + c * 0.38, y + c * 0.24);
    ctx.stroke();
    text(ctx, 'KEY', x, y + c * 0.62, { size: Math.max(7, c * 0.3), color: '#5d4d22', align: 'center', weight: 'bold' });
  }
}

function drawGate(ctx, state, geo, now) {
  const { gate } = state.garden;
  const x = cx(geo, gate.x), y = cy(geo, gate.y), c = geo.cell;
  if (gate.open) {
    // Open gate: two iron leaves swung back against the hedge.
    ctx.strokeStyle = '#3c4148';
    ctx.lineWidth = Math.max(2, c * 0.1);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + side * c * 0.44, y - c * 0.42);
      ctx.lineTo(x + side * c * 0.44, y + c * 0.42);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + side * c * 0.44, y - c * 0.42 + i * c * 0.42);
        ctx.lineTo(x + side * c * 0.2, y - c * 0.42 + i * c * 0.42);
        ctx.stroke();
      }
    }
    text(ctx, 'OPEN', x, y - c * 0.62, { size: Math.max(7, c * 0.3), color: '#2e5d3a', align: 'center', weight: 'bold' });
    return;
  }
  // Closed gate: barred iron with a brass lock.
  ctx.fillStyle = 'rgba(40, 44, 52, 0.92)';
  roundRect(ctx, x - c * 0.46, y - c * 0.46, c * 0.92, c * 0.92, c * 0.08); ctx.fill();
  ctx.strokeStyle = '#7d8590';
  ctx.lineWidth = Math.max(1.8, c * 0.09);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * c * 0.18, y - c * 0.42);
    ctx.lineTo(x + i * c * 0.18, y + c * 0.42);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - c * 0.46, y - c * 0.2); ctx.lineTo(x + c * 0.46, y - c * 0.2);
  ctx.moveTo(x - c * 0.46, y + c * 0.24); ctx.lineTo(x + c * 0.46, y + c * 0.24);
  ctx.stroke();
  const pulse = 0.5 + 0.5 * Math.sin(now / 360);
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.arc(x, y + c * 0.04, c * (0.17 + 0.02 * pulse), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.brassBright;
  ctx.lineWidth = Math.max(2, c * 0.09);
  ctx.beginPath(); ctx.arc(x, y - c * 0.1, c * 0.12, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#4a3410';
  ctx.beginPath(); ctx.arc(x, y + c * 0.02, c * 0.055, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'GATE', x, y + c * 0.66, { size: Math.max(7, c * 0.3), color: '#5d4d22', align: 'center', weight: 'bold' });
}

function drawSprite(ctx, sprite, geo, now) {
  const x = cx(geo, sprite.px), y = cy(geo, sprite.py), c = geo.cell;
  const bob = Math.sin(now / 240 + sprite.seed) * c * 0.07;
  ctx.fillStyle = 'rgba(30, 10, 40, 0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + c * 0.34, c * 0.3, c * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // Thorn body: a spiky violet orb.
  ctx.fillStyle = PALETTE.sprite;
  ctx.beginPath();
  const spikes = 11;
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + now / 1600 + sprite.seed;
    const r = (i % 2 === 0 ? 0.4 : 0.27) * c;
    const px = x + Math.cos(a) * r, py = y + bob + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7c3f94';
  ctx.beginPath(); ctx.arc(x, y + bob, c * 0.24, 0, Math.PI * 2); ctx.fill();
  // Eyes that track the chase.
  const blink = Math.sin(now / 700 + sprite.seed * 3) > 0.96;
  ctx.fillStyle = PALETTE.spriteEye;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + side * c * 0.11, y + bob - c * 0.03, c * 0.055, blink ? c * 0.012 : c * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (sprite.chasing) {
    text(ctx, '!', x, y - c * 0.62 + bob, { size: Math.max(11, c * 0.55), color: '#ffb3ff', align: 'center', weight: 'bold' });
  }
}

function drawPlayer(ctx, state, geo, now) {
  const p = state.player;
  const x = cx(geo, p.px), y = cy(geo, p.py), c = geo.cell;
  const walking = p.moving;
  const bob = walking ? Math.abs(Math.sin(now / 90)) * c * 0.06 : Math.sin(now / 600) * c * 0.02;
  const hurtFlash = state.invulnerableUntil > state.time && Math.floor(now / 110) % 2 === 0;
  ctx.save();
  if (hurtFlash) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(40, 30, 14, 0.4)';
  ctx.beginPath(); ctx.ellipse(x, y + c * 0.4, c * 0.3, c * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  ctx.fillStyle = '#2e5d8a';
  ctx.beginPath();
  ctx.moveTo(x - c * 0.26, y + c * 0.38 - bob);
  ctx.quadraticCurveTo(x - c * 0.3, y - c * 0.12 - bob, x, y - c * 0.2 - bob);
  ctx.quadraticCurveTo(x + c * 0.3, y - c * 0.12 - bob, x + c * 0.26, y + c * 0.38 - bob);
  ctx.quadraticCurveTo(x, y + c * 0.28 - bob, x - c * 0.26, y + c * 0.38 - bob);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = Math.max(1.4, c * 0.06);
  ctx.beginPath();
  ctx.moveTo(x - c * 0.24, y + c * 0.34 - bob);
  ctx.quadraticCurveTo(x, y + c * 0.24 - bob, x + c * 0.24, y + c * 0.34 - bob);
  ctx.stroke();
  // Head and wide cartographer's hat with a brass compass pin.
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(x, y - c * 0.26 - bob, c * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e4a22';
  ctx.beginPath(); ctx.ellipse(x, y - c * 0.38 - bob, c * 0.36, c * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y - c * 0.46 - bob, c * 0.2, c * 0.15, 0, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - c * 0.2, y - c * 0.47 - bob, c * 0.4, c * 0.09);
  ctx.fillStyle = PALETTE.brassBright;
  ctx.beginPath(); ctx.arc(x + c * 0.2, y - c * 0.4 - bob, c * 0.055, 0, Math.PI * 2); ctx.fill();
  // Eyes look toward travel.
  ctx.fillStyle = '#26313a';
  const look = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[p.dir] ?? [0, 1];
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * c * 0.075 + look[0] * c * 0.04, y - c * 0.24 - bob + look[1] * c * 0.03, c * 0.028, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lantern in hand, swinging as she walks.
  const swing = walking ? Math.sin(now / 140) * c * 0.08 : Math.sin(now / 700) * c * 0.03;
  const lx = x + c * 0.36 + swing, ly = y + c * 0.14 - bob;
  ctx.strokeStyle = '#4a3410';
  ctx.lineWidth = Math.max(1.4, c * 0.05);
  ctx.beginPath(); ctx.moveTo(x + c * 0.22, y - c * 0.02 - bob); ctx.lineTo(lx, ly - c * 0.16); ctx.stroke();
  ctx.fillStyle = '#3c2c12';
  roundRect(ctx, lx - c * 0.11, ly - c * 0.16, c * 0.22, c * 0.3, c * 0.04); ctx.fill();
  const flicker = 0.85 + 0.15 * Math.sin(now / 90) * Math.sin(now / 37);
  ctx.fillStyle = `rgba(255, 196, 86, ${flicker})`;
  roundRect(ctx, lx - c * 0.07, ly - c * 0.11, c * 0.14, c * 0.2, c * 0.03); ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state, geo) {
  for (const part of state.particles) {
    const a = Math.max(0, part.life / part.maxLife);
    ctx.fillStyle = part.color.replace('A', String(a * 0.9));
    ctx.beginPath();
    ctx.arc(cx(geo, part.x), cy(geo, part.y), Math.max(1, geo.cell * part.r), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFog(ctx, state, geo, now) {
  const { garden, player } = state;
  const oilActive = state.time < state.oilUntil;
  const radius = TUNING.lanternCells + (oilActive ? TUNING.oilBonusCells : 0);
  // Unexplored ground is night-dark; charted ground stays dimly readable,
  // and the lantern burns a warm hole around the cartographer.
  for (const cell of garden.cells) {
    const d = Math.hypot(cell.x - player.px, cell.y - player.py);
    if (d < radius * 0.72) continue;
    const explored = state.explored.has(cell.x + ',' + cell.y);
    const edge = Math.min(1, (d - radius * 0.72) / (radius * 0.55));
    const alpha = explored ? 0.3 * edge : 0.7 * Math.max(0.25, edge);
    ctx.fillStyle = `rgba(7, 18, 13, ${alpha})`;
    ctx.fillRect(geo.x + cell.x * geo.cell - 0.5, geo.y + cell.y * geo.cell - 0.5, geo.cell + 1, geo.cell + 1);
  }
  const px = cx(geo, player.px), py = cy(geo, player.py);
  const glow = ctx.createRadialGradient(px, py, geo.cell * 0.4, px, py, geo.cell * radius);
  glow.addColorStop(0, `rgba(255, 205, 110, ${0.30 + 0.04 * Math.sin(now / 300)})`);
  glow.addColorStop(0.55, 'rgba(255, 190, 90, 0.13)');
  glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(geo.x, geo.y, geo.w, geo.h);
  // The exit beacon pierces the fog.
  const ex = cx(geo, garden.exit.x), ey = cy(geo, garden.exit.y);
  const beacon = ctx.createRadialGradient(ex, ey, 2, ex, ey, geo.cell * 1.5);
  beacon.addColorStop(0, 'rgba(255, 224, 150, 0.5)');
  beacon.addColorStop(1, 'rgba(255, 224, 150, 0)');
  ctx.fillStyle = beacon;
  ctx.fillRect(ex - geo.cell * 1.5, ey - geo.cell * 1.5, geo.cell * 3, geo.cell * 3);
}

function drawRail(ctx, state, now) {
  const { x, y, w } = RAIL;
  // Parchment panel.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, x, y, w, RAIL.h, 12);
  const g = ctx.createLinearGradient(x, y, x, y + RAIL.h);
  g.addColorStop(0, '#f3e3b4');
  g.addColorStop(1, '#e2cd93');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(122, 90, 40, .65)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, RAIL.h, 12); ctx.stroke();
  roundRect(ctx, x + 7, y + 7, w - 14, RAIL.h - 14, 9);
  ctx.strokeStyle = 'rgba(122, 90, 40, .35)';
  ctx.stroke();

  text(ctx, '✦ THE PARCHMENT MAP ✦', x + w / 2, y + 28, { size: 16, color: '#5d4520', align: 'center', weight: 'bold', spacing: 1 });
  drawMinimap(ctx, state, now);

  const exploredPct = Math.round((state.explored.size / state.garden.cells.length) * 100);
  text(ctx, `charted ${exploredPct}% of the garden`, x + w / 2, y + 236, { size: 13.5, color: '#7a5a28', align: 'center', font: 'italic Georgia, serif' });

  // Run ledger: the run is timed and counted, in ink.
  const ly = y + 258;
  text(ctx, '— RUN LEDGER —', x + w / 2, ly, { size: 13, color: '#5d4520', align: 'center', weight: 'bold', spacing: 2 });
  const par = Math.round(state.garden.solutionLength * TUNING.parSecondsPerCell);
  const rows = [
    ['⏱  Time', `${formatTime(state.time)}  ·  par ${formatTime(par)}`],
    ['👣 Steps', String(state.steps)],
    ['◆  Moon-gems', `${state.gemsGot} / ${state.garden.gems.length}`],
    ['✦  Brass key', state.hasKey ? 'in hand' : state.garden.gate.open ? 'gate open ✓' : 'not yet found'],
    ['✦  Score', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const ry = ly + 24 + i * 23;
    text(ctx, label, x + 30, ry, { size: 15, color: '#4c3a1c' });
    text(ctx, value, x + w - 30, ry, { size: 15, color: '#2e2410', align: 'right', weight: 'bold' });
    ctx.strokeStyle = 'rgba(122, 90, 40, .3)';
    ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(x + 28, ry + 11); ctx.lineTo(x + w - 28, ry + 11); ctx.stroke();
    ctx.setLineDash([]);
  });

  // Hearts and lantern oil.
  const hy = ly + 24 + rows.length * 23 + 8;
  text(ctx, 'Hearts', x + 30, hy, { size: 15, color: '#4c3a1c' });
  for (let i = 0; i < TUNING.hearts; i++) {
    drawHeart(ctx, x + w - 96 + i * 30, hy, 10, i < state.hearts ? PALETTE.heart : 'rgba(120,100,70,.35)');
  }
  const oilLeft = Math.max(0, state.oilUntil - state.time);
  text(ctx, oilLeft > 0 ? `🪔 Lantern oil — bright for ${Math.ceil(oilLeft)}s` : '🪔 Lantern burning steady',
    x + w / 2, hy + 28, { size: 13.5, color: oilLeft > 0 ? '#9a5b12' : '#7a5a28', align: 'center', font: 'italic Georgia, serif' });
}

function drawHeart(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.85);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.1, x, y - r * 0.35);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.1, x + r * 1.5, y - r * 0.1, x, y + r * 0.85);
  ctx.fill();
}

function drawMinimap(ctx, state, now) {
  const { garden } = state;
  const box = { x: RAIL.x + 24, y: RAIL.y + 46, w: RAIL.w - 48, h: 176 };
  const cell = Math.min(box.w / garden.cols, box.h / garden.rows);
  const mw = cell * garden.cols, mh = cell * garden.rows;
  const ox = box.x + (box.w - mw) / 2, oy = box.y + (box.h - mh) / 2;
  ctx.fillStyle = 'rgba(255, 250, 230, 0.55)';
  roundRect(ctx, ox - 5, oy - 5, mw + 10, mh + 10, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(122, 90, 40, .5)';
  ctx.stroke();
  // Only charted ground is inked — the map fills as you go.
  for (const cellDef of garden.cells) {
    if (!state.explored.has(cellDef.x + ',' + cellDef.y)) continue;
    const px = ox + cellDef.x * cell, py = oy + cellDef.y * cell;
    ctx.fillStyle = '#e8d9a8';
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    ctx.strokeStyle = '#3f6b4a';
    ctx.lineWidth = Math.max(1, cell * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (cellDef.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (cellDef.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (cellDef.walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (cellDef.walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    ctx.stroke();
  }
  const mark = (gx, gy, drawFn) => drawFn(ox + (gx + 0.5) * cell, oy + (gy + 0.5) * cell);
  if (state.explored.has(garden.exit.x + ',' + garden.exit.y) || state.screen !== 'playing') {
    mark(garden.exit.x, garden.exit.y, (mx, my) => {
      ctx.fillStyle = '#b8860b';
      drawStar(ctx, mx, my, Math.max(4, cell * 0.55));
    });
  }
  if (!garden.brassKey.taken && state.explored.has(garden.brassKey.x + ',' + garden.brassKey.y)) {
    mark(garden.brassKey.x, garden.brassKey.y, (mx, my) => {
      ctx.fillStyle = '#b8860b';
      ctx.beginPath(); ctx.arc(mx, my, Math.max(2.4, cell * 0.34), 0, Math.PI * 2); ctx.fill();
    });
  }
  if (state.explored.has(garden.gate.x + ',' + garden.gate.y)) {
    mark(garden.gate.x, garden.gate.y, (mx, my) => {
      ctx.fillStyle = garden.gate.open ? '#3f8a55' : '#8a2f2f';
      ctx.fillRect(mx - cell * 0.34, my - cell * 0.34, cell * 0.68, cell * 0.68);
    });
  }
  for (const gem of garden.gems) {
    if (gem.taken || !state.explored.has(gem.x + ',' + gem.y)) continue;
    mark(gem.x, gem.y, (mx, my) => {
      ctx.fillStyle = '#2b9ec4';
      ctx.beginPath(); ctx.arc(mx, my, Math.max(1.6, cell * 0.24), 0, Math.PI * 2); ctx.fill();
    });
  }
  // Compass rose in the corner of the map.
  const compassX = ox + mw - 4, compassY = oy + 8;
  ctx.fillStyle = '#7a5a28';
  drawStar(ctx, compassX, compassY, 8);
  text(ctx, 'N', compassX, compassY - 14, { size: 10, color: '#7a5a28', align: 'center', weight: 'bold' });
  // The cartographer, pulsing.
  mark(state.player.px, state.player.py, (mx, my) => {
    const pulse = 0.5 + 0.5 * Math.sin(now / 260);
    ctx.fillStyle = `rgba(180, 60, 40, ${0.3 + 0.3 * pulse})`;
    ctx.beginPath(); ctx.arc(mx, my, Math.max(5, cell * 0.85), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b43c28';
    ctx.beginPath(); ctx.arc(mx, my, Math.max(3, cell * 0.45), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff6dd';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  });
}

function drawToast(ctx, state, now) {
  const remain = state.toastUntil - now;
  const alpha = Math.min(1, remain / 350, (state.toastDuration - remain) / 250 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const label = state.toast;
  ctx.font = 'bold 19px Georgia, serif';
  const w = ctx.measureText(label).width + 52;
  const x = BOARD.x + (BOARD.w - w) / 2, y = BOARD.y + 14;
  roundRect(ctx, x, y, w, 40, 20);
  ctx.fillStyle = 'rgba(16, 36, 26, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 217, 122, .8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, label, BOARD.x + BOARD.w / 2, y + 21, { size: 19, color: PALETTE.brassBright, align: 'center', weight: 'bold' });
  ctx.restore();
}

function panel(ctx, w, h) {
  const x = BOARD.x + (BOARD.w - w) / 2, y = BOARD.y + (BOARD.h - h) / 2;
  ctx.fillStyle = 'rgba(6, 16, 11, 0.45)';
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, x, y, w, h, 16);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#f6e7ba');
  g.addColorStop(1, '#e6d096');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(122, 90, 40, .8)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 12);
  ctx.strokeStyle = 'rgba(122, 90, 40, .4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  return { x, y, w, h, cx: x + w / 2 };
}

function button(ctx, cx, y, label, now) {
  const pulse = 0.5 + 0.5 * Math.sin(now / 380);
  ctx.font = 'bold 19px Georgia, serif';
  const w = ctx.measureText(label).width + 56;
  roundRect(ctx, cx - w / 2, y - 22, w, 44, 22);
  ctx.fillStyle = '#22603c';
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 217, 122, ${0.55 + 0.4 * pulse})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, cx, y + 1, { size: 19, color: '#fdf3d0', align: 'center', weight: 'bold' });
  return { x: cx - w / 2, y: y - 22, w, h: 44 };
}

export const buttonRects = {};

function drawTitle(ctx, state, now) {
  const p = panel(ctx, 640, 342);
  text(ctx, '✦  THE CARTOGRAPHER’S HEDGE  ✦', p.cx, p.y + 44, { size: 29, color: '#3d2c10', align: 'center', weight: 'bold' });
  text(ctx, 'Five hedge mazes to chart by lantern light — a map that fills as you go.', p.cx, p.y + 76,
    { size: 15.5, color: '#6b5326', align: 'center', font: 'italic Georgia, serif' });
  const lines = [
    '✦  Find the brass key, open the iron gate, walk out through the arch.',
    '◆  Moon-gems and lantern oil hide in the dead ends — detours pay.',
    '✿  Thorn sprites patrol the paths; three hearts is all you carry.',
    '⏱  Every run is timed and every step counted in the ledger.',
  ];
  lines.forEach((line, i) => text(ctx, line, p.cx, p.y + 116 + i * 30, { size: 16.5, color: '#43331a', align: 'center' }));
  text(ctx, 'Move with WASD / arrow keys, or click any charted path to walk there.', p.cx, p.y + 248,
    { size: 14.5, color: '#6b5326', align: 'center' });
  buttonRects.primary = button(ctx, p.cx, p.y + 296, 'Begin charting  →', now);
}

function starsFor(state) {
  const par = state.garden.solutionLength * TUNING.parSecondsPerCell;
  let stars = 1;
  if (state.time <= par * 1.6) stars++;
  if (state.gemsGot >= Math.ceil(state.garden.gems.length * 0.7)) stars++;
  return stars;
}

function drawLevelDone(ctx, state) {
  const p = panel(ctx, 560, 320);
  const stars = starsFor(state);
  text(ctx, 'GARDEN CHARTED', p.cx, p.y + 42, { size: 28, color: '#3d2c10', align: 'center', weight: 'bold', spacing: 2 });
  text(ctx, LEVELS[state.levelIndex].name, p.cx, p.y + 72, { size: 15, color: '#6b5326', align: 'center', font: 'italic Georgia, serif' });
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < stars ? '#d9a441' : 'rgba(122,90,40,.3)';
    drawStar(ctx, p.cx - 52 + i * 52, p.y + 112, 22);
  }
  const exploredPct = Math.round((state.explored.size / state.garden.cells.length) * 100);
  const rows = [
    ['Time', formatTime(state.time)],
    ['Steps counted', String(state.steps)],
    ['Moon-gems', `${state.gemsGot} / ${state.garden.gems.length}`],
    ['Garden charted', exploredPct + '%'],
    ['Score', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const ry = p.y + 152 + i * 26;
    text(ctx, label, p.cx - 170, ry, { size: 16, color: '#4c3a1c' });
    text(ctx, value, p.cx + 170, ry, { size: 16, color: '#2e2410', align: 'right', weight: 'bold' });
  });
  const last = state.levelIndex >= LEVELS.length - 1;
  buttonRects.primary = button(ctx, p.cx, p.y + 292, last ? 'Bind the atlas  ✦' : 'Next garden  →', performance.now());
}

function drawAtlasDone(ctx, state) {
  const p = panel(ctx, 600, 330);
  text(ctx, '✦  THE ATLAS IS BOUND  ✦', p.cx, p.y + 44, { size: 28, color: '#3d2c10', align: 'center', weight: 'bold' });
  text(ctx, 'All five gardens charted, every gate opened, every arch walked through.', p.cx, p.y + 78,
    { size: 15, color: '#6b5326', align: 'center', font: 'italic Georgia, serif' });
  const rows = [
    ['Total time', formatTime(state.totalTime)],
    ['Total steps', String(state.totalSteps)],
    ['Moon-gems gathered', String(state.totalGems)],
    ['Final score', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const ry = p.y + 122 + i * 30;
    text(ctx, label, p.cx - 190, ry, { size: 17, color: '#4c3a1c' });
    text(ctx, value, p.cx + 190, ry, { size: 17, color: '#2e2410', align: 'right', weight: 'bold' });
  });
  const rank = state.score >= 9000 ? 'Master Cartographer' : state.score >= 6500 ? 'Royal Surveyor' : state.score >= 4500 ? 'Hedge Scholar' : 'Apprentice of the Paths';
  text(ctx, `Rank: ${rank}`, p.cx, p.y + 256, { size: 19, color: '#7a4a12', align: 'center', weight: 'bold' });
  buttonRects.primary = button(ctx, p.cx, p.y + 298, 'Chart the gardens again', performance.now());
}

function drawGameOver(ctx, state) {
  const p = panel(ctx, 540, 290);
  text(ctx, 'THE LANTERN GOES OUT', p.cx, p.y + 48, { size: 27, color: '#5d1f1f', align: 'center', weight: 'bold', spacing: 1 });
  text(ctx, 'The thorn sprites have pricked away your last heart.', p.cx, p.y + 84,
    { size: 15.5, color: '#6b5326', align: 'center', font: 'italic Georgia, serif' });
  text(ctx, `${LEVELS[state.levelIndex].name} · charted ${Math.round((state.explored.size / state.garden.cells.length) * 100)}% · ${state.steps} steps · ${formatTime(state.time)}`,
    p.cx, p.y + 122, { size: 15, color: '#43331a', align: 'center' });
  text(ctx, 'Your parchment keeps what you charted. Walk it again, wiser.', p.cx, p.y + 152,
    { size: 15, color: '#43331a', align: 'center' });
  buttonRects.primary = button(ctx, p.cx, p.y + 214, 'Relight the lantern  →', performance.now());
  text(ctx, 'or press R to restart this garden', p.cx, p.y + 256, { size: 13, color: '#6b5326', align: 'center' });
}

function drawPause(ctx, state) {
  const p = panel(ctx, 440, 210);
  text(ctx, 'PAUSED', p.cx, p.y + 52, { size: 28, color: '#3d2c10', align: 'center', weight: 'bold', spacing: 4 });
  text(ctx, 'The hedge holds its breath. The clock is stopped.', p.cx, p.y + 88,
    { size: 15, color: '#6b5326', align: 'center', font: 'italic Georgia, serif' });
  buttonRects.primary = button(ctx, p.cx, p.y + 148, 'Keep charting', performance.now());
}

function drawHelp(ctx) {
  const p = panel(ctx, 660, 360);
  text(ctx, 'HOW TO CHART A GARDEN', p.cx, p.y + 40, { size: 24, color: '#3d2c10', align: 'center', weight: 'bold', spacing: 1 });
  const lines = [
    ['Move', 'WASD or arrow keys — or click a path and walk there'],
    ['Goal', 'Brass key → iron gate → the WAY OUT arch ✦'],
    ['Map', 'The parchment inks in only where your lantern has been'],
    ['Moon-gems ◆', '150 points each, tucked into dead ends'],
    ['Lantern oil', 'Widens your light for 25 seconds'],
    ['Thorn sprites', 'They chase what they can reach — a touch costs a heart'],
    ['Ledger', 'Time, steps, gems and score are counted as you go'],
    ['Keys', 'P pause · R restart garden · M mute · H this help'],
  ];
  lines.forEach(([label, value], i) => {
    const ry = p.y + 84 + i * 32;
    text(ctx, label, p.x + 44, ry, { size: 15.5, color: '#7a4a12', weight: 'bold' });
    text(ctx, value, p.x + 210, ry, { size: 15.5, color: '#43331a' });
  });
  text(ctx, 'Press H or click anywhere to return to the garden.', p.cx, p.y + 330,
    { size: 13.5, color: '#6b5326', align: 'center', font: 'italic Georgia, serif' });
}
