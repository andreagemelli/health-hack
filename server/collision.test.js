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
