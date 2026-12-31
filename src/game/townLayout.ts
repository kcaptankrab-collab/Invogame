import { AABB, BuildingDef, DistrictId, IcePatchDef, RoadRect } from './types';

export const WORLD_HALF_SIZE = 38; // Playable town sits within [-38, 38]
export const TOWN_BOUND = 35.5; // Soft boundary fence around playable town
export const GRID_SIZE = 80; // 80x80 snow coverage grid over [-38, 38]
export const CELL_SIZE = (WORLD_HALF_SIZE * 2) / GRID_SIZE; // ~0.95m per cell

// All roads are at least 6.8m wide (>2.5x plow width) so driving and drifting feel effortless.
export const ROAD_RECTS: readonly RoadRect[] = [
  // Central Clock Plaza (around the monument island at 0,0)
  { id: 'square_n', minX: -11, maxX: 11, minZ: -11, maxZ: -3.4, district: 'square' },
  { id: 'square_s', minX: -11, maxX: 11, minZ: 3.4, maxZ: 11, district: 'square' },
  { id: 'square_w', minX: -11, maxX: -3.4, minZ: -4.2, maxZ: 4.2, district: 'square' },
  { id: 'square_e', minX: 3.4, maxX: 11, minZ: -4.2, maxZ: 4.2, district: 'square' },

  // Central cross streets (Main Street East-West & North-South)
  { id: 'main_w', minX: -27, maxX: -10.5, minZ: -3.6, maxZ: 3.6, district: 'main' },
  { id: 'main_e', minX: 10.5, maxX: 27, minZ: -3.6, maxZ: 3.6, district: 'main' },
  { id: 'main_n', minX: -3.6, maxX: 3.6, minZ: -27, maxZ: -10.5, district: 'main' },
  { id: 'main_s', minX: -3.6, maxX: 3.6, minZ: 10.5, maxZ: 27, district: 'main' },

  // Outer town loop
  { id: 'north_road', minX: -30.5, maxX: 30.5, minZ: -30.5, maxZ: -23.5, district: 'north' },
  { id: 'south_road', minX: -30.5, maxX: 30.5, minZ: 23.5, maxZ: 30.5, district: 'south' },
  { id: 'west_road', minX: -30.5, maxX: -23.5, minZ: -24.5, maxZ: 24.5, district: 'west' },
  { id: 'east_road', minX: 23.5, maxX: 30.5, minZ: -24.5, maxZ: 24.5, district: 'east' },

  // Cozy side bays / plazas (Garage driveway & Bakery turnaround)
  { id: 'garage_bay', minX: -23.8, maxX: -13.5, minZ: 14.5, maxZ: 24.0, district: 'south' },
  { id: 'bakery_bay', minX: 13.5, maxX: 23.8, minZ: 14.5, maxZ: 24.0, district: 'south' },
  { id: 'lodge_bay', minX: -10, maxX: 10, minZ: -24.0, maxZ: -18.5, district: 'north' },
];

// Garage interaction bay where players can also roll in for quick upgrades
export const GARAGE_BAY = {
  x: -18.5,
  z: 19.2,
  radius: 4.5,
};

