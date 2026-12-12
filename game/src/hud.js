// HUD: scope title bar plus a panel timing and counting the run.

import { LAYOUT, drawKeyBadge } from './renderer.js';
import { drawMinimap, roundRectPath } from './minimap-fog.js';
import { formatClock, formatClockTenths, liveRunScore } from './scoring.js';
import { KEY_COLORS, FEATS, vaultLabel } from './vault-catalog.js';
import { totalStars } from './save-progress.js';
import { seedCode } from './seeded-random.js';
import { hazardWarningLabel } from './traps-and-currents.js';
import { SENTRY_STATES } from './sentry-ai.js';

export const SCOPE_LINE = '12 vaults · 4 biomes · 6 route tools · sentries hunt';

export function drawTopBar(ctx, game, time, menu = false) {
  const palette = game.level ? game.level.biome.palette : null;
  ctx.fillStyle = '#07131f';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.topBar.h);
  ctx.fillStyle = palette ? palette.accent : '#ffb52e';
  ctx.fillRect(0, LAYOUT.topBar.h - 3, LAYOUT.width, 3);
  ctx.save();
  ctx.translate(38, 33);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  glow.addColorStop(0, 'rgba(255,220,130,0.9)');
  glow.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb52e';
  ctx.lineWidth = 3;
  roundRectPath(ctx, -10, -15, 20, 30, 5);
  ctx.stroke();
  ctx.fillStyle = '#ffcf5e';
  ctx.beginPath();
  ctx.ellipse(0, 1, 4.5, 8 + Math.sin(time * 5) * 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff7df';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('LANTERNDEEP', 66, 38);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(SCOPE_LINE, 68, 59);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#eaf7ff';
  ctx.font = '800 20px system-ui, sans-serif';
  if (menu || !game.level) {
    const p = game.progress;
    ctx.fillText(`Campaign ★ ${totalStars(p)}/36 · ${p.unlocked}/12 vaults unlocked`, LAYOUT.width - 18, 32);
    ctx.fillStyle = '#8fc3dd';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`Feats ${Object.keys(p.feats).length}/${FEATS.length} · 4 biomes · next vault ${Math.min(12, p.unlocked)}`, LAYOUT.width - 18, 55);
  } else {
    const where = game.level.mode === 'campaign'
      ? `${vaultLabel(game.level.vaultIndex)} — ${game.level.name}`
      : `Endless ${game.level.spec.sizeId || ''} — seed ${seedCode(game.level.seed)}`;
    ctx.fillText(where, LAYOUT.width - 18, 32);
    ctx.fillStyle = palette ? palette.accentSoft : '#8fc3dd';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`${game.level.biome.name} · seed ${seedCode(game.level.seed)} · ${game.level.width}×${game.level.height} maze`, LAYOUT.width - 18, 55);
  }
}

function statBox(ctx, x, y, w, label, value, accent, sub = null) {
  ctx.fillStyle = 'rgba(4,14,24,0.88)';
  roundRectPath(ctx, x, y, w, 58, 9);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fc6dc';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(label, x + 10, y + 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText(value, x + 10, y + 46);
  if (sub) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd98a';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(sub, x + w - 9, y + 46);
  }
}

