# Marching Orders

[![CI](https://github.com/Simiacryptus/marching-orders/actions/workflows/ci.yml/badge.svg)](https://github.com/Simiacryptus/marching-orders/actions/workflows/ci.yml)
[![Play on GitHub Pages](https://img.shields.io/badge/Play-GitHub%20Pages-brightgreen)](https://simiacryptus.github.io/marching-orders/)
[![Cognotik Games](https://img.shields.io/badge/Arcade-Cognotik%20Games-blue)](https://games.cognotik.com/games/marching-orders/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

> **Steer a relentless column of marching troops through 3D voxel fortresses using directional signs, gear crates, and destructible terrain—without controlling any soldier directly.**

![Marching Orders screenshot](demo/series/01-battlefield-overview/screenshots/01-perspective-overview.webp)

## Play Online

- **Play this repo (GitHub Pages):** https://simiacryptus.github.io/marching-orders/
- **Play in the arcade:** https://games.cognotik.com/games/marching-orders/
- **Player guide & game overview:** See [`COGNOTIK.md`](COGNOTIK.md).

## Quick Start (Local Development)

Requires **Node.js 20+** ([download here](https://nodejs.org/)).

```bash
git clone https://github.com/Simiacryptus/marching-orders.git
cd marching-orders
./setup
./serve
```

Open **http://localhost:8080** in your browser.
_(On Windows PowerShell/CMD, run `npm run setup` and `npm run serve`.)_

## Fork & Make It Yours

This repo is designed to be forked, customized, and self-hosted for free on GitHub Pages:

1. Click **Fork** at the top right of this repository.
2. In your fork, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push any change to `main` — your live playable version will automatically deploy to `https://<your-username>.github.io/marching-orders/`!

### Easy First Tweaks (5-Minute Experiments)

- **Change the colors & themes:** Edit `theme.themecad.js` and run `npm run solve:theme` to regenerate `tokens.css` and `themes.js`.
- **Rebalance troop & gear stats:** Tweak default HP, speed, rifle range, grenade splash, or ladder charges in `src/rules.js`.
- **Design a custom level:** Edit `src/levels/tutorial-outpost.json` or `levels/trenches.json` (see `docs/level-builder-guide.md`) and validate with `npm run levels:check`.
- **Add a Classic 2D puzzle:** Add a new single-plane level in `src/world/classic-levels.js` and add a matching unit test in `tests/`.

## Project Map

```text
├── index.html          # Main entry page, HUD containers, and welcome modal
├── style.css           # UI, HUD, and level-editor styles
├── src/
│   ├── main.js         # Browser entrypoint and game loop
│   ├── rules.js        # Tunable troop, kit, and guard rule definitions
│   ├── simulation.js   # Core voxel siege simulation state & tick logic
│   ├── urlSettings.js  # Shareable URL query parameter state
│   ├── world/          # Voxel types, chunk grid, level loader, generators & Classic 2D levels
│   ├── units/          # Troop pathing, roles, guards, and teams
│   ├── items/          # Signs, crates, and equipment kits
│   ├── engine/         # Three.js renderer and camera/pointer input
│   ├── ui/             # HUD and in-browser level designer
│   └── color/          # Theme sync and 3D scene palette mapping
├── levels/             # Custom JSON levels
├── tests/              # Fast unit tests (run with ./test)
├── e2e/                # Playwright browser tests & narrated demo scripts
├── scripts/            # Standalone dist builder (build.mjs) & level tooling
├── theme.themecad.js   # ThemeCAD color palette definitions
├── COGNOTIK.md         # Player-facing arcade description
├── setup / serve / build / test / check  # Standard lifecycle scripts
└── .github/workflows/  # CI validation & GitHub Pages auto-deploy
```

## Scripts

| Command   | Windows / npm   | What it does                                            |
| :-------- | :-------------- | :------------------------------------------------------ |
| `./setup` | `npm run setup` | Checks Node version and installs dev dependencies       |
| `./serve` | `npm run serve` | Starts local dev server at `http://localhost:8080`      |
| `./test`  | `npm test`      | Runs fast unit tests (`./test --coverage` for coverage) |
| `./build` | `npm run build` | Builds standalone static bundle in `dist/`              |
| `./check` | `npm run check` | Runs format, lint, theme checks, tests, and build       |

## Contributing & License

Ideas, bug reports, custom siege levels, and pull requests are all welcome! See [`CONTRIBUTING.md`](CONTRIBUTING.md) for a beginner-friendly walkthrough.

Licensed under the [Apache License 2.0](LICENSE).
