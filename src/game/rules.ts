import {
  CELL_SIZE,
  GRID_SIZE,
  gridToWorld,
  pointInRoad,
  WORLD_HALF_SIZE,
  worldToGrid,
} from './townLayout';
import {
  DistrictId,
  DISTRICTS,
  ShiftConfig,
  TruckStats,
  UPGRADE_DEFS,
  UpgradeId,
  UpgradeLevels,
} from './types';

export interface SnowGrid {
  size: number;
  // 1 = road cell eligible for clearing, 0 = off-road
  mask: Uint8Array;
  // district index 0..5 matching DISTRICTS, 255 = none
  districtMap: Uint8Array;
  // 0.0 = clean wet-slate road, 1.0 = thick fresh snow, >1.0 = piled snowbank/drift
  depth: Float32Array;
  // Tracks which cells were cleared at least once for clean banking
  roadCellCount: number;
  clearedCellCount: number;
  districtTotals: Uint32Array;
  districtCleared: Uint32Array;
  districtsAwarded: Uint8Array;
  dirtyMinX: number;
  dirtyMaxX: number;
  dirtyMinZ: number;
  dirtyMaxZ: number;
  isDirty: boolean;
}

export const CLEARED_THRESHOLD = 0.36;

const DISTRICT_INDEX: Record<DistrictId, number> = {
  square: 0,
  main: 1,
  north: 2,
  south: 3,
  west: 4,
  east: 5,
};

export function createInitialUpgrades(): UpgradeLevels {
  return {
    blade: 0,
    engine: 0,
    chains: 0,
    salt: 0,
    beacon: 0,
  };
}

export function deriveTruckStats(upgrades: UpgradeLevels): TruckStats {
  return {
    bladeWidth: 3.0 + upgrades.blade * 0.85,
    maxSpeed: 13.5 + upgrades.engine * 2.1,
    accel: 19.5 + upgrades.engine * 3.8,
    turnRate: 2.9 + upgrades.chains * 0.16,
    driftGrip: Math.max(1.25, 2.15 - upgrades.chains * 0.18),
    driftComboRate: 1 + upgrades.chains * 0.3,
    boostPower: 6.2 + upgrades.chains * 1.35,
    boostDuration: 0.72 + upgrades.chains * 0.14,
    saltWidth: upgrades.salt === 0 ? 0 : 1.1 + upgrades.salt * 0.65,
    magnetRadius: 2.6 + upgrades.beacon * 1.4,
    bonusMultiplier: 1 + upgrades.beacon * 0.28,
    snowDragFactor: Math.max(0.08, 0.24 - upgrades.salt * 0.04),
  };
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number | null {
  const def = UPGRADE_DEFS.find((d) => d.id === id);
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.costs[currentLevel] ?? null;
}

export function canBuyUpgrade(id: UpgradeId, upgrades: UpgradeLevels, coins: number): boolean {
  const cost = getUpgradeCost(id, upgrades[id]);
  return cost !== null && coins >= cost;
}

export function purchaseUpgrade(
  id: UpgradeId,
  upgrades: UpgradeLevels,
  coins: number
): { upgrades: UpgradeLevels; coins: number; bought: boolean; cost: number } {
  const cost = getUpgradeCost(id, upgrades[id]);
  if (cost === null || coins < cost) {
    return { upgrades, coins, bought: false, cost: 0 };
  }
  return {
    upgrades: {
      ...upgrades,
      [id]: upgrades[id] + 1,
    },
    coins: coins - cost,
    bought: true,
    cost,
  };
}

export function createSnowGrid(snowMultiplier = 1.0): SnowGrid {
  const total = GRID_SIZE * GRID_SIZE;
  const mask = new Uint8Array(total);
  const districtMap = new Uint8Array(total);
  districtMap.fill(255);
  const depth = new Float32Array(total);
  const districtTotals = new Uint32Array(DISTRICTS.length);
  const districtCleared = new Uint32Array(DISTRICTS.length);
  const districtsAwarded = new Uint8Array(DISTRICTS.length);

  let roadCellCount = 0;

  for (let gz = 0; gz < GRID_SIZE; gz++) {
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      const idx = gz * GRID_SIZE + gx;
      const { x, z } = gridToWorld(gx, gz);
      const district = pointInRoad(x, z);
      if (district) {
        mask[idx] = 1;
        const dIdx = DISTRICT_INDEX[district];
        districtMap[idx] = dIdx;
        districtTotals[dIdx]++;
        roadCellCount++;

        // Gentle deterministic variation so the snow blanket looks naturally sculpted
        const wave =
          0.9 +
          0.16 * Math.sin(x * 0.37 + z * 0.21) +
          0.1 * Math.cos(x * 0.19 - z * 0.43);
        depth[idx] = Math.min(1.5, Math.max(0.7, wave * snowMultiplier));
      } else {
        mask[idx] = 0;
        depth[idx] = 1.1;
      }
    }
  }

  return {
    size: GRID_SIZE,
    mask,
    districtMap,
    depth,
    roadCellCount,
    clearedCellCount: 0,
    districtTotals,
    districtCleared,
    districtsAwarded,
    dirtyMinX: 0,
    dirtyMaxX: GRID_SIZE - 1,
    dirtyMinZ: 0,
    dirtyMaxZ: GRID_SIZE - 1,
    isDirty: true,
  };
}

