import { Room } from 'colyseus';
import { schema, t, MapSchema } from '@colyseus/schema';

const Hero = schema({ name: t.string(), color: t.string(), x: t.number(), z: t.number(), synthetic: t.boolean() });
const TownState = schema({ heroes: t.map(Hero) });

const SIZE = 18; // the town is a square from -SIZE to SIZE
const SPEED = 4; // units per second
const clamp = (v) => Math.max(-SIZE, Math.min(SIZE, Number(v) || 0));
const rand = () => (Math.random() * 2 - 1) * SIZE;

// ponytail: Synthetic Heroes wander at random; drive them from Thryve profiles once the data loader exists.
const SYNTHETIC = [
  ['Early Bird Elsa', '#f6b26b'], ['Night Owl Nico', '#8e7cc3'],
  ['Gym Lover Gus', '#e06666'], ['Couch Hero Camille', '#76a5af'],
];

export class TownRoom extends Room {
  maxClients = 80;
  state = new TownState();
  targets = new Map();

  messages = {
    move: (client, msg) => this.targets.set(client.sessionId, { x: clamp(msg?.x), z: clamp(msg?.z) }),
  };

  onCreate() {
    this.state.heroes = new MapSchema();
    SYNTHETIC.forEach(([name, color], i) => {
      this.state.heroes.set(`synthetic-${i}`, new Hero({ name, color, x: rand(), z: rand(), synthetic: true }));
    });
    this.setSimulationInterval((dt) => this.tick(dt / 1000), 100);
  }

  onJoin(client, options = {}) {
    const name = String(options.name || 'Hero').slice(0, 20);
    const color = /^#[0-9a-f]{6}$/i.test(options.color) ? options.color : '#6fa8dc';
    this.state.heroes.set(client.sessionId, new Hero({ name, color, x: rand() / 3, z: rand() / 3, synthetic: false }));
    this.onHeroJoined?.(name, color);
  }

  onDrop(client) {
    this.allowReconnection(client, 60); // phones lock mid-pitch
  }

  onLeave(client) {
    this.state.heroes.delete(client.sessionId);
    this.targets.delete(client.sessionId);
  }

  tick(dt) {
    this.state.heroes.forEach((hero, id) => {
      if (hero.synthetic && (!this.targets.has(id) || Math.random() < 0.01)) {
        this.targets.set(id, { x: rand(), z: rand() });
      }
      const t = this.targets.get(id);
      if (!t) return;
      const dx = t.x - hero.x, dz = t.z - hero.z, d = Math.hypot(dx, dz);
      if (d < 0.05) return;
      const step = Math.min(d, SPEED * dt);
      hero.x += (dx / d) * step;
      hero.z += (dz / d) * step;
    });
  }
}
