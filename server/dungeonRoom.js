import { Room } from 'colyseus';
import { schema, t, MapSchema } from '@colyseus/schema';
import { verifyToken } from './auth.js';
import { profiles } from './profile.js';
import { UPGRADES } from './upgrades.js';
import { ECUS, earn } from './shop.js';

export { UPGRADES };

export const BIOMES = {
  meadow: {
    id: 'meadow',
    name: 'Whispering Meadow',
    minLevel: 1,
    hpScale: 0.85,
    speedScale: 0.9,
    pillars: [
      { x: -4.5, z: 0, r: 1.1 },
      { x: 4.5, z: 0, r: 1.1 },
      { x: 0, z: -5.5, r: 1.1 },
    ],
  },
  crypt: {
    id: 'crypt',
    name: 'Shadow Crypt',
    minLevel: 3,
    hpScale: 1.1,
    speedScale: 1.0,
    pillars: [
      { x: -5, z: -5, r: 1.15 },
      { x: 5, z: -5, r: 1.15 },
      { x: -5, z: 5, r: 1.15 },
      { x: 5, z: 5, r: 1.15 },
    ],
  },
  volcano: {
    id: 'volcano',
    name: 'Ember Caldera',
    minLevel: 6,
    hpScale: 1.45,
    speedScale: 1.15,
    pillars: [
      { x: 0, z: 0, r: 1.6 },
      { x: -6, z: -4, r: 1.1 },
      { x: 6, z: 4, r: 1.1 },
    ],
  },
  citadel: {
    id: 'citadel',
    name: 'Astral Citadel',
    minLevel: 10,
    hpScale: 1.85,
    speedScale: 1.25,
    pillars: [
      { x: -5.5, z: -5.5, r: 1.1 },
      { x: 5.5, z: -5.5, r: 1.1 },
      { x: -5.5, z: 5.5, r: 1.1 },
      { x: 5.5, z: 5.5, r: 1.1 },
      { x: 0, z: 0, r: 1.25 },
    ],
  },
};

const DungeonHero = schema({
  name: t.string(),
  color: t.string(),
  x: t.number(),
  z: t.number(),
  hp: t.number(),
  maxHp: t.number(),
  shield: t.number(),
  cooldown: t.number(),
  abilityCd: t.number(),
  alive: t.boolean(),
  revive: t.number(), // 0..1 while an ally helps a downed Hero back up
  level: t.number(),
  damage: t.number(),
  speed: t.number(),
  multishot: t.number(),
  fireDelay: t.number(),
  crit: t.number(),
  pierce: t.number(),
  kills: t.number(),
  dealt: t.number(),
  earned: t.number(), // Écus earned this run (waves cleared, coins from spell kills)
  upgrades: t.string(), // comma-separated picks this run
  choices: t.string(), // comma-separated pending offer, '' when none
});

const Enemy = schema({
  kind: t.string(), // 'slime' | 'goblin' | 'boss'
  x: t.number(),
  z: t.number(),
  hp: t.number(),
  maxHp: t.number(),
  spawn: t.number(), // seconds left of the spawn telegraph; harmless and untargetable while > 0
});

const Projectile = schema({
  x: t.number(),
  z: t.number(),
  vx: t.number(),
  vz: t.number(),
  fromEnemy: t.boolean(),
  color: t.string(),
  damage: t.number(),
});

const Loot = schema({
  kind: t.string(), // 'heal' | 'coin' (an Écu, dropped by spell kills)
  x: t.number(),
  z: t.number(),
});

const DungeonState = schema({
  biome: t.string(),
  wave: t.number(),
  score: t.number(),
  status: t.string(), // 'active' | 'intermission' | 'gameover'
  countdown: t.number(),
  heroes: t.map(DungeonHero),
  enemies: t.map(Enemy),
  projectiles: t.map(Projectile),
  loot: t.map(Loot),
});

export const ARENA_HALF = 11.5;
export const PILLARS = BIOMES.crypt.pillars;

export function resolveArenaPos(x, z, pillars = PILLARS) {
  let nx = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, Number(x) || 0));
  let nz = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, Number(z) || 0));
  for (const p of pillars) {
    const dx = nx - p.x;
    const dz = nz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < p.r) {
      const a = d > 0.0001 ? Math.atan2(dz, dx) : 0;
      nx = p.x + Math.cos(a) * p.r;
      nz = p.z + Math.sin(a) * p.r;
    }
  }
  return { x: nx, z: nz };
}

