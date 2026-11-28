import { Room } from 'colyseus';
import { schema, t, MapSchema } from '@colyseus/schema';
import { CODE, issueCode, latest } from './ingest.js';
import { verifyToken } from './auth.js';
import { ATTRIBUTES } from './hero.js';
import { DEFAULT_LOADOUT, HAIRS } from './gear.js';
import { createStarterHero } from './party.js';
import { getProfile, MODELS, profiles, todaysQuest } from './profile.js';
import { resolveCollision, isWalkable, hasClearPath } from './collision.js';
import { careSafe } from './care.js';
import { NPCS, PLACES, TOGETHER_RADIUS, mentionedNpc } from './paris.js';
import { buildSyntheticHeroes, DEFAULT_SYNTHETIC_PROFILES } from './synthetic.js';

const Hero = schema({ name: t.string(), color: t.string(), x: t.number(), z: t.number(), synthetic: t.boolean(),
  steps: t.number(), mana: t.number(), linked: t.boolean(),
  heroClass: t.string(), level: t.number(), xp: t.number(), hair: t.string(),
  skin: t.string(), hairStyle: t.string(), boots: t.string(), meditating: t.boolean(),
  eyes: t.string(), glasses: t.string(), beard: t.string(), model: t.string(),
  constitution: t.number(), strength: t.number(), dexterity: t.number(), wisdom: t.number(), intelligence: t.number(), charisma: t.number(),
  cooking: t.number(),
  weapon: t.string(), shield: t.string(), head: t.string(), cape: t.string(),
  quest: t.string(), // today's Just-Right tier (Rest/Light/Normal/Bold), from Watch sleep + resting HR
  ecus: t.number(), gathering: t.string(),
  pump: t.number(), // 0..1, swells with live push-ups and settles back
  together: t.boolean() }); // in a gathering with another real Hero nearby // the gathering it is in ('meditate', 'runclub' or '')
// Townsfolk (server/paris.js): they walk their routine in their habitat, and everyone sees the same thing.
const Npc = schema({ name: t.string(), title: t.string(), icon: t.string(), model: t.string(), color: t.string(),
  x: t.number(), z: t.number(), doing: t.string(), sitting: t.boolean(),
  weapon: t.string(), shield: t.string(), head: t.string(), cape: t.string() });
const TownState = schema({ heroes: t.map(Hero), npcs: t.map(Npc) });

const CHAT_MAX = 140;
const CHAT_GAP_MS = 800; // one message per player per 0.8s
const SIZE = 54; // open-world town bounds
const SPEED = 7.5; // units per second (supports sprint)
const clamp = (v) => Math.max(-SIZE, Math.min(SIZE, Number(v) || 0));
const rand = () => (Math.random() * 2 - 1) * 24;
const STROLL = 10; // real steps walk your Hero around this ring
const RAD_PER_STEP = 0.002; // ~100 real steps = 2 units of stroll

function pickSafeSpawn(spread = 16) {
  for (let i = 0; i < 25; i++) {
    const x = (Math.random() * 2 - 1) * spread;
    const z = (Math.random() * 2 - 1) * Math.min(spread, 12);
    if (isWalkable(x, z)) return { x, z };
  }
  return resolveCollision(0, 4.5, 0);
}

function pickNpcTarget(fromX, fromZ, anchor = null) {
  for (let i = 0; i < 16; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 3 + Math.random() * 8;
    const cx = anchor ? (fromX * 0.35 + anchor.x * 0.65) : fromX;
    const cz = anchor ? (fromZ * 0.35 + anchor.z * 0.65) : fromZ;
    const tx = clamp(cx + Math.cos(angle) * dist);
    const tz = Math.min(34, clamp(cz + Math.sin(angle) * dist));
    if (hasClearPath(fromX, fromZ, tx, tz)) return { x: tx, z: tz };
  }
  return null;
}

