process.env.AUTH_SECRET = process.env.AUTH_SECRET || 'test-secret';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { DungeonRoom, resolveArenaPos, ARENA_HALF, UPGRADES } = await import('./dungeonRoom.js');

function makeRoom(options) {
  const room = new DungeonRoom();
  room.setSimulationInterval = () => {};
  room.onCreate(options);
  return room;
}

// Skip the spawn telegraph so enemies are targetable straight away.
function wakeEnemies(room) {
  room.state.enemies.forEach((e) => { e.spawn = 0; });
}

function join(room, id = 'c1', options = {}) {
  room.onJoin({ sessionId: id, auth: { username: id } }, options);
  return room.state.heroes.get(id);
}

test('resolveArenaPos clamps to arena walls and pushes out of pillars', () => {
  const wall = resolveArenaPos(20, -20);
  assert.equal(wall.x, ARENA_HALF);
  assert.equal(wall.z, -ARENA_HALF);

  const pil = resolveArenaPos(-5.1, -5.1);
  assert.ok(Math.hypot(pil.x - -5, pil.z - -5) >= 1.14);
});

test('manual attack fires aimed projectiles while standing or moving, and does not auto-shoot', () => {
  const room = makeRoom();
  const hero = join(room, 'c1', { color: '#6fa8dc' });
  wakeEnemies(room);

  // Standing still does not auto-shoot
  room.tick(0.2);
  assert.equal(room.state.projectiles.size, 0);

  // Manual aimed attack fires immediately along the chosen vector
  assert.equal(room.manualAttack('c1', { dx: 1, dz: 0 }), true);
  assert.equal(room.state.projectiles.size, 1);
  const [proj] = [...room.state.projectiles.values()];
  assert.ok(proj.vx > 0 && Math.abs(proj.vz) < 0.01);

  // Respects fireDelay cooldown
  assert.equal(room.manualAttack('c1', { dx: 1, dz: 0 }), false);

  // Hero can move and attack once cooldown elapses
  const startX = hero.x;
  room.inputs.set('c1', { dx: 1, dz: 0 });
  room.tick(0.5);
  assert.ok(hero.x > startX);
  assert.equal(room.manualAttack('c1'), true);
});

test('enemies still spawning are harmless and cannot be hit', () => {
  const room = makeRoom();
  join(room);
  room.tick(0.05);
  assert.equal(room.state.projectiles.size, 0);
  room.state.enemies.forEach((e) => assert.ok(e.spawn > 0));
});

test('castAbility fires 8-way nova, grants shield, and sets cooldown', () => {
  const room = makeRoom();
  join(room);
  assert.equal(room.castAbility('c1'), true);
  assert.equal(room.state.projectiles.size, 8);
  assert.equal(room.state.heroes.get('c1').shield, 25);
  assert.equal(room.state.heroes.get('c1').cooldown, 5);
  assert.equal(room.castAbility('c1'), false);
});

test('different biomes configure distinct state and scaling', () => {
  const meadow = makeRoom({ biome: 'meadow' });
  const volcano = makeRoom({ biome: 'volcano' });
  assert.equal(meadow.state.biome, 'meadow');
  assert.equal(volcano.state.biome, 'volcano');
  const mHp = [...meadow.state.enemies.values()][0].maxHp;
  const vHp = [...volcano.state.enemies.values()][0].maxHp;
  assert.ok(vHp > mHp);
});

test('clearing a wave opens an intermission with three upgrade choices', () => {
  const room = makeRoom();
  const hero = join(room);
  room.state.enemies.clear();
  room.tick(0.05);
  assert.equal(room.state.status, 'intermission');
  const choices = hero.choices.split(',');
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices).size, 3);
  choices.forEach((c) => assert.ok(UPGRADES[c]));
});

