import { Room } from 'colyseus';
import { schema, t, MapSchema } from '@colyseus/schema';
import { verifyToken } from './auth.js';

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
});

const DungeonState = schema({
  wave: t.number(),
  score: t.number(),
  status: t.string(), // 'active' | 'gameover'
  heroes: t.map(DungeonHero),
  enemies: t.map(Enemy),
  projectiles: t.map(Projectile),
});

export const ARENA_HALF = 11.5;
export const PILLARS = [
  { x: -5, z: -5, r: 1.15 },
  { x: 5, z: -5, r: 1.15 },
  { x: -5, z: 5, r: 1.15 },
  { x: 5, z: 5, r: 1.15 },
];

export function resolveArenaPos(x, z) {
  let nx = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, Number(x) || 0));
  let nz = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, Number(z) || 0));
  for (const p of PILLARS) {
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

const HERO_SPEED = 6.5;
const PROJ_SPEED = 14;
const ENEMY_PROJ_SPEED = 7.5;

export class DungeonRoom extends Room {
  maxClients = 8;
  state = new DungeonState();
  inputs = new Map(); // sessionId -> { dx, dz }
  fireTimers = new Map(); // sessionId -> seconds until next auto-shot
  enemyFireTimers = new Map(); // enemyId -> seconds
  nextId = 1;

  messages = {
    input: (client, msg) => {
      const dx = Math.max(-1, Math.min(1, Number(msg?.dx) || 0));
      const dz = Math.max(-1, Math.min(1, Number(msg?.dz) || 0));
      this.inputs.set(client.sessionId, { dx, dz });
    },
    ability: (client) => this.castAbility(client.sessionId),
    restart: () => {
      if (this.state.status === 'gameover') this.resetRun();
    },
  };

  onCreate() {
    this.state.wave = 1;
    this.state.score = 0;
    this.state.status = 'active';
    this.state.heroes = new MapSchema();
    this.state.enemies = new MapSchema();
    this.state.projectiles = new MapSchema();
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
    const angle = Math.random() * Math.PI * 2;
    this.state.heroes.set(
      client.sessionId,
      new DungeonHero({
        name,
        color,
        x: Math.cos(angle) * 2,
        z: Math.sin(angle) * 2,
        hp: 100,
        maxHp: 100,
        shield: 0,
        cooldown: 0,
        alive: true,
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
    this.enemyFireTimers.clear();
    this.state.heroes.forEach((h) => {
      h.hp = h.maxHp;
      h.shield = 0;
      h.cooldown = 0;
      h.alive = true;
      h.x = 0;
      h.z = 0;
    });
    this.spawnWave(1);
  }

  spawnWave(wave) {
    const isBoss = wave % 3 === 0;
    const count = isBoss ? 2 + Math.floor(wave / 2) : 3 + wave;
    for (let i = 0; i < count; i++) {
      const side = i % 4;
      const spread = (Math.random() * 2 - 1) * (ARENA_HALF - 1.5);
      const x = side === 0 ? -ARENA_HALF + 1 : side === 1 ? ARENA_HALF - 1 : spread;
      const z = side === 2 ? -ARENA_HALF + 1 : side === 3 ? ARENA_HALF - 1 : spread;
      const kind = i % 3 === 0 ? 'goblin' : 'slime';
      const maxHp = (kind === 'goblin' ? 35 : 45) + wave * 12;
      const id = `e-${this.nextId++}`;
      this.state.enemies.set(id, new Enemy({ kind, x, z, hp: maxHp, maxHp }));
      this.enemyFireTimers.set(id, 1.2 + Math.random());
    }
    if (isBoss) {
      const id = `e-${this.nextId++}`;
      const maxHp = 180 + wave * 40;
      this.state.enemies.set(id, new Enemy({ kind: 'boss', x: 0, z: -ARENA_HALF + 2, hp: maxHp, maxHp }));
      this.enemyFireTimers.set(id, 1.5);
    }
  }

  spawnProjectile(x, z, vx, vz, fromEnemy, color) {
    const id = `p-${this.nextId++}`;
    this.state.projectiles.set(id, new Projectile({ x, z, vx, vz, fromEnemy, color }));
  }

  castAbility(sessionId) {
    const hero = this.state.heroes.get(sessionId);
    if (!hero || !hero.alive || hero.cooldown > 0 || this.state.status !== 'active') return false;
    hero.cooldown = 5;
    hero.shield = Math.min(60, hero.shield + 25);
    // Heal nearby party members
    this.state.heroes.forEach((h) => {
      if (h.alive) h.hp = Math.min(h.maxHp, h.hp + 15);
    });
    // 8-way arrow nova
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.spawnProjectile(hero.x, hero.z, Math.cos(a) * PROJ_SPEED, Math.sin(a) * PROJ_SPEED, false, '#ffd166');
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

    // 1. Move heroes & Archero stop-to-shoot
    let anyAlive = false;
    this.state.heroes.forEach((hero, id) => {
      if (!hero.alive) return;
      anyAlive = true;
      hero.cooldown = Math.max(0, hero.cooldown - dt);

      const inp = this.inputs.get(id) || { dx: 0, dz: 0 };
      const mag = Math.hypot(inp.dx, inp.dz);
      if (mag > 0.05) {
        const nx = hero.x + (inp.dx / mag) * HERO_SPEED * dt;
        const nz = hero.z + (inp.dz / mag) * HERO_SPEED * dt;
        const pos = resolveArenaPos(nx, nz);
        hero.x = pos.x;
        hero.z = pos.z;
      } else {
        // Archero mechanic: standing still auto-fires at nearest enemy!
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
            const dx = nearest.x - hero.x;
            const dz = nearest.z - hero.z;
            const d = Math.max(0.01, Math.hypot(dx, dz));
            this.spawnProjectile(
              hero.x,
              hero.z,
              (dx / d) * PROJ_SPEED,
              (dz / d) * PROJ_SPEED,
              false,
              hero.color || '#ffd166',
            );
            this.fireTimers.set(id, 0.42);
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

    // 2. Move enemies & enemy attacks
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
      const speed = enemy.kind === 'slime' ? 2.6 : enemy.kind === 'boss' ? 1.8 : 2.1;

      if (enemy.kind === 'goblin' && d < 6) {
        // Ranged goblin keeps distance
      } else {
        const pos = resolveArenaPos(enemy.x + (dx / d) * speed * dt, enemy.z + (dz / d) * speed * dt);
        enemy.x = pos.x;
        enemy.z = pos.z;
      }

      // Melee contact damage
      if (d < (enemy.kind === 'boss' ? 1.4 : 0.85)) {
        this.damageHero(target, (enemy.kind === 'boss' ? 24 : 14) * dt);
      }

      // Ranged fire for goblins and boss
      if (enemy.kind === 'goblin' || enemy.kind === 'boss') {
        const tNext = (this.enemyFireTimers.get(eid) ?? 1.5) - dt;
        if (tNext <= 0) {
          if (enemy.kind === 'boss') {
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2 + this.state.wave * 0.3;
              this.spawnProjectile(enemy.x, enemy.z, Math.cos(a) * ENEMY_PROJ_SPEED, Math.sin(a) * ENEMY_PROJ_SPEED, true, '#ff4d6d');
            }
            this.enemyFireTimers.set(eid, 2.2);
          } else {
            this.spawnProjectile(enemy.x, enemy.z, (dx / d) * ENEMY_PROJ_SPEED, (dz / d) * ENEMY_PROJ_SPEED, true, '#c77dff');
            this.enemyFireTimers.set(eid, 2.0);
          }
        } else {
          this.enemyFireTimers.set(eid, tNext);
        }
      }
    });

    // 3. Advance projectiles & hit detection
    const toRemove = [];
    this.state.projectiles.forEach((p, pid) => {
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      // Out of bounds or hit pillar
      if (Math.abs(p.x) > ARENA_HALF || Math.abs(p.z) > ARENA_HALF) {
        toRemove.push(pid);
        return;
      }
      for (const pil of PILLARS) {
        if (Math.hypot(p.x - pil.x, p.z - pil.z) < pil.r - 0.15) {
          toRemove.push(pid);
          return;
        }
      }

      if (p.fromEnemy) {
        this.state.heroes.forEach((h) => {
          if (h.alive && Math.hypot(p.x - h.x, p.z - h.z) < 0.65) {
            this.damageHero(h, 12);
            toRemove.push(pid);
          }
        });
      } else {
        let hit = false;
        this.state.enemies.forEach((e, eid) => {
          if (hit) return;
          const hitR = e.kind === 'boss' ? 1.25 : 0.75;
          if (Math.hypot(p.x - e.x, p.z - e.z) < hitR) {
            e.hp -= 18;
            hit = true;
            toRemove.push(pid);
            if (e.hp <= 0) {
              this.state.enemies.delete(eid);
              this.enemyFireTimers.delete(eid);
              this.state.score += e.kind === 'boss' ? 10 : 1;
            }
          }
        });
      }
    });
    for (const pid of toRemove) this.state.projectiles.delete(pid);

    // 4. Next wave when all enemies cleared!
    if (this.state.enemies.size === 0) {
      this.state.wave += 1;
      // Revive / heal party between waves
      this.state.heroes.forEach((h) => {
        h.alive = true;
        h.hp = Math.min(h.maxHp, Math.max(h.hp, 40) + 25);
      });
      this.spawnWave(this.state.wave);
    }
  }
}
