import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCollision, TOWN_RADIUS } from './collision.js';

test('pushes hero out of center well', () => {
  const res = resolveCollision(0.2, 0.2);
  assert.ok(Math.hypot(res.x, res.z) >= 1.34);
});

test('pushes hero out of the inn', () => {
  const res = resolveCollision(0, -6.5);
  assert.ok(Math.abs(res.x) >= 2.5 || Math.abs(res.z - -7) >= 2.0);
});

test('clamps hero within town radius', () => {
  const res = resolveCollision(30, 0);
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
