// Screens: title, select, pause, help, win, feats.

import { LAYOUT } from './renderer.js';
import { BIOMES, VAULTS, FEATS, ENDLESS_SIZES } from './vault-catalog.js';
import { roundRectPath, drawMinimap } from './minimap-fog.js';
import { drawTopBar, wrapText, SCOPE_LINE } from './hud.js';
import { formatClock, campaignGrade } from './scoring.js';
import { HELP_BINDINGS } from './input.js';
import { totalStars } from './save-progress.js';

function fitFont(ctx, text, maxWidth, startSize, weight) {
  let size = startSize;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > maxWidth && size > 11) {
    size -= 1;
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  }
  return size;
}

function drawStars(ctx, stars, x, y, size, center = false) {
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  const w = ctx.measureText('★').width;
  let sx = center ? x - w * 1.5 : x;
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < stars ? '#ffe95e' : 'rgba(143,195,221,0.32)';
    ctx.fillText(i < stars ? '★' : '☆', sx, y);
    sx += w;
  }
  return w * 3;
}

export function drawButton(ctx, game, x, y, w, h, label, action, options = {}) {
  const hover = game.mouse.x >= x && game.mouse.x <= x + w && game.mouse.y >= y && game.mouse.y <= y + h;
  ctx.fillStyle = options.primary ? (hover ? '#ffd24d' : '#ffb52e') : hover ? 'rgba(46,107,143,0.95)' : 'rgba(16,42,62,0.95)';
  roundRectPath(ctx, x, y, w, h, 11);
  ctx.fill();
  ctx.strokeStyle = options.primary ? '#7a4d00' : '#57a8cc';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = options.primary ? '#231600' : '#eaf7ff';
  ctx.font = `900 ${options.fontSize || 19}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
  game.buttons.push({ x, y, w, h, action });
}

function dimBackground(ctx, game, time) {
  if (game.level) {
    game.drawScene(time);
  } else {
    ctx.fillStyle = '#06121e';
    ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  }
  ctx.fillStyle = 'rgba(3,9,16,0.78)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
}

export function drawTitleScreen(ctx, game, time) {
  ctx.fillStyle = '#06121e';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  BIOMES.forEach((biome, i) => {
    const y = 470 + i * 74;
    ctx.fillStyle = biome.palette.floor;
    ctx.fillRect(0, y, LAYOUT.width, 74);
    ctx.strokeStyle = biome.palette.wallTop;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 30; x < LAYOUT.width; x += 92) {
      const lift = ((x * (i + 3)) % 47) - 18;
      ctx.moveTo(x, y + 52);
      ctx.lineTo(x, y + 16 + lift * 0.3);
      ctx.lineTo(x + 52, y + 16 + lift * 0.3);
    }
    ctx.stroke();
    ctx.fillStyle = biome.palette.accentSoft;
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${biome.name} — ${biome.tagline}`, 34, y + 44);
  });
  drawTopBar(ctx, game, time, true);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7df';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText('LANTERNDEEP', LAYOUT.width / 2, 168);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText(SCOPE_LINE, LAYOUT.width / 2, 212);
  ctx.fillStyle = '#cfe9f7';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  wrapText(ctx, 'You are the lantern keeper descending twelve flooded vaults. Oil is light and time: flares burn it to buy map, wrong turns burn it for nothing, and sentries hunt the glow. Take each coloured key, open its gate, and reach the EXIT before the dark does.', 240, 252, 800, 27, 3);
  ctx.textAlign = 'center';
  const stars = totalStars(game.progress);
  ctx.fillStyle = '#ffe95e';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(`Campaign stars ${stars}/36 · Vaults unlocked ${game.progress.unlocked}/12 · Feats ${Object.keys(game.progress.feats).length}/${FEATS.length}`, LAYOUT.width / 2, 348);
  const nextVault = Math.min(11, game.progress.unlocked - 1);
  drawButton(ctx, game, 440, 372, 400, 58, `▶  DESCEND — VAULT ${nextVault + 1}`, () => game.startCampaign(nextVault), { primary: true, fontSize: 22 });
  drawButton(ctx, game, 250, 446, 240, 50, '12 VAULTS', () => game.setScreen('select'));
  drawButton(ctx, game, 520, 446, 240, 50, 'ENDLESS', () => game.setScreen('endless'));
  drawButton(ctx, game, 790, 446, 240, 50, 'FEATS + STATS', () => game.setScreen('feats'));
}

