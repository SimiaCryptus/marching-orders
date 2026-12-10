# Marching Orders — Multiplayer Design

> **Pattern:** 4. Seeded Race (Parallel Independent Runs)  
> **Players:** 2–4 (supports up to 8; single-player stays 100% anonymous & offline)  
> **Server Primitives Used:** Monotonic `seq`, Ring Buffer (`?since=seq` replay), Atomic `claimKey` (first-clear bonus / host round start) — `turnMode: false`  
> **Hosting / Origin:** `games.cognotik.com/games/marching-orders/` (same-origin `/api/mp/*` and `/ws/mp/*`)

---

## 1. Concept & Player Experience

Friends drop into the exact same 3D voxel fortress (or Classic 2D puzzle) via a shared link and race to steer their marching columns into the golden vault. While each commander shapes their own battlefield independently — planting signs, dropping gear crates, and pausing/resuming builders — a compact **Rivals** strip in the HUD shows every player's live vault progress (`saved / required`), casualties, and placements in real time.

When a friend cracks the fortress first, a toast announces their clear and their score locks onto the live leaderboard; everyone else can finish their assault or restart to beat the mark.

**Explicitly NOT synced:**

- 60 Hz troop positions, combat ticks, projectile arcs, or voxel dig/build edits (`src/simulation.js`).
- Camera orbit, pan, zoom, isometric toggle (`iso`), hover cursors, or particle bursts (`src/engine/renderer.js`).
- Local tool selection, sign rotation preview (`signDir`), or Level Designer editing state (`src/ui/editor.js`).

---

## 2. Codebase Readiness Audit

| Area                         | Current State in `games/marching-orders/`                                                                                                                                                                                                                        | Multiplayer Readiness & Gaps                                                                                                                                                       |
| :--------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Core Loop & Modes**        | `src/main.js` (`Game` class) runs a fixed-timestep loop (`FIXED_DT = 1 / 60`) with `SPEEDS = [1, 2, 4]`, **Signature 3D** (12-level campaign + tutorial + generators) and **Classic 2D** (`?classic=1`, 5 single-plane levels in `src/world/classic-levels.js`). | `readStartupOptions()` in `src/main.js` **already checks `query.has('room')`** to set `autostart = true` and skip `#welcome-overlay`.                                              |
| **Simulation & Determinism** | `src/simulation.js` (`Simulation`) is **100% deterministic** — zero `Math.random()` calls. All three procedural generators (`src/world/generators/siege.js`, `arena.js`, `maze.js`) already use `mulberry32(seed)` from `src/world/generators/util.js`.          | **Already seeded.** Only `Math.random()` calls in `src/` are cosmetic particles (`src/engine/renderer.js:140-153`) and the editor's "Random seed" button (`src/ui/editor.js:990`). |
| **Action Counters**          | `Simulation` tracks `saved`, `lost`, `time`, and remaining `budget`, but does **not** count total signs/crates placed or restarts.                                                                                                                               | **Gap:** Add `stats: { signsPlaced, cratesPlaced, signPickups }` on `Simulation` (incremented in `placeSign`, `placeCrate`, `pickUpSign`) for efficiency tie-breaking.             |
| **Pause & Speed Controls**   | `Game` allows free `1×/2×/4×` speed (`cycleSpeed`), manual pause (`Space`), menu/help auto-pause, and `visibilitychange` tab-blur auto-pause.                                                                                                                    | **Gap:** Needs a `mpConstraints` flag on `Game` to lock `speedIndex = 0` and suppress pause/auto-pause during **Live Sprint** mode.                                                |
| **URL Settings & Sharing**   | `src/urlSettings.js` persists `level`, `campaign`, `speed`, `iso`, `edit`, `classic`. Custom designer levels serialize to `#level=<base64url>` via `encodeLevelHash` / `decodeLevelHash` (`src/world/level-loader.js`).                                          | Clean fit. Note: custom `#level=` hashes can exceed the 4 KB event frame cap; carry them in the invite URL hash (or host `state:snapshot` up to 16 KB).                            |
| **Local 2P / AI Hooks**      | None. `TEAM.ENEMY` (`enemySpawners`, enemy `signs`/`crates`) are static level-authored hazards, not a second player.                                                                                                                                             | Parallel independent runs require zero changes to team logic.                                                                                                                      |
| **CSP / Origin / UI**        | `index.html` has no restrictive `<meta Content-Security-Policy>` (loads Three.js from `unpkg.com` via importmap), already loads `/js/game-bar.js`, and clears `<cognotik-game-bar>` via `--cognotik-bar-height` / `--cognotik-safe-top` in `style.css`.          | Zero CSP/CORS work needed; same-origin `/api/mp/*` and `/ws/mp/*` work out of the box.                                                                                             |

