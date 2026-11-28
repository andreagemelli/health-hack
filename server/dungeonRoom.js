import { Room } from 'colyseus';
import { schema, t, MapSchema } from '@colyseus/schema';
import { verifyToken } from './auth.js';
import { profiles } from './profile.js';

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
  alive: t.boolean(),
  level: t.number(),
  damage: t.number(),
  speed: t.number(),
  multishot: t.number(),
  fireDelay: t.number(),
  upgrades: t.number(),
});

const Enemy = schema({
  kind: t.string(), // 'slime' | 'goblin' | 'boss'
  x: t.number(),
  z: t.number(),
  hp: t.number(),
  maxHp: t.number(),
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
  kind: t.string(), // 'heal' | 'fury'
  x: t.number(),
  z: t.number(),
});

const DungeonState = schema({
  biome: t.string(),
  wave: t.number(),
  score: t.number(),
  status: t.string(), // 'active' | 'gameover'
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

const PROJ_SPEED = 14;
const ENEMY_PROJ_SPEED = 7.5;

export class DungeonRoom extends Room {
  maxClients = 8;
  state = new DungeonState();
  inputs = new Map();
  fireTimers = new Map();
  enemyFireTimers = new Map();
  nextId = 1;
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

    const angle = Math.random() * Math.PI * 2;
    const spawn = resolveArenaPos(Math.cos(angle) * 2.4, Math.sin(angle) * 2.4, this.biomeCfg.pillars);
    this.state.heroes.set(
      client.sessionId,
      new DungeonHero({
        name,
        color,
        x: spawn.x,
        z: spawn.z,
        hp: maxHp,
        maxHp,
        shield: 0,
        cooldown: 0,
        alive: true,
        level,
        damage,
        speed,
        multishot: 1,
        fireDelay: 0.42,
        upgrades: 0,
      }),
    );
    this.inputs.set(client.sessionId, { dx: 0, dz: 0 });
    this.fireTimers.set(client.sessionId, 0);
  }

  onLeave(client) {
    this.state.heroes.delete(client.sessionId);
    this.inputs.delete(client.sessionId);
    this.fireTimers.delete(client.sessionId);
  }

  resetRun() {
    this.state.wave = 1;
    this.state.score = 0;
    this.state.status = 'active';
    this.state.enemies.clear();
    this.state.projectiles.clear();
    this.state.loot.clear();
    this.enemyFireTimers.clear();
    this.state.heroes.forEach((h) => {
      h.hp = h.maxHp;
      h.shield = 0;
      h.cooldown = 0;
      h.alive = true;
      h.multishot = 1;
      h.fireDelay = 0.42;
      h.upgrades = 0;
      const sp = resolveArenaPos(0, 2.5, this.biomeCfg.pillars);
      h.x = sp.x;
      h.z = sp.z;
    });
    this.spawnWave(1);
  }

  spawnWave(wave) {
    const isBoss = this.biomeCfg.id === 'citadel' ? wave % 2 === 0 : wave % 3 === 0;
    const count = isBoss ? 2 + Math.floor(wave / 2) : 3 + wave;
    for (let i = 0; i < count; i++) {
      const side = i % 4;
      const spread = (Math.random() * 2 - 1) * (ARENA_HALF - 1.5);
      const x = side === 0 ? -ARENA_HALF + 1 : side === 1 ? ARENA_HALF - 1 : spread;
      const z = side === 2 ? -ARENA_HALF + 1 : side === 3 ? ARENA_HALF - 1 : spread;
      const goblinRatio = this.biomeCfg.id === 'volcano' || this.biomeCfg.id === 'citadel' ? 2 : 3;
      const kind = i % goblinRatio === 0 ? 'goblin' : 'slime';
      const maxHp = Math.round(((kind === 'goblin' ? 35 : 45) + wave * 12) * this.biomeCfg.hpScale);
      const id = `e-${this.nextId++}`;
      this.state.enemies.set(id, new Enemy({ kind, x, z, hp: maxHp, maxHp }));
      this.enemyFireTimers.set(id, 1.2 + Math.random());
    }
    if (isBoss) {
      const id = `e-${this.nextId++}`;
      const maxHp = Math.round((180 + wave * 40) * this.biomeCfg.hpScale);
      this.state.enemies.set(id, new Enemy({ kind: 'boss', x: 0, z: -ARENA_HALF + 2, hp: maxHp, maxHp }));
      this.enemyFireTimers.set(id, 1.5);
    }
  }

  spawnProjectile(x, z, vx, vz, fromEnemy, color, damage = 18) {
    const id = `p-${this.nextId++}`;
    this.state.projectiles.set(id, new Projectile({ x, z, vx, vz, fromEnemy, color, damage }));
  }

  applyUpgrade(sessionId, kind) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || hero.upgrades <= 0) return false;
    if (kind === 'multishot') {
      hero.multishot = Math.min(5, hero.multishot + 1);
    } else if (kind === 'rapid') {
      hero.fireDelay = Math.max(0.16, hero.fireDelay * 0.78);
    } else if (kind === 'vitality') {
      hero.maxHp += 30;
      hero.hp = Math.min(hero.maxHp, hero.hp + 40);
    } else if (kind === 'power') {
      hero.damage += 8;
    } else {
      return false;
    }
    hero.upgrades -= 1;
    return true;
  }

  castDash(sessionId) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !hero.alive || this.state.status !== 'active') return false;
    const now = Date.now();
    const last = this.dashTimes?.get(sessionId) ?? 0;
    if (now - last < 2000) return false;
    if (!this.dashTimes) this.dashTimes = new Map();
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
    hero.cooldown = 5;
    hero.shield = Math.min(60, hero.shield + 25);
    this.state.heroes.forEach((h) => {
      if (h.alive) h.hp = Math.min(h.maxHp, h.hp + 15);
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.spawnProjectile(hero.x, hero.z, Math.cos(a) * PROJ_SPEED, Math.sin(a) * PROJ_SPEED, false, '#ffd166', hero.damage);
    }
    return true;
  }

  damageHero(hero, amount) {
    if (!hero.alive) return;
    const absorbed = Math.min(hero.shield, amount);
    hero.shield -= absorbed;
    hero.hp = Math.max(0, hero.hp - (amount - absorbed));
    if (hero.hp <= 0) hero.alive = false;
  }

  tick(dt) {
    if (this.state.status !== 'active') return;
    const pillars = this.biomeCfg.pillars;

    let anyAlive = false;
    this.state.heroes.forEach((hero, id) => {
      if (!hero.alive) return;
      anyAlive = true;
      hero.cooldown = Math.max(0, hero.cooldown - dt);

      const inp = this.inputs.get(id) || { dx: 0, dz: 0 };
      const mag = Math.hypot(inp.dx, inp.dz);
      if (mag > 0.05) {
        const nx = hero.x + (inp.dx / mag) * hero.speed * dt;
        const nz = hero.z + (inp.dz / mag) * hero.speed * dt;
        const pos = resolveArenaPos(nx, nz, pillars);
        hero.x = pos.x;
        hero.z = pos.z;
      } else {
        const nextFire = (this.fireTimers.get(id) ?? 0) - dt;
        if (nextFire <= 0) {
          let nearest = null;
          let bestDist = Infinity;
          this.state.enemies.forEach((e) => {
            const d = Math.hypot(e.x - hero.x, e.z - hero.z);
            if (d < bestDist) {
              bestDist = d;
              nearest = e;
            }
          });
          if (nearest && bestDist < 18) {
            const baseAngle = Math.atan2(nearest.z - hero.z, nearest.x - hero.x);
            const shots = Math.max(1, hero.multishot || 1);
            const spread = 0.16;
            for (let s = 0; s < shots; s++) {
              const offset = (s - (shots - 1) / 2) * spread;
              const a = baseAngle + offset;
              this.spawnProjectile(
                hero.x,
                hero.z,
                Math.cos(a) * PROJ_SPEED,
                Math.sin(a) * PROJ_SPEED,
                false,
                hero.color || '#ffd166',
                hero.damage,
              );
            }
            this.fireTimers.set(id, hero.fireDelay || 0.42);
          } else {
            this.fireTimers.set(id, 0.1);
          }
        } else {
          this.fireTimers.set(id, nextFire);
        }
      }
    });

    if (this.state.heroes.size > 0 && !anyAlive) {
      this.state.status = 'gameover';
      return;
    }

    this.state.enemies.forEach((enemy, eid) => {
      let target = null;
      let bestDist = Infinity;
      this.state.heroes.forEach((h) => {
        if (!h.alive) return;
        const d = Math.hypot(h.x - enemy.x, h.z - enemy.z);
        if (d < bestDist) {
          bestDist = d;
          target = h;
        }
      });
      if (!target) return;

      const dx = target.x - enemy.x;
      const dz = target.z - enemy.z;
      const d = Math.max(0.01, Math.hypot(dx, dz));
      const baseSpeed = enemy.kind === 'slime' ? 2.6 : enemy.kind === 'boss' ? 1.8 : 2.1;
      const speed = baseSpeed * this.biomeCfg.speedScale;

      if (enemy.kind === 'goblin' && d < 6) {
        // Ranged goblin keeps distance
      } else {
        const pos = resolveArenaPos(enemy.x + (dx / d) * speed * dt, enemy.z + (dz / d) * speed * dt, pillars);
        enemy.x = pos.x;
        enemy.z = pos.z;
      }

      if (d < (enemy.kind === 'boss' ? 1.4 : 0.85)) {
        this.damageHero(target, (enemy.kind === 'boss' ? 24 : 14) * dt);
      }

      if (enemy.kind === 'goblin' || enemy.kind === 'boss') {
        const tNext = (this.enemyFireTimers.get(eid) ?? 1.5) - dt;
        if (tNext <= 0) {
          if (enemy.kind === 'boss') {
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2 + this.state.wave * 0.3;
              this.spawnProjectile(enemy.x, enemy.z, Math.cos(a) * ENEMY_PROJ_SPEED, Math.sin(a) * ENEMY_PROJ_SPEED, true, '#ff4d6d', 14);
            }
            this.enemyFireTimers.set(eid, 2.2);
          } else {
            this.spawnProjectile(enemy.x, enemy.z, (dx / d) * ENEMY_PROJ_SPEED, (dz / d) * ENEMY_PROJ_SPEED, true, '#c77dff', 12);
            this.enemyFireTimers.set(eid, 2.0);
          }
        } else {
          this.enemyFireTimers.set(eid, tNext);
        }
      }
    });

    const toRemove = [];
    this.state.projectiles.forEach((p, pid) => {
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      if (Math.abs(p.x) > ARENA_HALF || Math.abs(p.z) > ARENA_HALF) {
        toRemove.push(pid);
        return;
      }
      for (const pil of pillars) {
        if (Math.hypot(p.x - pil.x, p.z - pil.z) < pil.r - 0.15) {
          toRemove.push(pid);
          return;
        }
      }

      if (p.fromEnemy) {
        this.state.heroes.forEach((h) => {
          if (h.alive && Math.hypot(p.x - h.x, p.z - h.z) < 0.65) {
            this.damageHero(h, p.damage || 12);
            toRemove.push(pid);
          }
        });
      } else {
        let hit = false;
        this.state.enemies.forEach((e, eid) => {
          if (hit) return;
          const hitR = e.kind === 'boss' ? 1.25 : 0.75;
          if (Math.hypot(p.x - e.x, p.z - e.z) < hitR) {
            e.hp -= p.damage || 18;
            hit = true;
            toRemove.push(pid);
            if (e.hp <= 0) {
              if (Math.random() < 0.38 || e.kind === 'boss') {
                const lid = `l-${this.nextId++}`;
                this.state.loot.set(lid, new Loot({ kind: Math.random() < 0.6 ? 'heal' : 'fury', x: e.x, z: e.z }));
              }
              this.state.enemies.delete(eid);
              this.enemyFireTimers.delete(eid);
              this.state.score += e.kind === 'boss' ? 10 : 1;
            }
          }
        });
      }
    });
    for (const pid of toRemove) this.state.projectiles.delete(pid);

    // Pick up loot orbs
    const pickedLoot = [];
    this.state.loot.forEach((item, lid) => {
      this.state.heroes.forEach((h) => {
        if (h.alive && Math.hypot(item.x - h.x, item.z - h.z) < 0.95) {
          if (item.kind === 'heal') h.hp = Math.min(h.maxHp, h.hp + 25);
          else h.damage += 4;
          pickedLoot.push(lid);
        }
      });
    });
    for (const lid of pickedLoot) this.state.loot.delete(lid);

    if (this.state.enemies.size === 0) {
      this.state.wave += 1;
      this.state.heroes.forEach((h) => {
        h.alive = true;
        h.hp = Math.min(h.maxHp, Math.max(h.hp, 40) + 25);
        h.upgrades += 1;
      });
      this.spawnWave(this.state.wave);
    }
  }
}