export function drawSelectScreen(ctx, game, time) {
  ctx.fillStyle = '#07131f';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  drawTopBar(ctx, game, time, true);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff7df';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('THE TWELVE VAULTS', 34, 112);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(`4 biomes · stars ${totalStars(game.progress)}/36 · click an unlocked vault`, 36, 140);
  drawButton(ctx, game, 1050, 84, 196, 48, '← TITLE', () => game.setScreen('title'));
  const cardW = 296;
  const cardH = 138;
  VAULTS.forEach((vault, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 34 + col * (cardW + 14);
    const y = 162 + row * (cardH + 16);
    const biome = BIOMES[vault.biome];
    const locked = i + 1 > game.progress.unlocked;
    const stars = game.progress.stars[String(i)] || 0;
    const current = !locked && stars === 0 && i + 1 === game.progress.unlocked;
    const best = game.progress.bestTime[String(i)];
    ctx.fillStyle = locked ? 'rgba(20,28,38,0.95)' : biome.palette.panel;
    roundRectPath(ctx, x, y, cardW, cardH, 13);
    ctx.fill();
    ctx.strokeStyle = locked ? '#3a4a5a' : current ? '#ffe95e' : biome.palette.accent;
    ctx.lineWidth = current ? 3.6 : 2.4;
    ctx.stroke();
    ctx.fillStyle = locked ? '#3a4a5a' : biome.palette.accent;
    ctx.fillRect(x, y, cardW, 8);
    ctx.textAlign = 'left';
    ctx.fillStyle = locked ? '#7d93a6' : '#ffffff';
    fitFont(ctx, `${i + 1}. ${vault.name}`, cardW - 28, 21, '900');
    ctx.fillText(`${i + 1}. ${vault.name}`, x + 14, y + 38);
    ctx.fillStyle = locked ? '#66798c' : biome.palette.accentSoft;
    const meta = `${biome.name} · ${vault.width}×${vault.height} · ${vault.sentries} sentr${vault.sentries === 1 ? 'y' : 'ies'}`;
    fitFont(ctx, meta, cardW - 28, 15, '700');
    ctx.fillText(meta, x + 14, y + 62);
    ctx.fillStyle = locked ? '#7d93a6' : '#cfe9f7';
    ctx.font = '600 14.5px system-ui, sans-serif';
    wrapText(ctx, vault.intro, x + 14, y + 84, cardW - 28, 18, 2);
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffe95e';
    if (locked) ctx.fillText('🔒 LOCKED', x + 14, y + cardH - 14);
    else {
      const starW = drawStars(ctx, stars, x + 14, y + cardH - 14, 20);
      ctx.fillStyle = '#ffe95e';
      if (current) ctx.fillText('  ▶ NEXT', x + 14 + starW, y + cardH - 14);
    }
    if (best) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#9fe8ff';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(`best ${formatClock(best)}`, x + cardW - 14, y + cardH - 14);
    }
    if (!locked) {
      game.buttons.push({ x, y, w: cardW, h: cardH, action: () => game.startCampaign(i) });
    }
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fc3dd';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Each biome teaches a system: currents → lava vents → ice slides → thorn rhythms. Vault 12 combines them all.', LAYOUT.width / 2, 772);
}

export function drawEndlessScreen(ctx, game, time) {
  dimBackground(ctx, game, time);
  drawTopBar(ctx, game, time, true);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7df';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('ENDLESS DESCENT', LAYOUT.width / 2, 150);
  ctx.fillStyle = '#cfe9f7';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Procedural vaults from any seed. Type digits for a custom seed, then pick a size.', LAYOUT.width / 2, 188);
  ctx.fillStyle = '#ffe95e';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`SEED: ${game.seedInput || '— random —'}`, LAYOUT.width / 2, 244);
  ENDLESS_SIZES.forEach((size, i) => {
    const x = 190 + i * 232;
    drawButton(ctx, game, x, 292, 208, 92, `${size.id} · ${size.name}`, () => game.startEndless(size), { primary: i === 1, fontSize: 22 });
    ctx.fillStyle = '#9fe8ff';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`${size.width}×${size.height} · ${size.sentries} sentr${size.sentries === 1 ? 'y' : 'ies'}`, x + 104, 416);
    ctx.fillText(`${size.keys.length} coloured gate${size.keys.length === 1 ? '' : 's'}`, x + 104, 440);
  });
  BIOMES.forEach((biome, i) => {
    const selected = game.endlessBiome === i;
    drawButton(ctx, game, 190 + i * 232, 486, 208, 54, biome.name, () => { game.endlessBiome = i; }, { primary: selected, fontSize: 16 });
  });
  drawButton(ctx, game, 520, 584, 240, 54, '← TITLE', () => game.setScreen('title'));
}

