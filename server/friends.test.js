import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFriendsStore } from './friends.js';

test('sendRequest, acceptRequest, declineRequest, and removeFriend work symmetrically', () => {
  const store = createFriendsStore();

  // Cannot add self
  assert.equal(store.sendRequest('Alice', 'alice').ok, false);

  // Send request
  const req = store.sendRequest('Alice', 'Bob');
  assert.equal(req.ok, true);
  assert.equal(req.status, 'pending');
  assert.deepEqual(store.list('Alice').outgoing, ['Bob']);
  assert.deepEqual(store.list('Bob').incoming, ['Alice']);

  // Duplicate request rejected
  assert.equal(store.sendRequest('Alice', 'Bob').ok, false);

  // Accept connects both sides
  const acc = store.acceptRequest('Bob', 'Alice');
  assert.equal(acc.ok, true);
  assert.equal(store.areFriends('Alice', 'Bob'), true);
  assert.equal(store.areFriends('bob', 'alice'), true);
  assert.deepEqual(store.list('Alice').friends, ['Bob']);
  assert.deepEqual(store.list('Bob').friends, ['Alice']);
  assert.deepEqual(store.list('Bob').incoming, []);

  // Remove disconnects both sides
  assert.equal(store.removeFriend('Alice', 'Bob').ok, true);
  assert.equal(store.areFriends('Alice', 'Bob'), false);
  assert.deepEqual(store.list('Bob').friends, []);
});

test('mutual friend request auto-accepts immediately', () => {
  const store = createFriendsStore();
  store.sendRequest('Clara', 'Dan');
  const mutual = store.sendRequest('Dan', 'Clara');
  assert.equal(mutual.ok, true);
  assert.equal(mutual.status, 'accepted');
  assert.equal(store.areFriends('Clara', 'Dan'), true);
  assert.deepEqual(store.list('Clara').incoming, []);
});

test('declineRequest removes incoming request without friending', () => {
  const store = createFriendsStore();
  store.sendRequest('Eve', 'Frank');
  assert.equal(store.declineRequest('Frank', 'Eve').ok, true);
  assert.equal(store.areFriends('Eve', 'Frank'), false);
  assert.deepEqual(store.list('Frank').incoming, []);
  assert.deepEqual(store.list('Eve').outgoing, []);
});
