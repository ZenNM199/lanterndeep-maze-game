// Persistent progress in localStorage: unlocked vaults, stars, best times,
// feats, lifetime statistics and settings. The game must keep running when

const STORAGE_KEY = 'lanterndeep-progress-v1';

export function defaultProgress() {
  return {
    unlocked: 1,
    stars: {},
    bestTime: {},
    bestScore: {},
    feats: {},
    stats: {
      vaultsFinished: 0, totalTime: 0, totalSteps: 0, timesCaught: 0,
      flaresUsed: 0, chalkMarks: 0, bridgesLaid: 0, phaseDashes: 0,
      portalUses: 0, rewinds: 0, shardsTaken: 0, flareCellsRevealed: 0,
    },
    settings: { muted: false, reducedMotion: false, highContrast: false },
  };
}

let memoryFallback = null;

export function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryFallback || defaultProgress();
    const parsed = JSON.parse(raw);
    const base = defaultProgress();
    return {
      ...base,
      ...parsed,
      stats: { ...base.stats, ...(parsed.stats || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      stars: parsed.stars || {},
      bestTime: parsed.bestTime || {},
      bestScore: parsed.bestScore || {},
      feats: parsed.feats || {},
    };
  } catch {
    return memoryFallback || defaultProgress();
  }
}

export function saveProgress(progress) {
  memoryFallback = progress;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
  }
}

// Record a finished campaign vault; returns true when a record improved.
export function recordVaultResult(progress, vaultIndex, result) {
  let improved = false;
  const key = String(vaultIndex);
  if ((progress.stars[key] || 0) < result.stars) {
    progress.stars[key] = result.stars;
    improved = true;
  }
  if (!progress.bestTime[key] || result.time < progress.bestTime[key]) {
    progress.bestTime[key] = Math.round(result.time * 10) / 10;
    improved = true;
  }
  if (!progress.bestScore[key] || result.score > progress.bestScore[key]) {
    progress.bestScore[key] = result.score;
    improved = true;
  }
  progress.unlocked = Math.max(progress.unlocked, Math.min(12, vaultIndex + 2));
  return improved;
}

export function totalStars(progress) {
  return Object.values(progress.stars).reduce((sum, n) => sum + n, 0);
}

export function awardFeat(progress, featId) {
  if (progress.feats[featId]) return false;
  progress.feats[featId] = true;
  return true;
}
