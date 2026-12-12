// Fog minimap: explored cells stay drawn; flares reveal more.

import { cellIndex } from './maze-generator.js';
import { KEY_COLORS } from './vault-catalog.js';

export function createFogMap(level) {
  const explored = new Uint8Array(level.width * level.height);
  return {
    explored,
    exploredCount: 0,
    // Reveal a disc of cells; returns how many were newly revealed.
    revealRadius(cx, cy, radius) {
      let newly = 0;
      const r = Math.ceil(radius);
      for (let y = cy - r; y <= cy + r; y += 1) {
        for (let x = cx - r; x <= cx + r; x += 1) {
          if (x < 0 || y < 0 || x >= level.width || y >= level.height) continue;
          if (Math.hypot(x - cx, y - cy) > radius) continue;
          const idx = cellIndex(level.width, x, y);
          if (!explored[idx]) {
            explored[idx] = 1;
            newly += 1;
          }
        }
      }
      this.exploredCount += newly;
      return newly;
    },
    isExplored(x, y) {
      if (x < 0 || y < 0 || x >= level.width || y >= level.height) return false;
      return explored[cellIndex(level.width, x, y)] === 1;
    },
    exploredShare() {
      return this.exploredCount / (level.width * level.height);
    },
  };
}

// Draw the minimap into a rectangle.
export function drawMinimap(ctx, level, fog, player, rect, options = {}) {
  const palette = level.biome.palette;
  const cellW = rect.w / level.width;
  const cellH = rect.h / level.height;
  ctx.save();
  ctx.fillStyle = 'rgba(2,8,14,0.92)';
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.clip();

  for (let y = 0; y < level.height; y += 1) {
    for (let x = 0; x < level.width; x += 1) {
      if (!fog.isExplored(x, y)) continue;
      const px = rect.x + x * cellW;
      const py = rect.y + y * cellH;
      ctx.fillStyle = (x + y) % 2 === 0 ? palette.floor : palette.floorAlt;
      ctx.fillRect(px, py, cellW + 0.5, cellH + 0.5);
      const hazard = level.hazards.get(`${x},${y}`);
      if (hazard && !hazard.bridged) {
        ctx.fillStyle = hazard.kind === 'lava' ? '#ff5a2e' : hazard.kind === 'ice' ? '#bfeaff' : hazard.kind === 'thorn' ? '#7ed957' : '#1e7fa8';
        ctx.globalAlpha = 0.55;
        ctx.fillRect(px + 1, py + 1, cellW - 2, cellH - 2);
        ctx.globalAlpha = 1;
      }
    }
  }
  ctx.strokeStyle = palette.wallTop;
  ctx.lineWidth = Math.max(1.4, cellW * 0.16);
  ctx.beginPath();
  for (let y = 0; y < level.height; y += 1) {
    for (let x = 0; x < level.width; x += 1) {
      if (!fog.isExplored(x, y)) continue;
      const mask = level.cells[cellIndex(level.width, x, y)];
      const px = rect.x + x * cellW;
      const py = rect.y + y * cellH;
      if (mask & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cellW, py); }
      if (mask & 2) { ctx.moveTo(px + cellW, py); ctx.lineTo(px + cellW, py + cellH); }
      if (mask & 4) { ctx.moveTo(px, py + cellH); ctx.lineTo(px + cellW, py + cellH); }
      if (mask & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellH); }
    }
  }
  ctx.stroke();

  const mark = (x, y, color, radius, ring = false) => {
    const px = rect.x + (x + 0.5) * cellW;
    const py = rect.y + (y + 0.5) * cellH;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    if (ring) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  };

  for (const gate of level.gates.values()) {
    if (!gate.open && fog.isExplored(gate.x, gate.y)) mark(gate.x, gate.y, KEY_COLORS[gate.color].main, Math.max(3, cellW * 0.34));
  }
  for (const key of level.keys) {
    if (!key.taken && fog.isExplored(key.x, key.y)) {
      mark(key.x, key.y, KEY_COLORS[key.color].glow, Math.max(2.6, cellW * 0.3), true);
    }
  }
  const exitPx = rect.x + (level.exit.x + 0.5) * cellW;
  const exitPy = rect.y + (level.exit.y + 0.5) * cellH;
  const pulse = options.pulse ?? 0;
  ctx.beginPath();
  ctx.arc(exitPx, exitPy, Math.max(5, cellW * 0.55) + pulse * 2, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffe95e';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  mark(level.exit.x, level.exit.y, '#ffe95e', Math.max(3.4, cellW * 0.36));
  if (options.showSentries) {
    for (const sentry of options.sentries || []) {
      const sx = Math.floor(sentry.x);
      const sy = Math.floor(sentry.y);
      if (fog.isExplored(sx, sy)) mark(sx, sy, '#ff4d6d', Math.max(2.8, cellW * 0.3));
    }
  }
  const playerPx = rect.x + player.x * cellW;
  const playerPy = rect.y + player.y * cellH;
  ctx.beginPath();
  ctx.arc(playerPx, playerPy, Math.max(4.4, cellW * 0.44), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#0b1620';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}