export function isBossWave(biomeId, wave) {
  return biomeId === 'citadel' ? wave % 2 === 0 : wave % 3 === 0;
}

const PROJ_SPEED = 14;
const ENEMY_PROJ_SPEED = 7.5;
const BASE_FIRE_DELAY = 0.42;
const SPAWN_TIME = 0.9;
const INTERMISSION = 4; // seconds between waves, at least
const PICK_TIMEOUT = 15; // never wait forever on an idle player
const REVIVE_TIME = 2.5;
const REVIVE_RANGE = 1.5;
const LOOT_TTL = 14;
const pickList = (s) => (s ? s.split(',') : []);

export class DungeonRoom extends Room {
  maxClients = 8;
  state = new DungeonState();
  inputs = new Map();
  fireTimers = new Map();
  enemyFireTimers = new Map();
  pierced = new Map(); // projectile id -> { left, hit:Set }
  owners = new Map(); // projectile id -> sessionId of the Hero who fired it
  baseStats = new Map(); // sessionId -> stats before run upgrades
  lootTtl = new Map();
  dashTimes = new Map();
  hurtAcc = new Map();
  codes = new Map(); // sessionId -> Companion code, to pay Écus into the Hero's profile
  spells = new Map(); // sessionId -> { shots, power } from Intelligence
  spellIds = new Set(); // projectiles fired by a spell
  fx = [];
  nextId = 1;
  intermissionTime = 0;
  biomeCfg = BIOMES.crypt;

  messages = {
    input: (client, msg) => {
      const dx = Math.max(-1, Math.min(1, Number(msg?.dx) || 0));
      const dz = Math.max(-1, Math.min(1, Number(msg?.dz) || 0));
      this.inputs.set(client.sessionId, { dx, dz });
    },
    ability: (client) => this.castAbility(client.sessionId),
    dash: (client) => this.castDash(client.sessionId),
    upgrade: (client, msg) => this.applyUpgrade(client.sessionId, String(msg?.kind || '')),
    restart: () => {
      if (this.state.status === 'gameover') this.resetRun();
    },
  };

  onCreate(options = {}) {
    const biomeId = BIOMES[options.biome] ? options.biome : 'crypt';
    this.biomeCfg = BIOMES[biomeId];
    this.state.biome = biomeId;
    this.state.wave = 1;
    this.state.score = 0;
    this.state.status = 'active';
    this.state.countdown = 0;
    this.state.heroes = new MapSchema();
    this.state.enemies = new MapSchema();
    this.state.projectiles = new MapSchema();
    this.state.loot = new MapSchema();
    this.spawnWave(1);
    this.setSimulationInterval((dt) => this.tick(dt / 1000), 50);
  }

  onAuth(_client, options = {}) {
    const payload = verifyToken(options.token);
    if (!payload) throw new Error('unauthorized');
    return payload;
  }

  onJoin(client, options = {}) {
    const name = String(client.auth.username).slice(0, 20);
    const color = /^#[0-9a-f]{6}$/i.test(options.color) ? options.color : '#6fa8dc';
    const code = String(options.code || '').toUpperCase();
    const prof = code ? profiles.get(code) : null;
    const attrs = prof?.hero?.attributes || {};
    const level = prof?.hero?.level ?? 1;
    const maxHp = 100 + (attrs.constitution || 0) * 15;
    const damage = 18 + (attrs.strength || 0) * 3 + (attrs.dexterity || 0) * 2;
    const speed = 6.5 + Math.min(3, (attrs.dexterity || 0) * 0.25);
    // Real life shapes the spell: Wisdom (sleep) recharges it, Intelligence (a calm mind) adds bolts and power.
    const abilityCd = Math.max(2.5, 5 - (attrs.wisdom || 0) * 0.25);
    this.spells.set(client.sessionId, { shots: 8 + Math.min(8, attrs.intelligence || 0), power: 1 + (attrs.intelligence || 0) * 0.08 });
    if (code) this.codes.set(client.sessionId, code);

    const angle = Math.random() * Math.PI * 2;
    const spawn = resolveArenaPos(Math.cos(angle) * 2.4, Math.sin(angle) * 2.4, this.biomeCfg.pillars);
    const hero = new DungeonHero({
      name,
      color,
      x: spawn.x,
      z: spawn.z,
      hp: maxHp,
      maxHp,
      shield: 0,
      cooldown: 0,
      abilityCd,
      // Joining a run that is already lost: wait for the restart instead of being thrown in alone.
      alive: this.state.status !== 'gameover',
      revive: 0,
      level,
      damage,
      speed,
      multishot: 1,
      fireDelay: BASE_FIRE_DELAY,
      crit: 0.05,
      pierce: 0,
      kills: 0,
      dealt: 0,
      earned: 0,
      upgrades: '',
      choices: '',
    });
    this.baseStats.set(client.sessionId, { maxHp, damage, speed, abilityCd });
    this.state.heroes.set(client.sessionId, hero);
    // Joining mid-intermission: offer the same pick everyone else is choosing from.
    if (this.state.status === 'intermission') this.rollFor(hero);
    this.inputs.set(client.sessionId, { dx: 0, dz: 0 });
    this.fireTimers.set(client.sessionId, 0);
  }