---

## 3. Multiplayer Modes & Rules

### Mode 1: `fortress-race` — **Fortress Race** (Default, 2–4 players)

- **Setup:** All players load the identical fortress (procedural `siege`/`maze`/`arena` from room `seed`, a Campaign/Classic stage, or a custom `#level=` map).
- **Gameplay:** Players may freely pause to plan (`Space`), toggle isometric view, use `1×/2×/4×` speed, and restart (`R`) as many times as they want before the round concludes.
- **Scoring & Ranking:** Ranked by:
  1. **Status:** `won` (`sim.saved >= sim.objective.required`) beats `lost` / `playing`.
  2. **Efficiency:** Fewest total placements (`signsPlaced + cratesPlaced`), then fewest casualties (`sim.lost`).
  3. **Sim Time:** Fastest `sim.time` (seconds inside the fixed-timestep simulation, making `1×/2×/4×` and pausing completely fair).
- **Round End:** Ends when all connected players have submitted a `won` result (or clicked **Forfeit / Ready for Next**), or when the host triggers `round:next` (advancing campaign index or rolling a fresh `seed`).

### Mode 2: `live-sprint` — **Live Sprint** (2–4 players)

- **Setup:** Host clicks **Start Sprint** → broadcasts `round:start` with a shared `startAt` timestamp (3-second countdown).
- **Constraints:** `speed` is locked to `1×` (`SPEEDS[0]`), manual pause and `visibilitychange` auto-pause are disabled, and the Level Designer (`E`) is locked during the sprint. Restarts (`R`) are allowed but the wall-clock sprint timer keeps running.
- **Win Condition:** First player to secure the vault claims `claimKey: "first_clear:<roundId>"` for the **First Clear** crown; final standings sort by `wallTimeMs` (elapsed since `round:start`), then `sim.saved`, then fewest placements.

---

## 4. Room Settings, Determinism & URL Format

`getSettings()` returns the minimal level descriptor needed to reconstruct the exact fortress on every client:

```js
{
  classic: false,          // boolean — Signature 3D vs Classic 2D
  source: 'generator',     // 'generator' | 'campaign' | 'classic' | 'tutorial' | 'url' | 'hash'
  generatorId: 'siege',    // 'siege' | 'arena' | 'maze' (when source === 'generator')
  difficulty: 4,           // 0..10 (used with generatorId)
  campaign: null,          // 1..12 (or 1..5 in Classic 2D) when source === 'campaign' | 'classic'
  levelUrl: null,          // relative URL when source === 'url'
  levelHashLen: 0,         // >0 when custom map lives in location.hash (#level=...)
}
```

- **How `seed` ensures fairness:** When `source === 'generator'`, every client calls `buildLevel(settings.generatorId, { seed: roomSeed % 1000000, difficulty: settings.difficulty })` (`src/world/level-builder.js`). Because `siege.js`, `arena.js`, and `maze.js` derive all terrain, hazards, guards, and budgets strictly from `mulberry32(seed)` and `Simulation.step(1/60)` has zero RNG, every player faces an identical voxel fortress, identical guard patrols, and identical drop-pod timing.
- **Campaign / Classic / Custom levels:** Already deterministic by definition; `roomSeed` is used only when the host clicks **Next Random Fortress** (`round:next`).
- **Example share URLs:**
  - Procedural race: `https://games.cognotik.com/games/marching-orders/?room=k4x9m2-7p2q8r`
  - Campaign stage race: `https://games.cognotik.com/games/marching-orders/?campaign=5&room=k4x9m2-7p2q8r`
  - Custom designer fortress: `https://games.cognotik.com/games/marching-orders/?room=k4x9m2-7p2q8r#level=eyJuYW1lIjoi...`

---

## 5. Event Bus Protocol

All events travel over `/ws/mp/rooms/:roomId` using the standard flat envelope. Keep payloads well under 4 KB.

