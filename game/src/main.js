// LANTERNDEEP state machine: twelve vaults, four biomes, six tools.

import { VAULTS, BIOMES, KEY_COLORS } from './vault-catalog.js';
import { buildVaultLevel, sentryPatrolPoints } from './level-builder.js';
import { createSeededRandom, parseSeedInput } from './seeded-random.js';
import { createPlayer, updatePlayerMovement, placePlayerAt } from './player-controller.js';
import { createSentry, updateSentry } from './sentry-ai.js';
import {
  createToolBelt, useChalkMark, useFlare, useRewind, useBridgePlank,
  usePhaseDash, recordRewindHistory,
} from './route-tools.js';
import { applyHazardOnArrive, applyHazardStanding } from './traps-and-currents.js';
import { createFogMap } from './minimap-fog.js';
import { createCamera } from './camera.js';
import { createParticleField } from './particles.js';
import { createAudioSynth } from './audio-synth.js';
import { createInput } from './input.js';
import { findRoute } from './pathfinding.js';
import { scoreVaultRun } from './scoring.js';
import { loadProgress, saveProgress, recordVaultResult, awardFeat, totalStars } from './save-progress.js';
import { LAYOUT, drawMazeScene } from './renderer.js';
import { drawTopBar, drawSidePanel, drawToast } from './hud.js';
import {
  drawTitleScreen, drawSelectScreen, drawEndlessScreen, drawPauseScreen,
  drawHelpScreen, drawWinScreen, drawFeatsScreen, drawBigMapScreen,
} from './screens.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const shotSeed = Number(params.get('seed') || 7);

function freshRun(level) {
  return {
    time: 0,
    steps: 0,
    oil: level.oilMax,
    keysHeld: new Set(),
    shardsTaken: 0,
    timesCaught: 0,
    flaresUsed: 0,
    flareTimer: 0,
    flareX: level.start.x,
    flareY: level.start.y,
    flareCellsRevealed: 0,
    chalkMarks: new Set(),
    chalkUsed: 0,
    rewindsUsed: 0,
    bridgesUsed: 0,
    dashesUsed: 0,
    portalUses: 0,
    phasing: 0,
    anyChase: false,
    history: [],
    portalCooldown: 0,
    finished: false,
  };
}

