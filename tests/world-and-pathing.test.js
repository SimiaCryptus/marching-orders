import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VOXEL,
  isClimbable,
  isDiggable,
  isLethal,
  isSlow,
  isSolid,
  voxelInfo,
} from '../src/world/voxel.js';
import { World, chunkKey, parseChunkKey } from '../src/world/world.js';
import {
  dirIndexFromVector,
  nextStep,
  supported,
  turnAround,
  turnLeft,
  turnRight,
} from '../src/units/pathing.js';

test('voxel predicates classify terrain materials accurately', () => {
  assert.equal(isSolid(VOXEL.AIR), false);
  assert.equal(isSolid(VOXEL.STONE), true);
  assert.equal(isDiggable(VOXEL.DIRT), true);
  assert.equal(isDiggable(VOXEL.STONE), false);
  assert.equal(isDiggable(VOXEL.BEDROCK), false);
  assert.equal(isLethal(VOXEL.SPIKES), true);
  assert.equal(isLethal(VOXEL.DIRT), false);
  assert.equal(isClimbable(VOXEL.LADDER), true);
  assert.equal(isSlow(VOXEL.MUD), true);
  assert.equal(voxelInfo(999).name, 'air');
});

test('World grid tracks bounds, fills, resizing, and dirty chunks', () => {
  const world = new World(20, 8, 4);
  assert.equal(world.inBounds(0, 0, 0), true);
  assert.equal(world.inBounds(20, 0, 0), false);
  assert.equal(world.get(0, 10, 0), VOXEL.AIR);
  assert.equal(world.get(-1, 2, 0), VOXEL.BEDROCK);

  const initialDirty = world.consumeDirty();
  assert.ok(initialDirty.length >= 2);
  assert.deepEqual(world.consumeDirty(), []);

  world.fill([0, 0, 0], [19, 0, 3], VOXEL.BEDROCK);
  world.set(16, 1, 0, VOXEL.DIRT);
  const dirty = world.consumeDirty();
  assert.ok(dirty.includes(chunkKey(0, 0, 0)));
  assert.ok(dirty.includes(chunkKey(1, 0, 0)));
  assert.deepEqual(parseChunkKey('1,0,0'), [1, 0, 0]);

  const resized = world.resized(24, 10, 4);
  assert.equal(resized.get(16, 1, 0), VOXEL.DIRT);
  assert.equal(resized.get(23, 1, 0), VOXEL.AIR);
});

test('pathing handles walk, stepUp, stepDown, fall, climb, ladder, bridge, dig, and turn', () => {
  assert.equal(dirIndexFromVector(1, 0), 0);
  assert.equal(dirIndexFromVector(0, 1), 1);
  assert.equal(dirIndexFromVector(-1, 0), 2);
  assert.equal(dirIndexFromVector(0, -1), 3);
  assert.equal(turnRight(0), 1);
  assert.equal(turnAround(0), 2);
  assert.equal(turnLeft(0), 3);

  const world = new World(10, 8, 1);
  world.fill([0, 0, 0], [9, 0, 0], VOXEL.BEDROCK);
  world.fill([0, 1, 0], [5, 1, 0], VOXEL.DIRT);

  // Walking on flat floor
  assert.equal(supported(world, 1, 2, 0), true);
  assert.equal(nextStep(world, 1, 2, 0, 0).action, 'walk');

  // 1-voxel step up
  world.set(3, 2, 0, VOXEL.DIRT);
  assert.equal(nextStep(world, 2, 2, 0, 0).action, 'stepUp');

  // 2-voxel wall -> turn without tools, dig dirt with pickaxe, ladder with kit
  world.set(3, 3, 0, VOXEL.DIRT);
  assert.equal(nextStep(world, 2, 2, 0, 0).action, 'turn');
  assert.equal(nextStep(world, 2, 2, 0, 0, { canDig: true }).action, 'dig');
  assert.equal(nextStep(world, 2, 2, 0, 0, { ladders: 1 }).action, 'ladder');

  // Existing ladder -> climb
  world.set(2, 3, 0, VOXEL.LADDER);
  assert.equal(nextStep(world, 2, 2, 0, 0).action, 'climb');

  // Step down 1 voxel (from y=2 on dirt at x=5 to y=1 on bedrock at x=6)
  assert.equal(nextStep(world, 5, 2, 0, 0).action, 'stepDown');

  // Falling when unsupported
  assert.equal(nextStep(world, 7, 4, 0, 0).action, 'fall');

  // Map boundary forces turn
  assert.equal(nextStep(world, 0, 2, 0, 2).action, 'turn');
});
