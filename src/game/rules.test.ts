import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateComboMultiplier,
  calculateShiftScore,
  checkShiftOutcome,
  createInitialUpgrades,
  createSnowGrid,
  deriveTruckStats,
  getClearedPercent,
  purchaseUpgrade,
  resetSnowGrid,
  stampSnowClear,
} from './rules';
import { SPAWN_POSE } from './townLayout';
import { SHIFT_CONFIGS } from './types';

test('snow grid creates valid road cells and starts at 0% cleared', () => {
  const grid = createSnowGrid(1.0);
  assert.ok(grid.roadCellCount > 1000, 'Expected substantial road cells in town');
  assert.equal(getClearedPercent(grid), 0);
});

test('stamping snow at spawn clears road cells and increases cleared percent', () => {
  const grid = createSnowGrid(1.0);
  const res = stampSnowClear(grid, SPAWN_POSE.x, SPAWN_POSE.z, 2.5, 1.5);
  assert.ok(res.snowRemoved > 0);
  assert.ok(res.newlyClearedCells > 0);
  assert.ok(getClearedPercent(grid) > 0);

  resetSnowGrid(grid, 1.0);
  assert.equal(getClearedPercent(grid), 0);
});

test('combo multiplier scales monotonically across thresholds', () => {
  assert.equal(calculateComboMultiplier(0), 1);
  assert.equal(calculateComboMultiplier(12), 2);
  assert.equal(calculateComboMultiplier(30), 3);
  assert.equal(calculateComboMultiplier(70), 4);
  assert.equal(calculateComboMultiplier(120), 5);
  assert.equal(calculateComboMultiplier(200), 8);
});

test('garage upgrade purchase deducts coins and increases derived truck stats', () => {
  const initial = createInitialUpgrades();
  const baseStats = deriveTruckStats(initial);

  const fail = purchaseUpgrade('blade', initial, 10);
  assert.equal(fail.bought, false);
  assert.equal(fail.coins, 10);

  const bought = purchaseUpgrade('blade', initial, 100);
  assert.equal(bought.bought, true);
  assert.equal(bought.upgrades.blade, 1);
  assert.equal(bought.coins, 65);

  const upgradedStats = deriveTruckStats(bought.upgrades);
  assert.ok(upgradedStats.bladeWidth > baseStats.bladeWidth);
});

test('salt spreader upgrade activates rear trail width and lowers snow drag', () => {
  const base = createInitialUpgrades();
  const baseStats = deriveTruckStats(base);
  assert.equal(baseStats.saltWidth, 0);

  const res = purchaseUpgrade('salt', base, 200);
  assert.equal(res.bought, true);
  const saltStats = deriveTruckStats(res.upgrades);
  assert.ok(saltStats.saltWidth > 1.0);
  assert.ok(saltStats.snowDragFactor < baseStats.snowDragFactor);
});

test('shift outcome detects victory, timeout defeat, and ongoing state', () => {
  const shift = SHIFT_CONFIGS[0];
  assert.equal(checkShiftOutcome(50, 40, shift), 'ongoing');
  assert.equal(checkShiftOutcome(shift.targetPercent, 40, shift), 'victory');
  assert.equal(checkShiftOutcome(50, 0, shift), 'gameover');

  const score = calculateShiftScore(75, 120, 4, 30, shift.bonusReward);
  assert.ok(score > 3000);
});