// account (lower-case username) -> the Companion code its Hero last used in town, so the phone can sign in with the game account
const CAFE_RADIUS = 6; // around Gus's terrace
export const codeByUser = new Map();

export class TownRoom extends Room {
  maxClients = 80;
  state = new TownState();
  targets = new Map();
  codes = new Map(); // pairing code -> sessionId
  angles = new Map(); // sessionId -> position on the stroll ring
  players = new Map(); // sessionId -> per-browser player id (kept server-side, never broadcast)

  lastChat = new Map(); // sessionId -> time of the last accepted message
  chatHistory = []; // recent town chat messages replayed to newly joined clients

  messages = {
    chat: (client, msg) => this.chat(client, msg?.text),
    move: (client, msg) => this.targets.set(client.sessionId, { x: clamp(msg?.x), z: clamp(msg?.z) }),
    bind: (client, msg) => this.bind(client.sessionId, String(msg?.code || '').toUpperCase()),
    intro_done: (client) => {
      const code = this.codeOfSession(client.sessionId);
      const p = code && profiles.get(code);
      if (p) p.introDone = true;
    },
  };

  codeOfSession(sessionId) {
    for (const [code, sid] of this.codes) if (sid === sessionId) return code;
    return null;
  }

  ownerOfCode(code) {
    for (const [u, c] of codeByUser) if (c === code) return u;
    return null;
  }

  npcPlan = new Map(); // npc id -> { i: waypoint index, wait: seconds spent there }
  syntheticAnchors = new Map(); // synthetic hero id -> { x, z } home district anchor

  loadSyntheticHeroes(specs = []) {
    for (const [id, h] of this.state.heroes.entries()) {
      if (h.synthetic) {
        this.state.heroes.delete(id);
        this.targets.delete(id);
        this.syntheticAnchors.delete(id);
      }
    }
    specs.forEach((s, i) => {
      const id = s.id || `synthetic-${i}`;
      const anchor = s.anchor || PLACES.plaza;
      let sp = resolveCollision(anchor.x + (Math.random() * 4 - 2), anchor.z + (Math.random() * 4 - 2));
      if (!isWalkable(sp.x, sp.z)) sp = pickSafeSpawn(14);
      this.syntheticAnchors.set(id, anchor);
      this.state.heroes.set(id, new Hero({
        model: s.model || ['barbarian', 'mage', 'rogue', 'rogue_hooded', 'knight'][i % 5],
        name: s.name,
        color: s.color || '#6fa8dc',
        x: sp.x,
        z: sp.z,
        synthetic: true,
        steps: s.steps ?? 0,
        mana: s.mana ?? 0,
        linked: true,
        heroClass: s.heroClass || 'Adventurer',
        level: s.level ?? 1,
        xp: s.xp ?? 0,
        hair: s.hair || HAIRS[i % HAIRS.length],
        constitution: s.constitution ?? 0,
        strength: s.strength ?? 0,
        dexterity: s.dexterity ?? 0,
        wisdom: s.wisdom ?? 0,
        intelligence: s.intelligence ?? 0,
        charisma: s.charisma ?? 0,
        cooking: s.cooking ?? 0,
        quest: s.quest || 'Normal',
        meditating: s.quest === 'Rest',
        weapon: s.weapon ?? DEFAULT_LOADOUT.weapon,
        shield: s.shield ?? DEFAULT_LOADOUT.shield,
        head: s.head ?? DEFAULT_LOADOUT.head,
        cape: s.cape ?? DEFAULT_LOADOUT.cape,
      }));
    });
  }

