import * as THREE from 'three';
import {
  BUILDINGS,
  GARAGE_BAY,
  ICE_PATCHES,
  pointInRoad,
  ROAD_RECTS,
  WORLD_HALF_SIZE,
} from '../townLayout';
import { BuildingDef } from '../types';
import { ProceduralTextures } from '../textures';

export interface ChimneyEmitter {
  x: number;
  y: number;
  z: number;
}

export interface TownBuildResult {
  group: THREE.Group;
  chimneys: ChimneyEmitter[];
  garageSignMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildCozyMountainTown(textures: ProceduralTextures): TownBuildResult {
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const track = <T extends THREE.BufferGeometry | THREE.Material>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const chimneys: ChimneyEmitter[] = [];

  // Shared materials with varied roughness/metalness
  const snowGroundMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.snowAlbedo,
      bumpMap: textures.snowBump,
      bumpScale: 0.08,
      roughness: 0.88,
      metalness: 0.02,
      color: 0xffffff,
    })
  );
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltAlbedo,
      bumpMap: textures.asphaltBump,
      bumpScale: 0.06,
      roughness: 0.62,
      metalness: 0.08,
      color: 0xffffff,
    })
  );
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: 0x7d848b, roughness: 0.86, metalness: 0.04 }));
  const snowCapMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.9, metalness: 0.02 }));
  const woodMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.woodAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.04,
      roughness: 0.84,
      color: 0xffffff,
    })
  );
  const windowMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.windowGlow,
      emissive: 0xffc057,
      emissiveMap: textures.windowGlow,
      emissiveIntensity: 1.45,
      roughness: 0.2,
      color: 0xffffff,
    })
  );
  const garageSignMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffc947,
      emissive: 0xff9e1a,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    })
  );
  const lampPostMat = track(new THREE.MeshStandardMaterial({ color: 0x2f3840, roughness: 0.55, metalness: 0.6 }));
  const lampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff1c9,
      emissive: 0xffbc4a,
      emissiveIntensity: 2.2,
      roughness: 0.12,
    })
  );
  const poolMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.lanternPool,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  const curbMat = track(new THREE.MeshStandardMaterial({ color: 0x5d6d7c, roughness: 0.85 }));

  // 1. Extended rolling snowy terrain beyond the playable town (no void box!)
  const terrainSize = 260;
  const terrainGeo = track(new THREE.PlaneGeometry(terrainSize, terrainSize, 1, 1));
  terrainGeo.rotateX(-Math.PI / 2);
  const terrain = new THREE.Mesh(terrainGeo, snowGroundMat);
  terrain.position.y = -0.02;
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Paved cobblestone road rects + subtle stone curb borders (curb stays BELOW roadMesh!)
  for (let i = 0; i < ROAD_RECTS.length; i++) {
    const r = ROAD_RECTS[i];
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const cx = (r.minX + r.maxX) / 2;
    const cz = (r.minZ + r.maxZ) / 2;

    const roadMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(cx, 0.03, cz);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // Subtle stone curb border framing roads cleanly beneath road surface
    const curb = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.55, 0.14, d + 0.55)), curbMat);
    curb.position.set(cx, -0.065, cz);
    curb.receiveShadow = true;
    group.add(curb);
  }

  // 3. Glowing Garage Bay pad decal so players see where to pull in for upgrades
  const bayDecal = new THREE.Mesh(
    track(new THREE.PlaneGeometry(6.8, 6.2)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.garageFloor,
        transparent: true,
        depthWrite: false,
        opacity: 0.92,
      })
    )
  );
  bayDecal.rotation.x = -Math.PI / 2;
  bayDecal.position.set(GARAGE_BAY.x, 0.095, GARAGE_BAY.z - 0.5);
  group.add(bayDecal);

  // 4. Glossy pale-blue Frosty Ice Patches on corners for extra drift fun!
  const iceMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x6ec3f0,
      roughness: 0.08,
      metalness: 0.16,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
    })
  );
  for (let i = 0; i < ICE_PATCHES.length; i++) {
    const p = ICE_PATCHES[i];
    const geo = track(new THREE.CircleGeometry(1, 20));
    geo.rotateX(-Math.PI / 2);
    const ice = new THREE.Mesh(geo, iceMat);
    ice.scale.set(p.rx, 1, p.rz);
    ice.position.set(p.x, 0.09, p.z);
    ice.rotation.y = p.rot;
    group.add(ice);
  }

  // 5. Distant layered snow-capped Alpine Mountain Peaks framing the entire horizon
  const peakGeo = track(new THREE.ConeGeometry(1, 1, 7));
  const peakRockMat = track(new THREE.MeshStandardMaterial({ color: 0x5c7185, roughness: 0.92 }));
  const peakSnowMat = track(new THREE.MeshStandardMaterial({ color: 0xeef4fa, roughness: 0.85 }));
  const pr = seededRandom(888);
  const peakCount = 26;
  for (let i = 0; i < peakCount; i++) {
    const ang = (i / peakCount) * Math.PI * 2 + pr() * 0.14;
    const dist = 76 + pr() * 34;
    const px = Math.cos(ang) * dist;
    const pz = Math.sin(ang) * dist;
    const h = 22 + pr() * 26;
    const rad = 16 + pr() * 14;

    const peakGroup = new THREE.Group();
    peakGroup.position.set(px, -0.5, pz);
    peakGroup.rotation.y = pr() * Math.PI;

    const rock = new THREE.Mesh(peakGeo, peakRockMat);
    rock.scale.set(rad, h, rad * (0.8 + pr() * 0.4));
    rock.position.y = h * 0.5;
    peakGroup.add(rock);

    const cap = new THREE.Mesh(peakGeo, peakSnowMat);
    cap.scale.set(rad * 0.58, h * 0.55, rad * 0.58);
    cap.position.y = h * 0.74;
    peakGroup.add(cap);

    group.add(peakGroup);
  }

  // 6. Composite procedural buildings (Clock Tower, Chalets, Garage, Bakery, Lodge, Cabins)
  const addWindow = (parent: THREE.Group, x: number, y: number, z: number, ry: number, w = 1.15, h = 1.25) => {
    const win = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, 0.12)), windowMat);
    win.position.set(x, y, z);
    win.rotation.y = ry;
    parent.add(win);

    // Snow sill underneath window
    const sill = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.18, 0.12, 0.24)), snowCapMat);
    sill.position.set(x, y - h * 0.52, z);
    sill.rotation.y = ry;
    parent.add(sill);
  };

  const buildClockTower = (b: BuildingDef) => {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    // Plaza circular stone plinth island
    const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(3.45, 3.65, 0.24, 16)), stoneMat);
    plinth.position.y = 0.12;
    plinth.receiveShadow = true;
    g.add(plinth);
    const plinthSnow = new THREE.Mesh(track(new THREE.CylinderGeometry(3.3, 3.4, 0.08, 16)), snowCapMat);
    plinthSnow.position.y = 0.26;
    plinthSnow.receiveShadow = true;
    g.add(plinthSnow);

    // Stone base tower
    const wallMat = track(new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.78 }));
    const trimMat = track(new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.7 }));
    const spireMat = track(new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.42, metalness: 0.35 }));
    const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xe6b54c, roughness: 0.25, metalness: 0.85 }));

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 3.2, 3.6)), stoneMat);
    base.position.y = 1.8;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const mid = new THREE.Mesh(track(new THREE.BoxGeometry(3.15, 5.2, 3.15)), wallMat);
    mid.position.y = 6.0;
    mid.castShadow = true;
    mid.receiveShadow = true;
    g.add(mid);

    // Timber corner posts & trim bands
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(3.55, 0.3, 3.55)), trimMat);
    band.position.y = 3.45;
    g.add(band);
    const topBand = new THREE.Mesh(track(new THREE.BoxGeometry(3.55, 0.35, 3.55)), trimMat);
    topBand.position.y = 8.65;
    g.add(topBand);

    // Arched door & cozy lit ground windows
    const door = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.8, 0.16)), trimMat);
    door.position.set(0, 1.15, 1.81);
    g.add(door);
    addWindow(g, 0, 5.2, 1.6, 0, 0.9, 1.35);
    addWindow(g, 0, 5.2, -1.6, Math.PI, 0.9, 1.35);
    addWindow(g, 1.6, 5.2, 0, Math.PI / 2, 0.9, 1.35);
    addWindow(g, -1.6, 5.2, 0, -Math.PI / 2, 0.9, 1.35);

    // 4 Glowing Clock Faces
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.clockFace,
        emissive: 0xffd27a,
        emissiveMap: textures.clockFace,
        emissiveIntensity: 0.72,
        roughness: 0.3,
        color: 0xffffff,
      })
    );
    const faceGeo = track(new THREE.CircleGeometry(1.02, 24));
    [
      [0, 7.35, 1.62, 0],
      [0, 7.35, -1.62, Math.PI],
      [1.62, 7.35, 0, Math.PI / 2],
      [-1.62, 7.35, 0, -Math.PI / 2],
    ].forEach(([fx, fy, fz, ry]) => {
      const f = new THREE.Mesh(faceGeo, faceMat);
      f.position.set(fx, fy, fz);
      f.rotation.y = ry;
      g.add(f);
    });

    // Belfry attic & copper-green steep pyramid spire + snow mantle
    const attic = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 1.6, 2.6)), trimMat);
    attic.position.y = 9.6;
    attic.castShadow = true;
    g.add(attic);

    const spire = new THREE.Mesh(track(new THREE.ConeGeometry(2.45, 4.4, 4)), spireMat);
    spire.position.y = 12.5;
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;
    g.add(spire);

    const spireSnow = new THREE.Mesh(track(new THREE.ConeGeometry(1.9, 2.2, 4)), snowCapMat);
    spireSnow.position.y = 13.7;
    spireSnow.rotation.y = Math.PI / 4;
    g.add(spireSnow);

    const finial = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 8)), brassMat);
    finial.position.y = 15.1;
    g.add(finial);
    const orb = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), brassMat);
    orb.position.y = 15.65;
    g.add(orb);

    // 4 soft corner bollards lighting the plaza
    [
      [-2.5, 2.5],
      [2.5, 2.5],
      [-2.5, -2.5],
      [2.5, -2.5],
    ].forEach(([bx, bz]) => {
      const bollard = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.2, 0.8, 8)), lampPostMat);
      bollard.position.set(bx, 0.65, bz);
      g.add(bollard);
      const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 8, 6)), lampGlowMat);
      bulb.position.set(bx, 1.12, bz);
      g.add(bulb);
    });

    group.add(g);
  };

  const buildChalet = (b: BuildingDef) => {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    g.rotation.y = b.rotY;

    const wallMat = track(new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.78 }));
    const roofMat = track(new THREE.MeshStandardMaterial({ color: b.roofColor, roughness: 0.66 }));
    const trimMat = track(new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.72 }));
    const accentMat = track(new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.5 }));

    // Stone foundation
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(b.w + 0.35, 0.75, b.d + 0.35)), stoneMat);
    base.position.y = 0.35;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    // Main walls
    const bodyH = b.h - 2.0;
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(b.w, bodyH, b.d)), wallMat);
    body.position.y = 0.7 + bodyH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Timber corner beams for alpine chalet charm
    const beamGeo = track(new THREE.BoxGeometry(0.28, bodyH + 0.1, 0.28));
    [
      [-b.w / 2, -b.d / 2],
      [b.w / 2, -b.d / 2],
      [-b.w / 2, b.d / 2],
      [b.w / 2, b.d / 2],
    ].forEach(([cx, cz]) => {
      const beam = new THREE.Mesh(beamGeo, trimMat);
      beam.position.set(cx, 0.7 + bodyH * 0.5, cz);
      g.add(beam);
    });

    // Pitched gabled roof (ExtrudeGeometry triangle)
    const roofRise = b.kind === 'lodge' ? 2.8 : 2.3;
    const roofShape = new THREE.Shape();
    const halfSpan = b.d / 2 + 0.7;
    roofShape.moveTo(-halfSpan, 0);
    roofShape.lineTo(0, roofRise);
    roofShape.lineTo(halfSpan, 0);
    roofShape.lineTo(halfSpan, -0.22);
    roofShape.lineTo(0, roofRise - 0.28);
    roofShape.lineTo(-halfSpan, -0.22);
    roofShape.closePath();

    const roofGeo = track(
      new THREE.ExtrudeGeometry(roofShape, {
        depth: b.w + 1.0,
        bevelEnabled: false,
      })
    );
    roofGeo.translate(0, 0, -(b.w + 1.0) / 2);
    roofGeo.rotateY(Math.PI / 2);

    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.7 + bodyH;
    roof.castShadow = true;
    g.add(roof);

    // Thick cozy snow blanket resting on the pitched roof
    const snowRoofGeo = track(
      new THREE.ExtrudeGeometry(roofShape, {
        depth: b.w + 1.08,
        bevelEnabled: true,
        bevelSize: 0.08,
        bevelThickness: 0.08,
        bevelSegments: 2,
      })
    );
    snowRoofGeo.translate(0, 0, -(b.w + 1.08) / 2);
    snowRoofGeo.rotateY(Math.PI / 2);
    const snowRoof = new THREE.Mesh(snowRoofGeo, snowCapMat);
    snowRoof.position.y = 0.7 + bodyH + 0.14;
    snowRoof.scale.set(1, 0.96, 1.01);
    snowRoof.receiveShadow = true;
    g.add(snowRoof);

    // Cozy brick chimney + record world position for gentle smoke particles
    const chimX = b.w * 0.28;
    const chimZ = -b.d * 0.18;
    const chimH = roofRise + 1.2;
    const chim = new THREE.Mesh(track(new THREE.BoxGeometry(0.82, chimH, 0.82)), stoneMat);
    chim.position.set(chimX, 0.7 + bodyH + chimH * 0.45, chimZ);
    chim.castShadow = true;
    g.add(chim);
    const chimCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.98, 0.16, 0.98)), snowCapMat);
    chimCap.position.set(chimX, 0.7 + bodyH + chimH * 0.95, chimZ);
    g.add(chimCap);

    // Rotate chimney local offset by rotY
    const cxWorld = b.x + Math.cos(b.rotY) * chimX + Math.sin(b.rotY) * chimZ;
    const czWorld = b.z - Math.sin(b.rotY) * chimX + Math.cos(b.rotY) * chimZ;
    chimneys.push({ x: cxWorld, y: 0.7 + bodyH + chimH + 0.15, z: czWorld });

    // Glowing front & side windows
    const winY = 0.7 + bodyH * 0.56;
    const winCount = b.w >= 7 ? 2 : 1;
    for (let wi = 0; wi < winCount; wi++) {
      const wx = winCount === 1 ? -b.w * 0.18 : (wi === 0 ? -b.w * 0.26 : b.w * 0.26);
      addWindow(g, wx, winY, b.d / 2 + 0.02, 0);
      addWindow(g, wx, winY, -b.d / 2 - 0.02, Math.PI);
    }
    addWindow(g, b.w / 2 + 0.02, winY, 0, Math.PI / 2, 1.0, 1.15);
    addWindow(g, -b.w / 2 - 0.02, winY, 0, -Math.PI / 2, 1.0, 1.15);

    // Garage special: wide open lit bay door & golden sign facing +Z (garage bay!)
    if (b.kind === 'garage') {
      const bayDoor = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 2.25, 0.2)), track(new THREE.MeshStandardMaterial({ color: 0xf4d28b, emissive: 0xd48f2e, emissiveIntensity: 0.65, roughness: 0.4 })));
      bayDoor.position.set(0, 1.48, b.d / 2 + 0.04);
      g.add(bayDoor);

      const signBoard = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.62, 0.22)), garageSignMat);
      signBoard.position.set(0, 0.7 + bodyH - 0.15, b.d / 2 + 0.28);
      g.add(signBoard);
    } else if (b.kind === 'bakery') {
      // Cozy striped front awning
      const awning = new THREE.Mesh(track(new THREE.BoxGeometry(4.6, 0.18, 1.3)), accentMat);
      awning.position.set(0, 2.25, b.d / 2 + 0.55);
      awning.rotation.x = 0.28;
      awning.castShadow = true;
      g.add(awning);
    } else {
      // Cozy recessed porch door
      const door = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 1.85, 0.18)), accentMat);
      door.position.set(0, 1.3, b.d / 2 + 0.04);
      g.add(door);
    }

    // Contact shadow plane around footprint
    const sh = new THREE.Mesh(track(new THREE.PlaneGeometry(b.w + 2.4, b.d + 2.4)), contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    g.add(sh);

    group.add(g);
  };

  for (let i = 0; i < BUILDINGS.length; i++) {
    const b = BUILDINGS[i];
    if (b.kind === 'clocktower') buildClockTower(b);
    else buildChalet(b);
  }

  // 7. Cozy Town Wooden Lampposts with glowing lantern pools around roads
  const lampPositions: [number, number][] = [
    [-11.2, 11.2],
    [11.2, 11.2],
    [-11.2, -11.2],
    [11.2, -11.2],
    [-23.0, 4.2],
    [23.0, 4.2],
    [-23.0, -4.2],
    [23.0, -4.2],
    [-4.2, -23.0],
    [4.2, -23.0],
    [-4.2, 23.0],
    [4.2, 23.0],
    [-23.0, 23.0],
    [23.0, 23.0],
    [-23.0, -23.0],
    [23.0, -23.0],
  ];
  const poleGeo = track(new THREE.CylinderGeometry(0.08, 0.12, 3.6, 8));
  const armGeo = track(new THREE.BoxGeometry(0.65, 0.09, 0.09));
  const lanternGeo = track(new THREE.BoxGeometry(0.32, 0.42, 0.32));
  const poolGeo = track(new THREE.PlaneGeometry(6.4, 6.4));

  for (let i = 0; i < lampPositions.length; i++) {
    const [lx, lz] = lampPositions[i];
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(poleGeo, lampPostMat);
    pole.position.y = 1.8;
    pole.castShadow = true;
    lg.add(pole);
    const arm = new THREE.Mesh(armGeo, lampPostMat);
    arm.position.set(0.28, 3.55, 0);
    lg.add(arm);
    const globe = new THREE.Mesh(lanternGeo, lampGlowMat);
    globe.position.set(0.55, 3.3, 0);
    lg.add(globe);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0.55, 0.08, 0);
    lg.add(pool);
    group.add(lg);
  }

  // 8. Sculpted Cozy Snowmen in town yards!
  const snowmanSpots: [number, number][] = [
    [-12.2, 16.5],
    [12.2, 16.5],
    [-12.5, -17.5],
    [11.8, -19.2],
    [2.6, 1.8],
  ];
  const carrotMat = track(new THREE.MeshStandardMaterial({ color: 0xe66c1f, roughness: 0.6 }));
  const scarfMat = track(new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.8 }));
  const hatMat = track(new THREE.MeshStandardMaterial({ color: 0x222a32, roughness: 0.7 }));

  for (let i = 0; i < snowmanSpots.length; i++) {
    const [sx, sz] = snowmanSpots[i];
    const sm = new THREE.Group();
    sm.position.set(sx, i === 4 ? 0.28 : 0, sz);
    sm.rotation.y = i * 1.1;

    const b1 = new THREE.Mesh(track(new THREE.SphereGeometry(0.58, 12, 10)), snowCapMat);
    b1.position.y = 0.5;
    b1.castShadow = true;
    sm.add(b1);
    const b2 = new THREE.Mesh(track(new THREE.SphereGeometry(0.42, 12, 10)), snowCapMat);
    b2.position.y = 1.2;
    b2.castShadow = true;
    sm.add(b2);
    const scarf = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.07, 8, 14)), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.48;
    sm.add(scarf);
    const b3 = new THREE.Mesh(track(new THREE.SphereGeometry(0.3, 12, 10)), snowCapMat);
    b3.position.y = 1.72;
    b3.castShadow = true;
    sm.add(b3);
    const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.06, 0.34, 8)), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.72, 0.35);
    sm.add(nose);
    const hatBrim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12)), hatMat);
    hatBrim.position.y = 1.98;
    sm.add(hatBrim);
    const hatTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.22, 0.34, 12)), hatMat);
    hatTop.position.y = 2.16;
    sm.add(hatTop);

    group.add(sm);
  }

  // 9. Wooden Split-Rail Boundary Fences around town perimeter
  const fencePostGeo = track(new THREE.BoxGeometry(0.22, 1.05, 0.22));
  const fenceRailGeo = track(new THREE.BoxGeometry(4.2, 0.14, 0.12));
  const fenceMat = woodMat;
  for (let side = 0; side < 4; side++) {
    for (let p = -32; p <= 32; p += 4) {
      // Leave small scenic gaps by outer cabins
      if (Math.abs(p) < 6 && side > 1) continue;
      const fg = new THREE.Group();
      if (side === 0) fg.position.set(p, 0, -WORLD_HALF_SIZE + 5.2);
      else if (side === 1) fg.position.set(p, 0, WORLD_HALF_SIZE - 5.2);
      else if (side === 2) {
        fg.position.set(-WORLD_HALF_SIZE + 5.2, 0, p);
        fg.rotation.y = Math.PI / 2;
      } else {
        fg.position.set(WORLD_HALF_SIZE - 5.2, 0, p);
        fg.rotation.y = Math.PI / 2;
      }
      const post = new THREE.Mesh(fencePostGeo, fenceMat);
      post.position.y = 0.52;
      post.castShadow = true;
      fg.add(post);
      const r1 = new THREE.Mesh(fenceRailGeo, fenceMat);
      r1.position.set(2.0, 0.42, 0);
      fg.add(r1);
      const r2 = new THREE.Mesh(fenceRailGeo, fenceMat);
      r2.position.set(2.0, 0.78, 0);
      fg.add(r2);
      group.add(fg);
    }
  }

  // 10. Instanced Snow-Dusted Pine Forest (220+ lush alpine pines with per-instance scale & tint variation!)
  const tr = seededRandom(555);
  const treePositions: { x: number; z: number; s: number }[] = [];

  // Scatter dense forest ring around outside of town
  for (let i = 0; i < 240; i++) {
    const ang = tr() * Math.PI * 2;
    const rad = 39.5 + Math.pow(tr(), 0.75) * 44;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (pointInRoad(x, z)) continue;
    treePositions.push({ x, z, s: 0.78 + tr() * 0.62 });
  }

  // Also sprinkle small scenic pine clusters inside open non-road pockets in town!
  const townTreeSpots: [number, number, number][] = [
    [-13.0, -7.2, 0.85],
    [-21.2, -7.8, 0.96],
    [13.2, -7.2, 0.88],
    [21.4, -7.6, 0.95],
    [-14.5, -19.5, 0.72],
    [12.5, -19.5, 0.78],
    [-21.8, -19.6, 0.82],
    [-8.5, -14.8, 0.8],
    [8.5, -14.8, 0.86],
    [-8.5, 14.8, 0.8],
    [8.5, 14.8, 0.82],
    [-12.5, 18.8, 0.74],
    [12.5, 18.8, 0.76],
    [-33.5, -18, 1.05],
    [-33.5, 22, 1.0],
    [33.5, -20, 1.08],
    [33.5, 18, 1.0],
  ];
  for (const [x, z, s] of townTreeSpots) {
    treePositions.push({ x, z, s });
  }

  const count = treePositions.length;
  const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.28, 1.3, 6));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.92 }));
  const tier1Geo = track(new THREE.ConeGeometry(1.55, 2.3, 7));
  const tier2Geo = track(new THREE.ConeGeometry(1.22, 2.1, 7));
  const tier3Geo = track(new THREE.ConeGeometry(0.84, 1.7, 7));
  const snowTipGeo = track(new THREE.ConeGeometry(0.66, 0.85, 7));

  const pineMat = track(new THREE.MeshStandardMaterial({ color: 0x1e4d39, roughness: 0.88 }));
  const pineSnowMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.92 }));

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const t1 = new THREE.InstancedMesh(tier1Geo, pineMat, count);
  const t2 = new THREE.InstancedMesh(tier2Geo, pineMat, count);
  const t3 = new THREE.InstancedMesh(tier3Geo, pineMat, count);
  const tsnow = new THREE.InstancedMesh(snowTipGeo, pineSnowMat, count);
  trunks.castShadow = true;
  t1.castShadow = true;
  t2.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const p = treePositions[i];
    const rotY = tr() * Math.PI * 2;
    const shade = 0.84 + tr() * 0.34;
    tint.setRGB(shade, shade * 1.02, shade * 0.96);

    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(p.s, p.s, p.s);

    dummy.position.set(p.x, 0.65 * p.s, p.z);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 2.0 * p.s, p.z);
    dummy.updateMatrix();
    t1.setMatrixAt(i, dummy.matrix);
    t1.setColorAt(i, tint);

    dummy.position.set(p.x, 3.25 * p.s, p.z);
    dummy.updateMatrix();
    t2.setMatrixAt(i, dummy.matrix);
    t2.setColorAt(i, tint);

    dummy.position.set(p.x, 4.35 * p.s, p.z);
    dummy.updateMatrix();
    t3.setMatrixAt(i, dummy.matrix);
    t3.setColorAt(i, tint);

    dummy.position.set(p.x, 4.82 * p.s, p.z);
    dummy.updateMatrix();
    tsnow.setMatrixAt(i, dummy.matrix);
  }
  [trunks, t1, t2, t3, tsnow].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  return {
    group,
    chimneys,
    garageSignMat,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
