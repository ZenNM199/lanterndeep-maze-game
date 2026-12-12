// Original WebAudio synthesis: no audio files, no network. Footsteps, keys,
// gates, flares, captures, a win fanfare and a low ambient drone whose root

const BIOME_ROOTS = [110, 98, 130.81, 146.83]; // A2, G2, C3, D3

export function createAudioSynth() {
  let ctx = null;
  let master = null;
  let droneNodes = null;
  let muted = false;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, duration, type = 'sine', volume = 0.2, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function noiseBurst(duration, volume, filterFreq, delay = 0) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
  }

  return {
    unlock() { ensureContext(); },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() { return muted; },
    step(onIce) {
      if (onIce) noiseBurst(0.08, 0.05, 3200);
      else noiseBurst(0.05, 0.045, 700);
    },
    bump() { tone(82, 0.09, 'triangle', 0.14, 55); },
    chalk() { noiseBurst(0.12, 0.08, 2400); },
    keyPickup() { tone(880, 0.14, 'triangle', 0.2); tone(1318, 0.22, 'triangle', 0.18, null, 0.09); },
    shardPickup() { tone(1568, 0.16, 'sine', 0.16); tone(2093, 0.2, 'sine', 0.1, null, 0.06); },
    flaskPickup() { tone(523, 0.18, 'sine', 0.16, 784); },
    gateOpen() {
      noiseBurst(0.5, 0.16, 420);
      tone(65, 0.55, 'sawtooth', 0.08, 49);
      tone(392, 0.3, 'triangle', 0.14, null, 0.32);
    },
    flare() { noiseBurst(0.35, 0.14, 1800); tone(1200, 0.4, 'sine', 0.07, 2400); },
    dash() { noiseBurst(0.18, 0.1, 2800); tone(660, 0.18, 'sine', 0.08, 1320); },
    rewind() { tone(990, 0.3, 'sine', 0.12, 330); },
    bridge() { tone(196, 0.16, 'triangle', 0.18); tone(147, 0.2, 'triangle', 0.14, null, 0.1); },
    portal() { tone(440, 0.35, 'sine', 0.14, 1760); tone(1760, 0.3, 'sine', 0.08, 440, 0.18); },
    checkpoint() { tone(659, 0.2, 'triangle', 0.16); tone(988, 0.3, 'triangle', 0.14, null, 0.12); },
    caught() {
      tone(220, 0.45, 'sawtooth', 0.2, 55);
      noiseBurst(0.3, 0.16, 900);
    },
    sentryAlert() { tone(1175, 0.12, 'square', 0.06); tone(1175, 0.12, 'square', 0.06, null, 0.16); },
    hazardHurt() { tone(330, 0.16, 'square', 0.1, 165); },
    blockPush() { noiseBurst(0.22, 0.12, 300); },
    sealPressed() { tone(262, 0.4, 'triangle', 0.18); tone(523, 0.5, 'triangle', 0.14, null, 0.15); },
    winFanfare() {
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, 0.42, 'triangle', 0.2, null, i * 0.13));
      tone(1319, 0.7, 'sine', 0.16, null, 0.55);
    },
    uiClick() { tone(740, 0.06, 'triangle', 0.1); },
    startDrone(biomeIndex) {
      if (!ensureContext() || droneNodes) return;
      const root = BIOME_ROOTS[biomeIndex % BIOME_ROOTS.length];
      const gain = ctx.createGain();
      gain.gain.value = 0.035;
      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = root;
      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = root * 1.5;
      const gainB = ctx.createGain();
      gainB.gain.value = 0.4;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.015;
      lfo.connect(lfoGain).connect(gain.gain);
      oscA.connect(gain);
      oscB.connect(gainB).connect(gain);
      gain.connect(master);
      oscA.start(); oscB.start(); lfo.start();
      droneNodes = { gain, oscA, oscB, lfo };
    },
    stopDrone() {
      if (!droneNodes) return;
      const nodes = droneNodes;
      droneNodes = null;
      try {
        nodes.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
        setTimeout(() => { nodes.oscA.stop(); nodes.oscB.stop(); nodes.lfo.stop(); }, 500);
      } catch { /* already stopped */ }
    },
  };
}
