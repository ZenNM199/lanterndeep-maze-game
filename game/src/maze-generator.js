// Maze carving for LANTERNDEEP. A vault is a grid of cells; each cell stores
// a wall bitmask (N=1, E=2, S=4, W=8). The generator carves a spanning tree

export const WALL_NORTH = 1;
export const WALL_EAST = 2;
export const WALL_SOUTH = 4;
export const WALL_WEST = 8;

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, wall: WALL_NORTH, opposite: WALL_SOUTH },
  { name: 'east', dx: 1, dy: 0, wall: WALL_EAST, opposite: WALL_WEST },
  { name: 'south', dx: 0, dy: 1, wall: WALL_SOUTH, opposite: WALL_NORTH },
  { name: 'west', dx: -1, dy: 0, wall: WALL_WEST, opposite: WALL_EAST },
];

export function cellIndex(width, x, y) {
  return y * width + x;
}

export function inBounds(width, height, x, y) {
  return x >= 0 && y >= 0 && x < width && y < height;
}

// Carve a fresh maze.
export function generateVaultMaze(width, height, rng, braidChance = 0.16) {
  const cells = new Uint8Array(width * height).fill(15);
  const visited = new Uint8Array(width * height);
  const stack = [{ x: 0, y: height - 1 }];
  visited[cellIndex(width, 0, height - 1)] = 1;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (inBounds(width, height, nx, ny) && !visited[cellIndex(width, nx, ny)]) {
        options.push({ dir, nx, ny });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const choice = options[Math.floor(rng.next() * options.length)];
    cells[cellIndex(width, current.x, current.y)] &= ~choice.dir.wall;
    cells[cellIndex(width, choice.nx, choice.ny)] &= ~choice.dir.opposite;
    visited[cellIndex(width, choice.nx, choice.ny)] = 1;
    stack.push({ x: choice.nx, y: choice.ny });
  }
  braidMazeLoops(width, height, cells, rng, braidChance);
  return cells;
}

// Remove some interior walls, favouring dead ends, to open escape loops.
export function braidMazeLoops(width, height, cells, rng, braidChance) {
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = cellIndex(width, x, y);
      const degree = countOpenPassages(cells[idx]);
      const appetite = degree <= 1 ? braidChance * 2.4 : braidChance;
      if (!rng.chance(appetite)) continue;
      const closed = DIRECTIONS.filter((dir) => {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        return (cells[idx] & dir.wall) !== 0 && inBounds(width, height, nx, ny);
      });
      if (closed.length === 0) continue;
      const dir = closed[Math.floor(rng.next() * closed.length)];
      cells[idx] &= ~dir.wall;
      cells[cellIndex(width, x + dir.dx, y + dir.dy)] &= ~dir.opposite;
    }
  }
}

export function countOpenPassages(mask) {
  let open = 0;
  for (const dir of DIRECTIONS) if ((mask & dir.wall) === 0) open += 1;
  return open;
}

export function isDeadEnd(mask) {
  return countOpenPassages(mask) <= 1;
}

// Neighbours reachable through open walls (before gates and hazards).
export function openNeighbours(width, height, cells, x, y) {
  const result = [];
  const mask = cells[cellIndex(width, x, y)];
  for (const dir of DIRECTIONS) {
    if (mask & dir.wall) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inBounds(width, height, nx, ny)) result.push({ x: nx, y: ny, dir });
  }
  return result;
}

// Breadth-first distances from one cell; -1 means unreachable.
export function bfsDistances(width, height, cells, start, passable = null) {
  const dist = new Int32Array(width * height).fill(-1);
  const queue = [start];
  dist[cellIndex(width, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    const d = dist[cellIndex(width, cur.x, cur.y)];
    for (const next of openNeighbours(width, height, cells, cur.x, cur.y)) {
      const idx = cellIndex(width, next.x, next.y);
      if (dist[idx] !== -1) continue;
      if (passable && !passable(next.x, next.y)) continue;
      dist[idx] = d + 1;
      queue.push(next);
    }
  }
  return dist;
}

// Shortest open-wall path as a list of cells, or null when sealed off.
export function findMazePath(width, height, cells, start, goal, passable = null) {
  const prev = new Int32Array(width * height).fill(-2);
  const queue = [start];
  prev[cellIndex(width, start.x, start.y)] = -1;
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    if (cur.x === goal.x && cur.y === goal.y) break;
    for (const next of openNeighbours(width, height, cells, cur.x, cur.y)) {
      const idx = cellIndex(width, next.x, next.y);
      if (prev[idx] !== -2) continue;
      if (passable && !passable(next.x, next.y)) continue;
      prev[idx] = cellIndex(width, cur.x, cur.y);
      queue.push(next);
    }
  }
  const goalIdx = cellIndex(width, goal.x, goal.y);
  if (prev[goalIdx] === -2) return null;
  const path = [];
  let cursor = goalIdx;
  while (cursor !== -1) {
    path.push({ x: cursor % width, y: Math.floor(cursor / width) });
    cursor = prev[cursor];
  }
  return path.reverse();
}

// The cell farthest from start: where the exit earns its glow.
export function farthestCell(width, height, dist) {
  let best = { x: width - 1, y: 0 };
  let bestDist = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const d = dist[cellIndex(width, x, y)];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return { cell: best, distance: bestDist };
}

// All dead-end cells, the natural homes of keys, shards and chalk traps.
export function listDeadEnds(width, height, cells) {
  const ends = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isDeadEnd(cells[cellIndex(width, x, y)])) ends.push({ x, y });
    }
  }
  return ends;
}
