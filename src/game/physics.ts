import { BUILDING_COLLIDERS, pointNearGarage, pointOnIce, SPAWN_POSE, TOWN_BOUND } from './townLayout';
import { calculateComboMultiplier } from './rules';
import { InputState, TruckState, TruckStats } from './types';

export const TRUCK_RADIUS = 1.18;
export const PLOW_FORWARD_OFFSET = 2.05;

export function createInitialTruckState(): TruckState {
  return {
    x: SPAWN_POSE.x,
    z: SPAWN_POSE.z,
    vx: 0,
    vz: 0,
    angle: SPAWN_POSE.angle,
    angularVel: 0,
    steerAngle: 0,
    speed: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    wheelSpin: 0,
    isDrifting: false,
    driftCharge: 0,
    driftIntensity: 0,
    boostTimer: 0,
    comboCount: 0,
    comboMultiplier: 1,
    comboTimer: 0,
    comboPoints: 0,
    lastComboTick: 0,
    maxCombo: 1,
    onIce: false,
    inGarage: false,
    plowSnowDepth: 0,
    squashY: 1,
    rollAngle: 0,
    pitchAngle: 0,
  };
}

export interface PhysicsStepEvents {
  collided: boolean;
  collisionSpeed: number;
  boostTriggered: boolean;
  comboTierUp: boolean;
  comboBanked: number;
  comboBankedMultiplier: number;
}