  onCreate() {
    this.state.heroes = new MapSchema();
    this.state.npcs = new MapSchema();
    for (const [id, n] of Object.entries(NPCS)) {
      const at = n.routine[0];
      this.state.npcs.set(id, new Npc({ name: n.name, title: n.title, icon: n.icon, model: n.model, color: n.color,
        x: at.x, z: at.z, doing: at.doing, sitting: !!at.sit, ...n.loadout }));
      this.npcPlan.set(id, { i: 0, wait: 0 });
    }
    this.loadSyntheticHeroes(buildSyntheticHeroes(DEFAULT_SYNTHETIC_PROFILES));
    this.setSimulationInterval((dt) => this.tick(dt / 1000), 50);
  }

  // Only logged-in players join; the Hero's name comes from the token, not the client.
  onAuth(_client, options = {}) {
    const payload = verifyToken(options.token);
    if (!payload) throw new Error('unauthorized');
    return payload;
  }

  onJoin(client, options = {}) {
    const name = String(client.auth.username).slice(0, 20);
    const color = /^#[0-9a-f]{6}$/i.test(options.color) ? options.color : '#6fa8dc';
    const model = MODELS.includes(options.model) ? options.model : MODELS[0];
    const head = options.head === 'leather_cap' ? 'leather_cap' : '';
    const cape = options.cape === '' ? '' : DEFAULT_LOADOUT.cape;
    const player = String(options.player || '').slice(0, 64);
    if (player) {
      // A reload replaces only this browser's own stale Hero, never a live session.
      for (const [id, p] of this.players) {
        if (p === player && !this.clients.some((c) => c.sessionId === id)) this.forget(id);
      }
      this.players.set(client.sessionId, player);
    }
    const sp = pickSafeSpawn(6);
    this.state.heroes.set(client.sessionId, new Hero({
      name, color, model, x: sp.x, z: sp.z, synthetic: false, steps: 0, mana: 0, linked: false, level: 1, hair: HAIRS[0], ...DEFAULT_LOADOUT, head, cape }));
    const starter = {
      focus: options.focus,
      sleep: options.sleep,
      activity: options.activity,
      model,
      loadout: { head, cape },
    };
    // One account, one Hero: an account that already has a Companion code (e.g. made on the phone) always gets it back.
    // Never let a new account accidentally inherit another user's code from a shared browser's localStorage.
    const userKey = name.toLowerCase();
    const own = codeByUser.get(userKey);
    let code = own && this.bind(client.sessionId, own, starter) ? own : '';
    if (!code) {
      let candidate = String(options.code || '').toUpperCase();
      const owner = candidate && this.ownerOfCode(candidate);
      if (!CODE.test(candidate) || (owner && owner !== userKey)) {
        candidate = issueCode(undefined, { isBound: (c) => this.codes.has(c) || Boolean(this.ownerOfCode(c)) }) || candidate;
      }
      if (this.bind(client.sessionId, candidate, starter)) code = candidate;
    }
    const boundProfile = code ? profiles.get(code) : null;
    client.send?.('code', code); // the browser shows and remembers the code it is actually bound to
    client.send?.('profile_meta', {
      introDone: Boolean(boundProfile?.introDone),
      bestWaves: boundProfile?.bestWaves || {},
    });
    for (const m of this.chatHistory) client.send?.('chat', m);
    this.onHeroJoined?.(name, color);
  }

  // Everyone in town sees it. Text goes through the same care rules as Claude's lines (no shaming, no medical talk).
  chat(client, raw) {
    const hero = this.state.heroes.get(client.sessionId);
    const text = String(raw ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, CHAT_MAX);
    const now = Date.now();
    if (!hero || !text || now - (this.lastChat.get(client.sessionId) ?? 0) < CHAT_GAP_MS) return false;
    this.lastChat.set(client.sessionId, now);
    if (!careSafe(text)) {
      client.send('chat', { name: 'Town', text: 'Let us keep the town kind: no shaming and no medical talk.', system: true });
      return false;
    }
    const entry = { id: client.sessionId, name: hero.name, text };
    this.chatHistory = [...this.chatHistory.slice(-14), entry];
    this.broadcast('chat', entry);
    const npc = mentionedNpc(text);
    if (npc) {
      Promise.resolve(this.npcReply?.(npc, text)).then((reply) => {
        if (!reply) return;
        const npcEntry = { id: npc, name: NPCS[npc].name, text: reply, npc: true };
        this.chatHistory = [...this.chatHistory.slice(-14), npcEntry];
        this.broadcast('chat', npcEntry);
      }).catch(() => {});
    }
    return true;
  }