const game = {
  screen: 'title',
  helpReturn: 'title',
  level: null,
  player: null,
  sentries: [],
  run: null,
  tools: null,
  fog: null,
  camera: createCamera(LAYOUT.view),
  particles: createParticleField(),
  audio: createAudioSynth(),
  progress: loadProgress(),
  buttons: [],
  mouse: { x: -100, y: -100 },
  message: '',
  messageTimer: 0,
  lastResult: null,
  seedInput: '',
  endlessBiome: 0,
  ambientTimer: 0,
  get settings() { return this.progress.settings; },

  setScreen(screen) {
    this.screen = screen;
    this.audio.unlock();
    this.audio.uiClick();
  },

  showMessage(text, seconds = 2.6) {
    this.message = text;
    this.messageTimer = seconds;
  },

  objectiveText() {
    if (!this.level) return 'Descend.';
    if (this.run && this.run.finished) return 'Vault cleared — wardens stood down';
    for (const gate of this.level.gates.values()) {
      if (gate.open) continue;
      const colorName = KEY_COLORS[gate.color].name;
      if (this.run.keysHeld.has(gate.color)) return `Open the ${colorName} gate, then reach EXIT`;
      const keyTaken = this.level.keys.some((k) => k.color === gate.color && k.taken);
      if (!keyTaken) return `Find the ${colorName} KEY (dead ends hide keys)`;
    }
    return 'Reach the glowing EXIT →';
  },

  startLevel(spec, seed, mode, vaultIndex) {
    this.level = buildVaultLevel(spec, seed, mode, vaultIndex);
    this.player = createPlayer(this.level.start);
    this.run = freshRun(this.level);
    this.tools = createToolBelt(this.level);
    this.fog = createFogMap(this.level);
    this.fog.revealRadius(this.level.start.x, this.level.start.y, 3.4);
    const rng = createSeededRandom(`${seed}:patrol`);
    this.sentries = this.level.sentryAnchors.map((anchor, i) =>
      createSentry(anchor, sentryPatrolPoints(this.level, anchor, rng.fork(i)), i));
    this.camera.zoom = 1;
    this.camera.snapTo(this.player.x, this.player.y);
    this.camera.shake = 0;
    this.particles.clear();
    this.lastResult = null;
    this.screen = 'play';
    recordRewindHistory(this.run, this.level.start, 0);
    this.audio.unlock();
    this.audio.setMuted(this.settings.muted);
    this.audio.stopDrone();
    this.audio.startDrone(this.level.biome ? BIOMES.indexOf(this.level.biome) : 0);
    this.showMessage(`${this.level.name} — ${this.level.intro}`, 3.4);
  },

  startCampaign(index) {
    const spec = VAULTS[index];
    this.startLevel(spec, spec.seed, 'campaign', index);
  },

  startEndless(size) {
    const seed = parseSeedInput(this.seedInput, Math.floor(Math.random() * 900000) + 1000);
    const biome = BIOMES[this.endlessBiome];
    const systems = [biome.hazard, 'portal', 'grate', 'block', 'cracked'];
    const spec = {
      name: `${biome.name} Endless`,
      biome: this.endlessBiome,
      width: size.width,
      height: size.height,
      keys: size.keys,
      sentries: size.sentries,
      shards: 4 + size.keys.length * 2,
      systems,
      oil: 100 + size.keys.length * 10,
      sizeId: size.id,
      intro: `Endless ${size.name.toLowerCase()} vault. Seed it, share it, beat it.`,
    };
    this.endlessSizeId = size.id;
    this.startLevel(spec, seed, 'endless', -1);
  },

  restartVault() {
    if (!this.level) return;
    const { spec, seed, mode, vaultIndex } = this.level;
    this.startLevel(spec, seed, mode, vaultIndex);
  },

  resume() {
    if (this.screen === 'pause' || this.screen === 'help' || this.screen === 'bigmap') {
      this.screen = 'play';
    }
  },

  toggleMute() {
    this.settings.muted = !this.settings.muted;
    this.audio.setMuted(this.settings.muted);
    saveProgress(this.progress);
    this.showMessage(this.settings.muted ? 'Sound muted (M)' : 'Sound on (M)');
  },

  toggleSetting(name) {
    this.settings[name] = !this.settings[name];
    saveProgress(this.progress);
  },

  checkFeats(context = {}) {
    const stats = this.progress.stats;
    const earned = [];
    const award = (id, condition) => {
      if (condition && awardFeat(this.progress, id)) earned.push(id);
    };
    award('flare-cartographer', stats.flareCellsRevealed >= 60);
    award('chalk-trail', stats.chalkMarks >= 25);
    award('bridge-wright', stats.bridgesLaid >= 5);
    award('phase-runner', stats.phaseDashes >= 5);
    award('portal-hopper', stats.portalUses >= 10);
    if (context.finished) {
      award('first-light', true);
      award('three-stars', context.stars >= 3);
      award('all-shards', this.run.shardsTaken >= this.level.shards.length && this.level.shards.length > 0);
      award('untouched', this.run.timesCaught === 0);
      award('speed-keeper', this.run.time <= this.level.parTime * 0.75);
      award('oil-rich', this.run.oil >= 60);
      award('half-deep', this.level.mode === 'campaign' && this.level.vaultIndex >= 5);
      award('throne', this.level.mode === 'campaign' && this.level.vaultIndex === 11);
      award('endless-xl', this.level.mode === 'endless' && this.endlessSizeId === 'XL');
    }
    if (earned.length > 0) saveProgress(this.progress);
    return earned;
  },

  finishVault() {
    if (this.run.finished) return;
    this.run.finished = true;
    const scored = scoreVaultRun(this.run, this.level);
    const campaignComplete = this.level.mode === 'campaign' && this.level.vaultIndex === 11;
    this.lastResult = { ...scored, campaignComplete };
    const stats = this.progress.stats;
    stats.vaultsFinished += 1;
    stats.totalTime += Math.round(this.run.time);
    stats.totalSteps += this.run.steps;
    stats.shardsTaken += this.run.shardsTaken;
    if (this.level.mode === 'campaign') {
      recordVaultResult(this.progress, this.level.vaultIndex, {
        stars: scored.stars, time: this.run.time, score: scored.total,
      });
    }
    this.checkFeats({ finished: true, stars: scored.stars });
    saveProgress(this.progress);
    for (const sentry of this.sentries) { sentry.state = 'patrol'; sentry.stunTimer = 0; }
    this.run.anyChase = false;
    this.screen = 'win';
    this.messageTimer = 0;
    this.audio.winFanfare();
    this.audio.stopDrone();
    const exit = this.level.exit;
    this.particles.confetti(exit.x + 0.5, exit.y + 0.5,
      ['#ffe95e', '#2fd4ff', '#b8ff5e', '#ff8fa8', '#c07bff']);
    this.camera.addShake(0.25, this.settings.reducedMotion);
  },

  caughtBySentry(sentry) {
    if (this.player.invulnerable > 0 || this.run.finished) return;
    this.run.timesCaught += 1;
    this.progress.stats.timesCaught += 1;
    this.run.oil = Math.max(0, this.run.oil - 18);
    this.player.invulnerable = 2.2;
    const respawn = this.level.checkpoint.lit ? this.level.checkpoint : this.level.start;
    placePlayerAt(this.player, respawn.x, respawn.y);
    this.camera.snapTo(this.player.x, this.player.y);
    sentry.state = 'search';
    sentry.lastSeen = { x: respawn.x, y: respawn.y };
    sentry.route = [];
    this.audio.caught();
    this.camera.addShake(0.7, this.settings.reducedMotion);
    this.particles.burst(this.player.x, this.player.y, 26, '#ff4d6d', 2.6, 0.8);
    this.showMessage('CAUGHT! −18 oil, back to the checkpoint light', 3);
    saveProgress(this.progress);
  },

  useTool(tool) {
    if (this.screen !== 'play' || !this.level) return;
    this.audio.unlock();
    if (tool === 'chalk') {
      const result = useChalkMark(this.run, this.tools, { x: this.player.cellX, y: this.player.cellY });
      if (result.ok) {
        this.progress.stats.chalkMarks += 1;
        this.audio.chalk();
        this.showMessage(`Chalk mark left (${this.tools.chalk} left)`, 1.4);
        this.checkFeats();
      } else this.showMessage(result.reason === 'empty' ? 'No chalk left' : 'Already marked', 1.4);
    } else if (tool === 'flare') {
      const result = useFlare(this.run, this.tools, this.fog, this.player, this.sentries);
      if (result.ok) {
        this.progress.stats.flaresUsed += 1;
        this.progress.stats.flareCellsRevealed += result.revealed;
        this.audio.flare();
        this.particles.burst(this.player.x, this.player.y, 40, '#ffe9a3', 3.4, 1);
        this.showMessage(`FLARE! Map +${result.revealed} cells${result.stunned ? `, ${result.stunned} sentr${result.stunned === 1 ? 'y' : 'ies'} stunned` : ''} (−8 oil)`, 2.2);
        this.checkFeats();
      } else this.showMessage(result.reason === 'oil' ? 'Not enough oil for a flare' : 'No flares left', 1.6);
    } else if (tool === 'rewind') {
      const result = useRewind(this.run, this.tools, this.player, placePlayerAt);
      if (result.ok) {
        this.progress.stats.rewinds += 1;
        if (result.wasChased) awardFeat(this.progress, 'rewind-save');
        this.audio.rewind();
        this.particles.burst(this.player.x, this.player.y, 30, '#c07bff', 2.4, 0.8);
        this.camera.snapTo(this.player.x, this.player.y);
        this.showMessage(`Rewound (${this.tools.rewindCharges} charges left)`, 1.8);
        saveProgress(this.progress);
      } else this.showMessage(result.reason === 'empty' ? 'No rewind charges left' : 'Nothing to rewind to yet', 1.6);
    } else if (tool === 'bridge') {
      const result = useBridgePlank(this.run, this.tools, this.level, this.player);
      if (result.ok) {
        this.progress.stats.bridgesLaid += 1;
        this.audio.bridge();
        this.showMessage(`Bridge plank laid (${this.tools.bridges} left)`, 1.8);
        this.checkFeats();
      } else this.showMessage(result.reason === 'empty' ? 'No bridge planks left' : 'Face a hazard to bridge it', 1.6);
    } else if (tool === 'dash') {
      const result = usePhaseDash(this.run, this.player);
      if (result.ok) {
        this.audio.dash();
        this.particles.trail(this.player.x, this.player.y, '#c07bff');
        this.showMessage('PHASE DASH — through the grate!', 1.4);
      } else this.showMessage(`Dash recharging ${this.player.dashCooldown.toFixed(1)}s`, 1.2);
    }
  },

  onStepStart(nx, ny) {
    this.run.steps += 1;
    const gate = this.level.gates.get(`${nx},${ny}`);
    if (gate && !gate.open && this.run.keysHeld.has(gate.color)) {
      gate.open = true;
      this.audio.gateOpen();
      this.camera.addShake(0.3, this.settings.reducedMotion);
      this.particles.burst(nx + 0.5, ny + 0.5, 30, KEY_COLORS[gate.color].main, 2.6, 0.9);
      this.showMessage(`${KEY_COLORS[gate.color].name} GATE OPEN!`, 2.2);
    }
    if (this.level.grates.has(`${nx},${ny}`) && this.run.phasing > 0) {
      this.progress.stats.phaseDashes += 1;
      this.checkFeats();
      saveProgress(this.progress);
    }
  },

  onArrive(x, y) {
    const level = this.level;
    const run = this.run;
    this.fog.revealRadius(x, y, 3.2);
    recordRewindHistory(run, { x, y }, run.time);
    const hazardHere = level.hazards.get(`${x},${y}`);
    this.audio.step(hazardHere && hazardHere.kind === 'ice');
    for (const key of level.keys) {
      if (!key.taken && key.x === x && key.y === y) {
        key.taken = true;
        run.keysHeld.add(key.color);
        this.audio.keyPickup();
        this.particles.burst(x + 0.5, y + 0.5, 24, KEY_COLORS[key.color].main, 2.2, 0.8);
        this.showMessage(`${KEY_COLORS[key.color].name} KEY TAKEN — find the ${KEY_COLORS[key.color].name} gate`, 2.6);
      }
    }
    for (const shard of level.shards) {
      if (!shard.taken && shard.x === x && shard.y === y) {
        shard.taken = true;
        run.shardsTaken += 1;
        this.audio.shardPickup();
        this.particles.burst(x + 0.5, y + 0.5, 16, '#7df9ff', 1.8, 0.7);
        this.showMessage(`Shard ${run.shardsTaken}/${level.shards.length} (+350)`, 1.6);
      }
    }
    for (const flask of level.flasks) {
      if (!flask.taken && flask.x === x && flask.y === y) {
        flask.taken = true;
        run.oil = Math.min(level.oilMax + 20, run.oil + flask.amount);
        this.audio.flaskPickup();
        this.showMessage(`Oil flask +${flask.amount}`, 1.8);
      }
    }
    for (const heart of level.hearts) {
      if (!heart.taken && heart.x === x && heart.y === y) {
        heart.taken = true;
        run.oil = Math.min(level.oilMax + 20, run.oil + 14);
        this.tools.rewindCharges += 1;
        this.audio.checkpoint();
        this.showMessage('Heart: +14 oil, +1 rewind charge', 2.2);
      }
    }
    if (!level.checkpoint.lit && level.checkpoint.x === x && level.checkpoint.y === y) {
      level.checkpoint.lit = true;
      this.audio.checkpoint();
      this.particles.burst(x + 0.5, y + 0.5, 22, '#ffe95e', 2, 0.9);
      this.showMessage('CHECKPOINT LIT — caught sentries send you here', 2.4);
    }
    const portal = level.portals.get(`${x},${y}`);
    if (portal && run.portalCooldown <= 0) {
      run.portalCooldown = 1.2;
      run.portalUses += 1;
      this.progress.stats.portalUses += 1;
      placePlayerAt(this.player, portal.x, portal.y);
      this.fog.revealRadius(portal.x, portal.y, 3.2);
      this.camera.snapTo(this.player.x, this.player.y);
      this.audio.portal();
      this.particles.burst(portal.x + 0.5, portal.y + 0.5, 28, '#c07bff', 2.4, 0.8);
      this.showMessage('PORTAL — the maze folds', 1.8);
      this.checkFeats();
      saveProgress(this.progress);
      return;
    }
    const hazardEvent = applyHazardOnArrive(level, run, this.player, run.time);
    if (hazardEvent) {
      if (hazardEvent.kind === 'current-push') this.showMessage('The current shoves you onward!', 1.4);
      if (hazardEvent.kind === 'ice-slide') this.audio.step(true);
      if (hazardEvent.oilCost) {
        this.audio.hazardHurt();
        this.camera.addShake(0.35, this.settings.reducedMotion);
        this.showMessage(`${hazardEvent.kind === 'cracked-break' ? 'Floor cracks' : 'Burned'}! −${hazardEvent.oilCost} oil`, 1.8);
      }
    }
    if (x === level.exit.x && y === level.exit.y) this.finishVault();
  },

  update(dt) {
    if (this.screen !== 'play' || !this.level) {
      this.particles.update(dt);
      return;
    }
    const run = this.run;
    run.time += dt;
    run.flareTimer = Math.max(0, run.flareTimer - dt);
    run.phasing = Math.max(0, run.phasing - dt);
    run.portalCooldown = Math.max(0, run.portalCooldown - dt);
    run.oil = Math.max(0, run.oil - dt * (this.player.sprinting ? 1.15 : 0.62));
    applyHazardStanding(this.level, run, this.player, run.time, dt);
    this.messageTimer = Math.max(0, this.messageTimer - dt);

    updatePlayerMovement(this.player, this.level, run, dt, {
      dir: input.direction(),
      sprint: input.sprinting(),
    }, {
      onStepStart: (nx, ny) => this.onStepStart(nx, ny),
      onArrive: (x, y) => this.onArrive(x, y),
      onBump: (reason, dir, gate) => {
        this.audio.bump();
        if (reason === 'gate' && gate) {
          this.showMessage(`Locked: needs the ${KEY_COLORS[gate.color].name} KEY`, 1.8);
        } else if (reason === 'grate') {
          this.showMessage('Grate: SPACE to phase-dash through', 1.8);
        } else if (reason === 'block') {
          this.showMessage('The block will not budge that way', 1.4);
        }
      },
      onPushBlock: (block, dir) => {
        this.level.blocks.delete(`${block.x},${block.y}`);
        block.x += dir.dx;
        block.y += dir.dy;
        this.level.blocks.set(`${block.x},${block.y}`, block);
        this.audio.blockPush();
        if (this.level.sealSwitch && !this.level.sealSwitch.pressed
          && block.x === this.level.sealSwitch.x && block.y === this.level.sealSwitch.y) {
          this.level.sealSwitch.pressed = true;
          run.oil = Math.min(this.level.oilMax + 20, run.oil + 16);
          this.tools.flares += 1;
          awardFeat(this.progress, 'block-seal');
          saveProgress(this.progress);
          this.audio.sealPressed();
          this.particles.burst(block.x + 0.5, block.y + 0.5, 36, '#b8ff5e', 2.8, 1);
          this.showMessage('SEAL PRESSED! +16 oil, +1 flare', 2.6);
        }
      },
    });

    for (const block of this.level.blocks.values()) {
      block.px += (block.x - block.px) * Math.min(1, dt * 10);
      block.py += (block.y - block.py) * Math.min(1, dt * 10);
    }

    run.anyChase = false;
    for (const sentry of this.sentries) {
      updateSentry(sentry, this.level, this.player, run, dt, {
        onStateChange: (s, state) => {
          if (state === 'chase') this.showMessage('SENTRY CHASE — break line of sight!', 1.8);
          if (state === 'corner') this.showMessage('CORNERED — flare (F), rewind (Q) or dash!', 2.2);
        },
        onAlert: () => this.audio.sentryAlert(),
        onCatch: (s) => this.caughtBySentry(s),
      });
      if (sentry.state === 'chase' || sentry.state === 'corner') run.anyChase = true;
    }

    this.fog.revealRadius(this.player.cellX, this.player.cellY, run.flareTimer > 0 ? 5.5 : 3.2);
    this.camera.follow(this.player.x, this.player.y, dt);
    this.camera.update(dt);
    this.particles.update(dt);
    if (!this.settings.reducedMotion) {
      this.ambientTimer -= dt;
      if (this.ambientTimer <= 0) {
        this.ambientTimer = 0.14;
        const spread = 3.4;
        this.particles.ambientMote(
          this.player.x + (Math.random() - 0.5) * spread * 2,
          this.player.y + (Math.random() - 0.5) * spread * 2,
          this.level.biome.palette.accentSoft,
        );
      }
      if (this.player.sprinting && this.player.moveT < 1) {
        this.particles.trail(this.player.x, this.player.y, 'rgba(255,217,138,0.8)');
      }
    }
  },

  drawScene(time) {
    drawMazeScene(ctx, this, time);
    drawTopBar(ctx, this, time);
    drawSidePanel(ctx, this, time);
    if (this.messageTimer > 0) drawToast(ctx, this.message, Math.min(1, this.messageTimer));
  },

  draw(time) {
    this.buttons = [];
    if (this.screen === 'title') drawTitleScreen(ctx, this, time);
    else if (this.screen === 'select') drawSelectScreen(ctx, this, time);
    else if (this.screen === 'endless') drawEndlessScreen(ctx, this, time);
    else if (this.screen === 'feats') drawFeatsScreen(ctx, this, time);
    else if (this.screen === 'pause') drawPauseScreen(ctx, this, time);
    else if (this.screen === 'help') drawHelpScreen(ctx, this, time);
    else if (this.screen === 'win') drawWinScreen(ctx, this, time);
    else if (this.screen === 'bigmap') drawBigMapScreen(ctx, this, time);
    else this.drawScene(time);
  },

  handlePointer(x, y) {
    this.audio.unlock();
    for (let i = this.buttons.length - 1; i >= 0; i -= 1) {
      const button = this.buttons[i];
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        button.action();
        return;
      }
    }
    if (this.screen === 'bigmap') {
      this.screen = 'play';
      return;
    }
    if (this.screen !== 'play' || !this.level) return;
    const view = LAYOUT.view;
    if (x < view.x || x > view.x + view.w || y < view.y || y > view.y + view.h) {
      const panel = LAYOUT.panel;
      if (x > panel.x && y > panel.y && y < panel.y + 250) this.screen = 'bigmap';
      return;
    }
    const cell = this.camera.unproject(this.level, x, y);
    const target = { x: Math.floor(cell.x), y: Math.floor(cell.y) };
    if (target.x < 0 || target.y < 0 || target.x >= this.level.width || target.y >= this.level.height) return;
    if (!this.fog.isExplored(target.x, target.y)) {
      this.showMessage('Unexplored — walk or flare to reveal it first', 1.6);
      return;
    }
    const route = findRoute(this.level, { x: this.player.cellX, y: this.player.cellY }, target, {
      keys: this.run.keysHeld,
    });
    if (route && route.length > 1) {
      this.player.route = route.slice(1);
      this.player.slideDir = null;
      this.showMessage(`Walking ${route.length - 1} step${route.length === 2 ? '' : 's'} — any key takes over`, 1.4);
    } else {
      this.showMessage('No open route there (locked gate?)', 1.6);
    }
  },
};

