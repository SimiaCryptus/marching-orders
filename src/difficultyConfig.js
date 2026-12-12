import {
  DEFAULT_DIFFICULTY,
  describeDifficulty,
  interpolateDifficulty,
  pickDifficultyTier,
} from './difficultySync.js';
import { DEFAULT_RULES, normalizeRules } from './rules.js';

/**
 * Marching Orders 11-level difficulty calibration (`grade-3`..`grade-10` [Normal], `hard`, `very-hard`, `insane`).
 *
 * `grade-10` (Normal) is an exact 1.0× identity anchor matching every level's authored defaults.
 * Lower grades (Grades 3–9) slow column pacing, widen spawn spacing, boost reinforcements and
 * durability, soften enemy guards, and grant bonus steering signs while keeping every puzzle authentic.
 * Challenge tiers (`hard`, `very-hard`, `insane`) tighten pacing, reinforcements, required-to-save
 * thresholds, and enemy strength while always clamping requirements so every level remains solvable.
 */

const EXTRA_SIGNS_TIERS = Object.freeze({
  'grade-3': 2,
  'grade-4': 2,
  'grade-5': 1,
  'grade-6': 1,
  'grade-7': 1,
  'grade-8': 0,
  'grade-10': 0,
  insane: 0,
});

const LETHAL_FALL_BONUS_TIERS = Object.freeze({
  'grade-3': 1,
  'grade-4': 1,
  'grade-5': 1,
  'grade-6': 0,
  'grade-10': 0,
  insane: 0,
});

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Compute the calibrated gameplay multipliers and aids for any canonical difficulty ID or alias.
 */
export function getDifficultyConfig(levelOrId = DEFAULT_DIFFICULTY) {
  const info = describeDifficulty(levelOrId);
  const id = info.id;

  return Object.freeze({
    id,
    label: info.label,
    shortLabel: info.shortLabel,
    rank: info.rank,
    tier: info.tier,
    // Pacing & reaction window
    troopSpeedScale: round2(interpolateDifficulty(0.68, 1.0, 1.32, id)),
    spawnRateScale: round2(interpolateDifficulty(1.5, 1.0, 0.72, id)),
    timeLimitScale: round2(interpolateDifficulty(1.6, 1.0, 0.72, id)),
    // Reinforcements & objective margin
    reinforcementScale: round2(interpolateDifficulty(1.45, 1.0, 0.82, id)),
    requiredScale: round2(interpolateDifficulty(0.65, 1.0, 1.15, id)),
    // Combat & kit durability (Signature 3D)
    playerHpScale: round2(interpolateDifficulty(1.5, 1.0, 0.8, id)),
    enemyHpScale: round2(interpolateDifficulty(0.55, 1.0, 1.45, id)),
    enemyDamageScale: round2(interpolateDifficulty(0.5, 1.0, 1.45, id)),
    guardRangeScale: round2(interpolateDifficulty(0.75, 1.0, 1.2, id)),
    enemySpeedScale: round2(interpolateDifficulty(0.7, 1.0, 1.25, id)),
    crateCapacityScale: round2(interpolateDifficulty(1.4, 1.0, 0.8, id)),
    // Tactical aids & forgiveness
    extraSigns: pickDifficultyTier(EXTRA_SIGNS_TIERS, id) ?? 0,
    lethalFallBonus: pickDifficultyTier(LETHAL_FALL_BONUS_TIERS, id) ?? 0,
  });
}

/**
 * Return a non-mutated copy of `level` with difficulty calibration applied.
 * At `grade-10` (Normal), every numeric parameter matches the authored level identically.
 */
export function applyDifficultyToLevel(level, levelOrId = DEFAULT_DIFFICULTY) {
  if (!level || typeof level !== 'object') return level;
  const cfg =
    levelOrId && typeof levelOrId === 'object' && 'troopSpeedScale' in levelOrId
      ? levelOrId
      : getDifficultyConfig(levelOrId);

  if (cfg.id === DEFAULT_DIFFICULTY) {
    return level;
  }

  const baseRules = normalizeRules(level.rules || DEFAULT_RULES);
  const calibratedRules = normalizeRules({
    ...baseRules,
    troopHp: Math.max(1, Math.round(baseRules.troopHp * cfg.playerHpScale)),
    enemyTroopHp: Math.max(1, Math.round(baseRules.enemyTroopHp * cfg.enemyHpScale)),
    troopSpeed: round2(baseRules.troopSpeed * cfg.troopSpeedScale),
    enemyTroopSpeed: round2(baseRules.enemyTroopSpeed * cfg.enemySpeedScale),
    crateCapacity: Math.max(1, Math.round(baseRules.crateCapacity * cfg.crateCapacityScale)),
    guardHpScale: round2(baseRules.guardHpScale * cfg.enemyHpScale),
    guardDamageScale: round2(baseRules.guardDamageScale * cfg.enemyDamageScale),
    guardRangeScale: round2(baseRules.guardRangeScale * cfg.guardRangeScale),
  });

  const baseCount = Math.max(1, level.spawn?.count ?? 1);
  const baseRequired = Math.max(1, level.objective?.required ?? 1);
  const scaledCount = Math.max(1, Math.round(baseCount * cfg.reinforcementScale));
  // Ensure every level remains mathematically solvable (1 <= required <= spawn.count).
  const scaledRequired = Math.min(
    scaledCount,
    Math.max(1, Math.round(baseRequired * cfg.requiredScale))
  );

  const baseRate = level.spawn?.rate ?? 1.5;
  const scaledRate = Math.max(0.35, round2(baseRate * cfg.spawnRateScale));

  const baseTimeLimit = level.timeLimit ?? 0;
  const scaledTimeLimit =
    baseTimeLimit > 0 ? Math.max(20, Math.round(baseTimeLimit * cfg.timeLimitScale)) : 0;

  const baseLethalFall = level.lethalFall ?? 4;
  const scaledLethalFall = Math.max(2, baseLethalFall + cfg.lethalFallBonus);

  const signs = { ...(level.budget?.signs || {}) };
  if (cfg.extraSigns > 0) {
    for (const signKey of ['blocker', 'arrow']) {
      if ((signs[signKey] ?? 0) > 0) {
        signs[signKey] += cfg.extraSigns;
      }
    }
  }

  return {
    ...level,
    lethalFall: scaledLethalFall,
    timeLimit: scaledTimeLimit,
    spawn: {
      ...level.spawn,
      count: scaledCount,
      rate: scaledRate,
    },
    objective: {
      ...level.objective,
      required: scaledRequired,
    },
    budget: {
      crates: { ...(level.budget?.crates || {}) },
      signs,
      roles: { ...(level.budget?.roles || {}) },
    },
    rules: calibratedRules,
  };
}
