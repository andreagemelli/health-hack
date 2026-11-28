import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCollision, getGroundHeight, isWalkable, hasClearPath, TOWN_RADIUS } from './collision.js';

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

test('blocks hero from walking into full-length Seine river, but allows both bridges', () => {
  const river = resolveCollision(4, 19.0, 0);
  assert.ok(Math.abs(river.z - (18.5 + 4 * Math.tan(0.15))) >= 3.2);

  // Far west & far east river also blocks (no dead-end river)
  const farWest = resolveCollision(-35, 18.5 + -35 * Math.tan(0.15), 0);
  assert.ok(Math.abs(farWest.z - (18.5 + -35 * Math.tan(0.15))) >= 3.2);

  const bridge = resolveCollision(0, 18.5, 0.48);
  assert.equal(bridge.x, 0);
  assert.equal(bridge.z, 18.5);
  assert.equal(getGroundHeight(0, 18.5, 0.2), 0.48);

  const eastBridge = resolveCollision(20, 21.5, 0.48);
  assert.equal(eastBridge.x, 20);
  assert.equal(eastBridge.z, 21.5);
});

test('allows standing on climbable platforms when jumping high enough', () => {
  assert.equal(getGroundHeight(0, 0, 0.8), 0.72); // fountain rim
  assert.equal(getGroundHeight(-16, -12.2, 1.3), 1.25); // watchtower ledge 1
  const onRoof = resolveCollision(0, -7, 3.2);
  assert.equal(onRoof.x, 0);
  assert.equal(onRoof.z, -7);
});

test('isWalkable and hasClearPath reject obstacles and river crossings for NPCs', () => {
  assert.equal(isWalkable(0, 4), true); // open plaza
  assert.equal(isWalkable(0, -7), false); // inside tavern
  assert.equal(isWalkable(4, 19.0), false); // inside river
  assert.equal(hasClearPath(-3, 4, 3, 4), true); // clear south plaza path
  assert.equal(hasClearPath(-4, -7, 4, -7), false); // straight through tavern
});
