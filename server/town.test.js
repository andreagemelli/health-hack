import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MapSchema } from '@colyseus/schema';

// town.js loads auth.js, which refuses to load without a secret.
process.env.AUTH_SECRET ??= 'test-only-secret';
const { TownRoom } = await import('./town.js');

const town = () => {
  const room = new TownRoom();
  room.state.heroes = new MapSchema();
  room.clients = [];
  return room;
};
const join = (room, sessionId, options) => {
  const client = { sessionId, auth: { username: options.name || 'Hero' } }; // what onAuth sets from the token
  room.clients.push(client);
  room.onJoin(client, options);
  return client;
};
const drop = (room, client) => room.clients.splice(room.clients.indexOf(client), 1); // what Colyseus does before onDrop

test('two live players with the same name both keep their Hero', () => {
  const room = town();
  join(room, 'a', { player: 'browser-a' });
  join(room, 'b', { player: 'browser-b' }); // both fall back to the name "Hero"
  join(room, 'c', { name: 'Hero' }); // no player id at all
  assert.deepEqual([...room.state.heroes.keys()].sort(), ['a', 'b', 'c']);
});

test('a reload replaces only its own stale Hero, never a live one', () => {
  const room = town();
  const a = join(room, 'a1', { name: 'Ana', player: 'browser-a' });
  join(room, 'b', { name: 'Ana', player: 'browser-b' });
  join(room, 'a2', { name: 'Ana', player: 'browser-a' }); // second tab, a1 still live
  assert.deepEqual([...room.state.heroes.keys()].sort(), ['a1', 'a2', 'b']);

  drop(room, a); // page reload: a1's socket closes, reconnection window open
  join(room, 'a3', { name: 'Ana', player: 'browser-a' });
  assert.deepEqual([...room.state.heroes.keys()].sort(), ['a2', 'a3', 'b']);
  assert.equal(room.players.has('a1'), false);
});