export function resetSnowGrid(grid: SnowGrid, snowMultiplier = 1.0): void {
  grid.clearedCellCount = 0;
  grid.districtCleared.fill(0);
  grid.districtsAwarded.fill(0);

  for (let gz = 0; gz < grid.size; gz++) {
    for (let gx = 0; gx < grid.size; gx++) {
      const idx = gz * grid.size + gx;
      if (grid.mask[idx] === 1) {
        const { x, z } = gridToWorld(gx, gz);
        const wave =
          0.9 +
          0.16 * Math.sin(x * 0.37 + z * 0.21) +
          0.1 * Math.cos(x * 0.19 - z * 0.43);
        grid.depth[idx] = Math.min(1.5, Math.max(0.7, wave * snowMultiplier));
      } else {
        grid.depth[idx] = 1.1;
      }
    }
  }

  grid.dirtyMinX = 0;
  grid.dirtyMaxX = grid.size - 1;
  grid.dirtyMinZ = 0;
  grid.dirtyMaxZ = grid.size - 1;
  grid.isDirty = true;
}

export function markDirty(grid: SnowGrid, gx: number, gz: number): void {
  if (!grid.isDirty) {
    grid.isDirty = true;
    grid.dirtyMinX = gx;
    grid.dirtyMaxX = gx;
    grid.dirtyMinZ = gz;
    grid.dirtyMaxZ = gz;
  } else {
    if (gx < grid.dirtyMinX) grid.dirtyMinX = gx;
    if (gx > grid.dirtyMaxX) grid.dirtyMaxX = gx;
    if (gz < grid.dirtyMinZ) grid.dirtyMinZ = gz;
    if (gz > grid.dirtyMaxZ) grid.dirtyMaxZ = gz;
  }
}

export interface PlowStampResult {
  snowRemoved: number;
  newlyClearedCells: number;
  newlyCompletedDistricts: DistrictId[];
  avgDepth: number;
}

/**
 * Clears snow in a circle centered at (cx, cz) with radius `radius`.
 * Tracks exact road-cell cleared percentage and triggers district completion rewards.
 */