  onDrop(client) {
    this.allowReconnection(client, 60); // phones lock mid-pitch
  }

  onLeave(client) {
    this.forget(client.sessionId);
  }

  forget(id) {
    this.state.heroes.delete(id);
    this.targets.delete(id);
    this.angles.delete(id);
    this.players.delete(id);
    this.lastChat.delete(id);
    for (const [code, sid] of this.codes) if (sid === id) this.codes.delete(code);
  }

  // Point a session's Hero at a Companion code (the phone's data then drives it). Unbinds its previous code.
  bind(id, code, starter = {}) {
    if (!CODE.test(code) || !this.state.heroes.has(id)) return false;
    const prev = this.codes.get(code);
    if (prev && prev !== id) return false; // held by another live Hero (forget() frees a gone Hero's codes)
    const hero = this.state.heroes.get(id);
    const owner = this.ownerOfCode(code);
    if (!hero.synthetic && owner && owner !== hero.name.toLowerCase()) return false;
    for (const [old, sid] of this.codes) if (sid === id) this.codes.delete(old);
    this.codes.set(code, id);
    if (!hero.synthetic) codeByUser.set(hero.name.toLowerCase(), code);
    hero.linked = false;
    hero.steps = 0;
    hero.mana = 0;
    const p = getProfile(code, {
      hero: createStarterHero({ focus: starter.focus, sleep: starter.sleep, activity: starter.activity }),
      name: hero.name,
      color: hero.color,
      model: starter.model || hero.model,
      loadout: starter.loadout,
    });
    p.name = hero.name;
    if (!latest.has(code) && p.summary) latest.set(code, p.summary);
    this.refresh(code);
    if (latest.has(code)) this.applySummary(code, latest.get(code), { silent: true });
    return true;
  }

  heroByCode(code) {
    const id = this.codes.get(code);
    return id ? this.state.heroes.get(id) : undefined;
  }

  heroByName(username) {
    const key = String(username || '').trim().toLowerCase();
    if (!key) return null;
    let found = null;
    this.state.heroes.forEach((h) => {
      if (!found && !h.synthetic && h.name.toLowerCase() === key) found = h;
    });
    return found;
  }

  notifyUser(username, type, payload) {
    const key = String(username || '').trim().toLowerCase();
    if (!key) return false;
    let sent = false;
    for (const c of this.clients) {
      const h = this.state.heroes.get(c.sessionId);
      if (h && !h.synthetic && h.name.toLowerCase() === key) {
        c.send(type, payload);
        sent = true;
      }
    }
    return sent;
  }

  // A gathering (server/paris.js): the Hero walks to it and joins in. In the breath circle it sits around
  // Père Anselme on the parvis; in the Run Club it jogs behind Coach Margaux (see tick).
  setGathering(code, id) {
    const hero = this.heroByCode(code);
    if (!hero) return;
    hero.gathering = id || '';
    hero.meditating = id === 'meditate';
    if (id === 'meditate') {
      const a = Math.random() * Math.PI * 2;
      this.targets.set(this.codes.get(code), { x: PLACES.parvis.x + 1.9 * Math.cos(a), z: PLACES.parvis.z + 1.9 * Math.sin(a) });
    }
  }

  setMeditating(code, on) { this.setGathering(code, on ? 'meditate' : ''); }

