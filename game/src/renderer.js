// Scene renderer: the maze itself, drawn big and bright. Floors, hazards,
// chalk, portals, grates, blocks, gates, keys, shards, the glowing labelled

import { cellIndex, isDeadEnd } from './maze-generator.js';
import { KEY_COLORS } from './vault-catalog.js';
import {
  drawFloorTile, drawWallSegment, drawHazardTile, drawGate, drawKeyItem,
  drawExitPortal, drawPortalPair, drawShard, drawOilFlask, drawHeart, cellHash,
} from './biome-art.js';
import { sentryVisionCone, SENTRY_STATES } from './sentry-ai.js';
import { roundRectPath } from './minimap-fog.js';

export const LAYOUT = {
  width: 1280,
  height: 800,
  topBar: { x: 0, y: 0, w: 1280, h: 66 },
  view: { x: 14, y: 78, w: 888, h: 708 },
  panel: { x: 914, y: 78, w: 352, h: 708 },
};

export function drawMazeScene(ctx, game, time) {
  const { level, fog, player, camera, run, settings } = game;
  const palette = level.biome.palette;
  ctx.fillStyle = palette.deep;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRectPath(ctx, LAYOUT.view.x - 4, LAYOUT.view.y - 4, LAYOUT.view.w + 8, LAYOUT.view.h + 8, 14);
  ctx.fill();
  ctx.strokeStyle = palette.wall;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  roundRectPath(ctx, LAYOUT.view.x, LAYOUT.view.y, LAYOUT.view.w, LAYOUT.view.h, 12);
  ctx.clip();
  const origin = camera.origin(level);
  const size = origin.size;
  const px = (cellX) => origin.x + cellX * size;
  const py = (cellY) => origin.y + cellY * size;

  for (let y = 0; y < level.height; y += 1) {
    for (let x = 0; x < level.width; x += 1) {
      const explored = fog.isExplored(x, y);
      drawFloorTile(ctx, level, x, y, px(x), py(y), size, time, explored);
      if (!explored) {
        ctx.fillStyle = 'rgba(2,6,12,0.62)';
        ctx.fillRect(px(x), py(y), size + 1, size + 1);
      }
    }
  }

  for (const hazard of level.hazards.values()) {
    if (fog.isExplored(hazard.x, hazard.y)) {
      drawHazardTile(ctx, hazard, px(hazard.x), py(hazard.y), size, time);
    }
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2.4, size * 0.09);
  ctx.lineCap = 'round';
  for (const mark of run.chalkMarks) {
    const [mx, my] = mark.split(',').map(Number);
    const cx = px(mx) + size / 2;
    const cy = py(my) + size / 2;
    const r = size * 0.24;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r);
    ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
  for (const [key, target] of level.portals) {
    const [x, y] = key.split(',').map(Number);
    if (fog.isExplored(x, y)) drawPortalPair(ctx, px(x), py(y), size, time, target.hue);
  }
  for (const key of level.grates) {
    const [x, y] = key.split(',').map(Number);
    if (!fog.isExplored(x, y)) continue;
    ctx.fillStyle = 'rgba(20,26,34,0.92)';
    roundRectPath(ctx, px(x) + 2, py(y) + 2, size - 4, size - 4, size * 0.14);
    ctx.fill();
    ctx.strokeStyle = '#c07bff';
    ctx.lineWidth = Math.max(2, size * 0.07);
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(px(x) + (size * i) / 4, py(y) + size * 0.1);
      ctx.lineTo(px(x) + (size * i) / 4, py(y) + size * 0.9);
      ctx.stroke();
    }
    ctx.fillStyle = '#ecd9ff';
    ctx.font = `800 ${Math.max(9, size * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('DASH', px(x) + size / 2, py(y) + size * 0.58);
  }
  if (level.sealSwitch && fog.isExplored(level.sealSwitch.x, level.sealSwitch.y)) {
    const sx = px(level.sealSwitch.x) + size / 2;
    const sy = py(level.sealSwitch.y) + size / 2;
    ctx.fillStyle = level.sealSwitch.pressed ? '#b8ff5e' : '#5e7a2e';
    ctx.beginPath();
    ctx.arc(sx, sy, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#eaffc9';
    ctx.lineWidth = Math.max(2, size * 0.06);
    ctx.stroke();
    ctx.fillStyle = '#16240c';
    ctx.font = `900 ${Math.max(10, size * 0.34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('SEAL', sx, sy + size * 0.12);
  }
  const checkpoint = level.checkpoint;
  if (fog.isExplored(checkpoint.x, checkpoint.y)) {
    const cx = px(checkpoint.x) + size / 2;
    const cy = py(checkpoint.y) + size / 2;
    ctx.strokeStyle = checkpoint.lit ? '#ffe95e' : 'rgba(255,233,94,0.45)';
    ctx.lineWidth = Math.max(2.2, size * 0.08);
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = checkpoint.lit ? '#ffe95e' : 'rgba(255,233,94,0.6)';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const shard of level.shards) {
    if (!shard.taken && fog.isExplored(shard.x, shard.y)) {
      drawShard(ctx, px(shard.x) + size / 2, py(shard.y) + size / 2, size, time);
    }
  }
  for (const flask of level.flasks) {
    if (!flask.taken && fog.isExplored(flask.x, flask.y)) {
      drawOilFlask(ctx, px(flask.x) + size / 2, py(flask.y) + size / 2, size, time);
    }
  }
  for (const heart of level.hearts) {
    if (!heart.taken && fog.isExplored(heart.x, heart.y)) {
      drawHeart(ctx, px(heart.x) + size / 2, py(heart.y) + size / 2, size, time);
    }
  }
  for (const key of level.keys) {
    if (!key.taken && fog.isExplored(key.x, key.y)) {
      drawKeyItem(ctx, key.color, px(key.x) + size / 2, py(key.y) + size / 2, size, time);
    }
  }

  for (let y = 0; y < level.height; y += 1) {
    for (let x = 0; x < level.width; x += 1) {
      const mask = level.cells[cellIndex(level.width, x, y)];
      const explored = fog.isExplored(x, y);
      ctx.globalAlpha = explored ? 1 : 0.34;
      if (mask & 1) drawWallSegment(ctx, palette, px(x), py(y), px(x) + size, py(y), size, settings.highContrast);
      if (mask & 8) drawWallSegment(ctx, palette, px(x), py(y), px(x), py(y) + size, size, settings.highContrast);
      if (y === level.height - 1 && (mask & 4)) drawWallSegment(ctx, palette, px(x), py(y) + size, px(x) + size, py(y) + size, size, settings.highContrast);
      if (x === level.width - 1 && (mask & 2)) drawWallSegment(ctx, palette, px(x) + size, py(y), px(x) + size, py(y) + size, size, settings.highContrast);
      ctx.globalAlpha = 1;
      if (explored && isDeadEnd(mask) && cellHash(x, y, 11) > 0.35) {
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = Math.max(1.2, size * 0.045);
        ctx.beginPath();
        ctx.moveTo(px(x) + size * 0.2, py(y) + size * 0.82);
        ctx.lineTo(px(x) + size * 0.48, py(y) + size * 0.5);
        ctx.lineTo(px(x) + size * 0.78, py(y) + size * 0.66);
        ctx.stroke();
      }
    }
  }

  for (const block of level.blocks.values()) {
    const bx = px(block.px);
    const by = py(block.py);
    ctx.fillStyle = '#6b5636';
    roundRectPath(ctx, bx + size * 0.1, by + size * 0.1, size * 0.8, size * 0.8, size * 0.1);
    ctx.fill();
    ctx.strokeStyle = '#d8b878';
    ctx.lineWidth = Math.max(2, size * 0.07);
    roundRectPath(ctx, bx + size * 0.1, by + size * 0.1, size * 0.8, size * 0.8, size * 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + size * 0.1, by + size * 0.1);
    ctx.lineTo(bx + size * 0.9, by + size * 0.9);
    ctx.moveTo(bx + size * 0.9, by + size * 0.1);
    ctx.lineTo(bx + size * 0.1, by + size * 0.9);
    ctx.stroke();
  }
  for (const gate of level.gates.values()) {
    if (!gate.open) drawGate(ctx, gate, px(gate.x), py(gate.y), size, time);
  }
  drawExitPortal(ctx, px(level.exit.x), py(level.exit.y), size, time);

  const oilShare = Math.max(0, Math.min(1, run.oil / level.oilMax));
  for (const sentry of game.sentries) {
    const cone = sentryVisionCone(sentry, oilShare);
    const cx = px(cone.x);
    const cy = py(cone.y);
    const stateInfo = SENTRY_STATES[sentry.state];
    ctx.fillStyle = sentry.state === 'chase' ? 'rgba(255,77,109,0.14)' : 'rgba(255,181,46,0.09)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, Math.min(cone.range, 4.4) * size, cone.angle - cone.spread, cone.angle + cone.spread);
    ctx.closePath();
    ctx.fill();
    drawSentry(ctx, sentry, cx, cy, size, time, stateInfo);
  }

  drawPlayerKeeper(ctx, game, px(player.x), py(player.y), size, time);

  const lightRadius = size * (2.6 + oilShare * 4.6) * (run.flareTimer > 0 ? 1.7 : 1);
  const light = ctx.createRadialGradient(px(player.x), py(player.y), size * 0.4, px(player.x), py(player.y), lightRadius);
  light.addColorStop(0, 'rgba(255,214,120,0.20)');
  light.addColorStop(0.55, 'rgba(255,190,80,0.07)');
  light.addColorStop(1, 'rgba(0,0,10,0.34)');
  ctx.fillStyle = light;
  ctx.fillRect(LAYOUT.view.x, LAYOUT.view.y, LAYOUT.view.w, LAYOUT.view.h);
  if (run.flareTimer > 0) {
    const flareGlow = ctx.createRadialGradient(px(run.flareX + 0.5), py(run.flareY + 0.5), 4, px(run.flareX + 0.5), py(run.flareY + 0.5), size * 7);
    flareGlow.addColorStop(0, 'rgba(255,240,190,0.5)');
    flareGlow.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = flareGlow;
    ctx.fillRect(LAYOUT.view.x, LAYOUT.view.y, LAYOUT.view.w, LAYOUT.view.h);
  }

  game.particles.draw(ctx, (cellX, cellY) => ({ x: px(cellX), y: py(cellY) }), size);
  ctx.restore();

  drawExitCompass(ctx, game, origin, size, time);
}

function drawSentry(ctx, sentry, cx, cy, size, time, stateInfo) {
  const hover = Math.sin(time * 3.1 + sentry.index * 1.7) * size * 0.05;
  ctx.save();
  ctx.translate(cx, cy + hover);
  ctx.fillStyle = '#1c2430';
  ctx.beginPath();
  ctx.moveTo(-size * 0.3, size * 0.38);
  ctx.quadraticCurveTo(-size * 0.34, -size * 0.3, 0, -size * 0.42);
  ctx.quadraticCurveTo(size * 0.34, -size * 0.3, size * 0.3, size * 0.38);
  ctx.quadraticCurveTo(0, size * 0.24, -size * 0.3, size * 0.38);
  ctx.fill();
  ctx.strokeStyle = stateInfo.color;
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.stroke();
  const ex = Math.cos(sentry.facingAngle) * size * 0.09;
  const ey = Math.sin(sentry.facingAngle) * size * 0.07;
  ctx.fillStyle = stateInfo.color;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(ex + side * size * 0.11, -size * 0.12 + ey, size * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffb52e';
  ctx.lineWidth = Math.max(1.8, size * 0.055);
  ctx.beginPath();
  ctx.moveTo(size * 0.3, size * 0.05);
  ctx.lineTo(size * 0.44, size * 0.22);
  ctx.stroke();
  ctx.fillStyle = sentry.stunTimer > 0 ? '#8fc3dd' : '#ff4d6d';
  ctx.beginPath();
  ctx.arc(size * 0.44, size * 0.3, size * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const label = sentry.stunTimer > 0 ? 'STUNNED' : stateInfo.label;
  ctx.font = `900 ${Math.max(10, size * 0.36)}px system-ui, sans-serif`;
  const labelW = ctx.measureText(label).width + 12;
  ctx.fillStyle = 'rgba(8,12,18,0.88)';
  roundRectPath(ctx, cx - labelW / 2, cy - size * 0.86, labelW, Math.max(16, size * 0.5), 5);
  ctx.fill();
  ctx.fillStyle = stateInfo.color;
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy - size * 0.86 + Math.max(13, size * 0.38));
}

function drawPlayerKeeper(ctx, game, cx, cy, size, time) {
  const { player, run } = game;
  const bob = player.moveT < 1 ? Math.abs(Math.sin(player.bobPhase)) * size * 0.06 : Math.sin(time * 2.2) * size * 0.02;
  let bumpX = 0;
  let bumpY = 0;
  if (player.bumpTimer > 0 && player.bumpDir) {
    const push = Math.sin((player.bumpTimer / 0.16) * Math.PI) * size * 0.13;
    if (player.bumpDir === 'east') bumpX = push;
    if (player.bumpDir === 'west') bumpX = -push;
    if (player.bumpDir === 'south') bumpY = push;
    if (player.bumpDir === 'north') bumpY = -push;
  }
  ctx.save();
  ctx.translate(cx + bumpX, cy + bumpY - bob);
  if (player.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  if (run.phasing > 0) ctx.globalAlpha = 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.38 + bob, size * 0.3, size * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  ctx.moveTo(-size * 0.3, size * 0.4);
  ctx.quadraticCurveTo(-size * 0.36, -size * 0.28, 0, -size * 0.44);
  ctx.quadraticCurveTo(size * 0.36, -size * 0.28, size * 0.3, size * 0.4);
  ctx.quadraticCurveTo(0, size * 0.26, -size * 0.3, size * 0.4);
  ctx.fill();
  ctx.strokeStyle = '#b8ff5e';
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.stroke();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(0, -size * 0.14, size * 0.19, 0, Math.PI * 2);
  ctx.fill();
  const look = { east: [0.07, 0], west: [-0.07, 0], north: [0, -0.05], south: [0, 0.05] }[player.facing] || [0.07, 0];
  ctx.fillStyle = '#16202c';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc((look[0] + side * 0.075) * size, (-0.14 + look[1]) * size, size * 0.032, 0, Math.PI * 2);
    ctx.fill();
  }
  const oilShare = Math.max(0, Math.min(1, run.oil / game.level.oilMax));
  const lanternX = size * 0.42;
  const lanternY = size * 0.14;
  const flameGlow = ctx.createRadialGradient(lanternX, lanternY, 1, lanternX, lanternY, size * (0.5 + oilShare * 0.7));
  flameGlow.addColorStop(0, 'rgba(255,226,140,0.85)');
  flameGlow.addColorStop(1, 'rgba(255,226,140,0)');
  ctx.fillStyle = flameGlow;
  ctx.beginPath();
  ctx.arc(lanternX, lanternY, size * (0.5 + oilShare * 0.7), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2a12';
  ctx.lineWidth = Math.max(2, size * 0.06);
  roundRectPath(ctx, lanternX - size * 0.11, lanternY - size * 0.16, size * 0.22, size * 0.32, size * 0.05);
  ctx.stroke();
  ctx.fillStyle = '#ffcf5e';
  ctx.beginPath();
  ctx.ellipse(lanternX, lanternY, size * 0.055, size * (0.07 + oilShare * 0.07), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Edge arrow toward the exit whenever it sits outside the zoomed view.
function drawExitCompass(ctx, game, origin, size, time) {
  const { level } = game;
  const exitPx = origin.x + (level.exit.x + 0.5) * size;
  const exitPy = origin.y + (level.exit.y + 0.5) * size;
  const view = LAYOUT.view;
  if (exitPx > view.x + 30 && exitPx < view.x + view.w - 30 && exitPy > view.y + 30 && exitPy < view.y + view.h - 30) {
    return;
  }
  const cx = Math.max(view.x + 34, Math.min(view.x + view.w - 34, exitPx));
  const cy = Math.max(view.y + 34, Math.min(view.y + view.h - 34, exitPy));
  const angle = Math.atan2(exitPy - cy, exitPx - cx);
  const pulse = 1 + Math.sin(time * 4) * 0.1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffe95e';
  ctx.strokeStyle = '#7a4d00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffe95e';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', cx, cy + 32);
}

export function drawKeyBadge(ctx, colorName, cx, cy, size, held) {
  const colors = KEY_COLORS[colorName];
  ctx.globalAlpha = held ? 1 : 0.32;
  ctx.fillStyle = colors.dark;
  ctx.beginPath();
  ctx.arc(cx, cy, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors.main;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = colors.glow;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - size * 0.32, cy, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.05, cy);
  ctx.lineTo(cx + size * 0.62, cy);
  ctx.moveTo(cx + size * 0.42, cy);
  ctx.lineTo(cx + size * 0.42, cy + size * 0.34);
  ctx.stroke();
  ctx.globalAlpha = 1;
}
