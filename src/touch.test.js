import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveIntent, stickVector } from './touch.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`);

test('the joystick clamps to the rim, keeps partial pushes analog and ignores the dead zone', () => {
  const out = stickVector(3, -4); // far outside the pad, up and to the right
  near(Math.hypot(out.x, out.y), 1);
  near(out.move.fwd, 0.8); // screen-up is forward
  near(out.move.right, 0.6);

  assert.deepEqual(stickVector(0, 0.5).move, { fwd: -0.5, right: 0 });
  assert.deepEqual(stickVector(0.05, 0.05).move, { fwd: 0, right: 0 });
});

test('move intent is never longer than 1 and only a stick pushed past 80% sprints', () => {
  const diagonal = moveIntent(1, 1, null); // W + D
  near(Math.hypot(diagonal.fwd, diagonal.right), 1);
  assert.equal(diagonal.touchSprint, false);

  const half = moveIntent(0, 0, { fwd: 0.5, right: 0 });
  assert.deepEqual(half, { fwd: 0.5, right: 0, touchSprint: false });

  const full = moveIntent(0, 0, { fwd: 0.8, right: 0.6 });
  near(Math.hypot(full.fwd, full.right), 1);
  assert.equal(full.touchSprint, true);

  const both = moveIntent(1, 0, { fwd: 1, right: 0 }); // W held while pushing the stick forward
  near(both.fwd, 1);

  assert.deepEqual(moveIntent(0, 0, { fwd: 0, right: 0 }), { fwd: 0, right: 0, touchSprint: false });
});
