// The six route tools. Each one changes the route you can take, and each one
// has a price, so the chain locks together: oil is light and time, a flare

export const TOOL_DEFS = [
  { id: 'chalk', name: 'Chalk', key: 'C', detail: 'Mark this cell. Free, finite.' },
  { id: 'flare', name: 'Flare', key: 'F', detail: 'Burn 8 oil, reveal a wide map radius.' },
  { id: 'sprint', name: 'Sprint', key: 'Shift', detail: 'Faster steps, stamina drains.' },
  { id: 'rewind', name: 'Rewind', key: 'Q', detail: 'Return to where you stood seconds ago.' },
  { id: 'bridge', name: 'Bridge', key: 'E', detail: 'Lay a plank over a hazard cell.' },
  { id: 'dash', name: 'Phase Dash', key: 'Space', detail: 'Slip through one grate.' },
];

export function createToolBelt(level) {
  const scale = Math.max(1, Math.round(level.width / 15));
  return {
    chalk: 14 + scale * 4,
    chalkMax: 14 + scale * 4,
    flares: 3 + scale,
    rewindCharges: 3,
    bridges: 2 + Math.floor(scale / 2),
    dashCooldownMax: 4,
  };
}

// Spend lantern oil; returns false when the lantern cannot pay.
export function spendLanternOil(run, amount) {
  if (run.oil < amount) return false;
  run.oil -= amount;
  return true;
}

// Chalk: mark the current cell so a dead end stops lying to you.
export function useChalkMark(run, tools, cell) {
  const key = `${cell.x},${cell.y}`;
  if (run.chalkMarks.has(key)) return { ok: false, reason: 'already-marked' };
  if (tools.chalk <= 0) return { ok: false, reason: 'empty' };
  tools.chalk -= 1;
  run.chalkMarks.add(key);
  run.chalkUsed += 1;
  return { ok: true };
}

// Flare: oil becomes map.
export function useFlare(run, tools, fog, player, sentries) {
  if (tools.flares <= 0) return { ok: false, reason: 'empty' };
  if (!spendLanternOil(run, 8)) return { ok: false, reason: 'oil' };
  tools.flares -= 1;
  run.flaresUsed += 1;
  run.flareTimer = 2.6;
  run.flareX = player.cellX;
  run.flareY = player.cellY;
  const revealed = fog.revealRadius(player.cellX, player.cellY, 6.5);
  run.flareCellsRevealed += revealed;
  let stunned = 0;
  for (const sentry of sentries) {
    if (Math.hypot(sentry.x - player.x, sentry.y - player.y) < 4.5) {
      sentry.stunTimer = Math.max(sentry.stunTimer, 1.1);
      stunned += 1;
    }
  }
  return { ok: true, revealed, stunned };
}

// Rewind: the run remembers your recent cells; spend a charge to go back.
export function recordRewindHistory(run, cell, time) {
  const last = run.history[run.history.length - 1];
  if (last && last.x === cell.x && last.y === cell.y) return;
  run.history.push({ x: cell.x, y: cell.y, time });
  if (run.history.length > 90) run.history.splice(0, run.history.length - 90);
}

export function useRewind(run, tools, player, placePlayerAt) {
  if (tools.rewindCharges <= 0) return { ok: false, reason: 'empty' };
  const targetTime = run.time - 4;
  let target = run.history[0];
  for (const entry of run.history) {
    if (entry.time <= targetTime) target = entry;
  }
  if (!target || (target.x === player.cellX && target.y === player.cellY)) {
    return { ok: false, reason: 'nowhere' };
  }
  tools.rewindCharges -= 1;
  run.rewindsUsed += 1;
  const wasChased = run.anyChase;
  placePlayerAt(player, target.x, target.y);
  player.invulnerable = Math.max(player.invulnerable, 1.2);
  run.history = run.history.filter((entry) => entry.time <= target.time);
  return { ok: true, target, wasChased };
}

// Bridge: lay a plank on the hazard underfoot or the one you face.
export function useBridgePlank(run, tools, level, player) {
  if (tools.bridges <= 0) return { ok: false, reason: 'empty' };
  const facing = {
    north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0],
  }[player.facing] || [1, 0];
  const candidates = [
    `${player.cellX},${player.cellY}`,
    `${player.cellX + facing[0]},${player.cellY + facing[1]}`,
  ];
  for (const key of candidates) {
    const hazard = level.hazards.get(key);
    if (hazard && !hazard.bridged && hazard.kind !== 'cracked') {
      hazard.bridged = true;
      tools.bridges -= 1;
      run.bridgesUsed += 1;
      return { ok: true, hazard };
    }
  }
  return { ok: false, reason: 'no-hazard' };
}

// Phase dash: brief intangibility for grates, paid with a cooldown.
export function usePhaseDash(run, player) {
  if (player.dashCooldown > 0) return { ok: false, reason: 'cooldown' };
  player.dashCooldown = 4;
  run.phasing = 0.55;
  run.dashesUsed += 1;
  return { ok: true };
}