// Clock tower monument in the exact center of the square (keeps central roundabout fun!)
export const BUILDINGS: readonly BuildingDef[] = [
  // Center Landmark: Town Clock Tower
  {
    id: 'clocktower',
    kind: 'clocktower',
    x: 0,
    z: 0,
    w: 5.0,
    d: 5.0,
    h: 13.5,
    rotY: 0,
    wallColor: 0xe9e1d2,
    roofColor: 0x3b605c,
    trimColor: 0x5c3d2e,
    accentColor: 0xf5b942,
    label: 'Town Clock',
  },

  // Northwest Quadrant Buildings
  {
    id: 'chalet_nw1',
    kind: 'chalet',
    x: -17.5,
    z: -13.5,
    w: 7.4,
    d: 5.8,
    h: 5.2,
    rotY: 0,
    wallColor: 0xd9a86c,
    roofColor: 0x3c4b58,
    trimColor: 0x593a28,
    accentColor: 0xb94235,
  },
  {
    id: 'cabin_nw2',
    kind: 'cabin',
    x: -16.8,
    z: -20.0,
    w: 5.2,
    d: 4.2,
    h: 3.9,
    rotY: Math.PI / 2,
    wallColor: 0x8f5b3e,
    roofColor: 0x42574d,
    trimColor: 0xf0e6d2,
    accentColor: 0xe09f3e,
  },

  // Northeast Quadrant Buildings
  {
    id: 'lodge_ne1',
    kind: 'lodge',
    x: 16.5,
    z: -14.2,
    w: 8.6,
    d: 6.4,
    h: 6.1,
    rotY: 0,
    wallColor: 0xa64b3c,
    roofColor: 0x2f3e46,
    trimColor: 0xf4ead8,
    accentColor: 0xf2b138,
    label: 'Alpine Lodge',
  },
  {
    id: 'depot_ne2',
    kind: 'depot',
    x: 17.5,
    z: -20.4,
    w: 5.8,
    d: 4.2,
    h: 4.1,
    rotY: 0,
    wallColor: 0x4f6d7a,
    roofColor: 0x34444e,
    trimColor: 0xece3d2,
    accentColor: 0xd46a4c,
  },

  // Southwest Quadrant: Timberline Garage (next to garage_bay!)
  {
    id: 'garage_sw',
    kind: 'garage',
    x: -18.5,
    z: 10.2,
    w: 7.6,
    d: 5.8,
    h: 4.8,
    rotY: 0,
    wallColor: 0x35505e,
    roofColor: 0x8f342c,
    trimColor: 0xf3e9d6,
    accentColor: 0xf5b32a,
    label: 'Garage',
  },

  // Southeast Quadrant: Cozy Bakery & Cafe
  {
    id: 'bakery_se',
    kind: 'bakery',
    x: 18.2,
    z: 10.2,
    w: 7.2,
    d: 5.6,
    h: 4.9,
    rotY: 0,
    wallColor: 0xe8d5b7,
    roofColor: 0x6b3f36,
    trimColor: 0x3d5a52,
    accentColor: 0xe07a5f,
    label: 'Bakery',
  },

  // Outer perimeter scenic cabins (just beyond outer loop)
  {
    id: 'outer_chalet_n',
    kind: 'lodge',
    x: -15.5,
    z: -35.8,
    w: 7.8,
    d: 5.4,
    h: 5.4,
    rotY: 0,
    wallColor: 0x4e6c5a,
    roofColor: 0x2f3c47,
    trimColor: 0xf3ead8,
    accentColor: 0xf5b841,
  },
  {
    id: 'outer_chalet_n2',
    kind: 'chalet',
    x: 15.5,
    z: -35.8,
    w: 7.2,
    d: 5.4,
    h: 4.8,
    rotY: 0,
    wallColor: 0xdfbe8f,
    roofColor: 0x6d3c34,
    trimColor: 0x4d3629,
    accentColor: 0xd9a036,
  },
  {
    id: 'outer_cabin_e',
    kind: 'cabin',
    x: 35.8,
    z: -8.5,
    w: 5.0,
    d: 6.4,
    h: 4.4,
    rotY: 0,
    wallColor: 0xa0473a,
    roofColor: 0x32414c,
    trimColor: 0xf4ecdc,
    accentColor: 0xe9b44c,
  },
  {
    id: 'outer_cabin_w',
    kind: 'cabin',
    x: -35.8,
    z: 8.5,
    w: 5.0,
    d: 6.2,
    h: 4.3,
    rotY: 0,
    wallColor: 0x5c7582,
    roofColor: 0x313d46,
    trimColor: 0xf4ecdc,
    accentColor: 0xe9b44c,
  },
  {
    id: 'outer_chalet_s',
    kind: 'chalet',
    x: -11.5,
    z: 35.8,
    w: 7.4,
    d: 5.0,
    h: 4.6,
    rotY: Math.PI,
    wallColor: 0xd8a16b,
    roofColor: 0x3c544b,
    trimColor: 0x4e3528,
    accentColor: 0xc94132,
  },
  {
    id: 'outer_bakery_s',
    kind: 'chalet',
    x: 11.5,
    z: 35.8,
    w: 7.0,
    d: 5.0,
    h: 4.6,
    rotY: Math.PI,
    wallColor: 0xe4d5c0,
    roofColor: 0x43515e,
    trimColor: 0x5c3c2e,
    accentColor: 0xd49a3a,
  },
];

// Collision AABBs derived straight from buildings with generous visual clearance
export const BUILDING_COLLIDERS: readonly AABB[] = BUILDINGS.map((b) => {
  const halfW = (b.w + 0.5) / 2;
  const halfD = (b.d + 0.5) / 2;
  return {
    id: b.id,
    minX: b.x - halfW,
    maxX: b.x + halfW,
    minZ: b.z - halfD,
    maxZ: b.z + halfD,
  };
});

