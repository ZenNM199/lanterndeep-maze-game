// The campaign catalogue: twelve flooded vaults in four biomes. Each biome
// teaches one new system, then the last vault of the set combines them, so

export const KEY_COLORS = {
  brass: { name: 'Brass', main: '#ffb52e', dark: '#8a5a00', glow: '#ffe29a' },
  tide: { name: 'Tide', main: '#2fd4ff', dark: '#0b6e8c', glow: '#b8f2ff' },
  ember: { name: 'Ember', main: '#ff6a3d', dark: '#8c2b0b', glow: '#ffc4a3' },
  violet: { name: 'Violet', main: '#c07bff', dark: '#5b2a8c', glow: '#ecd9ff' },
};

export const BIOMES = [
  {
    id: 'crypt',
    name: 'Flooded Crypt',
    tagline: 'Currents push. Oil is time.',
    hazard: 'current',
    palette: {
      deep: '#06121e', floor: '#12344a', floorAlt: '#173f57', wall: '#2e6b8f',
      wallTop: '#57a8cc', wallShadow: '#081c2c', accent: '#2fd4ff',
      accentSoft: '#9fe8ff', panel: '#0a2236', text: '#eaf7ff', muted: '#8fc3dd',
    },
  },
  {
    id: 'foundry',
    name: 'Ember Foundry',
    tagline: 'Lava vents breathe on a rhythm.',
    hazard: 'lava',
    palette: {
      deep: '#1a0b06', floor: '#3d1d10', floorAlt: '#4a2413', wall: '#8f4a2e',
      wallTop: '#cc7a57', wallShadow: '#2c1208', accent: '#ff8a3d',
      accentSoft: '#ffc79a', panel: '#2e160b', text: '#fff1e6', muted: '#ddab8f',
    },
  },
  {
    id: 'archive',
    name: 'Frost Archive',
    tagline: 'Ice keeps the last word on stopping.',
    hazard: 'ice',
    palette: {
      deep: '#0a1424', floor: '#1d3352', floorAlt: '#24405f', wall: '#5b84b8',
      wallTop: '#a8cbe8', wallShadow: '#101f36', accent: '#7fe0ff',
      accentSoft: '#d8f6ff', panel: '#12253f', text: '#f2faff', muted: '#a9c8e4',
    },
  },
  {
    id: 'conservatory',
    name: 'Thorn Conservatory',
    tagline: 'Thorns rise. Grates invite a dash.',
    hazard: 'thorn',
    palette: {
      deep: '#0a1a0e', floor: '#1c3d24', floorAlt: '#234a2c', wall: '#4a8f57',
      wallTop: '#86cc94', wallShadow: '#0f2816', accent: '#b8ff5e',
      accentSoft: '#e4ffb8', panel: '#122b18', text: '#f4ffe9', muted: '#a9d8ae',
    },
  },
];