  onLeave(client) {
    this.state.heroes.delete(client.sessionId);
    this.inputs.delete(client.sessionId);
    this.fireTimers.delete(client.sessionId);
    this.baseStats.delete(client.sessionId);
    this.hurtAcc.delete(client.sessionId);
    this.codes.delete(client.sessionId);
    this.spells.delete(client.sessionId);
  }

  // Écus go straight into the Hero's profile, so the Boutique and the phone see them at once.
  pay(sessionId, n) {
    const hero = this.state.heroes.get(sessionId);
    const p = profiles.get(this.codes.get(sessionId));
    if (!hero || !p || n <= 0) return;
    earn(p.hero, n);
    hero.earned += n;
    this.emit({ t: 'ecus', id: sessionId, n, x: hero.x, z: hero.z });
    this.onEarn?.(this.codes.get(sessionId));
  }

  emit(event) {
    this.fx.push(event);
  }

  flushFx() {
    if (!this.fx.length) return;
    const batch = this.fx;
    this.fx = [];
    try {
      this.broadcast('fx', batch);
    } catch {
      // no transport (unit tests): effects are cosmetic only
    }
  }

  resetRun() {
    this.state.wave = 1;
    this.state.score = 0;
    this.state.status = 'active';
    this.state.countdown = 0;
    this.state.enemies.clear();
    this.state.projectiles.clear();
    this.spellIds.clear();
    this.state.loot.clear();
    this.enemyFireTimers.clear();
    this.pierced.clear();
    this.owners.clear();
    this.lootTtl.clear();
    this.state.heroes.forEach((h, id) => {
      const base = this.baseStats.get(id) || { maxHp: h.maxHp, damage: h.damage, speed: h.speed };
      h.maxHp = base.maxHp;
      h.damage = base.damage;
      h.speed = base.speed;
      h.hp = h.maxHp;
      h.shield = 0;
      h.cooldown = 0;
      h.abilityCd = base.abilityCd ?? 5;
      h.alive = true;
      h.revive = 0;
      h.multishot = 1;
      h.fireDelay = BASE_FIRE_DELAY;
      h.crit = 0.05;
      h.pierce = 0;
      h.kills = 0;
      h.dealt = 0;
      h.upgrades = '';
      h.choices = '';
      const sp = resolveArenaPos(0, 2.5, this.biomeCfg.pillars);
      h.x = sp.x;
      h.z = sp.z;
    });
    this.spawnWave(1);
  }

  spawnWave(wave) {
    const isBoss = isBossWave(this.biomeCfg.id, wave);
    const count = isBoss ? 2 + Math.floor(wave / 2) : 3 + wave;
    for (let i = 0; i < count; i++) {
      const side = i % 4;
      const spread = (Math.random() * 2 - 1) * (ARENA_HALF - 1.5);
      const raw = {
        x: side === 0 ? -ARENA_HALF + 1 : side === 1 ? ARENA_HALF - 1 : spread,
        z: side === 2 ? -ARENA_HALF + 1 : side === 3 ? ARENA_HALF - 1 : spread,
      };
      const { x, z } = resolveArenaPos(raw.x, raw.z, this.biomeCfg.pillars);
      const goblinRatio = this.biomeCfg.id === 'volcano' || this.biomeCfg.id === 'citadel' ? 2 : 3;
      const kind = i % goblinRatio === 0 ? 'goblin' : 'slime';
      const maxHp = Math.round(((kind === 'goblin' ? 35 : 45) + wave * 12) * this.biomeCfg.hpScale);
      const id = `e-${this.nextId++}`;
      this.state.enemies.set(id, new Enemy({ kind, x, z, hp: maxHp, maxHp, spawn: SPAWN_TIME + i * 0.08 }));
      this.enemyFireTimers.set(id, 1.2 + Math.random());
    }
    if (isBoss) {
      const id = `e-${this.nextId++}`;
      const maxHp = Math.round((180 + wave * 40) * this.biomeCfg.hpScale);
      this.state.enemies.set(id, new Enemy({ kind: 'boss', x: 0, z: -ARENA_HALF + 2, hp: maxHp, maxHp, spawn: SPAWN_TIME * 1.6 }));
      this.enemyFireTimers.set(id, 1.5);
    }
    this.emit({ t: 'wave', w: wave, boss: isBoss ? 1 : 0 });
  }