export function drawPauseScreen(ctx, game, time) {
  dimBackground(ctx, game, time);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7df';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('PAUSED', LAYOUT.width / 2, 220);
  ctx.fillStyle = '#cfe9f7';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('The lantern waits. Oil, sentries and the clock are frozen.', LAYOUT.width / 2, 258);
  drawButton(ctx, game, 490, 300, 300, 56, '▶ RESUME (P)', () => game.resume(), { primary: true });
  drawButton(ctx, game, 490, 370, 300, 56, 'RESTART VAULT (R)', () => game.restartVault());
  drawButton(ctx, game, 490, 440, 300, 56, 'HELP (H)', () => game.setScreen('help'));
  drawButton(ctx, game, 490, 510, 300, 56, game.settings.muted ? 'UNMUTE (M)' : 'MUTE (M)', () => game.toggleMute());
  drawButton(ctx, game, 490, 580, 300, 56, 'QUIT TO TITLE', () => game.setScreen('title'));
}

export function drawHelpScreen(ctx, game, time) {
  dimBackground(ctx, game, time);
  if (game.helpReturn !== 'pause') drawTopBar(ctx, game, time, true);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7df';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText('HOW TO KEEP THE LANTERN', LAYOUT.width / 2, 116);
  ctx.fillStyle = '#cfe9f7';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  wrapText(ctx, 'Take each coloured key, open its gate, reach the glowing EXIT. Oil burns as you walk and sprint; flares burn 8 oil to reveal the map and stun sentries. Caught costs 18 oil and sends you to the checkpoint. The map fills as you go — chalk marks the lies.', 240, 146, 800, 24, 3);
  const colX = [210, 680];
  HELP_BINDINGS.forEach(([keys, detail], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = colX[col];
    const y = 226 + row * 52;
    ctx.fillStyle = 'rgba(10,34,54,0.95)';
    roundRectPath(ctx, x, y, 390, 42, 9);
    ctx.fill();
    ctx.strokeStyle = '#2e6b8f';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe95e';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.fillText(keys, x + 14, y + 27);
    ctx.fillStyle = '#eaf7ff';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(detail, x + 168, y + 27);
  });
  drawButton(ctx, game, 490, 622, 300, 56, '← BACK', () => game.setScreen(game.helpReturn || 'title'), { primary: true });
}