export function stepTruckPhysics(
  truck: TruckState,
  input: InputState,
  stats: TruckStats,
  dt: number,
  snowDepthUnderTruck: number
): PhysicsStepEvents {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  const events: PhysicsStepEvents = {
    collided: false,
    collisionSpeed: 0,
    boostTriggered: false,
    comboTierUp: false,
    comboBanked: 0,
    comboBankedMultiplier: 1,
  };

  const fx = Math.sin(truck.angle);
  const fz = Math.cos(truck.angle);
  const rx = Math.cos(truck.angle);
  const rz = -Math.sin(truck.angle);

  truck.onIce = pointOnIce(truck.x, truck.z);
  truck.inGarage = pointNearGarage(truck.x, truck.z);
  truck.plowSnowDepth = snowDepthUnderTruck;

  const throttle = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  // Left turns counter-clockwise (+angle), Right turns clockwise (-angle) in right-handed Y-up (0 = +Z, +PI/2 = +X)
  const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);

  // Smooth front wheel steering angle
  const targetSteer = steerInput * 0.55;
  truck.steerAngle += (targetSteer - truck.steerAngle) * (1 - Math.exp(-14 * clampedDt));

  // Decompose current velocity into truck forward & lateral axes
  let fwdSpeed = truck.vx * fx + truck.vz * fz;
  let latSpeed = truck.vx * rx + truck.vz * rz;

  // Snow resistance slows the truck slightly until cleared or upgraded with Salt Spreader
  const snowSlow = Math.min(0.28, snowDepthUnderTruck * stats.snowDragFactor);
  const boostBonus = truck.boostTimer > 0 ? stats.boostPower : 0;
  const effectiveMaxSpeed = stats.maxSpeed * (1 - snowSlow) + boostBonus;

  if (truck.boostTimer > 0) {
    truck.boostTimer = Math.max(0, truck.boostTimer - clampedDt);
  }

  // Forward acceleration / reverse / braking
  if (throttle > 0) {
    const pushAccel = stats.accel * (truck.boostTimer > 0 ? 1.45 : 1.0);
    fwdSpeed += pushAccel * clampedDt;
    if (fwdSpeed > effectiveMaxSpeed) {
      fwdSpeed += (effectiveMaxSpeed - fwdSpeed) * (1 - Math.exp(-5 * clampedDt));
    }
  } else if (throttle < 0) {
    const revAccel = fwdSpeed > 0.5 ? stats.accel * 1.45 : stats.accel * 0.75;
    fwdSpeed -= revAccel * clampedDt;
    const maxRev = -effectiveMaxSpeed * 0.52;
    if (fwdSpeed < maxRev) fwdSpeed = maxRev;
  } else {
    // Natural rolling friction in snow
    const drag = Math.exp(-(2.4 + snowSlow * 4) * clampedDt);
    fwdSpeed *= drag;
    if (Math.abs(fwdSpeed) < 0.08) fwdSpeed = 0;
  }

  // Determine drifting state
  const wantsDrift = input.drift && Math.abs(fwdSpeed) > 3.2;
  const wasDrifting = truck.isDrifting;
  truck.isDrifting = wantsDrift || (truck.onIce && Math.abs(latSpeed) > 2.2);

  // Turning rate scales with speed and reverses neatly when backing up
  const speedRatio = Math.min(1, Math.abs(fwdSpeed) / 5.5);
  const dirSign = fwdSpeed >= -0.2 ? 1 : -1;
  const driftTurnBoost = truck.isDrifting ? 1.42 : 1.0;
  const targetAngVel = steerInput * stats.turnRate * driftTurnBoost * speedRatio * dirSign;

  truck.angularVel += (targetAngVel - truck.angularVel) * (1 - Math.exp(-11 * clampedDt));
  truck.angle += truck.angularVel * clampedDt;

  // Kick tail slightly outward into a playful controllable slide when drifting
  if (wantsDrift && steerInput !== 0) {
    latSpeed += -steerInput * 4.8 * clampedDt;
  }

  // Lateral grip: lower when drifting or on ice so the tail glides smoothly
  const grip = truck.onIce
    ? 1.15
    : truck.isDrifting
      ? stats.driftGrip
      : 7.4;
  latSpeed *= Math.exp(-grip * clampedDt);

  // Trigger drift-release mini boost when releasing a charged drift!
  if (wasDrifting && !truck.isDrifting && truck.driftCharge >= 0.65) {
    truck.boostTimer = stats.boostDuration;
    truck.squashY = 0.88;
    events.boostTriggered = true;
    fwdSpeed = Math.max(fwdSpeed + stats.boostPower * 0.65, effectiveMaxSpeed * 0.92);
  }

  // Drift charge accumulation
  if (truck.isDrifting && Math.abs(fwdSpeed) > 3.5 && (Math.abs(latSpeed) > 0.7 || Math.abs(steerInput) > 0)) {
    truck.driftCharge = Math.min(1.6, truck.driftCharge + clampedDt);
    truck.driftIntensity += (1 - truck.driftIntensity) * (1 - Math.exp(-10 * clampedDt));
  } else {
    truck.driftCharge = Math.max(0, truck.driftCharge - clampedDt * 2.2);
    truck.driftIntensity += (0 - truck.driftIntensity) * (1 - Math.exp(-12 * clampedDt));
  }

  // Recombine velocity vectors along new orientation
  const nfx = Math.sin(truck.angle);
  const nfz = Math.cos(truck.angle);
  const nrx = Math.cos(truck.angle);
  const nrz = -Math.sin(truck.angle);

  truck.vx = nfx * fwdSpeed + nrx * latSpeed;
  truck.vz = nfz * fwdSpeed + nrz * latSpeed;

  // Integrate position
  truck.x += truck.vx * clampedDt;
  truck.z += truck.vz * clampedDt;

  // Resolve building AABB collisions with smooth wall sliding
  for (let i = 0; i < BUILDING_COLLIDERS.length; i++) {
    const box = BUILDING_COLLIDERS[i];
    const closestX = Math.max(box.minX, Math.min(truck.x, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(truck.z, box.maxZ));
    const dx = truck.x - closestX;
    const dz = truck.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < TRUCK_RADIUS * TRUCK_RADIUS) {
      let nx = 0;
      let nz = 0;
      let overlap = 0;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        nx = dx / dist;
        nz = dz / dist;
        overlap = TRUCK_RADIUS - dist;
      } else {
        // Inside AABB center fallback — push out nearest face
        const dLeft = Math.abs(truck.x - box.minX);
        const dRight = Math.abs(box.maxX - truck.x);
        const dTop = Math.abs(truck.z - box.minZ);
        const dBottom = Math.abs(box.maxZ - truck.z);
        const minFace = Math.min(dLeft, dRight, dTop, dBottom);
        if (minFace === dLeft) {
          nx = -1;
          overlap = dLeft + TRUCK_RADIUS;
        } else if (minFace === dRight) {
          nx = 1;
          overlap = dRight + TRUCK_RADIUS;
        } else if (minFace === dTop) {
          nz = -1;
          overlap = dTop + TRUCK_RADIUS;
        } else {
          nz = 1;
          overlap = dBottom + TRUCK_RADIUS;
        }
      }

      truck.x += nx * overlap;
      truck.z += nz * overlap;

      const vn = truck.vx * nx + truck.vz * nz;
      if (vn < 0) {
        if (-vn > 3.0) {
          events.collided = true;
          events.collisionSpeed = -vn;
          truck.squashY = 0.86;
        }
        // Soft elastic bounce + slide so the truck never gets stuck on walls
        truck.vx -= (1 + 0.35) * vn * nx;
        truck.vz -= (1 + 0.35) * vn * nz;
        truck.vx *= 0.88;
        truck.vz *= 0.88;
      }
    }
  }

  // Clamp to town perimeter fence
  if (truck.x < -TOWN_BOUND) {
    truck.x = -TOWN_BOUND;
    if (truck.vx < -2.5) {
      events.collided = true;
      events.collisionSpeed = -truck.vx;
    }
    truck.vx = Math.abs(truck.vx) * 0.3;
  } else if (truck.x > TOWN_BOUND) {
    truck.x = TOWN_BOUND;
    if (truck.vx > 2.5) {
      events.collided = true;
      events.collisionSpeed = truck.vx;
    }
    truck.vx = -Math.abs(truck.vx) * 0.3;
  }

  if (truck.z < -TOWN_BOUND) {
    truck.z = -TOWN_BOUND;
    if (truck.vz < -2.5) {
      events.collided = true;
      events.collisionSpeed = -truck.vz;
    }
    truck.vz = Math.abs(truck.vz) * 0.3;
  } else if (truck.z > TOWN_BOUND) {
    truck.z = TOWN_BOUND;
    if (truck.vz > 2.5) {
      events.collided = true;
      events.collisionSpeed = truck.vz;
    }
    truck.vz = -Math.abs(truck.vz) * 0.3;
  }

  truck.forwardSpeed = fwdSpeed;
  truck.lateralSpeed = latSpeed;
  truck.speed = Math.hypot(truck.vx, truck.vz);
  truck.wheelSpin += (fwdSpeed * clampedDt) / 0.45;

  // Expressive body squash/roll/pitch spring-back
  truck.squashY += (1 - truck.squashY) * (1 - Math.exp(-10 * clampedDt));
  const targetRoll = Math.max(-0.14, Math.min(0.14, -latSpeed * 0.025 + truck.angularVel * 0.025));
  truck.rollAngle += (targetRoll - truck.rollAngle) * (1 - Math.exp(-12 * clampedDt));
  const targetPitch = throttle * -0.032 + (truck.boostTimer > 0 ? -0.045 : 0);
  truck.pitchAngle += (targetPitch - truck.pitchAngle) * (1 - Math.exp(-10 * clampedDt));

  // Combo timer decay & banking
  if (truck.comboTimer > 0) {
    truck.comboTimer -= clampedDt;
    if (truck.comboTimer <= 0) {
      if (truck.comboPoints >= 10) {
        events.comboBanked = Math.round(truck.comboPoints * truck.comboMultiplier * 0.35);
        events.comboBankedMultiplier = truck.comboMultiplier;
      }
      truck.comboPoints = 0;
      truck.comboMultiplier = 1;
      truck.comboCount = 0;
      truck.comboTimer = 0;
    }
  }

  return events;
}

export function addDriftComboPoints(
  truck: TruckState,
  amount: number,
  comboRate: number
): boolean {
  if (amount <= 0) return false;
  const prevMult = truck.comboMultiplier;
  truck.comboPoints += amount * comboRate;
  truck.comboCount++;
  truck.comboTimer = 2.6; // Generous window to link corners together!
  const nextMult = calculateComboMultiplier(truck.comboPoints);
  truck.comboMultiplier = nextMult;
  if (nextMult > truck.maxCombo) {
    truck.maxCombo = nextMult;
  }
  return nextMult > prevMult;
}

export function getPlowBladeWorldCenter(truck: TruckState): { x: number; z: number } {
  return {
    x: truck.x + Math.sin(truck.angle) * PLOW_FORWARD_OFFSET,
    z: truck.z + Math.cos(truck.angle) * PLOW_FORWARD_OFFSET,
  };
}

export function getSaltSpreaderWorldCenter(truck: TruckState): { x: number; z: number } {
  return {
    x: truck.x - Math.sin(truck.angle) * 1.9,
    z: truck.z - Math.cos(truck.angle) * 1.9,
  };
}