| `type`               | Direction    | Primitives (`claimKey` / `turnMode`)                                              | Payload JSON                                                                                                      | Rate / Frequency                                                       |
| :------------------- | :----------- | :-------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------- |
| `round:start`        | Host → All   | `claimKey: "round:<roundId>"`                                                     | `{ roundId, mode, seed, settings, countdownMs }`                                                                  | Once per round                                                         |
| `progress:tick`      | Player → All | none                                                                              | `{ roundId, saved, required, lost, marching, pool, signsUsed, cratesUsed, simTime, attempts, status }`            | Every 1.5s while `PLAYING` (~0.67 Hz) + immediately on `saved` change  |
| `level:result`       | Player → All | none (client keeps best per `uid` in `fortress-race`, first win in `live-sprint`) | `{ roundId, status: "won"\|"lost", saved, required, lost, signsUsed, cratesUsed, simTime, wallTimeMs, attempts }` | On win/loss (1–3 per round)                                            |
| `sprint:first_clear` | Player → All | `claimKey: "first_clear:<roundId>"`                                               | `{ roundId, wallTimeMs, simTime }`                                                                                | At most once per sprint (server rejects 2nd with `409`)                |
| `round:next`         | Host → All   | `claimKey: "round:<roundId>"`                                                     | `{ roundId, seed, settings }`                                                                                     | Between rounds                                                         |
| `state:snapshot`     | Host → All   | none (up to 16 KB cap)                                                            | `{ roundId, customLevelJson }`                                                                                    | Only if host launched from unsaved Designer map without `#level=` hash |

**Reconnect & Replay (`?since=seq`):**
Because `progress:tick` is idempotent latest-state-wins and `round:start` / `level:result` are small, a reconnecting client replays missed events from the server's ~500-event ring buffer via `?since=lastSeq`, rebuilds the rival scoreboard and active `roundId` deterministically, and resumes its own local `Simulation` without dropping progress (or restarts into the new `roundId` if the host advanced while disconnected).

---

## 6. Client Integration Plan

### Files to Add / Modify

1. **`src/multiplayer.js` (new, ~160 lines):** Encapsulates `window.CognotikMultiplayer.registerGame(...)`, rival state map, 1.5s progress throttle, scoreboard sorting, and `round:start` countdown handling.
2. **`src/simulation.js` (small edit):** Add `this.stats = { signsPlaced: 0, cratesPlaced: 0, signPickups: 0 }` and increment in `placeSign()`, `placeCrate()`, `pickUpSign()`.
3. **`src/main.js` (small edit):**
   - Expose `getMultiplayerSettings()`, `applyMultiplayerRoom(cfg)`, and `setMultiplayerConstraints({ lockSpeed, allowPause, allowEditor })` on `Game`.
   - Call `mp.onSimTick(this.sim)` inside `loop()` and `mp.onLevelEnd(this.sim)` where `this.ended = true` is set (`src/main.js:515-531`).
   - Guard `togglePause()`, `cycleSpeed()`, `openEditor()`, and `visibilitychange` auto-pause against `this.mpConstraints`.
4. **`src/ui/hud.js` & `style.css` (small edit):** Add a collapsible `#hud-rivals` panel styled with existing `.panel` and ThemeCAD tokens (`--color-surface-1`, `--color-brand`, `--color-border`, `--color-text-muted`).

### `registerGame(...)` Sketch (`src/multiplayer.js`)

```js
export function initMultiplayer(game) {
  if (!window.CognotikMultiplayer) return null;
  let activeRound = null;
  let lastTickAt = 0;
  let attempts = 1;
  let sprintStartMs = 0;

  const mp = window.CognotikMultiplayer.registerGame({
    gameId: 'marching-orders',
    modes: [
      { id: 'fortress-race', label: 'Fortress Race', minPlayers: 2, maxPlayers: 4 },
      { id: 'live-sprint', label: 'Live Sprint', minPlayers: 2, maxPlayers: 4 },
    ],
    getSettings: () => game.getMultiplayerSettings(),
    applyRoomConfig: ({ settings, seed, mode, roomId }) => {
      activeRound = { id: `${roomId}:1`, mode, seed, settings };
      attempts = 1;
      game.applyMultiplayerRoom({ settings, seed, mode });
      game.hud.setRivalsVisible(true);
    },
    onEvent: (ev) => {
      if (ev.type === 'round:start' || ev.type === 'round:next') {
        activeRound = {
          id: ev.payload.roundId,
          mode: ev.payload.mode || activeRound?.mode,
          ...ev.payload,
        };
        attempts = 1;
        sprintStartMs = performance.now() + (ev.payload.countdownMs || 0);
        game.applyMultiplayerRoom(activeRound);
      } else if (ev.type === 'progress:tick' || ev.type === 'level:result') {
        game.hud.updateRival(ev.senderId, ev.payload);
      } else if (ev.type === 'sprint:first_clear') {
        game.hud.showToast(`${ev.senderName || 'A rival'} secured the vault first!`, 4000);
      }
    },
    onPresence: (players) => game.hud.syncRivalRoster(players),
  });

  return {
    onReset() {
      attempts++;
    },
    onSimTick(sim) {
      if (!activeRound || performance.now() - lastTickAt < 1500) return;
      lastTickAt = performance.now();
      window.CognotikMultiplayer.send('progress:tick', {
        roundId: activeRound.id,
        saved: sim.saved,
        required: sim.objective.required,
        lost: sim.lost,
        marching: sim.countTroops('player'),
        pool: sim.pool,
        signsUsed: sim.stats.signsPlaced,
        cratesUsed: sim.stats.cratesPlaced,
        simTime: Math.round(sim.time * 10) / 10,
        attempts,
        status: sim.status,
      });
    },
    onLevelEnd(sim) {
      if (!activeRound) return;
      const wallTimeMs = sprintStartMs ? Math.round(performance.now() - sprintStartMs) : 0;
      window.CognotikMultiplayer.send('level:result', {
        roundId: activeRound.id,
        status: sim.status,
        saved: sim.saved,
        required: sim.objective.required,
        lost: sim.lost,
        signsUsed: sim.stats.signsPlaced,
        cratesUsed: sim.stats.cratesPlaced,
        simTime: Math.round(sim.time * 100) / 100,
        wallTimeMs,
        attempts,
      });
      if (sim.status === 'won' && activeRound.mode === 'live-sprint') {
        window.CognotikMultiplayer.send(
          'sprint:first_clear',
          { roundId: activeRound.id, wallTimeMs, simTime: sim.time },
          { claimKey: `first_clear:${activeRound.id}` }
        );
      }
    },
  };
}
```