export function drawSidePanel(ctx, game, time) {
  const { level, run, tools, fog, player } = game;
  const palette = level.biome.palette;
  const panel = LAYOUT.panel;
  ctx.fillStyle = palette.panel;
  roundRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.fill();
  ctx.strokeStyle = palette.wall;
  ctx.lineWidth = 2;
  ctx.stroke();
  const x = panel.x + 14;
  const w = panel.w - 28;
  let y = panel.y + 12;

  ctx.textAlign = 'left';
  ctx.fillStyle = palette.accentSoft;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('MAP — FILLS AS YOU GO', x, y + 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe95e';
  ctx.fillText(`${Math.round(fog.exploredShare() * 100)}% explored`, x + w, y + 14);
  y += 24;
  const mapH = 196;
  drawMinimap(ctx, level, fog, player, { x, y, w, h: mapH }, {
    pulse: 0.5 + 0.5 * Math.sin(time * 3.4),
    showSentries: run.flareTimer > 0,
    sentries: game.sentries,
  });
  y += mapH + 12;

  const half = (w - 10) / 2;
  statBox(ctx, x, y, half, 'TIME', formatClockTenths(run.time), palette.accent, `par ${formatClock(level.parTime)}`);
  statBox(ctx, x + half + 10, y, half, 'STEPS', String(run.steps), palette.accent, `par ${level.parSteps}`);
  y += 68;
  statBox(ctx, x, y, half, run.finished ? 'FINAL SCORE' : 'RUN SCORE', (run.finished && game.lastResult ? game.lastResult.total : liveRunScore(run, level)).toLocaleString('en-US'), '#ffe95e', run.timesCaught ? `caught ${run.timesCaught}x` : 'uncaught');
  statBox(ctx, x + half + 10, y, half, 'SHARDS', `${run.shardsTaken}/${level.shards.length}`, '#7df9ff', '+350 ea');
  y += 68;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText(`LANTERN OIL  ${Math.max(0, Math.round(run.oil))} / ${level.oilMax}`, x, y + 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = run.oil < 22 ? '#ff4d6d' : '#9fc6dc';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(run.oil < 22 ? 'FIND A FLASK' : 'flare = 8 oil', x + w, y + 14);
  y += 20;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRectPath(ctx, x, y, w, 20, 7);
  ctx.fill();
  const oilShare = Math.max(0, Math.min(1, run.oil / level.oilMax));
  const oilGradient = ctx.createLinearGradient(x, y, x + w, y);
  oilGradient.addColorStop(0, '#ff8a3d');
  oilGradient.addColorStop(1, '#ffe95e');
  ctx.fillStyle = run.oil < 22 && Math.floor(time * 3) % 2 === 0 ? '#ff4d6d' : oilGradient;
  if (oilShare > 0.01) {
    roundRectPath(ctx, x + 2, y + 2, (w - 4) * oilShare, 16, 5);
    ctx.fill();
  }
  y += 30;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b8ff5e';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('SPRINT STAMINA (Shift)', x, y + 11);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRectPath(ctx, x + 150, y, w - 150, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#b8ff5e';
  if (player.stamina > 1) {
    roundRectPath(ctx, x + 152, y + 2, (w - 154) * (player.stamina / 100), 8, 4);
    ctx.fill();
  }
  y += 24;

  ctx.fillStyle = '#eaf7ff';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText('KEYS', x, y + 15);
  const gateColors = [...new Set([...level.gates.values()].map((g) => g.color))];
  const keySlot = gateColors.length > 0 ? (w - 58) / gateColors.length : 0;
  gateColors.forEach((color, i) => {
    const keyX = x + 58 + i * keySlot;
    drawKeyBadge(ctx, color, keyX + 14, y + 13, 14, run.keysHeld.has(color));
    ctx.fillStyle = run.keysHeld.has(color) ? KEY_COLORS[color].glow : '#6d8a9c';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(KEY_COLORS[color].name, keyX + 32, y + 17);
  });
  y += 34;

  ctx.fillStyle = palette.accentSoft;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ROUTE TOOLS', x, y + 14);
  y += 20;
  const toolRows = [
    ['C  Chalk', tools.chalk],
    ['F  Flare', tools.flares],
    ['Q  Rewind', tools.rewindCharges],
    ['E  Bridge', tools.bridges],
    ['Space  Dash', player.dashCooldown > 0 ? `${player.dashCooldown.toFixed(1)}s` : 'READY'],
    ['Shift  Sprint', player.sprinting ? 'RUNNING' : 'ready'],
  ];
  const colW = (w - 8) / 2;
  toolRows.forEach(([label, value], i) => {
    const tx = x + (i % 2) * (colW + 8);
    const ty = y + Math.floor(i / 2) * 34;
    ctx.fillStyle = 'rgba(4,14,24,0.85)';
    roundRectPath(ctx, tx, ty, colW, 29, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d9edf7';
    ctx.font = '700 13.5px system-ui, sans-serif';
    ctx.fillText(label, tx + 8, ty + 19);
    ctx.textAlign = 'right';
    ctx.fillStyle = value === 0 ? '#ff4d6d' : '#ffe95e';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(String(value), tx + colW - 8, ty + 19);
  });
  y += 3 * 34 + 8;

  ctx.fillStyle = 'rgba(255,233,94,0.12)';
  roundRectPath(ctx, x, y, w, 52, 9);
  ctx.fill();
  ctx.strokeStyle = '#ffe95e';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe95e';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('OBJECTIVE', x + 10, y + 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15.5px system-ui, sans-serif';
  wrapText(ctx, game.objectiveText(), x + 10, y + 39, w - 20, 18, 1);
  y += 60;
  const worst = game.sentries.reduce((acc, s) => {
    const rank = { patrol: 0, search: 1, corner: 2, chase: 3 }[s.state];
    return rank > acc.rank ? { rank, state: s.state } : acc;
  }, { rank: -1, state: 'patrol' });
  const warning = hazardWarningLabel(level, player, time);
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = run.finished ? '#b8ff5e' : SENTRY_STATES[worst.state].color;
  const n = game.sentries.length;
  ctx.fillText(run.finished ? 'Wardens stood down ✓' : `Sentries: ${SENTRY_STATES[worst.state].label} (${n} warden${n === 1 ? '' : 's'})`, x, y + 14);
  if (warning) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffb52e';
    ctx.fillText(warning, x + w, y + 14);
  }
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text).split(/\s+/);
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = word;
      if (lines >= maxLines) return lines;
    } else {
      line = trial;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines += 1;
  }
  return lines;
}

// Toast message centred over the maze, for pickups and warnings.
export function drawToast(ctx, message, alpha) {
  if (!message || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.font = '900 24px system-ui, sans-serif';
  const w = ctx.measureText(message).width + 44;
  const x = LAYOUT.view.x + (LAYOUT.view.w - w) / 2;
  const y = LAYOUT.view.y + 18;
  ctx.fillStyle = 'rgba(6,16,26,0.92)';
  roundRectPath(ctx, x, y, w, 44, 11);
  ctx.fill();
  ctx.strokeStyle = '#ffe95e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff7df';
  ctx.textAlign = 'center';
  ctx.fillText(message, x + w / 2, y + 30);
  ctx.restore();
}
