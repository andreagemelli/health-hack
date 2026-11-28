import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCollision, getGroundHeight, isWalkable, hasClearPath, TOWN_RADIUS, RIVER_NORTH_BANK, RIVER_SOUTH_BANK, RIVER_Z } from './collision.js';

test('pushes hero out of center well', () => {
  const res = resolveCollision(0.2, 0.2);
  assert.ok(Math.hypot(res.x, res.z) >= 1.34);
});

test('pushes hero out of the inn', () => {
  const res = resolveCollision(0, -6.5);
  assert.ok(Math.abs(res.x) >= 2.5 || Math.abs(res.z - -7) >= 2.0);
});

test('clamps hero within town radius', () => {
  const res = resolveCollision(60, 0);
  assert.ok(Math.hypot(res.x, res.z) <= TOWN_RADIUS + 0.001);
});

test('pushes hero out of lantern posts, Gus NPC, and dungeon portal', () => {
  const lantern = resolveCollision(4.5, 3.2);
  assert.ok(Math.hypot(lantern.x - 4.5, lantern.z - 3.2) >= 0.44);

  const gus = resolveCollision(2.6, -5.0);
  assert.ok(Math.hypot(gus.x - 2.6, gus.z - -5.0) >= 0.69);

  const portal = resolveCollision(7.5, -3.5);
  assert.ok(Math.abs(portal.x - 7.5) >= 1.49 || Math.abs(portal.z - -3.5) >= 0.69);
});

test('blocks hero from walking or jumping into Clearwater Brook, but allows stone bridge and stepping stones', () => {
  // Ground-level block on north side
  const north = resolveCollision(-5, 16.0, 0);
  assert.equal(north.z, RIVER_NORTH_BANK);

  // Airborne block away from stepping stones (prevents mid-river snap teleport!)
  const air = resolveCollision(-5, 16.2, 1.5);
  assert.equal(air.z, RIVER_NORTH_BANK);

  // Ground-level block on south side
  const south = resolveCollision(-5, 19.0, 0);
  assert.equal(south.z, RIVER_SOUTH_BANK);

  // Stone bridge is smoothly walkable
  const bridge = resolveCollision(0, RIVER_Z, 0.45);
  assert.equal(bridge.x, 0);
  assert.equal(bridge.z, RIVER_Z);
  assert.equal(getGroundHeight(0, RIVER_Z, 0.2), 0.45);

  // Stepping stones are landable
  assert.equal(getGroundHeight(6.5, RIVER_Z, 0.5), 0.42);
  assert.equal(getGroundHeight(9.5, RIVER_Z, 0.7), 0.62);
});

test('allows standing on climbable platforms when jumping high enough', () => {
  assert.equal(getGroundHeight(0, 0, 0.8), 0.68); // fountain rim
  assert.equal(getGroundHeight(-16, -11.2, 1.3), 1.2); // watchtower ledge 1
  const onRoof = resolveCollision(0, -7, 3.2);
  assert.equal(onRoof.x, 0);
  assert.equal(onRoof.z, -7);
});

test('isWalkable and hasClearPath reject obstacles and river crossings for NPCs', () => {
  assert.equal(isWalkable(0, 4), true); // open plaza
  assert.equal(isWalkable(0, -7), false); // inside tavern
  assert.equal(isWalkable(5, RIVER_Z), false); // inside river
  assert.equal(hasClearPath(-3, 4, 3, 4), true); // clear south plaza path
  assert.equal(hasClearPath(-4, -7, 4, -7), false); // straight through tavern
  assert.equal(hasClearPath(-5, 12, -5, 22), false); // straight through river
});
