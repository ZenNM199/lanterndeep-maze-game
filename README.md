# LANTERNDEEP — 12 flooded vaults, 4 biomes, 6 route tools, sentries hunt

[![make.fun best maze game](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ZenNM199/lanterndeep-maze-game/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ZenNM199/lanterndeep-maze-game/reward.svg)](https://make.fun)

A maze game built for the [make.fun](https://make.fun) best maze game bounty.
You are the lantern keeper descending twelve flooded vaults across four
biomes — Flooded Crypt, Ember Foundry, Frost Archive and Thorn
Conservatory. Lantern oil is light and time in one meter: flares burn oil
to reveal the fog map, wrong turns burn it for nothing, and sentry wardens
patrol, chase, search and corner the glow. Take each coloured key, open
its gate, and reach the glowing EXIT before the dark does.

## Play

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no dependencies, no network: plain ES modules on one canvas,
with original procedural art and synthesized WebAudio sound.

## What is inside

- **12 campaign vaults** (3 per biome) with par time, par steps, 1–3 stars,
  best times and sequential unlocks, plus a level-select map.
- **Endless mode**: procedural S/M/L/XL mazes from any seed you type.
- **Fog-of-war minimap** that fills as you go; the exit and locked gates are
  always marked, and a flare buys a wide reveal for 8 oil.
- **6 route tools**: chalk marks, flare, sprint stamina, rewind charges,
  bridge planks and a phase dash through grates.
- **Sentry AI** with four named states — PATROL, CHASE, SEARCH, CORNER —
  vision cones, checkpoints, and an oil penalty instead of instant death.
- **Systems per biome**: flood currents, lava vents on a rhythm, ice slides,
  thorn beds, cracked floors, portal pairs, pushable blocks and seal
  switches, coloured keys and gates.
- **16 feats**, lifetime statistics, localStorage progress, mute, reduced
  motion and high-contrast settings.

## Controls

WASD/arrows move (buffered turns), mouse click walks to a visible cell,
wheel zooms, Shift sprints, F flare, C chalk, Q rewind, E bridge,
Space phase dash, Tab big map, P/Esc pause, R restart, M mute, H help.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes the
`dossier.json` summary there, deterministically.