test('the next wave waits for upgrade picks, then starts after the countdown', () => {
  const room = makeRoom();
  const hero = join(room);
  room.state.enemies.clear();
  room.tick(0.05);
  for (let i = 0; i < 10; i++) room.tick(1);
  assert.equal(room.state.status, 'intermission', 'still waiting on the pick');
  assert.equal(room.applyUpgrade('c1', hero.choices.split(',')[0]), true);
  for (let i = 0; i < 5; i++) room.tick(1);
  assert.equal(room.state.status, 'active');
  assert.equal(room.state.wave, 2);
  assert.ok(room.state.enemies.size > 0);
});

test('applyUpgrade only accepts an offered choice and changes the hero', () => {
  const room = makeRoom();
  const hero = join(room);
  hero.choices = 'multishot,power,vitality';
  assert.equal(room.applyUpgrade('c1', 'pierce'), false);
  const dmg = hero.damage;
  assert.equal(room.applyUpgrade('c1', 'power'), true);
  assert.ok(hero.damage > dmg);
  assert.equal(hero.choices, '');
  assert.equal(hero.upgrades, 'power');
  assert.equal(room.applyUpgrade('c1', 'multishot'), false, 'one pick per offer');
});

test('multishot fires a spread of arrows on manual attack', () => {
  const room = makeRoom();
  const hero = join(room);
  wakeEnemies(room);
  hero.weaponKind = 'bow';
  hero.multishot = 3;
  assert.equal(room.manualAttack('c1'), true);
  assert.equal(room.state.projectiles.size, 3);
});

test('heal loot is picked up by a nearby hero', () => {
  const room = makeRoom();
  const hero = join(room);
  hero.hp = 40;
  room.killEnemy('fake', { kind: 'boss', x: hero.x, z: hero.z }, 'c1');
  assert.equal(room.state.loot.size, 3);
  for (let i = 0; i < 10; i++) room.tickLoot(0.1);
  assert.equal(room.state.loot.size, 0);
  assert.ok(hero.hp > 40);
  assert.equal(hero.kills, 1);
});

test('an ally standing next to a downed hero revives them', () => {
  const room = makeRoom();
  const a = join(room, 'a');
  const b = join(room, 'b');
  b.alive = false;
  b.hp = 0;
  a.x = b.x + 0.5;
  a.z = b.z;
  for (let i = 0; i < 30; i++) room.tickRevives(0.1);
  assert.equal(b.alive, true);
  assert.ok(b.hp > 0);
});

test('the run ends when every hero is down, and restart resets upgrades', () => {
  const room = makeRoom();
  const hero = join(room);
  hero.upgrades = 'power';
  hero.damage = 99;
  hero.alive = false;
  room.tick(0.05);
  assert.equal(room.state.status, 'gameover');
  room.resetRun();
  assert.equal(room.state.status, 'active');
  assert.equal(hero.alive, true);
  assert.equal(hero.upgrades, '');
  assert.notEqual(hero.damage, 99);
});

test('sword melee cleave hits nearby enemies with 3-hit combo and knockback', () => {
  const room = makeRoom();
  const hero = join(room, 's1');
  hero.weaponKind = 'sword';
  wakeEnemies(room);
  const [eid, enemy] = [...room.state.enemies.entries()][0];
  enemy.x = hero.x + 2.0;
  enemy.z = hero.z;
  const startHp = enemy.hp;
  const startX = enemy.x;

  room.manualAttack('s1');
  assert.ok(enemy.hp < startHp, 'sword melee cleaved enemy');
  assert.ok(enemy.x > startX, 'sword cleave knocked enemy back');
  assert.equal(hero.combo, 1);
  assert.ok(eid);
});

test('parry blocks damage and reflects enemy projectiles back at double damage', () => {
  const room = makeRoom();
  const hero = join(room, 'p1');
  assert.equal(room.castParry('p1'), true);
  assert.ok(hero.parryActive > 0);

  const pid = room.spawnProjectile(hero.x + 0.3, hero.z, -5, 0, true, '#ff4d6d', 12);
  const hpBefore = hero.hp;
  room.tick(0.05);
  const p = room.state.projectiles.get(pid);
  assert.equal(hero.hp, hpBefore, 'parry blocked damage');
  assert.equal(p.fromEnemy, false, 'projectile reflected back to enemies');
  assert.ok(p.vx > 0, 'reflected projectile reversed velocity');
  assert.ok(p.damage > 20, 'reflected projectile deals boosted damage');
});

