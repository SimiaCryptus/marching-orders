import { normalizeLevel } from './level-loader.js';

/**
 * Classic 2D Pathing levels for Marching Orders (`?classic=1`).
 *
 * Every level is a single-plane (`depth = 1`, z = 0) side-view puzzle using only
 * core directional signposts (`arrow`) and `blocker` signs — no multi-layer 3D depth,
 * no complex gear crates, and no enemy spawners or turrets.
 *
 * Physics reference:
 *   - Troops march along x (east = [1, 0], west = [-1, 0]).
 *   - 1-voxel ledges can be stepped up or down; drops of 2–3 voxels are safe falls;
 *     drops of >= lethalFall (4) are fatal.
 *   - Walls >= 2 voxels high reverse a troop's facing unless a `ladder` voxel is present.
 *   - `blocker` signs reverse troops before they enter the cell; `arrow` signs force
 *     crossing troops to march east or west.
 */

const RAW_CLASSIC_LEVELS = [
  {
    name: 'Classic 1/5: First Detour',
    description:
      'Single-plane 2D pathing! Place a Blocker or Arrow sign before the spike pit to turn the column back toward the safe staircase down to the golden vault.',
    size: [26, 12, 1],
    lethalFall: 4,
    timeLimit: 120,
    spawn: { pos: [3, 6, 0], dir: [1, 0], count: 14, rate: 1.4 },
    objective: { type: 'reach', from: [19, 2, 0], to: [22, 2, 0], required: 8 },
    budget: {
      crates: {},
      signs: { blocker: 2, arrow: 2 },
      roles: {},
    },
    guards: [],
    enemySpawners: [],
    signs: [],
    crates: [],
    fills: [
      // Base floor (y=0 bedrock, y=1 dirt)
      { type: 'bedrock', from: [0, 0, 0], to: [25, 0, 0] },
      { type: 'dirt', from: [0, 1, 0], to: [25, 1, 0] },
      // Upper walkway (y=5 solid -> troops walk at y=6)
      { type: 'stone', from: [0, 5, 0], to: [20, 5, 0] },
      // Spike hazard on the east end of the upper walkway
      { type: 'spikes', from: [15, 5, 0], to: [19, 5, 0] },
      // Wall on the far left of upper walkway? Leave a safe drop staircase on the west!
      { type: 'air', from: [0, 5, 0], to: [1, 5, 0] },
      // Safe stepping shelf at y=3 (2-voxel drop from y=6 -> y=4, then 2-voxel drop to y=2)
      { type: 'dirt', from: [0, 3, 0], to: [4, 3, 0] },
      // Retaining wall at x=0 so troops bounce east along the lower floor
      { type: 'stone', from: [0, 4, 0], to: [0, 9, 0] },
      // Step-up stones on lower floor leading to objective
      { type: 'dirt', from: [10, 2, 0], to: [12, 2, 0] },
      // Golden vault floor
      { type: 'objective', from: [19, 1, 0], to: [22, 1, 0] },
      // Far right boundary wall
      { type: 'stone', from: [25, 2, 0], to: [25, 10, 0] },
    ],
  },
  {
    name: 'Classic 2/5: Switchback Shaft',
    description:
      'Guide the column down three tiers without falling into the deep chasm or spikes. Use Blocker and Arrow signs to steer each switchback.',
    size: [28, 16, 1],
    lethalFall: 4,
    timeLimit: 150,
    spawn: { pos: [3, 12, 0], dir: [1, 0], count: 16, rate: 1.4 },
    objective: { type: 'reach', from: [21, 2, 0], to: [24, 2, 0], required: 10 },
    budget: {
      crates: {},
      signs: { blocker: 3, arrow: 3 },
      roles: {},
    },
    guards: [],
    enemySpawners: [],
    signs: [],
    crates: [],
    fills: [
      { type: 'bedrock', from: [0, 0, 0], to: [27, 0, 0] },
      { type: 'dirt', from: [0, 1, 0], to: [27, 1, 0] },
      // Top tier (y=11 solid, troops walk at y=12)
      { type: 'stone', from: [1, 11, 0], to: [18, 11, 0] },
      // Dangerous spike trap at east end of top tier
      { type: 'spikes', from: [15, 11, 0], to: [17, 11, 0] },
      // Safe drop on east side at x=19 onto mid-upper shelf y=9 (drop of 2)
      { type: 'stone', from: [18, 9, 0], to: [25, 9, 0] },
      // Wait: to reach x=19 safely, troops would hit spikes at 15..17!
      // Instead, let them bounce west off a sign before x=15, drop at x=0? No, let's give a safe west drop at x=1!
      { type: 'air', from: [1, 11, 0], to: [2, 11, 0] },
      // Mid-upper tier (y=8 solid, troops walk at y=9, drop from y=12 to y=9 is 3 = safe!)
      { type: 'stone', from: [1, 8, 0], to: [22, 8, 0] },
      // Spikes on the far east of mid-upper tier (x=19..21) — bounce off or drop at x=23
      { type: 'spikes', from: [18, 8, 0], to: [20, 8, 0] },
      // Safe bridge gap at x=12..13 on mid-upper tier? Better: open chute at x=11..12 dropping 3 to y=5!
      { type: 'air', from: [11, 8, 0], to: [12, 8, 0] },
      // Mid-lower tier (y=5 solid, troops walk at y=6, drop from y=9 to y=6 is 3 = safe!)
      { type: 'dirt', from: [6, 5, 0], to: [25, 5, 0] },
      // Spikes on the west end of mid-lower tier (x=6..8) — keep troops marching east!
      { type: 'spikes', from: [6, 5, 0], to: [8, 5, 0] },
      // Safe step-down terrace on east end: y=3 at x=24..26 (drop from y=6 to y=4 is 2, then to y=2 is 2)
      { type: 'dirt', from: [24, 3, 0], to: [26, 3, 0] },
      // Bottom floor spikes at west side so stray troops must stay east
      { type: 'spikes', from: [2, 1, 0], to: [6, 1, 0] },
      // Golden vault on bottom floor
      { type: 'objective', from: [21, 1, 0], to: [24, 1, 0] },
      // Outer walls
      { type: 'stone', from: [0, 2, 0], to: [0, 14, 0] },
      { type: 'stone', from: [27, 2, 0], to: [27, 14, 0] },
    ],
  },
  {
    name: 'Classic 3/5: Twin Ladders',
    description:
      'Climb the citadel shafts! Use Arrow and Blocker signs to divert troops onto the right ladder and away from the spiked battlements.',
    size: [30, 16, 1],
    lethalFall: 4,
    timeLimit: 150,
    spawn: { pos: [2, 2, 0], dir: [1, 0], count: 16, rate: 1.4 },
    objective: { type: 'reach', from: [23, 11, 0], to: [26, 11, 0], required: 10 },
    budget: {
      crates: {},
      signs: { blocker: 3, arrow: 3 },
      roles: {},
    },
    guards: [],
    enemySpawners: [],
    signs: [],
    crates: [],
    fills: [
      { type: 'bedrock', from: [0, 0, 0], to: [29, 0, 0] },
      { type: 'dirt', from: [0, 1, 0], to: [29, 1, 0] },
      // Ground floor spike pit at east end if troops miss the first ladder
      { type: 'spikes', from: [20, 1, 0], to: [27, 1, 0] },
      // First tower pillar at x=12, y=2..5 (ladder on west face x=11, y=2..6)
      { type: 'stone', from: [12, 2, 0], to: [12, 5, 0] },
      { type: 'ladder', from: [11, 2, 0], to: [11, 6, 0] },
      // Mid-level deck at y=5 (troops walk at y=6)
      { type: 'stone', from: [4, 5, 0], to: [24, 5, 0] },
      // Spikes on east end of mid-level deck (x=19..23)
      { type: 'spikes', from: [19, 5, 0], to: [23, 5, 0] },
      // Second tower pillar at x=6, y=6..10 (ladder on east face x=7, y=6..11)
      { type: 'stone', from: [6, 6, 0], to: [6, 10, 0] },
      { type: 'ladder', from: [7, 6, 0], to: [7, 11, 0] },
      // Upper battlement at y=10 (troops walk at y=11)
      { type: 'stone', from: [6, 10, 0], to: [27, 10, 0] },
      // Spikes on west overhang of upper battlement
      { type: 'stone', from: [2, 10, 0], to: [5, 10, 0] },
      { type: 'spikes', from: [2, 10, 0], to: [4, 10, 0] },
      // Golden vault on upper east battlement
      { type: 'objective', from: [23, 10, 0], to: [26, 10, 0] },
      // Outer walls
      { type: 'stone', from: [0, 2, 0], to: [0, 14, 0] },
      { type: 'stone', from: [29, 2, 0], to: [29, 14, 0] },
    ],
  },
  {
    name: 'Classic 4/5: Muddy Crossing',
    description:
      'Mud flats slow your column while spike pits guard the shortcuts. Route your troops through the underpass and back up to the central vault.',
    size: [32, 15, 1],
    lethalFall: 4,
    timeLimit: 160,
    spawn: { pos: [3, 9, 0], dir: [1, 0], count: 18, rate: 1.3 },
    objective: { type: 'reach', from: [13, 6, 0], to: [16, 6, 0], required: 10 },
    budget: {
      crates: {},
      signs: { blocker: 4, arrow: 3 },
      roles: {},
    },
    guards: [],
    enemySpawners: [],
    signs: [],
    crates: [],
    fills: [
      { type: 'bedrock', from: [0, 0, 0], to: [31, 0, 0] },
      { type: 'dirt', from: [0, 1, 0], to: [31, 1, 0] },
      // Muddy floor along the underpass
      { type: 'mud', from: [8, 1, 0], to: [22, 1, 0] },
      // Upper spawn bridge (y=8 solid, walk at y=9)
      { type: 'stone', from: [1, 8, 0], to: [11, 8, 0] },
      // Spikes at east tip of upper bridge (x=9..11) — lethal drop if they jump east!
      { type: 'spikes', from: [9, 8, 0], to: [11, 8, 0] },
      // Safe west descent from upper bridge: x=1 open, drops to y=6 shelf (drop of 3)
      { type: 'air', from: [1, 8, 0], to: [2, 8, 0] },
      { type: 'dirt', from: [1, 5, 0], to: [6, 5, 0] },
      // Mid-west drop to y=3 shelf (drop of 3), then to y=2 ground floor (drop of 2)
      { type: 'dirt', from: [5, 3, 0], to: [8, 3, 0] },
      // Central vaulted island (y=5 solid, walk at y=6), walled on west so troops must approach from east ladder!
      { type: 'stone', from: [12, 5, 0], to: [19, 5, 0] },
      { type: 'stone', from: [12, 6, 0], to: [12, 8, 0] },
      { type: 'objective', from: [13, 5, 0], to: [16, 5, 0] },
      // East ladder climbing from ground (y=2) up to y=6 deck at x=25
      { type: 'stone', from: [26, 2, 0], to: [26, 5, 0] },
      { type: 'ladder', from: [25, 2, 0], to: [25, 6, 0] },
      // East approach bridge connecting ladder top (x=25) west to the vault island (x=19)
      { type: 'stone', from: [19, 5, 0], to: [28, 5, 0] },
      // Spikes on far east of ground floor (x=27..30) and far east of upper deck (x=27..28)
      { type: 'spikes', from: [27, 1, 0], to: [30, 1, 0] },
      { type: 'spikes', from: [27, 5, 0], to: [28, 5, 0] },
      // Outer walls
      { type: 'stone', from: [0, 2, 0], to: [0, 13, 0] },
      { type: 'stone', from: [31, 2, 0], to: [31, 13, 0] },
    ],
  },
  {
    name: 'Classic 5/5: Citadel Ascent',
    description:
      'Final Classic 2D challenge: weave your column up three vertical ladder shafts while avoiding spiked overhangs and dead-end ledges.',
    size: [34, 18, 1],
    lethalFall: 4,
    timeLimit: 180,
    spawn: { pos: [3, 2, 0], dir: [1, 0], count: 20, rate: 1.3 },
    objective: { type: 'reach', from: [26, 14, 0], to: [30, 14, 0], required: 12 },
    budget: {
      crates: {},
      signs: { blocker: 4, arrow: 4 },
      roles: {},
    },
    guards: [],
    enemySpawners: [],
    signs: [],
    crates: [],
    fills: [
      { type: 'bedrock', from: [0, 0, 0], to: [33, 0, 0] },
      { type: 'dirt', from: [0, 1, 0], to: [33, 1, 0] },
      { type: 'mud', from: [10, 1, 0], to: [16, 1, 0] },
      { type: 'spikes', from: [27, 1, 0], to: [32, 1, 0] },

      // Shaft 1: climbs east at x=22 from y=2 to y=6
      { type: 'stone', from: [23, 2, 0], to: [23, 5, 0] },
      { type: 'ladder', from: [22, 2, 0], to: [22, 6, 0] },

      // Tier 2 floor (y=5 solid, walk at y=6)
      { type: 'stone', from: [4, 5, 0], to: [28, 5, 0] },
      { type: 'spikes', from: [25, 5, 0], to: [28, 5, 0] },
      { type: 'spikes', from: [4, 5, 0], to: [6, 5, 0] },

      // Shaft 2: climbs west at x=10 from y=6 to y=10
      { type: 'stone', from: [9, 6, 0], to: [9, 9, 0] },
      { type: 'ladder', from: [10, 6, 0], to: [10, 10, 0] },

      // Tier 3 floor (y=9 solid, walk at y=10)
      { type: 'stone', from: [3, 9, 0], to: [26, 9, 0] },
      { type: 'spikes', from: [3, 9, 0], to: [5, 9, 0] },
      { type: 'mud', from: [14, 9, 0], to: [18, 9, 0] },

      // Shaft 3: climbs east at x=21 from y=10 to y=14
      { type: 'stone', from: [22, 10, 0], to: [22, 13, 0] },
      { type: 'ladder', from: [21, 10, 0], to: [21, 14, 0] },

      // Tier 4 summit (y=13 solid, walk at y=14)
      { type: 'stone', from: [15, 13, 0], to: [31, 13, 0] },
      { type: 'spikes', from: [15, 13, 0], to: [17, 13, 0] },
      { type: 'objective', from: [26, 13, 0], to: [30, 13, 0] },

      // Outer walls
      { type: 'stone', from: [0, 2, 0], to: [0, 16, 0] },
      { type: 'stone', from: [33, 2, 0], to: [33, 16, 0] },
    ],
  },
];

export const CLASSIC_LEVEL_COUNT = RAW_CLASSIC_LEVELS.length;

/** Build and normalize a Classic 2D Pathing level (0-based index). */
export function buildClassicLevel(index = 0) {
  const i = Math.max(0, Math.min(CLASSIC_LEVEL_COUNT - 1, Math.floor(Number(index) || 0)));
  const level = normalizeLevel(RAW_CLASSIC_LEVELS[i]);
  level.classic = { index: i, length: CLASSIC_LEVEL_COUNT };
  return level;
}
