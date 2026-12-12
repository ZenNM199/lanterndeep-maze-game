// Procedural biome art: every tile, wall, gate, key and creature is drawn
// with canvas paths at render time. No image assets, no borrowed art. Each

import { KEY_COLORS } from './vault-catalog.js';
import { roundRectPath } from './minimap-fog.js';

// Deterministic per-cell variation so tiles never shimmer between frames.
export function cellHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function drawFloorTile(ctx, level, x, y, px, py, size, time, explored) {
  const palette = level.biome.palette;
  ctx.fillStyle = (x + y) % 2 === 0 ? palette.floor : palette.floorAlt;
  ctx.fillRect(px, py, size + 1, size + 1);
  const hash = cellHash(x, y, level.biome.id.length);
  ctx.globalAlpha = explored ? 0.16 : 0.07;
  ctx.fillStyle = palette.accentSoft;
  if (hash > 0.72) {
    ctx.beginPath();
    ctx.arc(px + size * (0.25 + hash * 0.5), py + size * (0.3 + hash * 0.4), size * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  if (level.biome.id === 'crypt') {
    ctx.globalAlpha = explored ? 0.22 : 0.08;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = Math.max(1, size * 0.045);
    const wave = Math.sin(time * 1.6 + x * 0.9 + y * 1.3) * size * 0.05;
    ctx.beginPath();
    ctx.moveTo(px + size * 0.14, py + size * 0.68 + wave);
    ctx.quadraticCurveTo(px + size * 0.5, py + size * 0.56 - wave, px + size * 0.86, py + size * 0.68 + wave);
    ctx.stroke();
  } else if (level.biome.id === 'archive') {
    ctx.globalAlpha = explored ? 0.28 : 0.1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, size * 0.04);
    ctx.beginPath();
    ctx.moveTo(px + size * 0.16, py + size * 0.8);
    ctx.lineTo(px + size * (0.4 + hash * 0.3), py + size * 0.42);
    ctx.lineTo(px + size * 0.84, py + size * 0.24);
    ctx.stroke();
  } else if (level.biome.id === 'conservatory') {
    ctx.globalAlpha = explored ? 0.3 : 0.1;
    ctx.fillStyle = palette.accent;
    for (let i = 0; i < 3; i += 1) {
      const lx = px + size * (0.2 + cellHash(x, y, i + 3) * 0.6);
      const ly = py + size * (0.2 + cellHash(y, x, i + 7) * 0.6);
      ctx.beginPath();
      ctx.ellipse(lx, ly, size * 0.09, size * 0.045, hash * 3 + i, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (level.biome.id === 'foundry') {
    ctx.globalAlpha = explored ? 0.2 : 0.08;
    ctx.fillStyle = '#ffb37a';
    ctx.beginPath();
    ctx.arc(px + size * (0.3 + hash * 0.4), py + size * 0.72, size * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Thick two-tone walls: dark body, bright cap, soft shadow into the floor.
export function drawWallSegment(ctx, palette, x1, y1, x2, y2, size, highContrast) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = palette.wallShadow;
  ctx.lineWidth = size * 0.34;
  ctx.beginPath();
  ctx.moveTo(x1, y1 + size * 0.05);
  ctx.lineTo(x2, y2 + size * 0.05);
  ctx.stroke();
  ctx.strokeStyle = highContrast ? '#ffffff' : palette.wall;
  ctx.lineWidth = size * 0.27;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = highContrast ? '#ffe95e' : palette.wallTop;
  ctx.lineWidth = size * 0.11;
  ctx.beginPath();
  ctx.moveTo(x1, y1 - size * 0.045);
  ctx.lineTo(x2, y2 - size * 0.045);
  ctx.stroke();
}

export function drawHazardTile(ctx, hazard, px, py, size, time) {
  const cx = px + size / 2;
  const cy = py + size / 2;
  if (hazard.bridged) {
    ctx.fillStyle = '#9a6a3a';
    roundRectPath(ctx, px + size * 0.06, py + size * 0.3, size * 0.88, size * 0.4, size * 0.08);
    ctx.fill();
    ctx.strokeStyle = '#5e3d1c';
    ctx.lineWidth = Math.max(1.4, size * 0.05);
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(px + size * (0.06 + i * 0.22), py + size * 0.3);
      ctx.lineTo(px + size * (0.06 + i * 0.22), py + size * 0.7);
      ctx.stroke();
    }
    return;
  }
  if (hazard.kind === 'current') {
    ctx.fillStyle = 'rgba(24,140,190,0.75)';
    roundRectPath(ctx, px + 2, py + 2, size - 4, size - 4, size * 0.16);
    ctx.fill();
    ctx.strokeStyle = '#c9f4ff';
    ctx.lineWidth = Math.max(2, size * 0.09);
    ctx.lineCap = 'round';
    const drift = Math.sin(time * 3 + hazard.phase) * size * 0.05;
    const ax = cx + hazard.dirX * size * 0.2;
    const ay = cy + hazard.dirY * size * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - hazard.dirX * size * 0.24, cy - hazard.dirY * size * 0.24 + drift);
    ctx.lineTo(ax, ay + drift);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax, ay + drift);
    ctx.lineTo(ax - hazard.dirX * size * 0.16 - hazard.dirY * size * 0.13, ay - hazard.dirY * size * 0.16 - hazard.dirX * size * 0.13 + drift);
    ctx.moveTo(ax, ay + drift);
    ctx.lineTo(ax - hazard.dirX * size * 0.16 + hazard.dirY * size * 0.13, ay - hazard.dirY * size * 0.16 + hazard.dirX * size * 0.13 + drift);
    ctx.stroke();
  } else if (hazard.kind === 'lava') {
    const heat = 0.5 + 0.5 * Math.sin(time * 2.2 + hazard.phase);
    ctx.fillStyle = heat > 0.72 ? '#ff7a2e' : '#c94a1e';
    roundRectPath(ctx, px + 2, py + 2, size - 4, size - 4, size * 0.16);
    ctx.fill();
    ctx.fillStyle = heat > 0.72 ? '#ffe29a' : '#ff9a4d';
    ctx.beginPath();
    ctx.arc(cx + Math.sin(hazard.phase) * size * 0.14, cy, size * (0.13 + heat * 0.08), 0, Math.PI * 2);
    ctx.fill();
    if (heat > 0.86) {
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = Math.max(1.6, size * 0.06);
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (hazard.kind === 'ice') {
    ctx.fillStyle = 'rgba(190,235,255,0.85)';
    roundRectPath(ctx, px + 2, py + 2, size - 4, size - 4, size * 0.16);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.6, size * 0.06);
    ctx.beginPath();
    ctx.moveTo(px + size * 0.18, py + size * 0.78);
    ctx.lineTo(px + size * 0.52, py + size * 0.4);
    ctx.lineTo(px + size * 0.82, py + size * 0.3);
    ctx.moveTo(px + size * 0.3, py + size * 0.22);
    ctx.lineTo(px + size * 0.62, py + size * 0.62);
    ctx.stroke();
  } else if (hazard.kind === 'thorn') {
    const rise = 0.5 + 0.5 * Math.sin(time * 1.9 + hazard.phase);
    ctx.fillStyle = 'rgba(38,92,44,0.8)';
    roundRectPath(ctx, px + 2, py + 2, size - 4, size - 4, size * 0.16);
    ctx.fill();
    ctx.fillStyle = rise > 0.75 ? '#d8ff8a' : '#8fe05e';
    for (let i = 0; i < 5; i += 1) {
      const tx = px + size * (0.18 + i * 0.16);
      const tall = size * (0.2 + rise * 0.42) * (0.7 + cellHash(hazard.x, hazard.y, i) * 0.5);
      ctx.beginPath();
      ctx.moveTo(tx - size * 0.06, py + size * 0.86);
      ctx.lineTo(tx, py + size * 0.86 - tall);
      ctx.lineTo(tx + size * 0.06, py + size * 0.86);
      ctx.closePath();
      ctx.fill();
    }
  } else if (hazard.kind === 'cracked') {
    ctx.strokeStyle = hazard.broken ? '#0a0a0a' : 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(1.6, size * 0.06);
    ctx.beginPath();
    ctx.moveTo(px + size * 0.14, py + size * 0.3);
    ctx.lineTo(px + size * 0.46, py + size * 0.52);
    ctx.lineTo(px + size * 0.36, py + size * 0.84);
    ctx.moveTo(px + size * 0.46, py + size * 0.52);
    ctx.lineTo(px + size * 0.82, py + size * 0.4);
    ctx.moveTo(px + size * 0.46, py + size * 0.52);
    ctx.lineTo(px + size * 0.7, py + size * 0.82);
    ctx.stroke();
    if (hazard.broken) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, size * 0.34, size * 0.26, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawGate(ctx, gate, px, py, size, time) {
  const colors = KEY_COLORS[gate.color];
  const inset = size * 0.07;
  ctx.fillStyle = colors.dark;
  roundRectPath(ctx, px + inset, py + inset, size - inset * 2, size - inset * 2, size * 0.12);
  ctx.fill();
  ctx.strokeStyle = colors.main;
  ctx.lineWidth = Math.max(2.4, size * 0.1);
  roundRectPath(ctx, px + inset, py + inset, size - inset * 2, size - inset * 2, size * 0.12);
  ctx.stroke();
  ctx.strokeStyle = colors.glow;
  ctx.lineWidth = Math.max(1.8, size * 0.07);
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(px + (size * i) / 4, py + size * 0.14);
    ctx.lineTo(px + (size * i) / 4, py + size * 0.86);
    ctx.stroke();
  }
  const cx = px + size / 2;
  const cy = py + size / 2;
  const pulse = 1 + Math.sin(time * 3.2) * 0.07;
  ctx.fillStyle = colors.main;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.21 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#101820';
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.stroke();
  ctx.fillStyle = '#101820';
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.03, size * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - size * 0.028, cy, size * 0.056, size * 0.11);
}

export function drawKeyItem(ctx, colorName, cx, cy, size, time) {
  const colors = KEY_COLORS[colorName];
  const bob = Math.sin(time * 3 + cx * 0.05) * size * 0.05;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(-0.6);
  ctx.strokeStyle = colors.main;
  ctx.lineWidth = Math.max(3, size * 0.13);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-size * 0.2, 0, size * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.05, 0);
  ctx.lineTo(size * 0.34, 0);
  ctx.moveTo(size * 0.22, 0);
  ctx.lineTo(size * 0.22, size * 0.16);
  ctx.moveTo(size * 0.34, 0);
  ctx.lineTo(size * 0.34, size * 0.2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = colors.glow;
  ctx.font = `700 ${Math.max(10, size * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('KEY', cx, cy + size * 0.52);
}

export function drawExitPortal(ctx, px, py, size, time) {
  const cx = px + size / 2;
  const cy = py + size / 2;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.4);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * (0.95 + pulse * 0.25));
  glow.addColorStop(0, 'rgba(255,240,150,0.95)');
  glow.addColorStop(0.45, 'rgba(255,205,64,0.5)');
  glow.addColorStop(1, 'rgba(255,205,64,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - size * 0.7, py - size * 0.7, size * 2.4, size * 2.4);
  ctx.fillStyle = '#fff7cf';
  roundRectPath(ctx, px + size * 0.16, py + size * 0.08, size * 0.68, size * 0.84, size * 0.3);
  ctx.fill();
  ctx.strokeStyle = '#ffb52e';
  ctx.lineWidth = Math.max(3, size * 0.11);
  roundRectPath(ctx, px + size * 0.16, py + size * 0.08, size * 0.68, size * 0.84, size * 0.3);
  ctx.stroke();
  ctx.fillStyle = '#7a4d00';
  ctx.beginPath();
  ctx.arc(cx + size * 0.18, cy, size * 0.055, 0, Math.PI * 2);
  ctx.fill();
  const labelW = Math.max(44, size * 1.5);
  const labelH = Math.max(17, size * 0.52);
  ctx.fillStyle = '#ffe95e';
  roundRectPath(ctx, cx - labelW / 2, py - labelH - size * 0.12, labelW, labelH, 5);
  ctx.fill();
  ctx.strokeStyle = '#7a4d00';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#231600';
  ctx.font = `900 ${Math.max(13, size * 0.42)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', cx, py - labelH / 2 - size * 0.12 + 1);
  ctx.textBaseline = 'alphabetic';
}

export function drawPortalPair(ctx, px, py, size, time, hue) {
  const cx = px + size / 2;
  const cy = py + size / 2;
  const color = hue === 0 ? '#c07bff' : '#2fd4ff';
  for (let ring = 0; ring < 3; ring += 1) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.85 - ring * 0.22;
    ctx.lineWidth = Math.max(2, size * 0.08);
    ctx.beginPath();
    ctx.ellipse(cx, cy, size * (0.36 - ring * 0.09), size * (0.44 - ring * 0.1), Math.sin(time * 2 + ring) * 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawShard(ctx, cx, cy, size, time) {
  const bob = Math.sin(time * 2.6 + cx * 0.04) * size * 0.05;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(Math.sin(time * 1.8) * 0.22);
  ctx.fillStyle = '#7df9ff';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.3);
  ctx.lineTo(size * 0.18, 0);
  ctx.lineTo(0, size * 0.3);
  ctx.lineTo(-size * 0.18, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e8feff';
  ctx.lineWidth = Math.max(1.6, size * 0.05);
  ctx.stroke();
  ctx.restore();
}

export function drawOilFlask(ctx, cx, cy, size, time) {
  const bob = Math.sin(time * 2.4 + cy * 0.05) * size * 0.04;
  ctx.fillStyle = '#ffb52e';
  roundRectPath(ctx, cx - size * 0.15, cy - size * 0.08 + bob, size * 0.3, size * 0.38, size * 0.1);
  ctx.fill();
  ctx.fillStyle = '#7a4d00';
  ctx.fillRect(cx - size * 0.07, cy - size * 0.24 + bob, size * 0.14, size * 0.16);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(cx, cy + size * 0.1 + bob, size * 0.07, 0, Math.PI * 2);
  ctx.fill();
}

export function drawHeart(ctx, cx, cy, size, time) {
  const beat = 1 + Math.sin(time * 4) * 0.08;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(beat, beat);
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.3);
  ctx.bezierCurveTo(-size * 0.42, -size * 0.02, -size * 0.24, -size * 0.36, 0, -size * 0.14);
  ctx.bezierCurveTo(size * 0.24, -size * 0.36, size * 0.42, -size * 0.02, 0, size * 0.3);
  ctx.fill();
  ctx.restore();
}
