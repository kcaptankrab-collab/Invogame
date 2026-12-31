export type GamePhase = 'title' | 'playing' | 'paused' | 'shop' | 'victory' | 'gameover';

export type UpgradeId = 'blade' | 'engine' | 'chains' | 'salt' | 'beacon';

export type UpgradeLevels = Record<UpgradeId, number>;

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  shortEffect: string;
  maxLevel: number;
  costs: readonly number[];
  statLabel: (level: number) => string;
}

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  {
    id: 'blade',
    name: 'Wide Blade',
    shortEffect: 'Wider steel plow clears broader swaths',
    maxLevel: 4,
    costs: [35, 85, 160, 280],
    statLabel: (lvl) => `${(2.6 + lvl * 0.85).toFixed(1)}m`,
  },
  {
    id: 'engine',
    name: 'Turbo Engine',
    shortEffect: 'Higher top speed and punchy acceleration',
    maxLevel: 4,
    costs: [40, 90, 175, 300],
    statLabel: (lvl) => `${Math.round(13.5 + lvl * 2.1)} m/s`,
  },
  {
    id: 'chains',
    name: 'Drift Chains',
    shortEffect: 'Sharper drift combos and bigger boost pops',
    maxLevel: 4,
    costs: [30, 75, 145, 250],
    statLabel: (lvl) => `×${(1 + lvl * 0.3).toFixed(1)} drift`,
  },
  {
    id: 'salt',
    name: 'Salt Spreader',
    shortEffect: 'Rear hopper melts bonus snow behind you',
    maxLevel: 4,
    costs: [45, 100, 185, 320],
    statLabel: (lvl) => (lvl === 0 ? 'Off' : `${(1.1 + lvl * 0.65).toFixed(1)}m trail`),
  },
  {
    id: 'beacon',
    name: 'Golden Beacon',
    shortEffect: 'Attracts coins from afar and boosts bonuses',
    maxLevel: 3,
    costs: [50, 115, 210],
    statLabel: (lvl) => `${(2.6 + lvl * 1.4).toFixed(1)}m pull`,
  },
] as const;

export interface TruckStats {
  bladeWidth: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  driftGrip: number;
  driftComboRate: number;
  boostPower: number;
  boostDuration: number;
  saltWidth: number;
  magnetRadius: number;
  bonusMultiplier: number;
  snowDragFactor: number;
}

export interface ShiftConfig {
  index: number;
  name: string;
  targetPercent: number;
  durationSec: number;
  initialSnowMultiplier: number;
  snowfallRate: number;
  driftCount: number;
  coinCount: number;
  bonusReward: number;
}

export const SHIFT_CONFIGS: readonly ShiftConfig[] = [
  {
    index: 0,
    name: 'Morning Flurry',
    targetPercent: 72,
    durationSec: 110,
    initialSnowMultiplier: 1.0,
    snowfallRate: 0.0,
    driftCount: 10,
    coinCount: 14,
    bonusReward: 75,
  },
  {
    index: 1,
    name: 'Alpine Squall',
    targetPercent: 80,
    durationSec: 120,
    initialSnowMultiplier: 1.15,
    snowfallRate: 0.0022,
    driftCount: 15,
    coinCount: 18,
    bonusReward: 125,
  },
  {
    index: 2,
    name: 'Blizzard Rush',
    targetPercent: 86,
    durationSec: 135,
    initialSnowMultiplier: 1.3,
    snowfallRate: 0.004,
    driftCount: 20,
    coinCount: 22,
    bonusReward: 200,
  },
] as const;

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
}

export interface TruckState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number; // 0 = +Z, Math.PI/2 = +X
  angularVel: number;
  steerAngle: number;
  speed: number;
  forwardSpeed: number;
  lateralSpeed: number;
  wheelSpin: number;
  isDrifting: boolean;
  driftCharge: number; // 0..1+ seconds held while sliding
  driftIntensity: number; // 0..1 visual
  boostTimer: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimer: number;
  comboPoints: number;
  lastComboTick: number;
  maxCombo: number;
  onIce: boolean;
  inGarage: boolean;
  plowSnowDepth: number; // depth currently under blade
  squashY: number;
  rollAngle: number;
  pitchAngle: number;
}

export interface AABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuildingDef {
  id: string;
  kind: 'clocktower' | 'chalet' | 'bakery' | 'garage' | 'lodge' | 'depot' | 'cabin';
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  wallColor: number;
  roofColor: number;
  trimColor: number;
  accentColor: number;
  label?: string;
}

export interface RoadRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  district: DistrictId;
}

export type DistrictId = 'square' | 'main' | 'north' | 'south' | 'west' | 'east';

export interface DistrictInfo {
  id: DistrictId;
  name: string;
  reward: number;
}

export const DISTRICTS: readonly DistrictInfo[] = [
  { id: 'square', name: 'Clock Plaza', reward: 30 },
  { id: 'main', name: 'Main Street', reward: 35 },
  { id: 'north', name: 'Lodge Ridge', reward: 40 },
  { id: 'south', name: 'Bakery Row', reward: 40 },
  { id: 'west', name: 'Pine Lane', reward: 40 },
  { id: 'east', name: 'Depot Loop', reward: 45 },
] as const;

export interface IcePatchDef {
  id: string;
  x: number;
  z: number;
  rx: number;
  rz: number;
  rot: number;
}

export interface FloatingPopup {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  screenX: number;
  screenY: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  shiftIndex: number;
  shiftName: string;
  clearedPercent: number;
  targetPercent: number;
  timeRemaining: number;
  coins: number;
  totalEarned: number;
  score: number;
  bestScore: number;
  speedKmh: number;
  comboMultiplier: number;
  comboPoints: number;
  comboTimerRatio: number;
  isDrifting: boolean;
  boostActive: boolean;
  nearGarage: boolean;
  upgrades: UpgradeLevels;
  muted: boolean;
  districtsCleared: number;
  totalDistricts: number;
  maxCombo: number;
  clearTime: number;
  driftsCleared: number;
  totalDrifts: number;
  shiftWon: boolean;
}
