// Level construction: carve the maze, then place entrance, exit, coloured
// keys before their gates, sentry patrols, shards in dead ends, hazards,

import { createSeededRandom } from './seeded-random.js';
import {
  generateVaultMaze, bfsDistances, findMazePath, farthestCell,
  listDeadEnds, cellIndex, openNeighbours, isDeadEnd,
} from './maze-generator.js';
import { BIOMES } from './vault-catalog.js';
import { proveVaultSolvable } from './pathfinding.js';

const keyOf = (x, y) => `${x},${y}`;

function pickSpreadCells(candidates, count, rng, minGap) {
  const pool = rng.shuffle([...candidates]);
  const chosen = [];
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (chosen.some((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < minGap)) continue;
    chosen.push(cell);
  }
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (!chosen.includes(cell)) chosen.push(cell);
  }
  return chosen;
}

// Build one playable level from a catalogue entry (campaign) or an endless size descr….
export function buildVaultLevel(spec, seed, mode = 'campaign', vaultIndex = 0) {
  const rng = createSeededRandom(seed);
  const { width, height } = spec;
  const cells = generateVaultMaze(width, height, rng.fork('maze'), 0.15);
  const start = { x: 0, y: height - 1 };
  const distFromStart = bfsDistances(width, height, cells, start);
  const exitInfo = farthestCell(width, height, distFromStart);
  const exit = exitInfo.cell;
  const solution = findMazePath(width, height, cells, start, exit) || [start, exit];
  const solutionSet = new Set(solution.map((c) => keyOf(c.x, c.y)));
  const occupied = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y)]);
  const deadEnds = listDeadEnds(width, height, cells)
    .filter((c) => !occupied.has(keyOf(c.x, c.y)));

  const gates = new Map();
  const keys = [];
  const gateColors = spec.keys || [];
  gateColors.forEach((color, i) => {
    const fraction = gateColors.length === 1 ? 0.58 : 0.34 + i * (0.5 / gateColors.length);
    let gateCell = solution[Math.min(solution.length - 2, Math.max(2, Math.floor(solution.length * fraction)))];
    let guard = 0;
    while (occupied.has(keyOf(gateCell.x, gateCell.y)) && guard < solution.length) {
      guard += 1;
      gateCell = solution[Math.min(solution.length - 2, Math.floor(solution.length * fraction) + guard)];
    }
    gates.set(keyOf(gateCell.x, gateCell.y), { x: gateCell.x, y: gateCell.y, color, open: false });
    occupied.add(keyOf(gateCell.x, gateCell.y));
    const earlierColors = new Set(gateColors.slice(0, i));
    const reachable = bfsDistances(width, height, cells, start, (x, y) => {
      const gate = gates.get(keyOf(x, y));
      return !gate || earlierColors.has(gate.color);
    });
    const keyCandidates = deadEnds.filter((c) => {
      const d = reachable[cellIndex(width, c.x, c.y)];
      return d > 3 && !occupied.has(keyOf(c.x, c.y));
    });
    const fallback = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const d = reachable[cellIndex(width, x, y)];
        if (d > 3 && !occupied.has(keyOf(x, y)) && !solutionSet.has(keyOf(x, y))) fallback.push({ x, y, d });
      }
    }
    fallback.sort((a, b) => b.d - a.d);
    const keyCell = keyCandidates.length > 0
      ? keyCandidates.sort((a, b) => reachable[cellIndex(width, b.x, b.y)] - reachable[cellIndex(width, a.x, a.y)])[0]
      : fallback[0] || solution[2];
    keys.push({ x: keyCell.x, y: keyCell.y, color, taken: false });
    occupied.add(keyOf(keyCell.x, keyCell.y));
  });

  const hazards = new Map();
  const systems = spec.systems || [];
  const hazardKind = BIOMES[spec.biome ?? 0].hazard;
  const hazardPool = [];
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (occupied.has(keyOf(x, y))) continue;
      const d = distFromStart[cellIndex(width, x, y)];
      if (d > 4) hazardPool.push({ x, y });
    }
  }
  const hazardCount = Math.round(width * height * 0.055);
  for (const cell of pickSpreadCells(hazardPool, hazardCount, rng.fork('hazard'), 2)) {
    const kind = systems.includes('cracked') && rng.chance(0.3) ? 'cracked' : hazardKind;
    hazards.set(keyOf(cell.x, cell.y), {
      x: cell.x, y: cell.y, kind,
      phase: rng.range(0, Math.PI * 2),
      dirX: rng.pick([-1, 0, 0, 1]), dirY: 0,
      broken: false, bridged: false,
    });
    const hazard = hazards.get(keyOf(cell.x, cell.y));
    if (hazard.dirX === 0) hazard.dirY = rng.pick([-1, 1]);
    occupied.add(keyOf(cell.x, cell.y));
  }

  const portals = new Map();
  if (systems.includes('portal')) {
    const spots = pickSpreadCells(
      deadEnds.filter((c) => !occupied.has(keyOf(c.x, c.y))),
      2, rng.fork('portal'), Math.floor(width / 2),
    );
    if (spots.length === 2) {
      portals.set(keyOf(spots[0].x, spots[0].y), { x: spots[1].x, y: spots[1].y, hue: 0 });
      portals.set(keyOf(spots[1].x, spots[1].y), { x: spots[0].x, y: spots[0].y, hue: 1 });
      occupied.add(keyOf(spots[0].x, spots[0].y));
      occupied.add(keyOf(spots[1].x, spots[1].y));
    }
  }

  const grates = new Set();
  if (systems.includes('grate')) {
    const pool = [];
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        if (occupied.has(keyOf(x, y)) || solutionSet.has(keyOf(x, y))) continue;
        if (openNeighbours(width, height, cells, x, y).length >= 3) pool.push({ x, y });
      }
    }
    for (const cell of pickSpreadCells(pool, 3, rng.fork('grate'), 4)) {
      grates.add(keyOf(cell.x, cell.y));
      occupied.add(keyOf(cell.x, cell.y));
    }
  }

  const blocks = new Map();
  let sealSwitch = null;
  if (systems.includes('block')) {
    const switchSpots = deadEnds.filter((c) => !occupied.has(keyOf(c.x, c.y)));
    if (switchSpots.length > 0) {
      const spot = switchSpots[switchSpots.length - 1];
      sealSwitch = { x: spot.x, y: spot.y, pressed: false };
      occupied.add(keyOf(spot.x, spot.y));
      const blockPool = [];
      for (let y = 1; y < height - 1; y += 1) {
        for (let x = 1; x < width - 1; x += 1) {
          if (occupied.has(keyOf(x, y)) || solutionSet.has(keyOf(x, y))) continue;
          if (openNeighbours(width, height, cells, x, y).length >= 3) blockPool.push({ x, y });
        }
      }
      const blockSpot = pickSpreadCells(blockPool, 1, rng.fork('block'), 0)[0];
      if (blockSpot) {
        blocks.set(keyOf(blockSpot.x, blockSpot.y), { x: blockSpot.x, y: blockSpot.y, px: blockSpot.x, py: blockSpot.y });
        occupied.add(keyOf(blockSpot.x, blockSpot.y));
      }
    }
  }

  const shardSpots = pickSpreadCells(
    deadEnds.filter((c) => !occupied.has(keyOf(c.x, c.y))),
    spec.shards || 4, rng.fork('shard'), 3,
  );
  if (shardSpots.length < (spec.shards || 4)) {
    const extraPool = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (occupied.has(keyOf(x, y))) continue;
        if (distFromStart[cellIndex(width, x, y)] > 6) extraPool.push({ x, y });
      }
    }
    for (const cell of pickSpreadCells(extraPool, (spec.shards || 4) - shardSpots.length, rng.fork('shard-extra'), 3)) {
      shardSpots.push(cell);
    }
  }
  const shards = shardSpots.map((c) => ({ x: c.x, y: c.y, taken: false }));
  shardSpots.forEach((c) => occupied.add(keyOf(c.x, c.y)));
  const flaskSpots = pickSpreadCells(
    deadEnds.filter((c) => !occupied.has(keyOf(c.x, c.y))),
    3, rng.fork('flask'), 4,
  );
  const flasks = flaskSpots.map((c) => ({ x: c.x, y: c.y, taken: false, amount: 26 }));
  flaskSpots.forEach((c) => occupied.add(keyOf(c.x, c.y)));
  const heartSpots = pickSpreadCells(
    deadEnds.filter((c) => !occupied.has(keyOf(c.x, c.y))), 1, rng.fork('heart'), 0,
  );
  const hearts = heartSpots.map((c) => ({ x: c.x, y: c.y, taken: false }));
  const checkpointCell = solution[Math.floor(solution.length * 0.45)] || start;
  const checkpoint = { x: checkpointCell.x, y: checkpointCell.y, lit: false };

  const sentryPool = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const d = distFromStart[cellIndex(width, x, y)];
      if (d > exitInfo.distance * 0.35 && !occupied.has(keyOf(x, y))) sentryPool.push({ x, y });
    }
  }
  const sentryAnchors = pickSpreadCells(sentryPool, spec.sentries || 1, rng.fork('sentry'), 6);

  const parSteps = Math.round(solution.length * 1.18) + gateColors.length * 13;
  const parTime = Math.round(solution.length * 0.36) + gateColors.length * 10 + 12;

  const level = {
    mode, vaultIndex, seed, spec,
    name: spec.name || 'Endless Vault',
    biome: BIOMES[spec.biome ?? 0],
    width, height, cells, start, exit, solution,
    gates, keys, hazards, portals, grates, blocks, sealSwitch,
    shards, flasks, hearts, checkpoint, sentryAnchors,
    parSteps, parTime,
    oilMax: spec.oil || 100,
    intro: spec.intro || 'Find the keys. Mind the dark. Reach the light.',
  };
  ensureVaultSolvable(level);
  return level;
}

// Safety net: a grate or block must never seal the only route to a key or the exit.
export function ensureVaultSolvable(level) {
  if (proveVaultSolvable(level) >= 0) return level;
  for (const grate of [...level.grates]) {
    level.grates.delete(grate);
    if (proveVaultSolvable(level) >= 0) return level;
  }
  level.blocks.clear();
  return level;
}

// Cells a sentry patrols between: its anchor and two far junctions.
export function sentryPatrolPoints(level, anchor, rng) {
  const dist = bfsDistances(level.width, level.height, level.cells, anchor);
  const junctions = [];
  for (let y = 0; y < level.height; y += 1) {
    for (let x = 0; x < level.width; x += 1) {
      const d = dist[cellIndex(level.width, x, y)];
      if (d >= 5 && d <= 11 && !isDeadEnd(level.cells[cellIndex(level.width, x, y)])) {
        junctions.push({ x, y });
      }
    }
  }
  const picked = pickSpreadCells(junctions, 2, rng, 5);
  return [anchor, ...picked];
}