// Subtle frosty ice patches on fun drifting corners
export const ICE_PATCHES: readonly IcePatchDef[] = [
  { id: 'ice_nw', x: -27, z: -27, rx: 3.4, rz: 3.4, rot: 0.4 },
  { id: 'ice_ne', x: 27, z: -27, rx: 3.4, rz: 3.4, rot: -0.5 },
  { id: 'ice_sw', x: -27, z: 27, rx: 3.4, rz: 3.4, rot: 0.2 },
  { id: 'ice_se', x: 27, z: 27, rx: 3.4, rz: 3.4, rot: -0.3 },
  { id: 'ice_sq_e', x: 7.4, z: -7.4, rx: 2.6, rz: 2.0, rot: 0.6 },
  { id: 'ice_sq_w', x: -7.4, z: 7.4, rx: 2.6, rz: 2.0, rot: -0.6 },
];

// Snowdrift mound candidate coordinates (guaranteed on road centers!)
export const SNOWDRIFT_SPOTS: readonly { x: number; z: number }[] = [
  { x: 0, z: 16.5 },
  { x: 0, z: -16.5 },
  { x: 17.5, z: 0 },
  { x: -17.5, z: 0 },
  { x: -14, z: -27 },
  { x: 14, z: -27 },
  { x: -14, z: 27 },
  { x: 14, z: 27 },
  { x: -27, z: -13 },
  { x: -27, z: 13 },
  { x: 27, z: -13 },
  { x: 27, z: 13 },
  { x: 0, z: -27 },
  { x: 0, z: 27 },
  { x: 18.5, z: 19.5 },
  { x: -8.5, z: -7.4 },
  { x: 8.5, z: 7.4 },
  { x: -27, z: -21 },
  { x: 27, z: 21 },
  { x: -6.5, z: -21.2 },
];

// Bonus gold coin pickup locations along drifting lines & corners
export const COIN_SPOTS: readonly { x: number; z: number }[] = [
  { x: -7.2, z: -7.2 },
  { x: 7.2, z: -7.2 },
  { x: 7.2, z: 7.2 },
  { x: -7.2, z: 7.2 },
  { x: 0, z: 20.5 },
  { x: 0, z: -20.5 },
  { x: 21.0, z: 0 },
  { x: -21.0, z: 0 },
  { x: -27, z: -27 },
  { x: 27, z: -27 },
  { x: 27, z: 27 },
  { x: -27, z: 27 },
  { x: -18, z: -27 },
  { x: 18, z: -27 },
  { x: -18, z: 27 },
  { x: 18, z: 27 },
  { x: -27, z: -8 },
  { x: -27, z: 8 },
  { x: 27, z: -8 },
  { x: 27, z: 8 },
  { x: 18.5, z: 18.0 },
  { x: -18.5, z: 19.2 },
];

// Cozy knockable traffic cone placements along plaza corners
export const CONE_SPOTS: readonly { x: number; z: number }[] = [
  { x: -10.8, z: 3.8 },
  { x: 10.8, z: 3.8 },
  { x: -10.8, z: -3.8 },
  { x: 10.8, z: -3.8 },
  { x: -14.2, z: 15.2 },
  { x: -22.8, z: 15.2 },
  { x: 14.2, z: 15.2 },
  { x: 22.8, z: 15.2 },
  { x: -3.8, z: -14.0 },
  { x: 3.8, z: 14.0 },
];

// Spawn position: open south-side of Clock Plaza facing east along wide straight road!
export const SPAWN_POSE = {
  x: -5.5,
  z: 7.4,
  angle: Math.PI / 2, // Facing +X toward bright open plaza lane and Bakery Row
};

export function pointInRoad(x: number, z: number): DistrictId | null {
  for (let i = 0; i < ROAD_RECTS.length; i++) {
    const r = ROAD_RECTS[i];
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return r.district;
    }
  }
  return null;
}

export function pointOnIce(x: number, z: number): boolean {
  for (let i = 0; i < ICE_PATCHES.length; i++) {
    const p = ICE_PATCHES[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const c = Math.cos(-p.rot);
    const s = Math.sin(-p.rot);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if ((lx * lx) / (p.rx * p.rx) + (lz * lz) / (p.rz * p.rz) <= 1.0) {
      return true;
    }
  }
  return false;
}

export function pointNearGarage(x: number, z: number): boolean {
  const dx = x - GARAGE_BAY.x;
  const dz = z - GARAGE_BAY.z;
  return dx * dx + dz * dz <= GARAGE_BAY.radius * GARAGE_BAY.radius;
}

export function worldToGrid(x: number, z: number): { gx: number; gz: number } {
  const gx = Math.floor((x + WORLD_HALF_SIZE) / CELL_SIZE);
  const gz = Math.floor((z + WORLD_HALF_SIZE) / CELL_SIZE);
  return { gx, gz };
}

export function gridToWorld(gx: number, gz: number): { x: number; z: number } {
  return {
    x: -WORLD_HALF_SIZE + (gx + 0.5) * CELL_SIZE,
    z: -WORLD_HALF_SIZE + (gz + 0.5) * CELL_SIZE,
  };
}