test('weapon switch changes stance between sword, bow, and staff', () => {
  const room = makeRoom();
  const hero = join(room, 'w1');
  assert.equal(room.switchWeapon('w1', 'bow'), true);
  assert.equal(hero.weaponKind, 'bow');
  assert.equal(room.switchWeapon('w1', 'staff'), true);
  assert.equal(hero.weaponKind, 'staff');
  assert.equal(room.switchWeapon('w1', 'invalid'), false);
});

test('a Hero joining during intermission is offered an upgrade too', () => {
  const room = makeRoom();
  join(room, 'c1');
  room.state.enemies.clear();
  room.tick(0.05);
  assert.equal(room.state.status, 'intermission');
  const late = join(room, 'c2');
  assert.equal(late.choices.split(',').length, 3);
});

test('PICK_TIMEOUT starts the next wave and drops unpicked offers', () => {
  const room = makeRoom();
  const a = join(room, 'c1');
  const b = join(room, 'c2');
  room.state.enemies.clear();
  room.tick(0.05);
  room.applyUpgrade('c1', a.choices.split(',')[0]);
  assert.ok(b.choices);
  for (let i = 0; i < 12; i++) room.tick(1);
  assert.equal(room.state.status, 'intermission', 'still inside the pick window');
  for (let i = 0; i < 10; i++) room.tick(1);
  assert.equal(room.state.status, 'active');
  assert.equal(room.state.wave, 2);
  assert.equal(b.choices, '');
});

// One 100-hp enemy with a stationary projectile sitting on it; the Hero is parked so it cannot shoot.
function hitSetup(heroCrit, pierce) {
  const room = makeRoom();
  const hero = join(room);
  hero.crit = heroCrit;
  room.fireTimers.set('c1', 999);
  wakeEnemies(room);
  const [id, enemy] = [...room.state.enemies.entries()][0];
  [...room.state.enemies.keys()].filter((k) => k !== id).forEach((k) => room.state.enemies.delete(k));
  enemy.hp = enemy.maxHp = 1000;
  room.spawnProjectile(enemy.x, enemy.z, 0, 0, false, '#fff', 20, pierce, 'c1', 'wave'); // not 'arrow': arrows add +0.1 crit, which would make crit=0 flaky
  return { room, enemy };
}

test('a piercing projectile hits the same enemy only once', () => {
  const { room, enemy } = hitSetup(0, 2);
  room.tick(0.01);
  room.tick(0.01);
  room.tick(0.01);
  assert.equal(enemy.hp, 980);
  assert.equal(room.state.projectiles.size, 1, 'pierce charge left, projectile flies on');
});

test('a non-piercing projectile is consumed by its hit', () => {
  const { room, enemy } = hitSetup(0, 0);
  room.tick(0.01);
  assert.equal(enemy.hp, 980);
  assert.equal(room.state.projectiles.size, 0);
});

test('a crit doubles damage', () => {
  const { room, enemy } = hitSetup(1, 0);
  room.tick(0.01);
  assert.equal(enemy.hp, 960);
});

test('a boss below half HP enrages: bigger volley', () => {
  const volley = (hpFrac) => {
    const room = makeRoom();
    join(room);
    room.state.enemies.clear();
    room.state.wave = 3;
    room.spawnWave(3);
    const [id, boss] = [...room.state.enemies.entries()].find(([, e]) => e.kind === 'boss');
    [...room.state.enemies.keys()].filter((k) => k !== id).forEach((k) => room.state.enemies.delete(k));
    boss.spawn = 0;
    boss.hp = Math.round(boss.maxHp * hpFrac);
    room.enemyFireTimers.set(id, 0.01);
    room.tick(0.05);
    let n = 0;
    room.state.projectiles.forEach((p) => { if (p.fromEnemy) n++; });
    return n;
  };
  assert.equal(volley(1), 6);
  assert.equal(volley(0.4), 10);
});

