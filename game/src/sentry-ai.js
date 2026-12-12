// Sentry wardens with four named states, shown in the HUD and above each
// sentry: PATROL between junctions, CHASE when the lantern is seen, SEARCH

import { findRoute, hasLineOfSight } from './pathfinding.js';
import { isDeadEnd, cellIndex } from './maze-generator.js';

export const SENTRY_STATES = {
  patrol: { label: 'PATROL', color: '#8fc3dd' },
  chase: { label: 'CHASE!', color: '#ff4d6d' },
  search: { label: 'SEARCH', color: '#ffb52e' },
  corner: { label: 'CORNER', color: '#c07bff' },
};

export function createSentry(anchor, patrolPoints, index) {
  return {
    index,
    x: anchor.x + 0.5,
    y: anchor.y + 0.5,
    cellX: anchor.x,
    cellY: anchor.y,
    fromX: anchor.x,
    fromY: anchor.y,
    toX: anchor.x,
    toY: anchor.y,
    moveT: 1,
    state: 'patrol',
    patrolPoints,
    patrolIndex: index % Math.max(1, patrolPoints.length),
    route: [],
    lastSeen: null,
    searchTimer: 0,
    facingAngle: 0,
    alertCooldown: 0,
    stunTimer: 0,
  };
}

// Can this sentry see the keeper? Range, cone and walls all count.
export function sentryCanSeePlayer(level, sentry, player, oilShare) {
  const dx = player.x - sentry.x;
  const dy = player.y - sentry.y;
  const distance = Math.hypot(dx, dy);
  const sightRange = 3.4 + oilShare * 2.6;
  if (distance > sightRange) return false;
  if (distance > 1.15) {
    const angleToPlayer = Math.atan2(dy, dx);
    let diff = angleToPlayer - sentry.facingAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.05) return false;
  }
  return hasLineOfSight(level, sentry.x, sentry.y, player.x, player.y);
}

function routeTo(level, sentry, goal, run) {
  if (!goal) return [];
  const path = findRoute(
    level,
    { x: sentry.cellX, y: sentry.cellY },
    { x: goal.x, y: goal.y },
    { keys: run.keysHeld, hazardPenalty: 0.4 },
  );
  return path ? path.slice(1) : [];
}

export function updateSentry(sentry, level, player, run, dt, hooks) {
  sentry.alertCooldown = Math.max(0, sentry.alertCooldown - dt);
  if (sentry.stunTimer > 0) {
    sentry.stunTimer -= dt;
    return;
  }
  const oilShare = Math.max(0, Math.min(1, run.oil / level.oilMax));
  const seesPlayer = player.invulnerable <= 0 && sentryCanSeePlayer(level, sentry, player, oilShare);
  const playerCell = { x: player.cellX, y: player.cellY };
  const playerInDeadEnd = isDeadEnd(level.cells[cellIndex(level.width, playerCell.x, playerCell.y)]);
  const distanceToPlayer = Math.hypot(player.x - sentry.x, player.y - sentry.y);

  if (seesPlayer) {
    sentry.lastSeen = { ...playerCell };
    if (playerInDeadEnd && distanceToPlayer < 3.4 && distanceToPlayer > 1.05) {
      if (sentry.state !== 'corner') hooks.onStateChange(sentry, 'corner');
      sentry.state = 'corner';
    } else {
      if (sentry.state !== 'chase') {
        hooks.onStateChange(sentry, 'chase');
        if (sentry.alertCooldown <= 0) {
          hooks.onAlert(sentry);
          sentry.alertCooldown = 4;
        }
      }
      sentry.state = 'chase';
    }
    sentry.searchTimer = 3.2;
  } else if (sentry.state === 'chase' || sentry.state === 'corner') {
    sentry.state = 'search';
    hooks.onStateChange(sentry, 'search');
  } else if (sentry.state === 'search') {
    sentry.searchTimer -= dt;
    if (sentry.searchTimer <= 0) {
      sentry.state = 'patrol';
      sentry.lastSeen = null;
      hooks.onStateChange(sentry, 'patrol');
    }
  }

  if (sentry.moveT >= 1) {
    sentry.cellX = sentry.toX;
    sentry.cellY = sentry.toY;
    let goal = null;
    if (sentry.state === 'chase') goal = playerCell;
    else if (sentry.state === 'corner') {
      goal = sentry.lastSeen;
      if (goal && Math.abs(goal.x - sentry.cellX) + Math.abs(goal.y - sentry.cellY) <= 1) {
        goal = null;
        sentry.facingAngle = Math.atan2(player.y - sentry.y, player.x - sentry.x);
      }
    } else if (sentry.state === 'search') goal = sentry.lastSeen;
    else {
      goal = sentry.patrolPoints[sentry.patrolIndex];
      if (goal && goal.x === sentry.cellX && goal.y === sentry.cellY) {
        sentry.patrolIndex = (sentry.patrolIndex + 1) % sentry.patrolPoints.length;
        goal = sentry.patrolPoints[sentry.patrolIndex];
      }
    }
    if (goal && (goal.x !== sentry.cellX || goal.y !== sentry.cellY)) {
      if (sentry.route.length === 0) sentry.route = routeTo(level, sentry, goal, run);
      const next = sentry.route.shift();
      if (next) {
        sentry.fromX = sentry.cellX;
        sentry.fromY = sentry.cellY;
        sentry.toX = next.x;
        sentry.toY = next.y;
        sentry.moveT = 0;
        sentry.facingAngle = Math.atan2(next.y - sentry.cellY, next.x - sentry.cellX);
      } else {
        sentry.route = [];
        if (sentry.state === 'patrol') {
          sentry.patrolIndex = (sentry.patrolIndex + 1) % sentry.patrolPoints.length;
        }
      }
    } else if (sentry.state === 'patrol') {
      sentry.facingAngle += dt * 0.7;
    }
  }

  if (sentry.moveT < 1) {
    const speed = sentry.state === 'chase' ? 4.35 : sentry.state === 'corner' ? 3.6 : sentry.state === 'search' ? 3.3 : 2.35;
    sentry.moveT = Math.min(1, sentry.moveT + dt * speed);
    const t = sentry.moveT;
    sentry.x = sentry.fromX + 0.5 + (sentry.toX - sentry.fromX) * t;
    sentry.y = sentry.fromY + 0.5 + (sentry.toY - sentry.fromY) * t;
    if (sentry.moveT >= 1) {
      sentry.cellX = sentry.toX;
      sentry.cellY = sentry.toY;
      sentry.x = sentry.cellX + 0.5;
      sentry.y = sentry.cellY + 0.5;
      if (sentry.state === 'chase' || sentry.state === 'search') sentry.route = [];
    }
  }

  if (player.invulnerable <= 0 && distanceToPlayer < 0.52) {
    hooks.onCatch(sentry);
  }
}

// Vision cone geometry for the renderer: a translucent warning wedge.
export function sentryVisionCone(sentry, oilShare) {
  return {
    x: sentry.x,
    y: sentry.y,
    angle: sentry.facingAngle,
    spread: 1.05,
    range: 3.4 + oilShare * 2.6,
  };
}
