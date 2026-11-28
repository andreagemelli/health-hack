import { Room } from 'colyseus';
import { schema, t, MapSchema } from '@colyseus/schema';
import { verifyToken } from './auth.js';
import { profiles } from './profile.js';
import { GEAR_BY_ID } from './gear.js';
import { UPGRADES } from './upgrades.js';
import { ECUS, earn } from './shop.js';
import { deriveHeroStats } from './stats.js';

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
    zones: [
      { kind: 'sunwell', x: -6.2, z: 4.5, r: 2.1 },
      { kind: 'sunwell', x: 6.2, z: -4.5, r: 2.1 },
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
    zones: [
      { kind: 'sanctuary', x: 0, z: 0, r: 2.5 },
      { kind: 'spikes', x: 0, z: -5.2, r: 1.8 },
      { kind: 'spikes', x: 0, z: 5.2, r: 1.8 },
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
    zones: [
      { kind: 'forge', x: 0, z: 0, r: 3.9 },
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
    zones: [
      { kind: 'portal', x: -8.5, z: 0, r: 1.4, toX: 8.5, toZ: 0 },
      { kind: 'portal', x: 8.5, z: 0, r: 1.4, toX: -8.5, toZ: 0 },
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
  weaponKind: t.string(), // 'sword' | 'bow' | 'staff'
  combo: t.number(), // 0..3 combo step
  parryCd: t.number(),
  parryActive: t.number(),
  earned: t.number(), // Écus earned this run (waves cleared, coins from spell kills)
  biomeBuff: t.string(), // '' | 'sunwell' | 'sanctuary' | 'forge' | 'haste'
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
  kind: t.string(), // 'arrow' | 'orb' | 'wave' | 'enemy'
});

const Loot = schema({
  kind: t.string(), // 'heal' | 'coin' (an Écu, dropped by spell kills)
  x: t.number(),
  z: t.number(),
});

const DungeonState = schema({
  biome: t.string(),
  partyCode: t.string(),
  wave: t.number(),
  score: t.number(),
  status: t.string(), // 'active' | 'intermission' | 'gameover'
  countdown: t.number(),
  heroes: t.map(DungeonHero),
  enemies: t.map(Enemy),
  projectiles: t.map(Projectile),
  loot: t.map(Loot),
});

export const activeDungeons = new Set();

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
  slams = []; // telegraphed boss AoE slams: { x, z, r, t }
  bossSlamCd = 4.2;
  hazards = []; // biome environmental hazards: { kind, x, z, r, t, heroDmg, enemyDmg }
  hazardCd = 3.5;
  portalCd = new Map(); // sessionId -> seconds until next warp
  codes = new Map(); // sessionId -> Companion code, to pay Écus into the Hero's profile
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
    parry: (client) => this.castParry(client.sessionId),
    attack: (client, msg) => this.manualAttack(client.sessionId, msg),
    weapon: (client, msg) => this.switchWeapon(client.sessionId, String(msg?.kind || '')),
    upgrade: (client, msg) => this.applyUpgrade(client.sessionId, String(msg?.kind || '')),
    restart: () => {
      if (this.state.status === 'gameover') this.resetRun();
    },
  };

  onCreate(options = {}) {
    const biomeId = BIOMES[options.biome] ? options.biome : 'crypt';
    this.biomeCfg = BIOMES[biomeId];
    this.partyCode = String(options.partyCode || '').trim().toUpperCase().slice(0, 12);
    this.state.biome = biomeId;
    this.state.partyCode = this.partyCode;
    this.state.wave = 1;
    this.state.score = 0;
    this.state.status = 'active';
    this.state.countdown = 0;
    this.state.heroes = new MapSchema();
    this.state.enemies = new MapSchema();
    this.state.projectiles = new MapSchema();
    this.state.loot = new MapSchema();
    activeDungeons.add(this);
    this.spawnWave(1);
    this.setSimulationInterval((dt) => this.tick(dt / 1000), 50);
  }

  onDispose() {
    activeDungeons.delete(this);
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
    const level = prof?.hero?.level ?? 1;
    const equippedWeapon = GEAR_BY_ID[prof?.loadout?.weapon];
    const weaponKind = ['sword', 'bow', 'staff'].includes(equippedWeapon?.kind) ? equippedWeapon.kind : 'sword';
    const derived = deriveHeroStats(prof?.hero || {});
    const { maxHp, damage, speed, crit, fireDelay, pierce, abilityCd, startShield } = derived;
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
      shield: startShield,
      cooldown: 0,
      abilityCd,
      // Joining a run that is already lost: wait for the restart instead of being thrown in alone.
      alive: this.state.status !== 'gameover',
      revive: 0,
      level,
      damage,
      speed,
      multishot: 1,
      fireDelay,
      crit,
      pierce,
      kills: 0,
      dealt: 0,
      weaponKind,
      combo: 0,
      parryCd: 0,
      parryActive: 0,
      earned: 0,
      biomeBuff: this.biomeCfg.id === 'citadel' ? 'haste' : '',
      upgrades: '',
      choices: '',
    });
    this.baseStats.set(client.sessionId, derived);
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
    this.slams = [];
    this.bossSlamCd = 4.2;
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
      const base = this.baseStats.get(id) || deriveHeroStats();
      h.maxHp = base.maxHp;
      h.damage = base.damage;
      h.speed = base.speed;
      h.hp = h.maxHp;
      h.shield = base.startShield || 0;
      h.cooldown = 0;
      h.abilityCd = base.abilityCd || 5;
      h.alive = true;
      h.revive = 0;
      h.multishot = 1;
      h.fireDelay = base.fireDelay || BASE_FIRE_DELAY;
      h.crit = base.crit ?? 0.05;
      h.pierce = base.pierce || 0;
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

  spawnProjectile(x, z, vx, vz, fromEnemy, color, damage = 18, pierce = 0, owner = null, kind = null) {
    const id = `p-${this.nextId++}`;
    const pKind = kind || (fromEnemy ? 'enemy' : 'arrow');
    this.state.projectiles.set(id, new Projectile({ x, z, vx, vz, fromEnemy, color, damage, kind: pKind }));
    if (owner) this.owners.set(id, owner);
    if (pierce > 0) this.pierced.set(id, { left: pierce, hit: new Set() });
    return id;
  }

  switchWeapon(sessionId, kind) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !['sword', 'bow', 'staff'].includes(kind)) return false;
    hero.weaponKind = kind;
    hero.combo = 0;
    return true;
  }

  castParry(sessionId) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !hero.alive || hero.parryCd > 0 || this.state.status !== 'active') return false;
    hero.parryActive = 0.65;
    hero.parryCd = 3.5;
    this.emit({ t: 'parry', id: sessionId, x: hero.x, z: hero.z });
    return true;
  }

  applyEnemyDamage(eid, enemy, amount, attackerId, critBonus = 0, knockX = 0, knockZ = 0) {
    const attacker = attackerId ? this.state.heroes.get(attackerId) : null;
    const forgeMult = attacker?.biomeBuff === 'forge' ? 1.35 : 1;
    const partyMult = this.state.heroes.size >= 2 ? 1.15 : 1;
    const critChance = Math.min(1, (attacker?.crit ?? 0.05) + critBonus);
    const crit = Math.random() < critChance;
    const dmg = Math.max(1, Math.round(amount * forgeMult * partyMult * (crit ? 1.85 : 1)));
    enemy.hp -= dmg;
    if (attacker) attacker.dealt += dmg;
    if (knockX !== 0 || knockZ !== 0) {
      const resist = enemy.kind === 'boss' ? 0.25 : 1;
      const pos = resolveArenaPos(enemy.x + knockX * resist, enemy.z + knockZ * resist, this.biomeCfg.pillars);
      enemy.x = pos.x;
      enemy.z = pos.z;
    }
    this.emit({ t: 'hit', x: enemy.x, z: enemy.z, a: dmg, c: crit ? 1 : 0 });
    if (enemy.hp <= 0) {
      this.killEnemy(eid, enemy, attackerId);
      return true;
    }
    return false;
  }

  castDash(sessionId) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !hero.alive || this.state.status !== 'active') return false;
    const base = this.baseStats.get(sessionId) || deriveHeroStats();
    const now = Date.now();
    if (now - (this.dashTimes.get(sessionId) ?? 0) < (base.dashCdMs || 2000)) return false;
    this.dashTimes.set(sessionId, now);
    const inp = this.inputs.get(sessionId) || { dx: 0, dz: 0 };
    const mag = Math.hypot(inp.dx, inp.dz);
    const dx = mag > 0.05 ? inp.dx / mag : 0;
    const dz = mag > 0.05 ? inp.dz / mag : -1;
    const startX = hero.x;
    const startZ = hero.z;
    const pos = resolveArenaPos(hero.x + dx * 3.4, hero.z + dz * 3.4, this.biomeCfg.pillars);
    hero.x = pos.x;
    hero.z = pos.z;

    // Weapon-specific dash mechanic!
    if (hero.weaponKind === 'sword') {
      // Dash-Strike: slash enemies along the dash path
      const midX = (startX + pos.x) / 2;
      const midZ = (startZ + pos.z) / 2;
      this.emit({ t: 'slash', x: midX, z: midZ, a: Math.atan2(dz, dx), r: 3.4, heavy: 1 });
      [...this.state.enemies.entries()].forEach(([eid, e]) => {
        if (e.spawn > 0) return;
        if (Math.hypot(e.x - midX, e.z - midZ) < 2.6) {
          this.applyEnemyDamage(eid, e, hero.damage * 1.2, sessionId, 0.1, dx * 1.4, dz * 1.4);
        }
      });
    } else if (hero.weaponKind === 'staff') {
      // Arcane Blink: shockwave at departure
      this.emit({ t: 'blast', x: startX, z: startZ, r: 3.0 });
      [...this.state.enemies.entries()].forEach(([eid, e]) => {
        if (e.spawn > 0) return;
        const d = Math.hypot(e.x - startX, e.z - startZ);
        if (d < 3.0) {
          const kx = d > 0.05 ? ((e.x - startX) / d) * 1.6 : 0;
          const kz = d > 0.05 ? ((e.z - startZ) / d) * 1.6 : 0;
          this.applyEnemyDamage(eid, e, hero.damage * 0.95, sessionId, 0, kx, kz);
        }
      });
    } else {
      // Bow Backstep: caltrop snare burst at departure
      this.emit({ t: 'blast', x: startX, z: startZ, r: 2.3 });
      [...this.state.enemies.entries()].forEach(([eid, e]) => {
        if (e.spawn > 0) return;
        if (Math.hypot(e.x - startX, e.z - startZ) < 2.3) {
          this.applyEnemyDamage(eid, e, hero.damage * 0.85, sessionId, 0.15, -dx * 1.1, -dz * 1.1);
        }
      });
    }
    return true;
  }

  castAbility(sessionId) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !hero.alive || hero.cooldown > 0 || this.state.status !== 'active') return false;
    const base = this.baseStats.get(sessionId) || deriveHeroStats();
    hero.cooldown = hero.abilityCd || 5;
    hero.shield = Math.min(80, hero.shield + (base.novaShield || 25));
    const partyHeal = base.novaHeal || 15;
    this.state.heroes.forEach((h) => {
      if (h.alive) h.hp = Math.min(h.maxHp, h.hp + partyHeal);
    });
    const shots = base.novaShots || 8;
    for (let i = 0; i < shots; i++) {
      const a = (i / shots) * Math.PI * 2;
      const id = this.spawnProjectile(hero.x, hero.z, Math.cos(a) * PROJ_SPEED, Math.sin(a) * PROJ_SPEED, false, '#ffd166', hero.damage, hero.pierce, sessionId);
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
    if (hero.parryActive > 0) {
      // Blocked cleanly by active Parry!
      this.emit({ t: 'parry', id, x: hero.x, z: hero.z });
      return;
    }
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

  findNearestEnemy(hero) {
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
    return { nearest, bestDist };
  }

  manualAttack(sessionId, aim = {}) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !hero.alive || this.state.status !== 'active') return false;
    if ((this.fireTimers.get(sessionId) ?? 0) > 0) return false;
    const { nearest, bestDist } = this.findNearestEnemy(hero);

    let baseAngle = null;
    const adx = Number(aim?.dx);
    const adz = Number(aim?.dz);
    const hasAim = Number.isFinite(adx) && Number.isFinite(adz) && Math.hypot(adx, adz) > 0.05;
    if (hasAim) {
      baseAngle = Math.atan2(adz, adx);
    } else if (nearest && bestDist < 18) {
      baseAngle = Math.atan2(nearest.z - hero.z, nearest.x - hero.x);
    } else {
      const inp = this.inputs.get(sessionId) || { dx: 0, dz: 0 };
      baseAngle = Math.hypot(inp.dx, inp.dz) > 0.05 ? Math.atan2(inp.dz, inp.dx) : -Math.PI / 2;
    }

    // For sword melee cleave: check whether any enemy lies within cleave reach along the aimed arc (or nearby for finisher).
    const kind = hero.weaponKind || 'sword';
    let meleeTargetInRange = false;
    if (kind === 'sword') {
      const nextCombo = (hero.combo % 3) + 1;
      const range = nextCombo === 3 ? 4.3 : 3.85;
      const maxArc = nextCombo === 3 ? Math.PI : 1.25;
      this.state.enemies.forEach((e) => {
        if (meleeTargetInRange || e.spawn > 0) return;
        const dx = e.x - hero.x;
        const dz = e.z - hero.z;
        const d = Math.hypot(dx, dz);
        if (d > range) return;
        const ea = Math.atan2(dz, dx);
        const diff = Math.abs(((ea - baseAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (diff <= maxArc) meleeTargetInRange = true;
      });
    }

    this.performWeaponAttack(sessionId, hero, baseAngle, meleeTargetInRange);
    return true;
  }

  performWeaponAttack(id, hero, baseAngle, meleeTargetInRange = false) {
    const nextCombo = (hero.combo % 3) + 1;
    hero.combo = nextCombo;
    const isFinisher = nextCombo === 3;
    const n = Math.max(1, hero.multishot);
    const kind = hero.weaponKind || 'sword';
    const shotFx = { t: 'shot', id, x: hero.x, z: hero.z, a: baseAngle, w: kind, combo: nextCombo, heavy: isFinisher ? 1 : 0 };

    if (kind === 'sword' && meleeTargetInRange) {
      // True Melee Cleave with 3-hit combo & knockback!
      const isWhirlwind = isFinisher;
      const range = isWhirlwind ? 4.3 : 3.85;
      const maxArc = isWhirlwind ? Math.PI : 1.25; // 360° on 3rd hit, ~143° on hits 1-2
      const mult = isFinisher ? 1.65 : nextCombo === 2 ? 1.15 : 1.0;
      const kb = isFinisher ? 2.1 : 1.15;
      this.emit({ t: 'slash', id, x: hero.x, z: hero.z, a: baseAngle, r: range, heavy: isFinisher ? 1 : 0, combo: nextCombo });
      [...this.state.enemies.entries()].forEach(([eid, e]) => {
        if (e.spawn > 0) return;
        const dx = e.x - hero.x;
        const dz = e.z - hero.z;
        const d = Math.hypot(dx, dz);
        if (d > range) return;
        const ea = Math.atan2(dz, dx);
        const diff = Math.abs(((ea - baseAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (diff <= maxArc) {
          const kx = d > 0.05 ? (dx / d) * kb : Math.cos(baseAngle) * kb;
          const kz = d > 0.05 ? (dz / d) * kb : Math.sin(baseAngle) * kb;
          this.applyEnemyDamage(eid, e, hero.damage * mult, id, isFinisher ? 0.15 : 0, kx, kz);
        }
      });
      this.emit(shotFx);
      this.fireTimers.set(id, (hero.fireDelay || BASE_FIRE_DELAY) * (isFinisher ? 1.15 : 0.92));
      return;
    }

    if (kind === 'bow') {
      // High-velocity precision arrows; 3rd shot is a Charged Piercing Arrow!
      const speed = PROJ_SPEED * 1.45;
      const mult = isFinisher ? 1.5 : 1.0;
      const bonusPierce = isFinisher ? hero.pierce + 1 : hero.pierce;
      const color = isFinisher ? '#ffd166' : '#fef08a';
      for (let i = 0; i < n; i++) {
        const a = baseAngle + (i - (n - 1) / 2) * 0.12;
        this.spawnProjectile(hero.x, hero.z, Math.cos(a) * speed, Math.sin(a) * speed, false, color, Math.round(hero.damage * mult), bonusPierce, id, 'arrow');
      }
      this.emit(shotFx);
      this.fireTimers.set(id, (hero.fireDelay || BASE_FIRE_DELAY) * 0.85);
      return;
    }

    if (kind === 'staff') {
      // Explosive Arcane Orbs (+ Chain Lightning on 3rd cast!)
      const speed = PROJ_SPEED * 0.92;
      const color = isFinisher ? '#38bdf8' : '#c084fc';
      for (let i = 0; i < n; i++) {
        const a = baseAngle + (i - (n - 1) / 2) * 0.16;
        this.spawnProjectile(hero.x, hero.z, Math.cos(a) * speed, Math.sin(a) * speed, false, color, Math.round(hero.damage * (isFinisher ? 1.25 : 0.95)), hero.pierce, id, 'orb');
      }
      if (isFinisher) {
        // Chain lightning arcs to up to 2 nearby enemies
        let chained = 0;
        [...this.state.enemies.entries()].forEach(([eid, e]) => {
          if (chained >= 2 || e.spawn > 0) return;
          if (Math.hypot(e.x - hero.x, e.z - hero.z) < 9.5) {
            this.applyEnemyDamage(eid, e, hero.damage * 0.65, id, 0.1);
            this.emit({ t: 'blast', x: e.x, z: e.z, r: 1.6 });
            chained += 1;
          }
        });
      }
      this.emit(shotFx);
      this.fireTimers.set(id, (hero.fireDelay || BASE_FIRE_DELAY) * 1.08);
      return;
    }

    // Sword ranged fallback: Crescent Blade Wave + visible slash arc
    this.emit({ t: 'slash', id, x: hero.x, z: hero.z, a: baseAngle, r: isFinisher ? 3.2 : 2.6, heavy: isFinisher ? 1 : 0, combo: nextCombo });
    for (let i = 0; i < n; i++) {
      const a = baseAngle + (i - (n - 1) / 2) * 0.15;
      this.spawnProjectile(hero.x, hero.z, Math.cos(a) * (PROJ_SPEED * 1.1), Math.sin(a) * (PROJ_SPEED * 1.1), false, '#ffd166', hero.damage, hero.pierce, id, 'wave');
    }
    this.emit(shotFx);
    this.fireTimers.set(id, hero.fireDelay || BASE_FIRE_DELAY);
  }

  moveHeroes(dt) {
    const pillars = this.biomeCfg.pillars;
    this.state.heroes.forEach((hero, id) => {
      if (!hero.alive) return;
      hero.cooldown = Math.max(0, hero.cooldown - dt);
      hero.parryCd = Math.max(0, hero.parryCd - dt);
      hero.parryActive = Math.max(0, hero.parryActive - dt);
      const curTimer = this.fireTimers.get(id) ?? 0;
      if (curTimer > 0) this.fireTimers.set(id, Math.max(0, curTimer - dt));
      const inp = this.inputs.get(id) || { dx: 0, dz: 0 };
      const mag = Math.hypot(inp.dx, inp.dz);
      if (mag > 0.05) {
        const speedMult = this.biomeCfg.id === 'citadel' ? 1.15 : 1;
        const pos = resolveArenaPos(hero.x + (inp.dx / mag) * hero.speed * speedMult * dt, hero.z + (inp.dz / mag) * hero.speed * speedMult * dt, pillars);
        hero.x = pos.x;
        hero.z = pos.z;
      }
    });
  }

  tickBiome(dt) {
    const biomeId = this.biomeCfg.id;
    const zones = this.biomeCfg.zones || [];

    // Per-hero static biome zone effects (Sunwells, Crypt Sanctuary, Volcano Forge Ring, Citadel Warp Portals)
    this.state.heroes.forEach((hero, id) => {
      if (!hero.alive) {
        hero.biomeBuff = '';
        return;
      }
      const pcd = Math.max(0, (this.portalCd.get(id) ?? 0) - dt);
      this.portalCd.set(id, pcd);

      let buff = biomeId === 'citadel' ? 'haste' : '';
      for (const z of zones) {
        const d = Math.hypot(hero.x - z.x, hero.z - z.z);
        if (d > z.r) continue;
        if (z.kind === 'sunwell') {
          buff = 'sunwell';
          if (hero.hp < hero.maxHp) hero.hp = Math.min(hero.maxHp, hero.hp + 8 * dt);
        } else if (z.kind === 'sanctuary') {
          buff = 'sanctuary';
          if (hero.cooldown > 0) hero.cooldown = Math.max(0, hero.cooldown - dt);
        } else if (z.kind === 'forge') {
          buff = 'forge';
        } else if (z.kind === 'portal' && pcd <= 0) {
          this.portalCd.set(id, 2.5);
          const dest = resolveArenaPos(z.toX, z.toZ, this.biomeCfg.pillars);
          this.emit({ t: 'warp', id, x: hero.x, z: hero.z, toX: dest.x, toZ: dest.z });
          hero.x = dest.x;
          hero.z = dest.z;
          break;
        }
      }
      hero.biomeBuff = buff;
    });

    // Periodic telegraphed environmental hazards (Crypt spikes, Volcano lava geysers, Citadel starfall)
    if (biomeId === 'crypt' || biomeId === 'volcano' || biomeId === 'citadel') {
      this.hazardCd -= dt;
      if (this.hazardCd <= 0) {
        if (biomeId === 'crypt') {
          this.hazardCd = 5.5;
          for (const z of zones.filter((zz) => zz.kind === 'spikes')) {
            this.hazards.push({ kind: 'spikes', x: z.x, z: z.z, r: z.r, t: 1.15, heroDmg: 20, enemyDmg: 35 });
            this.emit({ t: 'telegraph', x: z.x, z: z.z, r: z.r });
          }
        } else if (biomeId === 'volcano') {
          this.hazardCd = 4.2;
          const a = Math.random() * Math.PI * 2;
          const dist = 3.2 + Math.random() * 6.5;
          const pos = resolveArenaPos(Math.cos(a) * dist, Math.sin(a) * dist, this.biomeCfg.pillars);
          this.hazards.push({ kind: 'geyser', x: pos.x, z: pos.z, r: 2.3, t: 1.25, heroDmg: 24, enemyDmg: 42 });
          this.emit({ t: 'telegraph', x: pos.x, z: pos.z, r: 2.3 });
        } else if (biomeId === 'citadel') {
          this.hazardCd = 4.8;
          const a = Math.random() * Math.PI * 2;
          const dist = 2.6 + Math.random() * 6.8;
          const pos = resolveArenaPos(Math.cos(a) * dist, Math.sin(a) * dist, this.biomeCfg.pillars);
          this.hazards.push({ kind: 'starfall', x: pos.x, z: pos.z, r: 2.4, t: 1.2, heroDmg: 22, enemyDmg: 45 });
          this.emit({ t: 'telegraph', x: pos.x, z: pos.z, r: 2.4 });
        }
      }
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.t -= dt;
      if (hz.t > 0) continue;
      this.hazards.splice(i, 1);
      this.emit({ t: hz.kind, x: hz.x, z: hz.z, r: hz.r });
      this.state.heroes.forEach((h, hid) => {
        if (h.alive && Math.hypot(h.x - hz.x, h.z - hz.z) <= hz.r) {
          this.damageHero(h, hz.heroDmg, hid);
        }
      });
      [...this.state.enemies.entries()].forEach(([eid, e]) => {
        if (e.spawn > 0) return;
        const d = Math.hypot(e.x - hz.x, e.z - hz.z);
        if (d <= hz.r) {
          const kx = d > 0.05 ? ((e.x - hz.x) / d) * 1.4 : 0;
          const kz = d > 0.05 ? ((e.z - hz.z) / d) * 1.4 : 0;
          this.applyEnemyDamage(eid, e, hz.enemyDmg, null, 0, kx, kz);
        }
      });
    }
  }

  // Allies stand next to a downed Hero to bring them back: co-op, not grind. Charisma speeds up revives.
  tickRevives(dt) {
    this.state.heroes.forEach((down, id) => {
      if (down.alive) return;
      let bestRate = 0;
      this.state.heroes.forEach((h, hid) => {
        if (h.alive && Math.hypot(h.x - down.x, h.z - down.z) < REVIVE_RANGE) {
          const rate = this.baseStats.get(hid)?.reviveRate || 1;
          if (rate > bestRate) bestRate = rate;
        }
      });
      down.revive = bestRate > 0 ? Math.min(1, down.revive + (dt * bestRate) / REVIVE_TIME) : Math.max(0, down.revive - dt / (REVIVE_TIME * 2));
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
        else {
          const orbHeal = this.baseStats.get(bestId)?.healOrb || 25;
          best.hp = Math.min(best.maxHp, best.hp + orbHeal);
        }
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
      const bonus = this.baseStats.get(id)?.waveHealBonus || 0;
      h.hp = Math.min(h.maxHp, Math.max(h.hp, 40) + 25 + bonus);
      const p = profiles.get(this.codes.get(id));
      if (p) {
        p.bestWaves ??= {};
        p.bestWaves[this.state.biome] = Math.max(p.bestWaves[this.state.biome] || 0, this.state.wave);
      }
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
    this.tickBiome(dt);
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
            // Boss also paints a telegraphed AoE slam on the target hero!
            this.bossSlamCd -= 2.0;
            if (this.bossSlamCd <= 0 && target) {
              this.bossSlamCd = enraged ? 3.2 : 4.6;
              this.slams.push({ x: target.x, z: target.z, r: 3.3, t: 1.1 });
              this.emit({ t: 'telegraph', x: target.x, z: target.z, r: 3.3 });
            }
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
          if (h.alive && Math.hypot(p.x - h.x, p.z - h.z) < (h.parryActive > 0 ? 1.15 : 0.65)) {
            if (h.parryActive > 0) {
              // Perfect Parry reflects enemy projectile back at 2x damage!
              p.fromEnemy = false;
              p.vx = -p.vx * 1.6;
              p.vz = -p.vz * 1.6;
              p.damage = Math.round((p.damage || 12) * 2.2);
              p.color = '#ffd166';
              p.kind = 'wave';
              this.owners.set(pid, hid);
              this.emit({ t: 'parry', id: hid, x: h.x, z: h.z });
              return;
            }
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
        const critBonus = p.kind === 'arrow' ? 0.1 : 0;
        const crit = Math.random() < Math.min(1, (owner?.crit ?? 0.05) + critBonus);
        const dmg = Math.round((p.damage || 18) * (crit ? 2 : 1));
        e.hp -= dmg;
        if (owner) owner.dealt += dmg;
        this.emit({ t: 'hit', x: e.x, z: e.z, a: dmg, c: crit ? 1 : 0 });
        if (e.hp <= 0) this.killEnemy(eid, e, ownerId, this.spellIds.has(pid));
        // Staff Arcane Orbs explode on impact for AoE splash damage!
        if (p.kind === 'orb') {
          this.emit({ t: 'blast', x: p.x, z: p.z, r: 2.5 });
          [...this.state.enemies.entries()].forEach(([sid, se]) => {
            if (sid === eid || se.spawn > 0) return;
            if (Math.hypot(se.x - p.x, se.z - p.z) < 2.5) {
              this.applyEnemyDamage(sid, se, (p.damage || 18) * 0.65, ownerId);
            }
          });
        }
        if (pierce && pierce.left > 0) {
          pierce.left -= 1;
          pierce.hit.add(eid);
        } else {
          done = true;
          toRemove.add(pid);
        }
      });
    });
    // Tick telegraphed boss AoE slams
    if (this.slams.length) {
      const keep = [];
      for (const s of this.slams) {
        s.t -= dt;
        if (s.t <= 0) {
          this.emit({ t: 'blast', x: s.x, z: s.z, r: s.r });
          this.state.heroes.forEach((h, hid) => {
            if (h.alive && Math.hypot(h.x - s.x, h.z - s.z) < s.r) {
              this.damageHero(h, 28, hid);
            }
          });
        } else {
          keep.push(s);
        }
      }
      this.slams = keep;
    }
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
