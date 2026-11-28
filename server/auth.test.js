import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAuthStore, verifyToken } from './auth.js';

test('register rejects duplicate usernames with 409', () => {
  const auth = createAuthStore();
  const first = auth.register('Danny', 'secret123', { color: '#6fa8dc' });
  assert.equal(first.ok, true);
  assert.ok(first.token);

  const dup = auth.register('danny', 'otherpass');
  assert.equal(dup.ok, false);
  assert.equal(dup.status, 409);
});

test('login verifies password and returns valid token', () => {
  const auth = createAuthStore();
  auth.register('Alice', 'hunter2');

  const bad = auth.login('Alice', 'wrong');
  assert.equal(bad.ok, false);
  assert.equal(bad.status, 401);

  const good = auth.login('Alice', 'hunter2');
  assert.equal(good.ok, true);
  assert.deepEqual(verifyToken(good.token), { username: 'Alice' });
});
