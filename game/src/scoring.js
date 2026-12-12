// Run scoring and star awards. A wrong turn costs something here in plain
// numbers: every second and step over par bleeds points, shards and leftover

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function formatClockTenths(seconds) {
  const tenths = Math.floor((seconds % 1) * 10);
  return `${formatClock(seconds)}.${tenths}`;
}

// Live score while running, so the HUD number moves as you dawdle.
export function liveRunScore(run, level) {
  const base = 4000;
  const timeCost = Math.floor(run.time * 9);
  const stepCost = run.steps * 4;
  const shardBonus = run.shardsTaken * 350;
  const keyBonus = run.keysHeld.size * 250;
  const caughtCost = run.timesCaught * 600;
  const parBonus = Math.max(0, level.parTime - run.time) * 6;
  return Math.max(0, Math.round(base - timeCost - stepCost + shardBonus + keyBonus - caughtCost + parBonus));
}

// Final breakdown shown on the win screen, line by line.
export function scoreVaultRun(run, level) {
  const lines = [];
  const base = 4000;
  lines.push({ label: 'Vault cleared', value: base });
  const timeBonus = Math.round(Math.max(0, level.parTime * 1.6 - run.time) * 14);
  lines.push({ label: `Time ${formatClockTenths(run.time)} (par ${formatClock(level.parTime)})`, value: timeBonus });
  const stepBonus = Math.round(Math.max(0, level.parSteps * 1.5 - run.steps) * 7);
  lines.push({ label: `Steps ${run.steps} (par ${level.parSteps})`, value: stepBonus });
  lines.push({ label: `Shards ${run.shardsTaken}/${level.shards.length}`, value: run.shardsTaken * 350 });
  lines.push({ label: `Oil remaining ${Math.round(run.oil)}`, value: Math.round(run.oil) * 12 });
  if (run.timesCaught > 0) {
    lines.push({ label: `Caught ${run.timesCaught}x by sentries`, value: -run.timesCaught * 600 });
  } else {
    lines.push({ label: 'Never caught', value: 500 });
  }
  if (run.flaresUsed > 0) lines.push({ label: `Flares burned ${run.flaresUsed}`, value: -run.flaresUsed * 40 });
  const total = Math.max(0, lines.reduce((sum, line) => sum + line.value, 0));
  return { lines, total, stars: awardVaultStars(run, level) };
}

// 1 star for finishing, 2 for par, 3 for par with shards and no capture.
export function awardVaultStars(run, level) {
  let stars = 1;
  const underPar = run.time <= level.parTime * 1.15 && run.steps <= level.parSteps * 1.2;
  if (underPar) stars = 2;
  const shardShare = level.shards.length === 0 ? 1 : run.shardsTaken / level.shards.length;
  if (run.time <= level.parTime && run.steps <= level.parSteps && shardShare >= 0.6 && run.timesCaught === 0) {
    stars = 3;
  }
  return stars;
}

// Campaign grade from total stars out of 36.
export function campaignGrade(stars) {
  if (stars >= 33) return 'S — Keeper of the Deep';
  if (stars >= 27) return 'A — Lantern Master';
  if (stars >= 20) return 'B — Vault Runner';
  if (stars >= 12) return 'C — Wandering Keeper';
  return 'D — Still Descending';
}
