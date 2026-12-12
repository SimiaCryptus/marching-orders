import test from 'node:test';
import assert from 'node:assert/strict';

import { DIFFICULTY_LEVELS, DEFAULT_DIFFICULTY } from '../src/difficultySync.js';
import { getDifficultyConfig, applyDifficultyToLevel } from '../src/difficultyConfig.js';
import { buildClassicLevel, CLASSIC_LEVEL_COUNT } from '../src/world/classic-levels.js';
import { buildCampaignLevel } from '../src/world/level-builder.js';
import { buildWorld } from '../src/world/level-loader.js';
import { Simulation } from '../src/simulation.js';

test('getDifficultyConfig covers all 11 levels with valid, monotonic parameters', () => {
  assert.equal(DIFFICULTY_LEVELS.length, 11);
  const configs = DIFFICULTY_LEVELS.map((lvl) => getDifficultyConfig(lvl.id));

  for (const cfg of configs) {
    for (const [k, v] of Object.entries(cfg)) {
      if (typeof v === 'number') {
        assert.ok(Number.isFinite(v), `${cfg.id}.${k} must be finite, got ${v}`);
      } else {
        assert.notEqual(v, undefined, `${cfg.id}.${k} must not be undefined`);
      }
    }
  }

  // Grade 10 (Normal) must be an exact identity anchor
  const normal = getDifficultyConfig(DEFAULT_DIFFICULTY);
  assert.equal(normal.id, 'grade-10');
  assert.equal(normal.troopSpeedScale, 1);
  assert.equal(normal.spawnRateScale, 1);
  assert.equal(normal.timeLimitScale, 1);
  assert.equal(normal.reinforcementScale, 1);
  assert.equal(normal.requiredScale, 1);
  assert.equal(normal.playerHpScale, 1);
  assert.equal(normal.enemyHpScale, 1);
  assert.equal(normal.enemyDamageScale, 1);
  assert.equal(normal.guardRangeScale, 1);
  assert.equal(normal.enemySpeedScale, 1);
  assert.equal(normal.crateCapacityScale, 1);
  assert.equal(normal.extraSigns, 0);
  assert.equal(normal.lethalFallBonus, 0);

  // Monotonic checks from rank 3 -> 13
  const increasingKeys = [
    'troopSpeedScale',
    'requiredScale',
    'enemyHpScale',
    'enemyDamageScale',
    'guardRangeScale',
    'enemySpeedScale',
  ];
  const decreasingKeys = [
    'spawnRateScale',
    'timeLimitScale',
    'reinforcementScale',
    'playerHpScale',
    'crateCapacityScale',
    'extraSigns',
    'lethalFallBonus',
  ];

  for (let i = 1; i < configs.length; i++) {
    const prev = configs[i - 1];
    const curr = configs[i];
    for (const k of increasingKeys) {
      assert.ok(
        curr[k] >= prev[k],
        `${k} must be non-decreasing: ${prev.id}=${prev[k]} -> ${curr.id}=${curr[k]}`
      );
    }
    for (const k of decreasingKeys) {
      assert.ok(
        curr[k] <= prev[k],
        `${k} must be non-increasing: ${prev.id}=${prev[k]} -> ${curr.id}=${curr[k]}`
      );
    }
  }
});

test('applyDifficultyToLevel preserves solvability across all 11 levels on Classic and Campaign maps', () => {
  const sampleLevels = [
    ...Array.from({ length: CLASSIC_LEVEL_COUNT }, (_, i) => buildClassicLevel(i)),
    buildCampaignLevel(0),
    buildCampaignLevel(5),
    buildCampaignLevel(11),
  ];

  for (const base of sampleLevels) {
    assert.strictEqual(applyDifficultyToLevel(base, 'grade-10'), base);

    for (const lvl of DIFFICULTY_LEVELS) {
      const calibrated = applyDifficultyToLevel(base, lvl.id);
      assert.ok(calibrated.spawn.count >= 1, `${base.name} @ ${lvl.id} spawn.count >= 1`);
      assert.ok(calibrated.objective.required >= 1, `${base.name} @ ${lvl.id} required >= 1`);
      assert.ok(
        calibrated.objective.required <= calibrated.spawn.count,
        `${base.name} @ ${lvl.id} must be solvable (required ${calibrated.objective.required} <= count ${calibrated.spawn.count})`
      );
      assert.ok(calibrated.spawn.rate >= 0.35, `${base.name} @ ${lvl.id} spawn.rate >= 0.35`);
      assert.ok(calibrated.rules.troopHp >= 1);
      assert.ok(calibrated.rules.enemyTroopHp >= 1);

      const world = buildWorld(calibrated);
      const sim = new Simulation(world, calibrated);
      sim.step(1 / 60);
      assert.equal(sim.status, 'playing');
    }
  }
});
