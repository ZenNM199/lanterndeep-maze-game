// Hazards with rhythm and telegraphs: flood currents that shove you along,
// lava vents and thorn beds that flare on a visible cycle, ice that keeps

import { canStep, directionByName } from './player-controller.js';

// 0..1 heat for rhythmic hazards; above 0.78 the cell is dangerous.
export function hazardHeat(hazard, time) {
  if (hazard.kind === 'lava') return 0.5 + 0.5 * Math.sin(time * 2.2 + hazard.phase);
  if (hazard.kind === 'thorn') return 0.5 + 0.5 * Math.sin(time * 1.9 + hazard.phase);
  return 0;
}

export function isHazardDangerous(hazard, time) {
  if (!hazard || hazard.bridged) return false;
  if (hazard.kind === 'lava' || hazard.kind === 'thorn') return hazardHeat(hazard, time) > 0.78;
  if (hazard.kind === 'cracked') return hazard.broken;
  return false;
}

// Apply the cell the keeper just arrived on.
export function applyHazardOnArrive(level, run, player, time) {
  const hazard = level.hazards.get(`${player.cellX},${player.cellY}`);
  if (!hazard || hazard.bridged) return null;
  if (hazard.kind === 'current') {
    const dirName = hazard.dirX > 0 ? 'east' : hazard.dirX < 0 ? 'west' : hazard.dirY > 0 ? 'south' : 'north';
    const verdict = canStep(level, run, player.cellX, player.cellY, directionByName(dirName));
    if (verdict.ok && !verdict.pushBlock) {
      player.bufferedDir = dirName;
      player.route = [];
      return { kind: 'current-push', dirName };
    }
    return { kind: 'current-blocked' };
  }
  if (hazard.kind === 'ice') {
    const verdict = canStep(level, run, player.cellX, player.cellY, directionByName(player.facing));
    if (verdict.ok && !verdict.pushBlock) {
      player.slideDir = player.facing;
      return { kind: 'ice-slide' };
    }
    player.slideDir = null;
    return { kind: 'ice-stop' };
  }
  if (hazard.kind === 'cracked' && !hazard.broken) {
    hazard.broken = true;
    run.oil = Math.max(0, run.oil - 3);
    return { kind: 'cracked-break', oilCost: 3 };
  }
  if ((hazard.kind === 'lava' || hazard.kind === 'thorn') && isHazardDangerous(hazard, time)) {
    run.oil = Math.max(0, run.oil - 6);
    return { kind: `${hazard.kind}-burn`, oilCost: 6 };
  }
  return null;
}

// Continuous burn while standing in a flaring vent or thorn bed.
export function applyHazardStanding(level, run, player, time, dt) {
  const hazard = level.hazards.get(`${player.cellX},${player.cellY}`);
  if (!hazard || hazard.bridged) return 0;
  if ((hazard.kind === 'lava' || hazard.kind === 'thorn') && isHazardDangerous(hazard, time)) {
    const cost = dt * 9;
    run.oil = Math.max(0, run.oil - cost);
    return cost;
  }
  return 0;
}

// Human warning for the HUD when the next cells hold a rhythmic trap.
export function hazardWarningLabel(level, player, time) {
  const hazard = level.hazards.get(`${player.cellX},${player.cellY}`);
  if (!hazard || hazard.bridged) return null;
  if (hazard.kind === 'lava') return hazardHeat(hazard, time) > 0.6 ? 'VENT FLARING — MOVE' : 'Vent resting — cross now';
  if (hazard.kind === 'thorn') return hazardHeat(hazard, time) > 0.6 ? 'THORNS RISING — MOVE' : 'Thorns down — cross now';
  if (hazard.kind === 'current') return 'Current pushes you onward';
  if (hazard.kind === 'ice') return 'Ice: you will slide';
  if (hazard.kind === 'cracked') return hazard.broken ? 'Cracked floor broken' : 'Cracked floor: 3 oil';
  return null;
}