export const VAULTS = [
  { name: 'The Drowned Stair', biome: 0, width: 15, height: 11, seed: 1201, keys: ['brass'], sentries: 1, shards: 3, systems: ['current'], oil: 100, intro: 'Take the Brass key. Ride no current twice.' },
  { name: 'Cistern of Bells', biome: 0, width: 17, height: 12, seed: 1202, keys: ['brass', 'tide'], sentries: 1, shards: 4, systems: ['current', 'portal'], oil: 100, intro: 'Two gates, one portal pair, water that argues.' },
  { name: 'The Sunken Choir', biome: 0, width: 19, height: 13, seed: 1203, keys: ['tide', 'brass'], sentries: 2, shards: 5, systems: ['current', 'portal', 'block'], oil: 105, intro: 'Push the block onto the seal switch.' },
  { name: 'The First Crucible Gate', biome: 1, width: 21, height: 14, seed: 1204, keys: ['brass', 'tide', 'ember'], sentries: 2, shards: 6, systems: ['lava', 'portal', 'block', 'cracked'], oil: 110, intro: 'Cracked floors remember your weight.' },
  { name: 'Slagwater Crossing', biome: 1, width: 19, height: 13, seed: 2201, keys: ['ember'], sentries: 2, shards: 5, systems: ['lava'], oil: 105, intro: 'Vents flare, then rest. Cross on the rest.' },
  { name: 'Slag Galleries', biome: 1, width: 21, height: 14, seed: 2202, keys: ['ember', 'brass'], sentries: 2, shards: 6, systems: ['lava', 'portal', 'grate'], oil: 110, intro: 'Phase-dash the grate or walk the long slag.' },
  { name: 'Stacks of the Pale Index', biome: 2, width: 23, height: 15, seed: 2203, keys: ['brass', 'ember', 'violet'], sentries: 3, shards: 7, systems: ['ice', 'grate', 'block'], oil: 115, intro: 'Three gates. The ice sets the tempo.' },
  { name: 'The White Vault', biome: 2, width: 25, height: 16, seed: 2204, keys: ['ember', 'violet', 'tide'], sentries: 3, shards: 8, systems: ['ice', 'portal', 'grate', 'cracked'], oil: 120, intro: 'Every archive trick, one cold heartbeat.' },
  { name: 'The Frozen Reading Room', biome: 2, width: 21, height: 14, seed: 3201, keys: ['tide'], sentries: 2, shards: 6, systems: ['ice'], oil: 110, intro: 'Ice slides you past your intentions.' },
  { name: 'The Glasshouse Maze', biome: 3, width: 23, height: 15, seed: 3202, keys: ['tide', 'violet'], sentries: 3, shards: 7, systems: ['thorn', 'portal'], oil: 115, intro: 'Glass, thorns, and a portal that lies.' },
  { name: 'The Thorn Arcade', biome: 3, width: 25, height: 16, seed: 3203, keys: ['violet', 'tide', 'brass'], sentries: 3, shards: 8, systems: ['thorn', 'grate', 'block'], oil: 120, intro: 'Thorns rise on a rhythm. Keep moving.' },
  { name: 'The Lanterndeep Throne', biome: 3, width: 27, height: 17, seed: 4201, keys: ['brass', 'ember', 'violet'], sentries: 4, shards: 10, systems: ['thorn', 'portal', 'grate', 'block', 'cracked'], oil: 130, intro: 'Thorns, portals, grates: the whole deep.' },
];

export const ENDLESS_SIZES = [
  { id: 'S', name: 'Small', width: 15, height: 11, sentries: 1, keys: ['brass'] },
  { id: 'M', name: 'Medium', width: 21, height: 14, sentries: 2, keys: ['brass', 'tide'] },
  { id: 'L', name: 'Large', width: 27, height: 17, sentries: 3, keys: ['brass', 'ember', 'violet'] },
  { id: 'XL', name: 'Colossal', width: 33, height: 21, sentries: 4, keys: ['brass', 'tide', 'ember', 'violet'] },
];

export const FEATS = [
  { id: 'first-light', name: 'First Light', detail: 'Finish any vault' },
  { id: 'three-stars', name: 'Perfect Lantern', detail: 'Earn 3 stars on a vault' },
  { id: 'all-shards', name: 'Shard Sweep', detail: 'Take every shard in one vault' },
  { id: 'flare-cartographer', name: 'Flare Cartographer', detail: 'Reveal 60 map cells with flares' },
  { id: 'chalk-trail', name: 'Chalk Trail', detail: 'Leave 25 chalk marks' },
  { id: 'untouched', name: 'Untouched', detail: 'Finish a vault never caught' },
  { id: 'speed-keeper', name: 'Speed Keeper', detail: 'Beat par time by 25%' },
  { id: 'rewind-save', name: 'Second Thought', detail: 'Rewind out of a sentry chase' },
  { id: 'bridge-wright', name: 'Bridge Wright', detail: 'Lay 5 bridge planks' },
  { id: 'phase-runner', name: 'Phase Runner', detail: 'Dash through 5 grates' },
  { id: 'half-deep', name: 'Halfway Down', detail: 'Finish vault 6' },
  { id: 'throne', name: 'Throne Keeper', detail: 'Finish the Lanterndeep Throne' },
  { id: 'endless-xl', name: 'Colossal Cartographer', detail: 'Finish an XL endless maze' },
  { id: 'oil-rich', name: 'Oil Rich', detail: 'Finish with 60+ oil left' },
  { id: 'block-seal', name: 'Seal Presser', detail: 'Push a block onto a seal switch' },
  { id: 'portal-hopper', name: 'Portal Hopper', detail: 'Use portals 10 times' },
];

export function biomeForVault(vault) {
  return BIOMES[vault.biome];
}

export function vaultLabel(index) {
  return `Vault ${index + 1} of 12`;
}
