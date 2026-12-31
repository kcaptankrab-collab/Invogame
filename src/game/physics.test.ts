import test from 'node:test';
import assert from 'node:assert/strict';
import { addDriftComboPoints, createInitialTruckState, stepTruckPhysics } from './physics';
import { createInitialUpgrades, deriveTruckStats } from './rules';
import { BUILDING_COLLIDERS, pointInRoad, SPAWN_POSE } from './townLayout';

test('spawn pose sits on an open road with clear forward lane', () => {
  assert.ok(pointInRoad(SPAWN_POSE.x, SPAWN_POSE.z) !== null, 'Spawn must be on a road');
  assert.ok(
    pointInRoad(SPAWN_POSE.x + Math.sin(SPAWN_POSE.angle) * 6, SPAWN_POSE.z + Math.cos(SPAWN_POSE.angle) * 6) !== null,
    'Forward lane ahead of spawn must be open road'
  );
});

test('holding forward accelerates truck along its facing heading', () => {
  const truck = createInitialTruckState();
  const stats = deriveTruckStats(createInitialUpgrades());
  const startX = truck.x;

  for (let i = 0; i < 40; i++) {
    stepTruckPhysics(truck, { forward: true, backward: false, left: false, right: false, drift: false }, stats, 0.03, 0.5);
  }

  assert.ok(truck.x > startX + 3, 'Truck should drive forward along +X');
  assert.ok(truck.speed > 5, 'Truck should have meaningful forward speed');
});

test('holding drift while turning builds drift charge and releasing triggers boost', () => {
  const truck = createInitialTruckState();
  const stats = deriveTruckStats(createInitialUpgrades());

  // Build speed
  for (let i = 0; i < 35; i++) {
    stepTruckPhysics(truck, { forward: true, backward: false, left: false, right: false, drift: false }, stats, 0.03, 0.2);
  }

  // Drift around a corner for ~0.9s
  for (let i = 0; i < 30; i++) {
    stepTruckPhysics(truck, { forward: true, backward: false, left: true, right: false, drift: true }, stats, 0.03, 0.2);
  }

  assert.equal(truck.isDrifting, true);
  assert.ok(truck.driftCharge >= 0.65, `Expected driftCharge >= 0.65, got ${truck.driftCharge}`);

  // Release drift
  const releaseEvents = stepTruckPhysics(
    truck,
    { forward: true, backward: false, left: false, right: false, drift: false },
    stats,
    0.03,
    0.2
  );
  assert.equal(releaseEvents.boostTriggered, true);
  assert.ok(truck.boostTimer > 0);
});

test('drift combo banks points cleanly when timer expires', () => {
  const truck = createInitialTruckState();
  const stats = deriveTruckStats(createInitialUpgrades());

  const tierUp = addDriftComboPoints(truck, 15, stats.driftComboRate);
  assert.equal(tierUp, true);
  assert.equal(truck.comboMultiplier, 2);

  let banked = 0;
  for (let i = 0; i < 120; i++) {
    const ev = stepTruckPhysics(truck, { forward: false, backward: false, left: false, right: false, drift: false }, stats, 0.04, 0.1);
    banked += ev.comboBanked;
  }

  assert.ok(banked > 0, 'Expected combo points to bank when timer expires');
  assert.equal(truck.comboMultiplier, 1);
  assert.equal(truck.comboPoints, 0);
});

test('truck collides softly and slides outside building AABBs', () => {
  const truck = createInitialTruckState();
  const stats = deriveTruckStats(createInitialUpgrades());
  const clockBox = BUILDING_COLLIDERS[0];

  // Place truck directly aiming into the clock tower base
  truck.x = clockBox.minX - 0.8;
  truck.z = 0;
  truck.angle = Math.PI / 2;
  truck.vx = 10;
  truck.vz = 0;

  const ev = stepTruckPhysics(truck, { forward: true, backward: false, left: false, right: false, drift: false }, stats, 0.04, 0);
  assert.equal(ev.collided, true);
  assert.ok(truck.x < clockBox.minX, 'Truck must remain pushed outside the clock tower AABB');
});
