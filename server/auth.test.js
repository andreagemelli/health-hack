import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

// auth.js refuses to load without a secret; set one before importing it.
process.env.AUTH_SECRET ??= 'test-only-secret';
const { createAuthStore, signToken, verifyToken } = await import('./auth.js');

const forge = (data, secret = process.env.AUTH_SECRET) => {
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  return `${payload}.${crypto.createHmac('sha256', secret).update(payload).digest('base64url')}`;
};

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

test('/me path: a fresh token resolves to the registered user', () => {
  const auth = createAuthStore();
  const { token } = auth.register('Bob', 'secret123', { focus: 'strength' });
  const payload = verifyToken(token);
  assert.equal(auth.getUser(payload.username).focus, 'strength');
});

test('tampered token is rejected', () => {
  const [, sig] = signToken('Bob').split('.');
  const payload = Buffer.from(JSON.stringify({ u: 'Admin', iat: Date.now() })).toString('base64url');
  assert.equal(verifyToken(`${payload}.${sig}`), null);
});

test('token signed with another secret is rejected', () => {
  assert.equal(verifyToken(forge({ u: 'Bob', iat: Date.now() }, 'health-hack-dev-secret')), null);
});

test('malformed tokens are rejected', () => {
  for (const t of [undefined, '', 'abc', '.', 'a.b.c', forge('not-an-object'), forge({ iat: Date.now() })]) {
    assert.equal(verifyToken(t), null, String(t));
  }
});

test('expired token is rejected', () => {
  const eightDaysAgo = Date.now() - 8 * 24 * 60 * 60 * 1000;
  assert.equal(verifyToken(forge({ u: 'Bob', iat: eightDaysAgo })), null);
  assert.equal(verifyToken(forge({ u: 'Bob' })), null);
  assert.deepEqual(verifyToken(forge({ u: 'Bob', iat: Date.now() - 60_000 })), { username: 'Bob' });
});

test('register persists validated hero model, starter gear, and pace', () => {
  const auth = createAuthStore();
  const res = auth.register('Lyra', 'secret123', {
    color: '#93c47d',
    model: 'mage',
    head: 'leather_cap',
    cape: '',
    focus: 'mind',
    sleep: 'short',
    activity: 'light',
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.user, {
    username: 'Lyra',
    color: '#93c47d',
    model: 'mage',
    head: 'leather_cap',
    cape: '',
    focus: 'mind',
    sleep: 'short',
    activity: 'light',
  });

  // Invalid customization values fall back safely
  const fallback = auth.register('Orin', 'secret123', {
    model: 'dragon',
    head: 'crown',
    cape: 'ember',
    activity: 'extreme',
  });
  assert.equal(fallback.ok, true);
  assert.equal(fallback.user.model, 'knight');
  assert.equal(fallback.user.head, '');
  assert.equal(fallback.user.cape, 'traveler');
  assert.equal(fallback.user.activity, 'moderate');
});