export function stampSnowClear(
  grid: SnowGrid,
  cx: number,
  cz: number,
  radius: number,
  strength = 1.0,
  bankPushX = 0,
  bankPushZ = 0
): PlowStampResult {
  const { gx: cgx, gz: cgz } = worldToGrid(cx, cz);
  const cellRadius = Math.ceil(radius / CELL_SIZE) + 1;

  const minX = Math.max(0, cgx - cellRadius);
  const maxX = Math.min(grid.size - 1, cgx + cellRadius);
  const minZ = Math.max(0, cgz - cellRadius);
  const maxZ = Math.min(grid.size - 1, cgz + cellRadius);

  let snowRemoved = 0;
  let newlyClearedCells = 0;
  let depthSum = 0;
  let depthSamples = 0;
  const rSq = radius * radius;
  const newlyCompletedDistricts: DistrictId[] = [];

  for (let gz = minZ; gz <= maxZ; gz++) {
    for (let gx = minX; gx <= maxX; gx++) {
      const idx = gz * grid.size + gx;
      if (grid.mask[idx] === 0) continue;

      const worldPos = gridToWorld(gx, gz);
      const dx = worldPos.x - cx;
      const dz = worldPos.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq > rSq) continue;

      const prev = grid.depth[idx];
      depthSum += prev;
      depthSamples++;

      if (prev <= 0.02) continue;

      const falloff = 1 - Math.sqrt(distSq) / (radius * 1.15);
      const next = Math.max(0, prev - strength * Math.max(0.65, falloff));
      if (next < prev) {
        snowRemoved += prev - next;
        grid.depth[idx] = next;
        markDirty(grid, gx, gz);

        if (prev > CLEARED_THRESHOLD && next <= CLEARED_THRESHOLD) {
          grid.clearedCellCount++;
          newlyClearedCells++;
          const dIdx = grid.districtMap[idx];
          if (dIdx < DISTRICTS.length) {
            grid.districtCleared[dIdx]++;
            const ratio = grid.districtCleared[dIdx] / Math.max(1, grid.districtTotals[dIdx]);
            if (ratio >= 0.78 && grid.districtsAwarded[dIdx] === 0) {
              grid.districtsAwarded[dIdx] = 1;
              newlyCompletedDistricts.push(DISTRICTS[dIdx].id);
            }
          }
        }
      }
    }
  }

  // Subtle snowbank ridge pushed outward slightly off the blade's flank
  if (snowRemoved > 0.25 && (bankPushX !== 0 || bankPushZ !== 0)) {
    const bgx = Math.floor((cx + bankPushX + WORLD_HALF_SIZE) / CELL_SIZE);
    const bgz = Math.floor((cz + bankPushZ + WORLD_HALF_SIZE) / CELL_SIZE);
    if (bgx >= 0 && bgx < grid.size && bgz >= 0 && bgz < grid.size) {
      const bIdx = bgz * grid.size + bgx;
      if (grid.mask[bIdx] === 1 && grid.depth[bIdx] > CLEARED_THRESHOLD) {
        grid.depth[bIdx] = Math.min(1.65, grid.depth[bIdx] + snowRemoved * 0.015);
        markDirty(grid, bgx, bgz);
      }
    }
  }

  return {
    snowRemoved,
    newlyClearedCells,
    newlyCompletedDistricts,
    avgDepth: depthSamples > 0 ? depthSum / depthSamples : 0,
  };
}

export function sampleSnowDepth(grid: SnowGrid, x: number, z: number): number {
  const { gx, gz } = worldToGrid(x, z);
  if (gx < 0 || gx >= grid.size || gz < 0 || gz >= grid.size) return 1.0;
  return grid.depth[gz * grid.size + gx];
}

export function getClearedPercent(grid: SnowGrid): number {
  if (grid.roadCellCount === 0) return 0;
  return Math.min(100, (grid.clearedCellCount / grid.roadCellCount) * 100);
}

/**
 * Light ambient snowfall accumulation during higher shifts.
 * Never re-buries cleared cells instantly; only nudges lightly so tension feels cozy.
 */
export function applyAmbientSnowfall(grid: SnowGrid, amount: number, startIdx: number, count: number): void {
  if (amount <= 0) return;
  const total = grid.size * grid.size;
  for (let i = 0; i < count; i++) {
    const idx = (startIdx + i) % total;
    if (grid.mask[idx] === 0) continue;
    const prev = grid.depth[idx];
    if (prev >= 1.25) continue;
    const next = Math.min(1.25, prev + amount);
    if (prev <= CLEARED_THRESHOLD && next > CLEARED_THRESHOLD) {
      // Keep cleared count sticky once plowed to avoid frustrating progress regressions!
      grid.depth[idx] = CLEARED_THRESHOLD - 0.01;
    } else {
      grid.depth[idx] = next;
    }
    const gx = idx % grid.size;
    const gz = Math.floor(idx / grid.size);
    markDirty(grid, gx, gz);
  }
}

export function calculateComboMultiplier(comboPoints: number): number {
  if (comboPoints >= 180) return 8;
  if (comboPoints >= 110) return 5;
  if (comboPoints >= 60) return 4;
  if (comboPoints >= 28) return 3;
  if (comboPoints >= 10) return 2;
  return 1;
}

export function calculateShiftScore(
  clearedPercent: number,
  coinsEarned: number,
  maxCombo: number,
  timeRemaining: number,
  shiftBonus: number
): number {
  return Math.round(
    clearedPercent * 25 + coinsEarned * 10 + maxCombo * 120 + Math.max(0, timeRemaining) * 15 + shiftBonus
  );
}

export function checkShiftOutcome(
  clearedPercent: number,
  timeRemaining: number,
  shift: ShiftConfig
): 'ongoing' | 'victory' | 'gameover' {
  if (clearedPercent >= shift.targetPercent) return 'victory';
  if (timeRemaining <= 0) return 'gameover';
  return 'ongoing';
}
