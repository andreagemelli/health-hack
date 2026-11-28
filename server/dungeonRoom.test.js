process.env.AUTH_SECRET = process.env.AUTH_SECRET || 'test-secret';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { DungeonRoom, resolveArenaPos, ARENA_HALF } = await import('./dungeonRoom.js');

function makeRoom() {
  const room = new DungeonRoom();
  room.setSimulationInterval = () => {};
  room.onCreate();
  return room;
}

test('resolveArenaPos clamps to arena walls and pushes out of pillars', () => {
  const wall = resolveArenaPos(20, -20);
  assert.equal(wall.x, ARENA_HALF);
  assert.equal(wall.z, -ARENA_HALF);

  const pil = resolveArenaPos(-5.1, -5.1);
  assert.ok(Math.hypot(pil.x - -5, pil.z - -5) >= 1.14);
});

test('Archero stop-to-shoot fires projectiles when hero stands still and moves when input is non-zero', () => {
  const room = makeRoom();
  room.onJoin({ sessionId: 'c1', auth: { username: 'Danny' } }, { color: '#6fa8dc' });

  // Standing still fires a projectile at nearest enemy
  room.tick(0.1);
  assert.ok(room.state.projectiles.size >= 1);

  // Moving updates hero position
  const hero = room.state.heroes.get('c1');
  const startX = hero.x;
  room.inputs.set('c1', { dx: 1, dz: 0 });
  room.tick(0.2);
  assert.ok(hero.x > startX);
});

test('castAbility fires 8-way nova, grants shield, and sets cooldown', () => {
  const room = makeRoom();
  room.onJoin({ sessionId: 'c1', auth: { username: 'Danny' } }, {});
  assert.equal(room.castAbility('c1'), true);
  assert.equal(room.state.projectiles.size, 8);
  assert.equal(room.state.heroes.get('c1').shield, 25);
  assert.equal(room.state.heroes.get('c1').cooldown, 5);
  assert.equal(room.castAbility('c1'), false);
});

test('different biomes configure distinct state and scaling', () => {
  const meadow = new DungeonRoom();
  meadow.setSimulationInterval = () => {};
  meadow.onCreate({ biome: 'meadow' });

  const volcano = new DungeonRoom();
  volcano.setSimulationInterval = () => {};
  volcano.onCreate({ biome: 'volcano' });

  assert.equal(meadow.state.biome, 'meadow');
  assert.equal(volcano.state.biome, 'volcano');
  const mHp = [...meadow.state.enemies.values()][0].maxHp;
  const vHp = [...volcano.state.enemies.values()][0].maxHp;
  assert.ok(vHp > mHp);
});

test('applyUpgrade grants multishot fan arrows and consumes upgrade point', () => {
  const room = makeRoom();
  room.onJoin({ sessionId: 'c1', auth: { username: 'Danny' } }, {});
  const hero = room.state.heroes.get('c1');
  hero.upgrades = 1;
  assert.equal(room.applyUpgrade('c1', 'multishot'), true);
  assert.equal(hero.multishot, 2);
  assert.equal(hero.upgrades, 0);
  room.tick(0.1);
  assert.equal(room.state.projectiles.size, 2);
});