  spawnProjectile(x, z, vx, vz, fromEnemy, color, damage = 18, pierce = 0, owner = null) {
    const id = `p-${this.nextId++}`;
    this.state.projectiles.set(id, new Projectile({ x, z, vx, vz, fromEnemy, color, damage }));
    if (owner) this.owners.set(id, owner);
    if (pierce > 0) this.pierced.set(id, { left: pierce, hit: new Set() });
    return id;
  }

  castDash(sessionId) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !hero.alive || this.state.status !== 'active') return false;
    const now = Date.now();
    if (now - (this.dashTimes.get(sessionId) ?? 0) < 2000) return false;
    this.dashTimes.set(sessionId, now);
    const inp = this.inputs.get(sessionId) || { dx: 0, dz: 0 };
    const mag = Math.hypot(inp.dx, inp.dz);
    const dx = mag > 0.05 ? inp.dx / mag : 0;
    const dz = mag > 0.05 ? inp.dz / mag : -1;
    const pos = resolveArenaPos(hero.x + dx * 3.2, hero.z + dz * 3.2, this.biomeCfg.pillars);
    hero.x = pos.x;
    hero.z = pos.z;
    return true;
  }

  castAbility(sessionId) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !hero.alive || hero.cooldown > 0 || this.state.status !== 'active') return false;
    hero.cooldown = hero.abilityCd || 5;
    hero.shield = Math.min(60, hero.shield + 25);
    this.state.heroes.forEach((h) => {
      if (h.alive) h.hp = Math.min(h.maxHp, h.hp + 15);
    });
    const { shots, power } = this.spells.get(sessionId) || { shots: 8, power: 1 };
    for (let i = 0; i < shots; i++) {
      const a = (i / shots) * Math.PI * 2;
      const id = this.spawnProjectile(hero.x, hero.z, Math.cos(a) * PROJ_SPEED, Math.sin(a) * PROJ_SPEED, false, '#ffd166', Math.round(hero.damage * power), hero.pierce, sessionId);
      this.spellIds.add(id);
    }
    this.emit({ t: 'nova', id: sessionId, x: hero.x, z: hero.z });
    return true;
  }

  rollChoices() {
    this.state.heroes.forEach((h) => this.rollFor(h));
  }

  rollFor(h) {
    const owned = pickList(h.upgrades);
    const pool = Object.keys(UPGRADES).filter((k) => owned.filter((o) => o === k).length < UPGRADES[k].max);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    h.choices = pool.slice(0, 3).join(',');
  }

  applyUpgrade(sessionId, kind) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !pickList(hero.choices).includes(kind)) return false;
    switch (kind) {
      case 'multishot': hero.multishot += 1; break;
      case 'rapid': hero.fireDelay = Math.max(0.15, hero.fireDelay * 0.8); break;
      case 'power': hero.damage = Math.round(hero.damage * 1.25); break;
      case 'vitality': hero.maxHp += 40; hero.hp = Math.min(hero.maxHp, hero.hp + 40); break;
      case 'swift': hero.speed = Math.min(12, hero.speed * 1.15); break;
      case 'crit': hero.crit = Math.min(0.6, hero.crit + 0.12); break;
      case 'pierce': hero.pierce += 1; break;
      case 'focus': hero.abilityCd = Math.max(2, hero.abilityCd - 1); break;
      default: return false;
    }
    hero.upgrades = [...pickList(hero.upgrades), kind].join(',');
    hero.choices = '';
    this.emit({ t: 'pick', id: sessionId, k: kind });
    return true;
  }

  damageHero(hero, amount, id) {
    if (!hero.alive) return;
    const absorbed = Math.min(hero.shield, amount);
    hero.shield -= absorbed;
    hero.hp = Math.max(0, hero.hp - (amount - absorbed));
    // Contact damage arrives in sub-1 slices per tick: accumulate so it still flashes and sounds.
    const acc = (this.hurtAcc.get(id) ?? 0) + amount;
    if (acc >= 2) {
      this.emit({ t: 'hurt', id, a: Math.round(acc), x: hero.x, z: hero.z });
      this.hurtAcc.set(id, 0);
    } else this.hurtAcc.set(id, acc);
    if (hero.hp <= 0) {
      hero.alive = false;
      hero.revive = 0;
      this.emit({ t: 'down', id, x: hero.x, z: hero.z });
    }
  }

  killEnemy(eid, enemy, killerId, bySpell = false) {
    this.state.enemies.delete(eid);
    this.enemyFireTimers.delete(eid);
    this.state.score += enemy.kind === 'boss' ? 10 : 1;
    const killer = killerId && this.state.heroes.get(killerId);
    if (killer) killer.kills += 1;
    this.emit({ t: 'kill', x: enemy.x, z: enemy.z, k: enemy.kind });
    const drops = enemy.kind === 'boss' ? 3 : Math.random() < 0.16 ? 1 : 0;
    for (let i = 0; i < drops; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = drops > 1 ? 0.9 : 0;
      const pos = resolveArenaPos(enemy.x + Math.cos(a) * r, enemy.z + Math.sin(a) * r, this.biomeCfg.pillars);
      const id = `l-${this.nextId++}`;
      this.state.loot.set(id, new Loot({ kind: 'heal', x: pos.x, z: pos.z }));
      this.lootTtl.set(id, LOOT_TTL);
    }
    if (bySpell && killer) { // a spell kill drops an Écu
      const id = `l-${this.nextId++}`;
      this.state.loot.set(id, new Loot({ kind: 'coin', x: enemy.x, z: enemy.z }));
      this.lootTtl.set(id, LOOT_TTL);
    }
  }

  moveHeroes(dt, canShoot) {
    const pillars = this.biomeCfg.pillars;
    this.state.heroes.forEach((hero, id) => {
      if (!hero.alive) return;
      hero.cooldown = Math.max(0, hero.cooldown - dt);
      const inp = this.inputs.get(id) || { dx: 0, dz: 0 };
      const mag = Math.hypot(inp.dx, inp.dz);
      if (mag > 0.05) {
        const pos = resolveArenaPos(hero.x + (inp.dx / mag) * hero.speed * dt, hero.z + (inp.dz / mag) * hero.speed * dt, pillars);
        hero.x = pos.x;
        hero.z = pos.z;
        return;
      }
      if (!canShoot) return;
      const nextFire = (this.fireTimers.get(id) ?? 0) - dt;
      if (nextFire > 0) {
        this.fireTimers.set(id, nextFire);
        return;
      }
      let nearest = null;
      let bestDist = Infinity;
      this.state.enemies.forEach((e) => {
        if (e.spawn > 0) return;
        const d = Math.hypot(e.x - hero.x, e.z - hero.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = e;
        }
      });
      if (!nearest || bestDist >= 18) {
        this.fireTimers.set(id, 0.1);
        return;
      }
      const base = Math.atan2(nearest.z - hero.z, nearest.x - hero.x);
      const n = Math.max(1, hero.multishot);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.14;
        this.spawnProjectile(hero.x, hero.z, Math.cos(a) * PROJ_SPEED, Math.sin(a) * PROJ_SPEED, false, hero.color || '#ffd166', hero.damage, hero.pierce, id);
      }
      this.emit({ t: 'shot', id });
      this.fireTimers.set(id, hero.fireDelay || BASE_FIRE_DELAY);
    });
  }

  // Allies stand next to a downed Hero to bring them back: co-op, not grind.
  tickRevives(dt) {
    this.state.heroes.forEach((down, id) => {
      if (down.alive) return;
      let helped = false;
      this.state.heroes.forEach((h) => {
        if (h.alive && Math.hypot(h.x - down.x, h.z - down.z) < REVIVE_RANGE) helped = true;
      });
      down.revive = helped ? Math.min(1, down.revive + dt / REVIVE_TIME) : Math.max(0, down.revive - dt / (REVIVE_TIME * 2));
      if (down.revive >= 1) {
        down.alive = true;
        down.revive = 0;
        down.hp = Math.round(down.maxHp * 0.4);
        this.emit({ t: 'revive', id, x: down.x, z: down.z });
      }
    });
  }

  tickLoot(dt) {
    this.state.loot.forEach((l, lid) => {
      const ttl = (this.lootTtl.get(lid) ?? LOOT_TTL) - dt;
      if (ttl <= 0) {
        this.state.loot.delete(lid);
        this.lootTtl.delete(lid);
        return;
      }
      this.lootTtl.set(lid, ttl);
      let best = null;
      let bestId = null;
      let bestD = Infinity;
      this.state.heroes.forEach((h, hid) => {
        if (!h.alive) return;
        const d = Math.hypot(h.x - l.x, h.z - l.z);
        if (d < bestD) {
          bestD = d;
          best = h;
          bestId = hid;
        }
      });
      if (!best) return;
      if (bestD < 0.9) {
        if (l.kind === 'coin') this.pay(bestId, ECUS.spellKill);
        else best.hp = Math.min(best.maxHp, best.hp + 25);
        this.state.loot.delete(lid);
        this.lootTtl.delete(lid);
        this.emit({ t: 'loot', id: bestId, k: l.kind, x: l.x, z: l.z });
      } else if (bestD < 3) {
        const pull = Math.min(bestD, 7 * dt);
        l.x += ((best.x - l.x) / bestD) * pull;
        l.z += ((best.z - l.z) / bestD) * pull;
      }
    });
  }

  tickIntermission(dt) {
    this.intermissionTime += dt;
    this.state.countdown = Math.max(0, this.state.countdown - dt);
    let waiting = false;
    this.state.heroes.forEach((h) => {
      if (h.choices) waiting = true;
    });
    if (waiting && this.intermissionTime < PICK_TIMEOUT) {
      this.state.countdown = 3; // once everyone has picked, a short visible countdown before the next wave
      return;
    }
    if (this.state.countdown > 0) return;
    this.state.heroes.forEach((h) => {
      h.choices = '';
    });
    this.state.status = 'active';
    this.state.wave += 1;
    this.spawnWave(this.state.wave);
  }

  clearWave() {
    this.state.score += this.state.wave * 2;
    this.state.heroes.forEach((_h, id) => this.pay(id, ECUS.wave * this.state.wave)); // deeper waves pay more
    this.state.projectiles.clear();
    this.spellIds.clear();
    this.pierced.clear();
    this.owners.clear();
    this.state.heroes.forEach((h, id) => {
      if (!h.alive) this.emit({ t: 'revive', id, x: h.x, z: h.z });
      h.alive = true;
      h.revive = 0;
      h.hp = Math.min(h.maxHp, Math.max(h.hp, 40) + 25);
    });
    this.emit({ t: 'clear', w: this.state.wave });
    this.rollChoices();
    this.state.status = 'intermission';
    this.state.countdown = INTERMISSION;
    this.intermissionTime = 0;
  }

  tick(dt) {
    if (this.state.status === 'gameover') return;
    if (this.state.status === 'intermission') {
      this.moveHeroes(dt, false);
      this.tickLoot(dt);
      this.tickIntermission(dt);
      this.flushFx();
      return;
    }
    const pillars = this.biomeCfg.pillars;

    this.moveHeroes(dt, true);
    this.tickRevives(dt);
    this.tickLoot(dt);

    let anyAlive = false;
    this.state.heroes.forEach((h) => {
      if (h.alive) anyAlive = true;
    });
    if (this.state.heroes.size > 0 && !anyAlive) {
      this.state.status = 'gameover';
      this.emit({ t: 'over', w: this.state.wave, s: this.state.score });
      this.flushFx();
      return;
    }

    this.state.enemies.forEach((enemy, eid) => {
      if (enemy.spawn > 0) {
        enemy.spawn = Math.max(0, enemy.spawn - dt);
        return;
      }
      let target = null;
      let targetId = null;
      let bestDist = Infinity;
      this.state.heroes.forEach((h, hid) => {
        if (!h.alive) return;
        const d = Math.hypot(h.x - enemy.x, h.z - enemy.z);
        if (d < bestDist) {
          bestDist = d;
          target = h;
          targetId = hid;
        }
      });
      if (!target) return;

      const dx = target.x - enemy.x;
      const dz = target.z - enemy.z;
      const d = Math.max(0.01, Math.hypot(dx, dz));
      const enraged = enemy.kind === 'boss' && enemy.hp < enemy.maxHp / 2;
      const baseSpeed = enemy.kind === 'slime' ? 2.6 : enemy.kind === 'boss' ? (enraged ? 2.4 : 1.8) : 2.1;
      const speed = baseSpeed * this.biomeCfg.speedScale;

      if (!(enemy.kind === 'goblin' && d < 6)) {
        const pos = resolveArenaPos(enemy.x + (dx / d) * speed * dt, enemy.z + (dz / d) * speed * dt, pillars);
        enemy.x = pos.x;
        enemy.z = pos.z;
      }

      if (d < (enemy.kind === 'boss' ? 1.4 : 0.85)) {
        this.damageHero(target, (enemy.kind === 'boss' ? 24 : 14) * dt, targetId);
      }

      if (enemy.kind === 'goblin' || enemy.kind === 'boss') {
        const tNext = (this.enemyFireTimers.get(eid) ?? 1.5) - dt;
        if (tNext <= 0) {
          if (enemy.kind === 'boss') {
            const shots = enraged ? 10 : 6;
            for (let i = 0; i < shots; i++) {
              const a = (i / shots) * Math.PI * 2 + this.state.wave * 0.3 + (enraged ? Math.random() : 0);
              this.spawnProjectile(enemy.x, enemy.z, Math.cos(a) * ENEMY_PROJ_SPEED, Math.sin(a) * ENEMY_PROJ_SPEED, true, '#ff4d6d', 14);
            }
            this.enemyFireTimers.set(eid, enraged ? 1.6 : 2.2);
            this.emit({ t: 'boss', x: enemy.x, z: enemy.z });
          } else {
            this.spawnProjectile(enemy.x, enemy.z, (dx / d) * ENEMY_PROJ_SPEED, (dz / d) * ENEMY_PROJ_SPEED, true, '#c77dff', 12);
            this.enemyFireTimers.set(eid, 2.0);
          }
        } else {
          this.enemyFireTimers.set(eid, tNext);
        }
      }
    });

    const toRemove = new Set();
    this.state.projectiles.forEach((p, pid) => {
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      if (Math.abs(p.x) > ARENA_HALF + 0.5 || Math.abs(p.z) > ARENA_HALF + 0.5) {
        toRemove.add(pid);
        return;
      }
      for (const pil of pillars) {
        if (Math.hypot(p.x - pil.x, p.z - pil.z) < pil.r - 0.15) {
          toRemove.add(pid);
          return;
        }
      }

      if (p.fromEnemy) {
        this.state.heroes.forEach((h, hid) => {
          if (toRemove.has(pid)) return;
          if (h.alive && Math.hypot(p.x - h.x, p.z - h.z) < 0.65) {
            this.damageHero(h, p.damage || 12, hid);
            toRemove.add(pid);
          }
        });
        return;
      }
      const pierce = this.pierced.get(pid);
      let done = false;
      this.state.enemies.forEach((e, eid) => {
        if (done || e.spawn > 0 || pierce?.hit.has(eid)) return;
        const hitR = e.kind === 'boss' ? 1.25 : 0.75;
        if (Math.hypot(p.x - e.x, p.z - e.z) >= hitR) return;
        const ownerId = this.owners.get(pid);
        const owner = ownerId ? this.state.heroes.get(ownerId) : null;
        const crit = Math.random() < (owner?.crit ?? 0.05);
        const dmg = Math.round((p.damage || 18) * (crit ? 2 : 1));
        e.hp -= dmg;
        if (owner) owner.dealt += dmg;
        this.emit({ t: 'hit', x: e.x, z: e.z, a: dmg, c: crit ? 1 : 0 });
        if (e.hp <= 0) this.killEnemy(eid, e, ownerId, this.spellIds.has(pid));
        if (pierce && pierce.left > 0) {
          pierce.left -= 1;
          pierce.hit.add(eid);
        } else {
          done = true;
          toRemove.add(pid);
        }
      });
    });
    for (const pid of toRemove) {
      this.state.projectiles.delete(pid);
      this.pierced.delete(pid);
      this.owners.delete(pid);
      this.spellIds.delete(pid);
    }

    if (this.state.enemies.size === 0) this.clearWave();
    this.flushFx();
  }
}