  // The Hero walks to where its player's real-life activity belongs (the café for the quiz, the Arc for strength...).
  goTo(code, place) {
    const id = this.codes.get(code);
    const at = PLACES[place];
    const hero = id && this.state.heroes.get(id);
    if (!at || !hero || hero.gathering) return false;
    const a = Math.random() * Math.PI * 2;
    this.targets.set(id, { x: clamp(at.x + Math.cos(a) * 2), z: clamp(at.z + Math.sin(a) * 2) });
    return true;
  }

  // Something real just landed for this Hero: everyone in town sees it jump and hears it.
  cheer(code, payload) {
    const id = this.codes.get(code);
    if (id) this.broadcast('cheer', { id, ...payload });
  }

  // Live push-ups from the phone: the Hero swells a little with every rep.
  pump(code, reps) {
    const hero = this.heroByCode(code);
    if (hero) hero.pump = Math.min(1, (hero.pump || 0) + 0.08 * reps);
  }

  // Gus's café: real Heroes standing there get introduced, once per pair per day, and both grow Charisma.
  introduce() {
    const day = Math.floor(Date.now() / 86_400_000);
    if (this.introDay !== day) { this.introDay = day; this.introduced = new Set(); }
    const here = [];
    for (const [code, id] of this.codes) {
      const h = this.state.heroes.get(id);
      if (h && !h.synthetic && Math.hypot(h.x - PLACES.cafe.x, h.z - PLACES.cafe.z) < CAFE_RADIUS) here.push({ code, name: h.name });
    }
    for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) {
      const [a, b] = [here[i], here[j]].sort((x, y) => x.name.localeCompare(y.name));
      const key = `${a.code}|${b.code}`;
      if (this.introduced.has(key)) continue;
      this.introduced.add(key);
      this.broadcast('chat', { id: 'gus', name: NPCS.gus.name, npc: true, text: `${a.name}, meet ${b.name}! Sit together, the café crème is on me. Good company is good for you.` });
      this.onMeet?.(a.code, b.code);
    }
  }

  heroByName(name) {
    const key = String(name || '').toLowerCase();
    for (const [code, id] of this.codes) {
      const h = this.state.heroes.get(id);
      if (h && !h.synthetic && h.name.toLowerCase() === key) return { code, hero: h };
    }
    return null;
  }

  // Other Heroes standing near a spot: they count as doing it "together".
  othersNear(code, at, r = TOGETHER_RADIUS) {
    const me = this.codes.get(code);
    let n = 0;
    this.state.heroes.forEach((h, id) => { if (id !== me && !h.synthetic && Math.hypot(h.x - at.x, h.z - at.z) < r) n++; });
    return n;
  }

  // The profile (progression, gear, look) changed, e.g. from the phone: the Hero in town mirrors it.
  refresh(code) {
    const hero = this.heroByCode(code);
    const p = profiles.get(code);
    if (!hero || !p) return false;
    hero.color = p.color;
    hero.hair = p.hair;
    hero.skin = p.skin;
    hero.hairStyle = p.hairStyle;
    hero.boots = p.boots;
    hero.eyes = p.eyes;
    hero.glasses = p.glasses;
    hero.beard = p.beard;
    hero.model = p.model;
    hero.mana = Math.max(hero.mana, p.hero.mana / 10);
    hero.heroClass = p.hero.heroClass || 'Adventurer';
    hero.level = p.hero.level;
    hero.xp = p.hero.xp;
    hero.cooking = p.hero.professions?.cooking ?? 0;
    for (const a of ATTRIBUTES) hero[a] = p.hero.attributes[a];
    Object.assign(hero, p.loadout);
    hero.quest = todaysQuest(p, latest.get(code)).difficulty;
    hero.ecus = p.hero.ecus ?? 0;
    return true;
  }

  // A day summary arrived for this code: the Hero mirrors it. New steps walk the Hero along the ring.
  applySummary(code, day, { silent = false } = {}) {
    const id = this.codes.get(code);
    const hero = id && this.state.heroes.get(id);
    if (!hero) return false;
    const newSteps = Math.max(0, day.steps - hero.steps);
    if (newSteps > 0 && !silent && !hero.gathering) {
      // Walking in real life: the Hero wanders off on its own, a little further the more you walk.
      const reach = Math.min(9, 2 + newSteps * 0.02);
      const a = Math.random() * Math.PI * 2;
      this.targets.set(id, { x: clamp(hero.x + Math.cos(a) * reach), z: clamp(hero.z + Math.sin(a) * reach) });
    }
    hero.steps = day.steps;
    hero.mana = day.water;
    hero.linked = true;
    const p = profiles.get(code);
    if (p) {
      p.summary = { ...day };
      hero.quest = todaysQuest(p, day).difficulty; // a short night shows in town as a Rest day
    }
    return true;
  }

  // Each NPC walks to its next waypoint, does that thing for a while, then moves on.
  tickNpcs(dt) {
    this.state.npcs?.forEach((n, id) => {
      const def = NPCS[id];
      const plan = this.npcPlan.get(id);
      const wp = def.routine[plan.i];
      const dx = wp.x - n.x, dz = wp.z - n.z, d = Math.hypot(dx, dz);
      n.doing = wp.doing;
      if (d > 0.05) {
        const step = Math.min(d, def.speed * dt);
        n.x += (dx / d) * step;
        n.z += (dz / d) * step;
        n.sitting = false;
        return;
      }
      n.sitting = !!wp.sit;
      plan.wait += dt;
      if (plan.wait >= wp.wait) { plan.i = (plan.i + 1) % def.routine.length; plan.wait = 0; }
    });
  }

  tick(dt) {
    this.tickNpcs(dt);
    this.introT = (this.introT || 0) + dt;
    if (this.introT > 1) { this.introT = 0; this.introduce(); }
    this.state.heroes.forEach((hero, id) => {
      if (hero.pump > 0) hero.pump = Math.max(0, hero.pump - dt * 0.015); // a minute or so to settle back
      let together = false;
      if (hero.gathering) this.state.heroes.forEach((o, oid) => {
        if (oid !== id && !o.synthetic && o.gathering === hero.gathering && Math.hypot(o.x - hero.x, o.z - hero.z) < TOGETHER_RADIUS) together = true;
      });
      if (hero.together !== together) hero.together = together;
    });
    const coach = this.state.npcs?.get('margaux');
    let runner = 0;
    this.state.heroes.forEach((hero, id) => {
      if (hero.gathering === 'runclub' && coach) { // jog in a little pack behind the coach
        const a = runner++ * 2.1;
        this.targets.set(id, { x: coach.x + 1.3 * Math.cos(a), z: coach.z + 1.3 * Math.sin(a) });
      }
      if (hero.synthetic && (!this.targets.has(id) || Math.random() < 0.01)) {
        const nextTarget = pickNpcTarget(hero.x, hero.z, this.syntheticAnchors.get(id));
        if (nextTarget) this.targets.set(id, nextTarget);
      }
      const t = this.targets.get(id);
      if (!t) return;
      const dx = t.x - hero.x, dz = t.z - hero.z, d = Math.hypot(dx, dz);
      if (d < 0.05) {
        if (hero.synthetic) this.targets.delete(id);
        return;
      }
      const step = Math.min(d, (hero.synthetic ? 3.2 : SPEED) * dt);
      const wantX = hero.x + (dx / d) * step;
      const wantZ = hero.z + (dz / d) * step;
      const next = resolveCollision(wantX, wantZ, 0);
      const moved = Math.hypot(next.x - hero.x, next.z - hero.z);
      hero.x = next.x;
      hero.z = next.z;
      // If a synthetic NPC was blocked by an obstacle or river bank, abandon target so it re-routes cleanly.
      if (hero.synthetic && moved < step * 0.45) {
        this.targets.delete(id);
      }
    });
  }
}
