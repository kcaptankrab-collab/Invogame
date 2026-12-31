import * as THREE from 'three';
import { UpgradeLevels } from '../types';
import { ProceduralTextures } from '../textures';

export interface PlowTruckRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  plowBladeGroup: THREE.Group;
  bladeMesh: THREE.Mesh;
  saltHopperGroup: THREE.Group;
  saltSpinner: THREE.Mesh;
  turboExhaustGroup: THREE.Group;
  extraBeacon: THREE.Group;
  beaconLight: THREE.Mesh;
  beaconArm: THREE.Group;
  boostGlowLeft: THREE.Mesh;
  boostGlowRight: THREE.Mesh;
  frontWheels: THREE.Group[];
  rearWheels: THREE.Mesh[];
  brakeLightsMat: THREE.MeshStandardMaterial;
  applyUpgrades: (upgrades: UpgradeLevels) => void;
  updateVisuals: (
    dt: number,
    time: number,
    wheelSpin: number,
    steerAngle: number,
    squashY: number,
    rollAngle: number,
    pitchAngle: number,
    isBrakingOrDrifting: boolean,
    boostActive: boolean,
    saltLevel: number
  ) => void;
  dispose: () => void;
}

export function createPlowTruck(textures: ProceduralTextures): PlowTruckRig {
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const track = <T extends THREE.BufferGeometry | THREE.Material>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft radial contact shadow flush on the ground
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  const shadowMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(4.2, 6.2)), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0, 0.03, 0.35);
  root.add(shadowMesh);

  // Distinct PBR materials with >= 0.25 roughness contrast across adjacent parts
  const paintRed = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xc93b2b,
      roughness: 0.24,
      metalness: 0.28,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
    })
  );
  const creamRoof = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4ead6,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  const steelDark = track(
    new THREE.MeshStandardMaterial({
      color: 0x2a343d,
      roughness: 0.58,
      metalness: 0.65,
    })
  );
  const chrome = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe3e9,
      roughness: 0.16,
      metalness: 0.92,
    })
  );
  const yellowBlade = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4b41a,
      roughness: 0.36,
      metalness: 0.45,
    })
  );
  const rubber = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const timberBed = track(
    new THREE.MeshStandardMaterial({
      map: textures.woodAlbedo,
      bumpMap: textures.woodBump,
      bumpScale: 0.03,
      roughness: 0.82,
      metalness: 0.02,
      color: 0xffffff,
    })
  );
  const cabGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x9ac4dc,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.78,
    })
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffd98a,
      emissiveIntensity: 2.0,
      roughness: 0.15,
    })
  );
  const brakeLightsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff4a3a,
      emissive: 0xd9261c,
      emissiveIntensity: 0.8,
      roughness: 0.25,
    })
  );
  const beaconAmberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffc13b,
      emissive: 0xff9e00,
      emissiveIntensity: 2.4,
      roughness: 0.15,
    })
  );
  const boostGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffaa33,
      transparent: true,
      opacity: 0.0,
    })
  );

  // 1. Heavy steel chassis frame
  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.34, 3.65)), steelDark);
  chassis.position.set(0, 0.56, -0.05);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Rear bumper & tow hitch
  const rearBumper = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.22, 0.28)), steelDark);
  rearBumper.position.set(0, 0.52, -1.9);
  rearBumper.castShadow = true;
  bodyGroup.add(rearBumper);

  // 2. Cozy cab & hood silhouette
  const hood = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.62, 1.15)), paintRed);
  hood.position.set(0, 1.0, 0.92);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyGroup.add(hood);

  // Chrome radiator grille
  const grille = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 0.42, 0.08)), chrome);
  grille.position.set(0, 0.98, 1.51);
  bodyGroup.add(grille);

  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.34, 0.1)), steelDark);
    slat.position.set(i * 0.2, 0.98, 1.52);
    bodyGroup.add(slat);
  }

  // Round warm headlights
  const hlGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16));
  hlGeo.rotateX(Math.PI / 2);
  [-0.64, 0.64].forEach((x) => {
    const rim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 16)).rotateX(Math.PI / 2), chrome);
    rim.position.set(x, 1.0, 1.49);
    bodyGroup.add(rim);

    const lens = new THREE.Mesh(hlGeo, headlightMat);
    lens.position.set(x, 1.0, 1.52);
    bodyGroup.add(lens);

    // Subtle soft headlight pool on the snow ahead
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        map: textures.lanternPool,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    const beam = new THREE.Mesh(track(new THREE.PlaneGeometry(2.6, 4.4)), beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(x * 0.85, 0.05, 4.2);
    root.add(beam);
  });

  // Main Cab body
  const cabLower = new THREE.Mesh(track(new THREE.BoxGeometry(1.86, 0.72, 1.32)), paintRed);
  cabLower.position.set(0, 1.08, -0.05);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  bodyGroup.add(cabLower);

  const cabUpper = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 0.68, 1.18)), cabGlass);
  cabUpper.position.set(0, 1.72, -0.08);
  cabUpper.castShadow = true;
  bodyGroup.add(cabUpper);

  // Solid red cab corner pillars for crisp silhouette
  const pillarGeo = track(new THREE.BoxGeometry(0.14, 0.7, 0.14));
  [
    [-0.81, 0.44],
    [0.81, 0.44],
    [-0.81, -0.6],
    [0.81, -0.6],
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(pillarGeo, paintRed);
    pillar.position.set(px, 1.72, pz);
    pillar.castShadow = true;
    bodyGroup.add(pillar);
  });

  // Cream cab roof + visor cap
  const roofCap = new THREE.Mesh(track(new THREE.BoxGeometry(1.88, 0.18, 1.32)), creamRoof);
  roofCap.position.set(0, 2.12, -0.08);
  roofCap.castShadow = true;
  bodyGroup.add(roofCap);

  const visor = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.09, 0.34)), paintRed);
  visor.position.set(0, 2.04, 0.62);
  visor.rotation.x = 0.25;
  bodyGroup.add(visor);

  // Side mirrors
  [-1.06, 1.06].forEach((mx) => {
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.05, 0.05)), steelDark);
    arm.position.set(mx * 0.9, 1.56, 0.38);
    bodyGroup.add(arm);
    const mirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.28, 0.18)), chrome);
    mirror.position.set(mx, 1.56, 0.38);
    bodyGroup.add(mirror);
  });

  // 3. Timber cargo bed with side rails & cozy salt sacks
  const bedFloor = new THREE.Mesh(track(new THREE.BoxGeometry(1.86, 0.22, 1.48)), timberBed);
  bedFloor.position.set(0, 0.84, -1.28);
  bedFloor.castShadow = true;
  bedFloor.receiveShadow = true;
  bodyGroup.add(bedFloor);

  [-0.86, 0.86].forEach((sx) => {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.56, 1.48)), timberBed);
    rail.position.set(sx, 1.2, -1.28);
    rail.castShadow = true;
    bodyGroup.add(rail);
  });
  const tailgate = new THREE.Mesh(track(new THREE.BoxGeometry(1.84, 0.42, 0.12)), paintRed);
  tailgate.position.set(0, 1.12, -1.96);
  tailgate.castShadow = true;
  bodyGroup.add(tailgate);

  // Cozy Burlap salt sacks inside truck bed
  const sackMat = track(new THREE.MeshStandardMaterial({ color: 0xdccaa4, roughness: 0.92 }));
  const sackGeo = track(new THREE.BoxGeometry(0.54, 0.26, 0.44));
  [
    [-0.36, 1.08, -1.0],
    [0.32, 1.08, -1.02],
    [0.02, 1.28, -1.1],
  ].forEach(([sx, sy, sz], i) => {
    const sack = new THREE.Mesh(sackGeo, sackMat);
    sack.position.set(sx, sy, sz);
    sack.rotation.y = (i - 1) * 0.28;
    sack.castShadow = true;
    bodyGroup.add(sack);
  });

  // Tail brake lights
  const tailGeo = track(new THREE.BoxGeometry(0.32, 0.16, 0.08));
  [-0.64, 0.64].forEach((tx) => {
    const tl = new THREE.Mesh(tailGeo, brakeLightsMat);
    tl.position.set(tx, 0.82, -2.02);
    bodyGroup.add(tl);
  });

  // 4. Upgradeable Rear Salt Spreader Hopper
  const saltHopperGroup = new THREE.Group();
  saltHopperGroup.position.set(0, 1.25, -1.58);
  const hopperBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.52, 0.28, 0.66, 8)), yellowBlade);
  hopperBody.castShadow = true;
  saltHopperGroup.add(hopperBody);
  const saltCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 8)), steelDark);
  saltCap.position.y = 0.34;
  saltHopperGroup.add(saltCap);
  const spinnerChute = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 8)), steelDark);
  spinnerChute.position.set(0, -0.45, -0.42);
  saltHopperGroup.add(spinnerChute);
  const saltSpinner = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 10)), chrome);
  saltSpinner.position.set(0, -0.68, -0.42);
  saltHopperGroup.add(saltSpinner);
  saltHopperGroup.visible = false;
  bodyGroup.add(saltHopperGroup);

  // 5. Chrome exhaust stacks (grow with Turbo upgrade!)
  const turboExhaustGroup = new THREE.Group();
  const stackGeo = track(new THREE.CylinderGeometry(0.085, 0.095, 1.45, 10));
  const flameGeo = track(new THREE.ConeGeometry(0.11, 0.42, 8));
  const stackLeft = new THREE.Mesh(stackGeo, chrome);
  stackLeft.position.set(-0.98, 1.68, -0.62);
  stackLeft.castShadow = true;
  turboExhaustGroup.add(stackLeft);

  const stackRight = new THREE.Mesh(stackGeo, chrome);
  stackRight.position.set(0.98, 1.68, -0.62);
  stackRight.castShadow = true;
  turboExhaustGroup.add(stackRight);

  const boostGlowLeft = new THREE.Mesh(flameGeo, boostGlowMat);
  boostGlowLeft.position.set(-0.98, 2.55, -0.62);
  turboExhaustGroup.add(boostGlowLeft);

  const boostGlowRight = new THREE.Mesh(flameGeo, boostGlowMat);
  boostGlowRight.position.set(0.98, 2.55, -0.62);
  turboExhaustGroup.add(boostGlowRight);

  bodyGroup.add(turboExhaustGroup);

  // 6. Rotating Amber Rooftop Beacon (+ extra Golden Beacon with upgrade!)
  const beaconBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 12)), steelDark);
  beaconBase.position.set(0, 2.26, -0.05);
  bodyGroup.add(beaconBase);

  const beaconArm = new THREE.Group();
  beaconArm.position.set(0, 2.38, -0.05);
  const beaconLight = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 12)), beaconAmberMat);
  beaconArm.add(beaconLight);
  const rotorBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.08, 0.08)), chrome);
  rotorBar.position.y = 0.02;
  beaconArm.add(rotorBar);
  bodyGroup.add(beaconArm);

  const extraBeacon = new THREE.Group();
  [-0.58, 0.58].forEach((bx) => {
    const bBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.15, 0.1, 10)), steelDark);
    bBase.position.set(bx, 2.24, -0.05);
    extraBeacon.add(bBase);
    const bDome = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 10, 8)), beaconAmberMat);
    bDome.position.set(bx, 2.34, -0.05);
    extraBeacon.add(bDome);
  });
  extraBeacon.visible = false;
  bodyGroup.add(extraBeacon);

  // 7. Heavy treaded wheels with silver hubs
  const tireGeo = track(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 16));
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 10));
  hubGeo.rotateZ(Math.PI / 2);
  const capGeo = track(new THREE.BoxGeometry(0.38, 0.08, 0.36));

  const makeWheelMesh = () => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, rubber);
    tire.castShadow = true;
    g.add(tire);
    const hub = new THREE.Mesh(hubGeo, chrome);
    g.add(hub);
    const spoke = new THREE.Mesh(capGeo, steelDark);
    g.add(spoke);
    return g;
  };

  const frontWheels: THREE.Group[] = [];
  [-0.92, 0.92].forEach((wx) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.46, 1.05);
    const w = makeWheelMesh();
    pivot.add(w);
    root.add(pivot);
    frontWheels.push(pivot);
  });

  const rearWheels: THREE.Mesh[] = [];
  [-0.94, 0.94].forEach((wx) => {
    const w = makeWheelMesh();
    w.position.set(wx, 0.46, -1.12);
    root.add(w);
    rearWheels.push(w as unknown as THREE.Mesh);
  });

  // 8. Curved Safety-Yellow Hydraulic Snowplow Blade (ExtrudeGeometry with smooth bevel!)
  const plowBladeGroup = new THREE.Group();
  plowBladeGroup.position.set(0, 0.48, 2.02);

  // Hydraulic push frame arms
  [-0.58, 0.58].forEach((ax) => {
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.14, 0.72)), steelDark);
    arm.position.set(ax, -0.02, -0.32);
    arm.castShadow = true;
    plowBladeGroup.add(arm);
  });
  const liftBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.12, 0.12)), steelDark);
  liftBar.position.set(0, 0.2, -0.14);
  plowBladeGroup.add(liftBar);

  // Curved plow blade cross-section extruded along width X
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.44);
  bladeShape.lineTo(0.24, -0.44);
  bladeShape.quadraticCurveTo(0.12, 0.05, 0.42, 0.48);
  bladeShape.lineTo(0.22, 0.56);
  bladeShape.quadraticCurveTo(-0.08, 0.06, 0, -0.44);

  const bladeGeo = track(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 2.7,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    })
  );
  // Center along X and orient so concave scoop faces +Z (forward)
  bladeGeo.translate(0, 0, -1.35);
  bladeGeo.rotateY(Math.PI / 2);

  const bladeMesh = new THREE.Mesh(bladeGeo, yellowBlade);
  bladeMesh.position.set(0, 0.06, 0.05);
  bladeMesh.castShadow = true;
  bladeMesh.receiveShadow = true;
  plowBladeGroup.add(bladeMesh);

  // Dark steel bottom scraper edge welded flush along bottom of blade
  const edgeStrip = new THREE.Mesh(track(new THREE.BoxGeometry(2.74, 0.12, 0.18)), steelDark);
  edgeStrip.position.set(0, -0.44, -0.1);
  bladeMesh.add(edgeStrip);

  // High-visibility safety stripe markers welded solidly onto the outer blade tips
  [-1.32, 1.32].forEach((tx) => {
    const bracket = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.14, 0.18)), steelDark);
    bracket.position.set(tx, 0.48, -0.26);
    bladeMesh.add(bracket);
    const marker = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 6)), paintRed);
    marker.position.set(tx, 0.76, -0.26);
    bladeMesh.add(marker);
    const tip = new THREE.Mesh(track(new THREE.SphereGeometry(0.06, 8, 6)), beaconAmberMat);
    tip.position.set(tx, 1.06, -0.26);
    bladeMesh.add(tip);
  });

  // Subtle slight snowplow angle for realism
  plowBladeGroup.rotation.y = 0.06;
  root.add(plowBladeGroup);

  // Upgrade visual sync
  const applyUpgrades = (upgrades: UpgradeLevels) => {
    // Blade widens proportionally with upgrade level!
    const targetBladeScaleX = 1.0 + upgrades.blade * 0.31;
    bladeMesh.scale.set(targetBladeScaleX, 1.0 + upgrades.blade * 0.05, 1.0);

    // Salt spreader hopper unlocks and scales at Salt lvl >= 1
    saltHopperGroup.visible = upgrades.salt > 0;
    const saltScale = 0.85 + upgrades.salt * 0.14;
    saltHopperGroup.scale.setScalar(saltScale);

    // Turbo exhaust stacks grow taller
    const exhScale = 0.85 + upgrades.engine * 0.16;
    turboExhaustGroup.scale.set(1, exhScale, 1);

    // Dual golden beacons unlock at Beacon lvl >= 1
    extraBeacon.visible = upgrades.beacon > 0;
  };

  const updateVisuals = (
    dt: number,
    time: number,
    wheelSpin: number,
    steerAngle: number,
    squashY: number,
    rollAngle: number,
    pitchAngle: number,
    isBrakingOrDrifting: boolean,
    boostActive: boolean,
    saltLevel: number
  ) => {
    // Squash-and-stretch + suspension body roll/pitch
    const invXZ = 1 / Math.sqrt(Math.max(0.75, squashY));
    bodyGroup.scale.set(invXZ, squashY, invXZ);
    bodyGroup.rotation.z = rollAngle;
    bodyGroup.rotation.x = pitchAngle;

    // Gentle engine idle rumble
    bodyGroup.position.y = Math.sin(time * 24) * 0.012;

    // Rotate wheels & steer front pivots
    for (let i = 0; i < frontWheels.length; i++) {
      frontWheels[i].rotation.y = steerAngle;
      frontWheels[i].children[0].rotation.x = wheelSpin;
    }
    for (let i = 0; i < rearWheels.length; i++) {
      rearWheels[i].rotation.x = wheelSpin;
    }

    // Rotate amber beacon
    beaconArm.rotation.y += dt * 7.5;

    // Spin rear salt spreader disc
    if (saltLevel > 0) {
      saltSpinner.rotation.y += dt * 11;
    }

    // Brake / drift tail light glow
    brakeLightsMat.emissiveIntensity = isBrakingOrDrifting ? 2.8 : 0.7;

    // Boost exhaust flames
    if (boostActive) {
      boostGlowMat.opacity = 0.88;
      const flicker = 0.85 + Math.sin(time * 48) * 0.25;
      boostGlowLeft.scale.set(1, flicker * 1.3, 1);
      boostGlowRight.scale.set(1, flicker * 1.3, 1);
    } else {
      boostGlowMat.opacity = Math.max(0, boostGlowMat.opacity - dt * 6);
    }
  };

  return {
    root,
    bodyGroup,
    plowBladeGroup,
    bladeMesh,
    saltHopperGroup,
    saltSpinner,
    turboExhaustGroup,
    extraBeacon,
    beaconLight,
    beaconArm,
    boostGlowLeft,
    boostGlowRight,
    frontWheels,
    rearWheels,
    brakeLightsMat,
    applyUpgrades,
    updateVisuals,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
