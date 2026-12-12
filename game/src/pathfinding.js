// Route finding over a live vault: click-to-walk for the player, pursuit
// routes for sentries, and the solvability proof the build runs over all

import { cellIndex, openNeighbours } from './maze-generator.js';

// Is this cell enterable right now, given keys and tools in hand?.
export function isCellPassable(level, x, y, options = {}) {
  const key = `${x},${y}`;
  const gate = level.gates.get(key);
  if (gate && !gate.open) {
    if (!options.keys || !options.keys.has(gate.color)) return false;
  }
  if (level.grates.has(key) && !options.canPhase) return false;
  if (level.blocks.has(key) && !options.ignoreBlocks) return false;
  return true;
}

// A* over open walls with a small penalty for hazard cells.
export function findRoute(level, start, goal, options = {}) {
  const { width, height, cells } = level;
  const open = new Map();
  const cameFrom = new Map();
  const costSoFar = new Map();
  const startKey = cellIndex(width, start.x, start.y);
  const goalKey = cellIndex(width, goal.x, goal.y);
  const heuristic = (x, y) => Math.abs(x - goal.x) + Math.abs(y - goal.y);
  open.set(startKey, heuristic(start.x, start.y));
  costSoFar.set(startKey, 0);
  const hazardPenalty = options.hazardPenalty ?? 2.5;
  while (open.size > 0) {
    let currentKey = -1;
    let currentScore = Infinity;
    for (const [key, score] of open) {
      if (score < currentScore) {
        currentScore = score;
        currentKey = key;
      }
    }
    if (currentKey === goalKey) break;
    open.delete(currentKey);
    const cx = currentKey % width;
    const cy = Math.floor(currentKey / width);
    for (const next of openNeighbours(width, height, cells, cx, cy)) {
      if (!isCellPassable(level, next.x, next.y, options)) continue;
      const nextKey = cellIndex(width, next.x, next.y);
      let stepCost = 1;
      if (level.hazards.has(`${next.x},${next.y}`)) stepCost += hazardPenalty;
      const tentative = costSoFar.get(currentKey) + stepCost;
      if (costSoFar.has(nextKey) && costSoFar.get(nextKey) <= tentative) continue;
      costSoFar.set(nextKey, tentative);
      cameFrom.set(nextKey, currentKey);
      open.set(nextKey, tentative + heuristic(next.x, next.y));
    }
  }
  if (!cameFrom.has(goalKey) && goalKey !== startKey) return null;
  const path = [];
  let cursor = goalKey;
  while (cursor !== undefined) {
    path.push({ x: cursor % width, y: Math.floor(cursor / width) });
    if (cursor === startKey) break;
    cursor = cameFrom.get(cursor);
  }
  return path.reverse();
}

// Prove a vault can be finished: search over (cell, keys held) states.
export function proveVaultSolvable(level) {
  const { width, height, cells } = level;
  const keyAt = new Map();
  for (const item of level.keys) keyAt.set(`${item.x},${item.y}`, item.color);
  const colorBit = new Map();
  for (const gate of level.gates.values()) {
    if (!colorBit.has(gate.color)) colorBit.set(gate.color, 1 << colorBit.size);
  }
  for (const color of keyAt.values()) {
    if (!colorBit.has(color)) colorBit.set(color, 1 << colorBit.size);
  }
  const startMask = keyAt.has(`${level.start.x},${level.start.y}`)
    ? colorBit.get(keyAt.get(`${level.start.x},${level.start.y}`))
    : 0;
  const seen = new Set([`${level.start.x},${level.start.y},${startMask}`]);
  const queue = [{ x: level.start.x, y: level.start.y, mask: startMask, steps: 0 }];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    if (cur.x === level.exit.x && cur.y === level.exit.y) return cur.steps;
    for (const next of openNeighbours(width, height, cells, cur.x, cur.y)) {
      const gate = level.gates.get(`${next.x},${next.y}`);
      if (gate && !(cur.mask & colorBit.get(gate.color))) continue;
      if (level.grates.has(`${next.x},${next.y}`)) continue;
      if (level.blocks.has(`${next.x},${next.y}`)) continue;
      let mask = cur.mask;
      const found = keyAt.get(`${next.x},${next.y}`);
      if (found) mask |= colorBit.get(found);
      const destinations = [{ x: next.x, y: next.y }];
      const portal = level.portals.get(`${next.x},${next.y}`);
      if (portal) destinations.push({ x: portal.x, y: portal.y });
      for (const dest of destinations) {
        const stateKey = `${dest.x},${dest.y},${mask}`;
        if (seen.has(stateKey)) continue;
        seen.add(stateKey);
        queue.push({ x: dest.x, y: dest.y, mask, steps: cur.steps + 1 });
      }
    }
  }
  return -1;
}

// Line of sight along grid cells, used by sentry vision cones.
export function hasLineOfSight(level, fromX, fromY, toX, toY) {
  const steps = Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY)) * 3;
  if (steps === 0) return true;
  let prevX = Math.floor(fromX);
  let prevY = Math.floor(fromY);
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = Math.floor(fromX + (toX - fromX) * t);
    const y = Math.floor(fromY + (toY - fromY) * t);
    if (x === prevX && y === prevY) continue;
    if (Math.abs(x - prevX) + Math.abs(y - prevY) > 1) return false;
    const neighbours = openNeighbours(level.width, level.height, level.cells, prevX, prevY);
    if (!neighbours.some((n) => n.x === x && n.y === y)) return false;
    prevX = x;
    prevY = y;
  }
  return true;
}