### Minimal HUD Placement

- Position `#hud-rivals` directly **below `#hud-controls`** on the right edge (`top: calc(var(--cognotik-bar-height, 0px) + 64px + env(safe-area-inset-top, 0px))`, `right: 12px`, `max-width: 240px`), keeping `#hud-top` (top-left, already cleared for `<cognotik-game-bar>`) and `#hud-palette` (bottom-center) completely unobstructed.
- Render each rival as a single compact row: name, progress bar (`saved / required`, filled with `--color-brand`), and status badge (`2:14 · 4 signs` or `✓ 1:42`). Show final ranked podium inside `#hud-overlay` (`hud.showEnd`) when in a room.

---

## 7. Edge Cases & Verification

- **Single-player offline isolation:** If `window.CognotikMultiplayer` is absent or no `?room=` is active, `initMultiplayer()` is a no-op; `#hud-rivals` stays hidden, `localStorage` records work unchanged, and zero network requests are made.
- **Disconnects & tab backgrounding:** On WS reconnect, `?since=lastSeq` restores all rival results. In `fortress-race`, tab blur still auto-pauses cleanly; in `live-sprint`, auto-pause is disabled and `wallTimeMs` uses monotonic `performance.now() - sprintStartMs`.
- **Race conditions:** Simultaneous wins in `live-sprint` both emit `sprint:first_clear` with `claimKey: "first_clear:<roundId>"`; the Rust server atomically accepts the first and returns `409` to the second, preventing conflicting "First Clear" banners.
- **Host leaving:** Because runs are independent, an in-progress round finishes normally if the host disconnects. The shared SDK's presence list promotes the lowest-seat connected player to host so they can trigger `round:next`.
- **Oversized custom levels:** If a host starts a room from the Level Designer with a huge voxel map (>12 KB JSON), warn that custom multiplayer maps must fit in `#level=` or `state:snapshot` (16 KB) and offer a procedural generator seed instead.

### 2-Player Playwright E2E Verification Plan

1. Start local Rust relay (`cargo run`) + static server for `games/marching-orders/`.
2. Launch two isolated Playwright `BrowserContext`s (`host`, `guest`) with signed test session cookies.
3. **Room creation & deterministic parity:** `host` opens `?classic=1&campaign=1` (fast, deterministic 2D level), hosts a `fortress-race` room, and copies the `?room=` URL; `guest` opens it and asserts `#welcome-overlay` is bypassed and `level.name` + voxel hash match `host`.
4. **Live progress sync:** `host` places a `blocker` sign to steer troops toward the vault; assert `guest`'s `#hud-rivals` updates with `host`'s `saved` count within 2 seconds.
5. **Atomic first-clear & scoring:** Both contexts win the level; assert `level:result` standings render on both screens with identical ordering and (in `live-sprint`) exactly one `sprint:first_clear` winner.
6. **Reconnect replay:** Close `guest`'s WebSocket / reload with `?room=`, verify `?since=` replay restores `host`'s completed result on `#hud-rivals`.
7. **Offline isolation:** Open `index.html` without `?room=` in a fresh context with network offline; verify zero `/api/mp` or `/ws/mp` requests and normal single-player play.