export function drawWinScreen(ctx, game, time) {
  const result = game.lastResult;
  dimBackground(ctx, game, time);
  if (!result) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe95e';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText(result.campaignComplete ? 'THE DEEP IS LIT!' : 'VAULT CLEARED!', LAYOUT.width / 2, 128);
  ctx.fillStyle = '#fff7df';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(`${game.level.name} · ${game.level.biome.name}`, LAYOUT.width / 2, 166);
  drawStars(ctx, result.stars, LAYOUT.width / 2, 222, 54, true);
  const boxX = 390;
  const boxW = 500;
  let y = 282;
  ctx.fillStyle = 'rgba(7,19,31,0.94)';
  roundRectPath(ctx, boxX, y - 34, boxW, result.lines.length * 36 + 96, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffb52e';
  ctx.lineWidth = 2;
  ctx.stroke();
  result.lines.forEach((line) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe9f7';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText(line.label, boxX + 26, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = line.value >= 0 ? '#b8ff5e' : '#ff8fa8';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillText(`${line.value >= 0 ? '+' : ''}${line.value.toLocaleString('en-US')}`, boxX + boxW - 26, y);
    y += 36;
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(boxX + 26, y - 18);
  ctx.lineTo(boxX + boxW - 26, y - 18);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', boxX + 26, y + 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe95e';
  ctx.fillText(result.total.toLocaleString('en-US'), boxX + boxW - 26, y + 18);
  if (result.campaignComplete) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b8ff5e';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(`Campaign grade: ${campaignGrade(totalStars(game.progress))} · ${totalStars(game.progress)}/36 stars`, LAYOUT.width / 2, y + 66);
  }
  const nextIndex = game.level.mode === 'campaign' ? game.level.vaultIndex + 1 : null;
  if (nextIndex !== null && nextIndex < 12) {
    drawButton(ctx, game, 300, 690, 300, 58, `▶ VAULT ${nextIndex + 1}`, () => game.startCampaign(nextIndex), { primary: true, fontSize: 22 });
  } else {
    drawButton(ctx, game, 300, 690, 300, 58, '▶ PLAY AGAIN', () => game.restartVault(), { primary: true, fontSize: 22 });
  }
  drawButton(ctx, game, 630, 690, 300, 58, '12 VAULTS', () => game.setScreen('select'), { fontSize: 22 });
}

export function drawFeatsScreen(ctx, game, time) {
  ctx.fillStyle = '#07131f';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  drawTopBar(ctx, game, time, true);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff7df';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('FEATS & LIFETIME STATS', 34, 112);
  drawButton(ctx, game, 1050, 84, 196, 48, '← TITLE', () => game.setScreen('title'));
  FEATS.forEach((feat, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 34 + col * 618;
    const y = 140 + row * 58;
    const earned = Boolean(game.progress.feats[feat.id]);
    ctx.fillStyle = earned ? 'rgba(58,46,8,0.95)' : 'rgba(16,32,48,0.95)';
    roundRectPath(ctx, x, y, 596, 48, 10);
    ctx.fill();
    ctx.strokeStyle = earned ? '#ffb52e' : '#2e4a62';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = earned ? '#ffe95e' : '#6d8a9c';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(earned ? '★' : '☆', x + 14, y + 32);
    ctx.fillStyle = earned ? '#ffffff' : '#9fc6dc';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(feat.name, x + 48, y + 31);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fc3dd';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(feat.detail, x + 578, y + 31);
    ctx.textAlign = 'left';
  });
  const stats = game.progress.stats;
  ctx.fillStyle = '#cfe9f7';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(
    `Vaults finished ${stats.vaultsFinished} · Total time ${formatClock(stats.totalTime)} · Steps ${stats.totalSteps.toLocaleString('en-US')} · Caught ${stats.timesCaught}x · Shards ${stats.shardsTaken} · Flares ${stats.flaresUsed} · Portals ${stats.portalUses}`,
    34, 640,
  );
  ctx.fillText(
    `Settings — Mute ${game.settings.muted ? 'ON' : 'OFF'} (M) · Reduced motion ${game.settings.reducedMotion ? 'ON' : 'OFF'} · High contrast ${game.settings.highContrast ? 'ON' : 'OFF'}`,
    34, 674,
  );
  drawButton(ctx, game, 34, 700, 300, 52, 'TOGGLE REDUCED MOTION', () => game.toggleSetting('reducedMotion'), { fontSize: 16 });
  drawButton(ctx, game, 354, 700, 300, 52, 'TOGGLE HIGH CONTRAST', () => game.toggleSetting('highContrast'), { fontSize: 16 });
  drawButton(ctx, game, 674, 700, 300, 52, game.settings.muted ? 'UNMUTE (M)' : 'MUTE (M)', () => game.toggleMute(), { fontSize: 16 });
}

export function drawBigMapScreen(ctx, game, time) {
  dimBackground(ctx, game, time);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7df';
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText(`VAULT MAP — ${Math.round(game.fog.exploredShare() * 100)}% EXPLORED`, LAYOUT.width / 2, 84);
  const w = 980;
  const h = 600;
  drawMinimap(ctx, game.level, game.fog, game.player, { x: (LAYOUT.width - w) / 2, y: 108, w, h }, {
    pulse: 0.5 + 0.5 * Math.sin(time * 3.4),
    showSentries: true,
    sentries: game.sentries,
  });
  ctx.fillStyle = '#cfe9f7';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('White dot: you · Gold ring: EXIT · Coloured dots: locked gates · Red dots: sentries on explored cells · Tab or click to close', LAYOUT.width / 2, 748);
}
