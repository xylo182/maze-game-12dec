// maze.js — garden generation and pathfinding.
// A garden is a grid of cells; each cell knows which of its four walls stand.
// Generation is a recursive-backtracker maze, lightly braided (a few walls
// knocked through so loops exist and a sprite can be dodged), then dressed:
// the way out sits at the far end of the longest solution, an iron gate
// blocks that solution part-way, the brass key hides in a dead end on the
// entrance side of the gate, and moon-gems and lantern oil fill other
// dead ends. Everything is seeded, so a garden is the same every run.
import { makeRng } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's', name: 'north' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w', name: 'east' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n', name: 'south' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e', name: 'west' },
];

const key = (x, y) => x + ',' + y;

export function generateGarden(level) {
  const { cols, rows } = level;
  const rng = makeRng(level.seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Recursive backtracker, iterative.
  const stack = [at(0, 0)];
  at(0, 0).seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, cell: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter(({ cell }) => cell && !cell.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, cell } = rng.pick(options);
    cur.walls[d.wall] = false;
    cell.walls[d.opposite] = false;
    cell.seen = true;
    stack.push(cell);
  }

  // Braid: knock through a few extra walls so the garden has loops.
  for (const cell of cells) {
    if (rng.next() > level.braid) continue;
    const standing = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
    if (!standing.length) continue;
    const d = rng.pick(standing);
    cell.walls[d.wall] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
  }

  const start = { x: 0, y: rows - 1 };
  const distFromStart = bfsDistances(cells, cols, rows, start, null);
  // The way out: the reachable cell farthest from the entrance.
  let exit = start, best = -1;
  for (const cell of cells) {
    const d = distFromStart.get(key(cell.x, cell.y)) ?? -1;
    if (d > best) { best = d; exit = { x: cell.x, y: cell.y }; }
  }
  const solution = bfsPath(cells, cols, rows, start, exit, null);

  // The iron gate stands on the solution, a little past half way — on a
  // cell whose closing truly seals the way out, so no braided loop slips
  // past it. Among sealing cells, take the one nearest 58% of the solution.
  const target = Math.floor(solution.length * 0.58);
  let gateIndex = Math.max(2, Math.min(solution.length - 3, target));
  let bestGap = Infinity;
  for (let i = 2; i < solution.length - 2; i++) {
    const cell = solution[i];
    const sealed = bfsPath(cells, cols, rows, start, exit, { x: cell.x, y: cell.y, open: false });
    if (sealed.length === 0 && Math.abs(i - target) < bestGap) {
      bestGap = Math.abs(i - target);
      gateIndex = i;
    }
  }
  const gateCell = solution[gateIndex];
  const gate = { x: gateCell.x, y: gateCell.y, open: false };

  // Dead ends, split by which side of the gate they fall on.
  const deadEnds = cells.filter((c) =>
    Object.values(c.walls).filter(Boolean).length === 3 &&
    !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y));
  const beforeGate = deadEnds.filter((c) => {
    const p = bfsPath(cells, cols, rows, start, c, gate);
    return p.length > 0;
  });
  const shuffledBefore = rng.shuffle([...beforeGate]);
  const keyCell = shuffledBefore[0] ?? solution[Math.floor(solution.length / 4)];
  const brassKey = { x: keyCell.x, y: keyCell.y, taken: false };

  const used = new Set([key(start.x, start.y), key(exit.x, exit.y), key(gate.x, gate.y), key(brassKey.x, brassKey.y)]);
  const gemSpots = rng.shuffle(deadEnds.filter((c) => !used.has(key(c.x, c.y))));
  const gems = [];
  for (const c of gemSpots) {
    if (gems.length >= level.gems) break;
    gems.push({ x: c.x, y: c.y, taken: false });
    used.add(key(c.x, c.y));
  }
  // Top up with far cells if a garden runs short of dead ends.
  if (gems.length < level.gems) {
    const far = rng.shuffle(cells.filter((c) => !used.has(key(c.x, c.y)) &&
      (distFromStart.get(key(c.x, c.y)) ?? 0) > solution.length / 3));
    for (const c of far) {
      if (gems.length >= level.gems) break;
      gems.push({ x: c.x, y: c.y, taken: false });
      used.add(key(c.x, c.y));
    }
  }

  const oilSpots = rng.shuffle(deadEnds.filter((c) => !used.has(key(c.x, c.y))));
  const oils = oilSpots.slice(0, 2).map((c) => ({ x: c.x, y: c.y, taken: false }));

  // Thorn sprites start far from the entrance, spread across the garden.
  const spriteSpots = rng.shuffle(cells.filter((c) =>
    (distFromStart.get(key(c.x, c.y)) ?? 0) > solution.length * 0.45 &&
    !used.has(key(c.x, c.y))));
  const sprites = [];
  for (const c of spriteSpots) {
    if (sprites.length >= level.sprites) break;
    if (sprites.some((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 6)) continue;
    sprites.push({ x: c.x, y: c.y, px: c.x, py: c.y, path: [], wait: rng.range(0, 1.2), seed: rng.int(1, 99999) });
  }

  return { cols, rows, cells, start, exit, gate, brassKey, gems, oils, sprites, solutionLength: solution.length };
}

export function neighbours(cells, cols, rows, cell, gate) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = cell.x + d.dx, ny = cell.y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    if (gate && !gate.open && nx === gate.x && ny === gate.y) continue;
    out.push(cells[ny * cols + nx]);
  }
  return out;
}

export function bfsPath(cells, cols, rows, from, to, gate) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [cells[from.y * cols + from.x]];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of neighbours(cells, cols, rows, cur, gate)) {
      const k = key(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (n.x === to.x && n.y === to.y) {
        const path = [];
        let node = n;
        while (node) { path.unshift({ x: node.x, y: node.y }); node = prev.get(key(node.x, node.y)); }
        return path;
      }
      queue.push(n);
    }
  }
  return [];
}

export function bfsDistances(cells, cols, rows, from, gate) {
  const dist = new Map([[key(from.x, from.y), 0]]);
  const queue = [cells[from.y * cols + from.x]];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(key(cur.x, cur.y));
    for (const n of neighbours(cells, cols, rows, cur, gate)) {
      const k = key(n.x, n.y);
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      queue.push(n);
    }
  }
  return dist;
}