test('melee contact damage still emits hurt feedback once it accumulates', () => {
  const room = makeRoom();
  const hero = join(room);
  const events = [];
  room.emit = (e) => events.push(e);
  for (let i = 0; i < 10; i++) room.damageHero(hero, 14 * 0.05, 'c1');
  assert.ok(events.filter((e) => e.t === 'hurt').length >= 2);
});

test('biome mechanics: Meadow Sunwell heals, Volcano Forge buffs damage, Citadel Warp Portals teleport', () => {
  // Meadow Sunwell restores HP and grants sunwell buff
  const meadow = makeRoom({ biome: 'meadow' });
  const mh = join(meadow, 'm1');
  mh.hp = 50;
  mh.x = -6.2;
  mh.z = 4.5;
  meadow.tickBiome(1.0);
  assert.equal(mh.biomeBuff, 'sunwell');
  assert.ok(mh.hp > 50);

  // Volcano Forge ring grants +35% attack damage
  const volcano = makeRoom({ biome: 'volcano' });
  const vh = join(volcano, 'v1');
  vh.crit = 0;
  vh.x = 2.5;
  vh.z = 0;
  volcano.tickBiome(0.1);
  assert.equal(vh.biomeBuff, 'forge');
  const dummy = { kind: 'slime', x: 3, z: 0, hp: 100, maxHp: 100, spawn: 0 };
  volcano.applyEnemyDamage('d1', dummy, 20, 'v1', 0);
  assert.equal(dummy.hp, 73); // 20 * 1.35 = 27 damage

  // Citadel Warp Portal teleports hero to opposite portal
  const citadel = makeRoom({ biome: 'citadel' });
  const ch = join(citadel, 'c1');
  ch.x = -8.5;
  ch.z = 0;
  citadel.tickBiome(0.1);
  assert.ok(ch.x > 7, 'hero warped to east portal');
});

test('co-op party synergy grants +15% damage and syncs partyCode on DungeonState', () => {
  const room = makeRoom({ biome: 'crypt', partyCode: 'vale7' });
  assert.equal(room.state.partyCode, 'VALE7');
  const h1 = join(room, 'p1');
  join(room, 'p2');
  h1.crit = 0;
  const dummy = { kind: 'slime', x: 3, z: 0, hp: 100, maxHp: 100, spawn: 0 };
  room.applyEnemyDamage('d1', dummy, 20, 'p1', 0);
  assert.equal(dummy.hp, 77); // 20 * 1.15 = 23 damage with 2+ Heroes
  room.onDispose();
});

test('a calm mind and a good night shape the spell, spell kills drop Écus, cleared waves pay the party', async () => {
  const { getProfile } = await import('./profile.js');
  const { createStarterHero } = await import('./party.js');
  const p = getProfile('SPELL', { hero: createStarterHero(), name: 'Mage', color: '#6fa8dc' });
  p.hero.attributes.intelligence = 4;
  p.hero.attributes.wisdom = 4;
  const room = makeRoom();
  const hero = join(room, 'm', { code: 'SPELL' });
  assert.equal(hero.abilityCd, 4); // Wisdom 4: one second faster
  room.castAbility('m');
  assert.equal(room.state.projectiles.size, 10); // Intelligence 4: 8 + 2 bolts
  const before = p.hero.ecus;
  const [eid, enemy] = [...room.state.enemies][0];
  room.killEnemy(eid, enemy, 'm', true);
  const coin = [...room.state.loot.values()].find((l) => l.kind === 'coin');
  assert.ok(coin);
  hero.x = coin.x; hero.z = coin.z;
  room.tickLoot(0.05);
  assert.equal(p.hero.ecus, before + 1);
  room.clearWave();
  assert.equal(p.hero.ecus, before + 1 + 2); // wave 1 pays 2
  assert.equal(hero.earned, 3);
});
