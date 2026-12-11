import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_RULES, RULE_DEFS, normalizeRules } from '../src/rules.js';
import { EQUIPMENT, isExclusive } from '../src/items/equipment.js';
import { SIGNS, Sign, describeSign } from '../src/items/sign.js';

test('normalizeRules returns defaults for empty input and clamps numeric bounds', () => {
  const defaults = normalizeRules();
  assert.deepEqual(defaults, { ...DEFAULT_RULES });

  const clamped = normalizeRules({
    troopHp: -10,
    enemyTroopHp: 5000,
    troopSpeed: 99,
    mudSpeed: 0.01,
    rifleExclusive: false,
    armorExclusive: true,
  });
  assert.equal(clamped.troopHp, 1);
  assert.equal(clamped.enemyTroopHp, 999);
  assert.equal(clamped.troopSpeed, 10);
  assert.equal(clamped.mudSpeed, 0.1);
  assert.equal(clamped.rifleExclusive, false);
  assert.equal(clamped.armorExclusive, true);

  for (const def of RULE_DEFS) {
    assert.ok(def.key in defaults, `missing rule ${def.key}`);
  }
});

test('equipment kits apply stats and respect exclusivity rules', () => {
  const troop = {
    roles: [],
    grantRole(role, state) {
      this.roles.push({ role, state });
    },
  };

  EQUIPMENT.rifle.apply(troop, DEFAULT_RULES);
  assert.equal(troop.range, DEFAULT_RULES.rifleRange);
  assert.equal(troop.attack, DEFAULT_RULES.rifleAttack);

  EQUIPMENT.pickaxe.apply(troop, DEFAULT_RULES);
  assert.equal(troop.canDig, true);
  assert.equal(troop.digUses, DEFAULT_RULES.pickaxeCharges);

  EQUIPMENT.armor.apply(troop, DEFAULT_RULES);
  assert.equal(troop.armorPool, DEFAULT_RULES.armorPool);
  assert.equal(troop.armorMitigation, DEFAULT_RULES.armorMitigation);

  EQUIPMENT.builder.apply(troop, DEFAULT_RULES);
  assert.equal(troop.roles.length, 1);
  assert.equal(troop.roles[0].state.bricks, DEFAULT_RULES.builderBricks);

  assert.equal(isExclusive('rifle', DEFAULT_RULES), true);
  assert.equal(isExclusive('armor', DEFAULT_RULES), false);
  assert.equal(isExclusive('armor', DEFAULT_RULES, true), true);
});

test('signs rotate and describe directional effects', () => {
  const sign = new Sign(1, 'arrow', 4, 2, 0, 0);
  assert.equal(sign.def, SIGNS.arrow);
  assert.deepEqual(sign.cell, { x: 4, y: 2, z: 0 });
  sign.rotate(1);
  assert.equal(sign.dir, 1);
  sign.rotate(-1);
  assert.equal(sign.dir, 0);

  assert.match(describeSign('arrow', 0), /east/i);
  assert.match(describeSign('fan', 0), /fans troops/i);
  assert.match(describeSign('forward', 0), /turn to march/i);
  assert.equal(describeSign('blocker', 0), SIGNS.blocker.describe);
});
