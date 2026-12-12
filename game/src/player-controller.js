// The lantern keeper: smooth cell-to-cell movement with input buffering, so
// a turn pressed a fraction early still lands, wall bumps that answer at

import { DIRECTIONS, cellIndex } from './maze-generator.js';
import { isCellPassable } from './pathfinding.js';

export function createPlayer(start) {
  return {
    x: start.x + 0.5,
    y: start.y + 0.5,
    cellX: start.x,
    cellY: start.y,
    fromX: start.x,
    fromY: start.y,
    toX: start.x,
    toY: start.y,
    moveT: 1,
    facing: 'east',
    bufferedDir: null,
    route: [],
    stamina: 100,
    sprinting: false,
    invulnerable: 0,
    dashCooldown: 0,
    bumpTimer: 0,
    bumpDir: null,
    slideDir: null,
    bobPhase: 0,
  };
}

export function directionByName(name) {
  return DIRECTIONS.find((d) => d.name === name);
}

// Can the keeper step from their cell in this direction right now?.
export function canStep(level, run, fromX, fromY, dir, options = {}) {
  const mask = level.cells[cellIndex(level.width, fromX, fromY)];
  if (mask & dir.wall) return { ok: false, reason: 'wall' };
  const nx = fromX + dir.dx;
  const ny = fromY + dir.dy;
  if (nx < 0 || ny < 0 || nx >= level.width || ny >= level.height) return { ok: false, reason: 'wall' };
  const gate = level.gates.get(`${nx},${ny}`);
  if (gate && !gate.open && !run.keysHeld.has(gate.color)) {
    return { ok: false, reason: 'gate', gate };
  }
  if (level.grates.has(`${nx},${ny}`) && !options.phasing) {
    return { ok: false, reason: 'grate' };
  }
  const block = level.blocks.get(`${nx},${ny}`);
  if (block) {
    const beyondX = nx + dir.dx;
    const beyondY = ny + dir.dy;
    const blockMask = level.cells[cellIndex(level.width, nx, ny)];
    if (blockMask & dir.wall) return { ok: false, reason: 'block' };
    if (!isCellPassable(level, beyondX, beyondY, { keys: run.keysHeld })) {
      return { ok: false, reason: 'block' };
    }
    return { ok: true, pushBlock: block, nx, ny };
  }
  return { ok: true, nx, ny };
}

// Advance movement.
export function updatePlayerMovement(player, level, run, dt, input, hooks) {
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.bumpTimer = Math.max(0, player.bumpTimer - dt);
  const wantSprint = input.sprint && player.stamina > 1 && player.moveT < 1;
  player.sprinting = Boolean(wantSprint);
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - dt * 30);
  else player.stamina = Math.min(100, player.stamina + dt * 17);

  if (input.dir) player.bufferedDir = input.dir;

  if (player.moveT >= 1) {
    player.cellX = player.toX;
    player.cellY = player.toY;
    let dirName = player.slideDir || player.bufferedDir;
    if (!dirName && player.route.length > 0) {
      const next = player.route[0];
      const dx = next.x - player.cellX;
      const dy = next.y - player.cellY;
      if (dx === 0 && dy === 0) player.route.shift();
      else dirName = dx > 0 ? 'east' : dx < 0 ? 'west' : dy > 0 ? 'south' : 'north';
    }
    if (dirName) {
      const dir = directionByName(dirName);
      player.facing = dirName;
      const verdict = canStep(level, run, player.cellX, player.cellY, dir, {
        phasing: run.phasing > 0,
      });
      if (verdict.ok) {
        if (verdict.pushBlock) hooks.onPushBlock(verdict.pushBlock, dir);
        player.fromX = player.cellX;
        player.fromY = player.cellY;
        player.toX = verdict.nx;
        player.toY = verdict.ny;
        player.moveT = 0;
        if (player.route.length > 0 && player.route[0].x === verdict.nx && player.route[0].y === verdict.ny) {
          player.route.shift();
        }
        player.bufferedDir = null;
        hooks.onStepStart(verdict.nx, verdict.ny, dirName);
      } else {
        if (player.slideDir) player.slideDir = null;
        if (player.bufferedDir === dirName) player.bufferedDir = null;
        player.route = [];
        player.bumpTimer = 0.16;
        player.bumpDir = dirName;
        hooks.onBump(verdict.reason, dir, verdict.gate);
      }
    }
  }

  if (player.moveT < 1) {
    const hazardHere = level.hazards.get(`${player.toX},${player.toY}`);
    let speed = player.sprinting ? 7.4 : 4.9;
    if (hazardHere && hazardHere.kind === 'current' && !hazardHere.bridged) speed *= 0.82;
    if (run.phasing > 0) speed *= 1.5;
    player.moveT = Math.min(1, player.moveT + dt * speed);
    const t = player.moveT;
    const eased = t * t * (3 - 2 * t);
    player.x = player.fromX + 0.5 + (player.toX - player.fromX) * eased;
    player.y = player.fromY + 0.5 + (player.toY - player.fromY) * eased;
    player.bobPhase += dt * (player.sprinting ? 15 : 10.5);
    if (player.moveT >= 1) {
      player.cellX = player.toX;
      player.cellY = player.toY;
      player.x = player.cellX + 0.5;
      player.y = player.cellY + 0.5;
      hooks.onArrive(player.cellX, player.cellY);
    }
  } else {
    player.x = player.cellX + 0.5;
    player.y = player.cellY + 0.5;
  }
}

// Teleport the keeper (portal, respawn, rewind) with movement reset.
export function placePlayerAt(player, x, y) {
  player.cellX = x;
  player.cellY = y;
  player.fromX = x;
  player.fromY = y;
  player.toX = x;
  player.toY = y;
  player.x = x + 0.5;
  player.y = y + 0.5;
  player.moveT = 1;
  player.route = [];
  player.bufferedDir = null;
  player.slideDir = null;
}
