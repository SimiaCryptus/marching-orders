import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld, normalizeLevel, parseLevel } from '../src/world/level-loader.js';
import { CLASSIC_LEVEL_COUNT, buildClassicLevel } from '../src/world/classic-levels.js';
import { GAME_STATUS, Simulation } from '../src/simulation.js';

test('normalizeLevel validates inputs and parses JSON levels', () => {
  assert.throws(() => normalizeLevel(null), /JSON object/);
  assert.throws(() => parseLevel('{bad json'), /not valid JSON/);

  const minimal = normalizeLevel({
    name: 'Test Outpost',
    size: [12, 6, 1],
    spawn: { pos: [1, 2, 0], dir: [1, 0], count: 4, rate: 0.5 },
    objective: { from: [9, 2, 0], to: [10, 2, 0], required: 2 },
    budget: { signs: { turnLeft: 1, blocker: 2 }, roles: { builder: 1 } },
    fills: [
      { type: 'bedrock', from: [0, 0, 0], to: [11, 0, 0] },
      { type: 'dirt', from: [0, 1, 0], to: [11, 1, 0] },
    ],
  });

  assert.equal(minimal.name, 'Test Outpost');
  assert.equal(minimal.budget.signs.arrow, 1);
  assert.equal(minimal.budget.signs.blocker, 2);
  assert.equal(minimal.budget.crates.builder, 2);
});

test('all Classic 2D levels build cleanly into valid worlds', () => {
  assert.ok(CLASSIC_LEVEL_COUNT >= 5);
  for (let i = 0; i < CLASSIC_LEVEL_COUNT; i++) {
    const level = buildClassicLevel(i);
    assert.equal(level.size[2], 1, `classic level ${i} must be single-plane`);
    const world = buildWorld(level);
    assert.equal(world.w, level.size[0]);
    assert.equal(world.h, level.size[1]);
    assert.equal(world.d, 1);
  }
});

test('Simulation spawns troops and reaches victory on an open corridor', () => {
  const level = normalizeLevel({
    name: 'Corridor',
    size: [12, 6, 1],
    spawn: { pos: [1, 2, 0], dir: [1, 0], count: 3, rate: 0.5 },
    objective: { from: [8, 2, 0], to: [10, 2, 0], required: 2 },
    fills: [
      { type: 'bedrock', from: [0, 0, 0], to: [11, 0, 0] },
      { type: 'dirt', from: [0, 1, 0], to: [11, 1, 0] },
    ],
  });
  const world = buildWorld(level);
  const sim = new Simulation(world, level);

  for (let i = 0; i < 200 && sim.status === GAME_STATUS.PLAYING; i++) {
    sim.step(0.1);
  }

  assert.equal(sim.status, GAME_STATUS.WON);
  assert.ok(sim.saved >= 2);
});