const input = createInput(canvas, {
  onMoveKey: () => {
    game.audio.unlock();
    if (game.screen === 'play' && game.player) game.player.route = [];
  },
  onTool: (tool) => game.useTool(tool),
  onToggleMap: () => {
    if (game.screen === 'play') game.screen = 'bigmap';
    else if (game.screen === 'bigmap') game.screen = 'play';
  },
  onPause: () => {
    if (game.screen === 'play') game.screen = 'pause';
    else if (game.screen === 'pause') game.screen = 'play';
  },
  onEscape: () => {
    if (game.screen === 'play') game.screen = 'pause';
    else if (game.screen === 'pause' || game.screen === 'bigmap') game.screen = 'play';
    else if (game.screen === 'help') game.screen = game.helpReturn || 'title';
    else game.screen = 'title';
  },
  onRestart: () => {
    if (game.level && (game.screen === 'play' || game.screen === 'pause' || game.screen === 'win')) {
      game.restartVault();
    }
  },
  onMute: () => game.toggleMute(),
  onHelp: () => {
    game.helpReturn = game.screen === 'play' || game.screen === 'pause' ? 'pause' : 'title';
    game.screen = 'help';
  },
  onConfirm: () => {
    if (game.screen === 'title') game.startCampaign(Math.min(11, game.progress.unlocked - 1));
    else if (game.screen === 'win') {
      const next = game.level.mode === 'campaign' ? game.level.vaultIndex + 1 : 12;
      if (next < 12) game.startCampaign(next);
      else game.setScreen('select');
    } else if (game.screen === 'pause') game.screen = 'play';
  },
  onDigit: (digit) => {
    if (game.screen === 'endless' && game.seedInput.length < 9) game.seedInput += String(digit);
  },
  onPointer: (x, y) => game.handlePointer(x, y),
  onZoom: (factor) => {
    if (game.screen === 'play') game.camera.zoomBy(factor);
  },
});

canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  game.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  game.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
});
window.addEventListener('keydown', (event) => {
  if (game.screen === 'endless' && event.code === 'Backspace') {
    game.seedInput = game.seedInput.slice(0, -1);
  }
});

// Stage a real mid-run state for screenshots: walked route, filled map,
// tools genuinely spent from the starting belt so every count agrees.
function stageShot(kind) {
  game.progress = {
    ...game.progress,
    unlocked: 9,
    stars: { 0: 3, 1: 3, 2: 2, 3: 2, 4: 3, 5: 2, 6: 2, 7: 1 },
    bestTime: { 0: 29, 1: 37, 2: 41, 3: 34, 4: 44, 5: 49, 6: 52, 7: 58 },
    feats: { 'first-light': true, 'three-stars': true, 'untouched': true },
  };
  if (kind === 'select') {
    game.startCampaign(8);
    game.screen = 'select';
    return;
  }
  const plan = {
    cover: { vault: 4, share: 0.56, chalk: 5, flares: 1, bridges: 0, rewinds: 0, shards: 2, oil: 62 },
    biome: { vault: 7, share: 0.6, chalk: 8, flares: 3, bridges: 1, rewinds: 1, shards: 3, oil: 48 },
    win: { vault: 5, share: 0.92, chalk: 7, flares: 2, bridges: 1, rewinds: 0, shards: 4, oil: 64 },
  }[kind] || { vault: 4, share: 0.46, chalk: 5, flares: 1, bridges: 0, rewinds: 0, shards: 2, oil: 62 };
  game.startCampaign(plan.vault);
  const level = game.level;
  const solution = level.solution;
  const walked = Math.max(4, Math.floor(solution.length * plan.share));
  for (let i = 0; i < walked; i += 1) game.fog.revealRadius(solution[i].x, solution[i].y, 3.4);
  const spot = solution[Math.min(solution.length - 2, walked)];
  for (const key of level.keys) {
    const keyIndex = solution.findIndex((c) => c.x === key.x && c.y === key.y);
    if (keyIndex === -1 || keyIndex < walked + 6) {
      key.taken = true;
      game.run.keysHeld.add(key.color);
    }
  }
  if (game.run.keysHeld.size === 0 && level.keys.length > 0) {
    level.keys[0].taken = true;
    game.run.keysHeld.add(level.keys[0].color);
  }
  for (const gate of level.gates.values()) {
    const gateIndex = solution.findIndex((c) => c.x === gate.x && c.y === gate.y);
    if (gateIndex !== -1 && gateIndex < walked) gate.open = true;
  }
  level.shards.forEach((shard, i) => {
    if (i < plan.shards) { shard.taken = true; game.run.shardsTaken += 1; }
  });
  level.checkpoint.lit = true;
  game.run.steps = kind === 'win' ? Math.round(level.parSteps * 0.8) : Math.round(walked * 1.3) + 6;
  game.run.time = kind === 'win' ? level.parTime * 0.82 : game.run.steps * 0.64;
  // Spend the belt for real: chalk via its tool, flares along the route
  // (8 oil each, map grows), a plank on a nearby hazard, a rewind charge.
  for (let i = 0; i < plan.chalk; i += 1) {
    const cell = solution[Math.floor(((i + 1) / (plan.chalk + 1)) * walked)];
    useChalkMark(game.run, game.tools, cell);
  }
  game.run.oil = plan.oil + plan.flares * 8;
  let flare = null;
  for (let i = 0; i < plan.flares; i += 1) {
    const at = solution[Math.min(walked, Math.floor(((i + 1) / plan.flares) * walked))];
    placePlayerAt(game.player, at.x, at.y);
    flare = useFlare(game.run, game.tools, game.fog, game.player, game.sentries);
  }
  if (plan.bridges > 0) {
    const near = [...level.hazards.values()]
      .filter((h) => !h.bridged && h.kind !== 'cracked' && game.fog.isExplored(h.x, h.y))
      .sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y))[0];
    if (near) { near.bridged = true; game.tools.bridges -= 1; game.run.bridgesUsed += 1; }
  }
  game.tools.rewindCharges -= plan.rewinds;
  game.run.rewindsUsed += plan.rewinds;
  placePlayerAt(game.player, spot.x, spot.y);
  game.player.facing = 'east';
  game.camera.snapTo(game.player.x, game.player.y);
  if (game.sentries.length > 0) {
    const sentry = game.sentries[0];
    const behind = solution[Math.max(0, walked - 4)];
    sentry.cellX = behind.x;
    sentry.cellY = behind.y;
    sentry.fromX = behind.x;
    sentry.fromY = behind.y;
    sentry.toX = behind.x;
    sentry.toY = behind.y;
    sentry.x = behind.x + 0.5;
    sentry.y = behind.y + 0.5;
    sentry.moveT = 1;
    sentry.state = 'chase';
    sentry.stunTimer = 0;
    sentry.facingAngle = Math.atan2(game.player.y - sentry.y, game.player.x - sentry.x);
  }
  const closed = [...level.gates.values()].find((g) => !g.open && game.run.keysHeld.has(g.color));
  if (kind === 'biome') {
    game.showMessage(flare && flare.revealed > 0
      ? `FLARE! Map +${flare.revealed} cells — sentry CHASE`
      : 'FLARE! Sentry CHASE — ice ahead', 99);
  } else if (closed) {
    const name = KEY_COLORS[closed.color].name;
    game.showMessage(`${name} KEY held — open the ${name} gate`, 99);
  } else {
    game.showMessage('All gates open — reach the EXIT', 99);
  }
  if (kind === 'win') {
    game.finishVault();
    game.screen = 'win';
  } else {
    game.screen = 'play';
  }
}
if (shotMode) {
  stageShot(shotMode);
  document.title = `LANTERNDEEP shot ${shotMode} seed ${shotSeed}`;
} else if (params.get('vault')) {
  game.startCampaign(Math.max(0, Math.min(11, Number(params.get('vault')) - 1)));
} else {
  game.startCampaign(Math.min(11, game.progress.unlocked - 1));
  game.screen = 'title';
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!shotMode) game.update(dt);
  const time = shotMode ? 12.34 : now / 1000;
  game.draw(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__lanterndeep = game;
