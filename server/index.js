import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pg from 'pg';
import Anthropic from '@anthropic-ai/sdk';
import { Server } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { TownRoom, codeByUser } from './town.js';
import { setupProfiles, loadProfiles, makeFlusher, FLUSH_MS } from './persist.js';
import { DungeonRoom, activeDungeons } from './dungeonRoom.js';
import { careSafe } from './care.js';
import { parseSummary, merge, issueCode, issued, latest } from './ingest.js';
import { createDungeon, stepDungeon, triggerAbility } from './dungeon.js';
import { createStarterHero, matchParty } from './party.js';
import { createAuthStore, verifyToken } from './auth.js';
import { createFriendsStore } from './friends.js';
import { profiles, getProfile, logActivity, editEntry, deleteEntry, equip, setLook, todaysQuest, view, sportActivity } from './profile.js';
import { NPCS, GATHERINGS } from './paris.js';
import { buy, give } from './shop.js';
import { createQuiz } from './quiz.js';
import { createCircle, stepMilestones, strides } from './meditation.js';
import { buildSyntheticHeroes, loadSyntheticFromDir, parseWearableProfiles, seedAuth } from './synthetic.js';

const PORT = Number(process.env.PORT || 8080);
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

// Database is optional locally; on Qovery DATABASE_URL is an alias to the Postgres service.
const db = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 }) : null;
if (db) {
  await db.query(`create table if not exists heroes (
    name text primary key, color text not null, first_seen timestamptz not null default now())`);
  await db.query(`create table if not exists users (
    username_key text primary key, username text not null, password_hash text not null,
    color text not null, focus text not null, sleep text not null,
    activity text not null default 'moderate',
    model text not null default 'knight',
    head text not null default '',
    cape text not null default 'traveler',
    created_at timestamptz not null default now())`);
  await db.query(`alter table users add column if not exists model text not null default 'knight'`);
  await db.query(`alter table users add column if not exists activity text not null default 'moderate'`);
  await db.query(`alter table users add column if not exists head text not null default ''`);
  await db.query(`alter table users add column if not exists cape text not null default 'traveler'`);
}

// Claude only through the hackathon gateway (CLAUDE.md). Without a key the NPC uses canned lines.
const claude = process.env.HACKATHON_AI_KEY
  ? new Anthropic({ baseURL: process.env.HACKATHON_AI_BASE_URL, apiKey: process.env.HACKATHON_AI_KEY })
  : null;
// Every NPC shares these rules; its persona (server/paris.js) says who it is and which habit it helps with.
const NPC_RULES = `You live in a fantasy Paris in a health-prevention game. Reply in at most two short sentences,
warm and lightly playful, in English. Never give medical advice, never diagnose, never comment on weight,
food quantities or anyone's body, never shame. Resting is always a good choice. Doing things together is the heart of the town.`;

const app = express();
app.use(express.json({ limit: '4kb' }));

const authStore = createAuthStore({
  onSave: (u) =>
    db?.query(
      'insert into users (username_key, username, password_hash, color, focus, sleep, activity, model, head, cape) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict (username_key) do nothing',
      [u.username.toLowerCase(), u.username, u.passwordHash, u.color, u.focus, u.sleep, u.activity, u.model, u.head, u.cape],
    ).catch((e) => console.error('db: user insert failed', e.message)),
});
if (db) {
  const { rows } = await db.query('select username, password_hash, color, focus, sleep, activity, model, head, cape from users');
  authStore.load(rows);
}

// Hero progress (Level, XP, Attributes, gear, Écus, look) survives redeploys: loaded now, saved every few seconds.
const flushProfiles = db ? makeFlusher(db, { profiles, codeByUser }) : null;
if (db) {
  await setupProfiles(db);
  const n = await loadProfiles(db, { profiles, codeByUser, latest });
  flushProfiles.markSaved();
  console.log(`db: ${n} Heroes restored`);
  setInterval(() => flushProfiles().catch((e) => console.error('db: flush failed', e.message)), FLUSH_MS).unref();
}

app.post('/api/auth/register', (req, res) => {
  const { username, password, color, focus, sleep, activity, model, head, cape } = req.body || {};
  const result = authStore.register(username, password, { color, focus, sleep, activity, model, head, cape });
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  const key = result.user.username.toLowerCase();
  if (!codeByUser.has(key)) {
    const code = issueCode(undefined, { isBound: (c) => !!town?.heroByCode(c) || profiles.has(c) });
    if (code) {
      codeByUser.set(key, code);
      getProfile(code, {
        hero: createStarterHero({ focus: result.user.focus, sleep: result.user.sleep, activity: result.user.activity }),
        name: result.user.username,
        color: result.user.color,
        model: result.user.model,
        loadout: { head: result.user.head, cape: result.user.cape },
      });
    }
  }
  res.json({ token: result.token, user: result.user });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const result = authStore.login(username, password);
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  res.json({ token: result.token, user: result.user });
});

// Bearer token -> registered user, or null.
const authUser = (req) => {
  const header = String(req.headers.authorization || '');
  const payload = verifyToken(header.startsWith('Bearer ') ? header.slice(7) : '');
  return payload && authStore.getUser(payload.username);
};

app.get('/api/auth/me', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  res.json({ user });
});

// ---------- In-Game Friends Flows (requests, live presence, cheers, dungeon invites) ----------
const friendsStore = createFriendsStore();
const CHEER_LINES = [
  'sent you a warm cheer — keep going at your own pace!',
  'reminds you to grab a glass of water and stretch!',
  'cheers you on — consistency beats everything!',
];

function friendPresence(username) {
  const key = String(username || '').trim().toLowerCase();
  const inTown = town?.heroByName(username);
  let dungeon = null;
  for (const r of activeDungeons) {
    if (!r.state?.heroes || r.state.status === 'gameover') continue;
    r.state.heroes.forEach((h) => {
      if (h.name.toLowerCase() === key) {
        dungeon = { biome: r.state.biome, partyCode: r.partyCode || '', wave: r.state.wave };
      }
    });
    if (dungeon) break;
  }
  const acct = authStore.getUser(username);
  return {
    username: inTown?.name || acct?.username || username,
    color: inTown?.color || acct?.color || '#6fa8dc',
    level: inTown?.level ?? 1,
    heroClass: inTown?.heroClass || 'Adventurer',
    online: Boolean(inTown || dungeon),
    inTown: Boolean(inTown),
    dungeon,
  };
}

app.get('/api/friends', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  const raw = friendsStore.list(user.username);
  res.json({
    friends: raw.friends.map(friendPresence),
    incoming: raw.incoming.map(friendPresence),
    outgoing: raw.outgoing.map(friendPresence),
  });
});

app.post('/api/friends/request', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  const target = String(req.body?.username || '').trim();
  const existing = authStore.getUser(target) || town?.heroByName(target);
  if (!existing) return res.status(404).json({ error: `No Hero named "${target}" found.` });
  const targetName = existing.username || existing.name;
  const r = friendsStore.sendRequest(user.username, targetName);
  if (!r.ok) return res.status(r.status).json({ error: r.error });
  if (r.status === 'accepted') {
    town?.notifyUser(targetName, 'friend_event', { kind: 'accepted', from: user.username });
  } else {
    town?.notifyUser(targetName, 'friend_event', { kind: 'request', from: user.username });
  }
  res.json({ ok: true, status: r.status, username: targetName });
});

app.post('/api/friends/accept', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  const from = String(req.body?.username || '').trim();
  const r = friendsStore.acceptRequest(user.username, from);
  if (!r.ok) return res.status(r.status).json({ error: r.error });
  town?.notifyUser(from, 'friend_event', { kind: 'accepted', from: user.username });
  res.json({ ok: true, username: r.username });
});

app.post('/api/friends/decline', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  const r = friendsStore.declineRequest(user.username, String(req.body?.username || ''));
  if (!r.ok) return res.status(r.status).json({ error: r.error });
  res.json({ ok: true });
});

app.post('/api/friends/remove', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  friendsStore.removeFriend(user.username, String(req.body?.username || ''));
  res.json({ ok: true });
});

app.post('/api/friends/cheer', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  const target = String(req.body?.username || '').trim();
  if (!friendsStore.areFriends(user.username, target)) {
    return res.status(403).json({ error: 'You can only cheer friends.' });
  }
  const line = CHEER_LINES[Math.floor(Math.random() * CHEER_LINES.length)];
  const delivered = town?.notifyUser(target, 'friend_event', { kind: 'cheer', from: user.username, text: line }) ?? false;
  res.json({ ok: true, delivered, text: line });
});

app.post('/api/friends/invite', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  const target = String(req.body?.username || '').trim();
  const biome = String(req.body?.biome || 'meadow');
  const partyCode = String(req.body?.partyCode || '').toUpperCase().slice(0, 12);
  if (!friendsStore.areFriends(user.username, target)) {
    return res.status(403).json({ error: 'You can only invite friends.' });
  }
  const delivered = town?.notifyUser(target, 'dungeon_invite', { from: user.username, biome, partyCode }) ?? false;
  res.json({ ok: true, delivered, biome, partyCode });
});

app.post('/api/hero/:name/starter', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  const name = String(req.params.name || '').trim().slice(0, 64);
  if (name.toLowerCase() !== user.username.toLowerCase()) return res.status(403).json({ error: 'not your hero' });
  const hero = createStarterHero(req.body || {});
  res.json({ hero });
});

const dungeonStore = new Map();
let nextDungeonId = 1;

app.get('/api/dungeon/open', (_req, res) => {
  const runs = [];
  for (const r of activeDungeons) {
    if (!r.state?.heroes || r.state.heroes.size === 0 || r.state.status === 'gameover') continue;
    const players = [];
    r.state.heroes.forEach((h) => players.push(h.name));
    runs.push({
      biome: r.state.biome,
      partyCode: r.partyCode || '',
      wave: r.state.wave,
      status: r.state.status,
      players,
      count: players.length,
      maxClients: r.maxClients || 8,
    });
  }
  runs.sort((a, b) => b.count - a.count || a.wave - b.wave);
  res.json({ runs });
});

app.post('/api/dungeon/start', (req, res) => {
  const pool = Array.isArray(req.body?.pool) ? req.body.pool : [{ id: 'hero-1', level: 1 }];
  const targetLevel = Number(req.body?.targetLevel) || 1;
  const party = matchParty(pool, targetLevel, 4);
  const id = String(nextDungeonId++);
  const state = createDungeon(party);
  dungeonStore.set(id, state);
  res.json({ id, state });
});

app.post('/api/dungeon/:id/step', (req, res) => {
  const state = dungeonStore.get(req.params.id);
  if (!state) return res.status(404).json({ error: 'dungeon not found' });
  const dt = Math.min(Math.max(Number(req.body?.dt) || 1, 0.1), 5);
  const next = stepDungeon(state, dt);
  dungeonStore.set(req.params.id, next);
  res.json({ id: req.params.id, state: next });
});

app.post('/api/dungeon/:id/ability', (req, res) => {
  const state = dungeonStore.get(req.params.id);
  if (!state) return res.status(404).json({ error: 'dungeon not found' });
  const heroId = String(req.body?.heroId || '');
  const { state: next, triggered } = triggerAbility(state, heroId);
  dungeonStore.set(req.params.id, next);
  res.json({ id: req.params.id, triggered, state: next });
});

app.get('/health', async (_req, res) => {
  let database = 'none';
  if (db) database = await db.query('select 1').then(() => 'ok', () => 'down');
  res.json({ status: 'ok', database, claude: claude ? 'configured' : 'fallback' });
});

// One NPC line for a message: Claude through the gateway, canned lines without a key or when care rules reject it.
async function npcReply(npcId, message) {
  const npc = NPCS[npcId] || NPCS.gus;
  const fallback = npc.lines[Math.floor(Math.random() * npc.lines.length)];
  if (!claude || !message) return { reply: fallback, source: 'fallback' };
  try {
    const out = await claude.messages.create(
      { model: 'claude-sonnet', max_tokens: 200, system: `${npc.persona}\n${NPC_RULES}`, messages: [{ role: 'user', content: message }] },
      { timeout: 10_000 },
    );
    const reply = out.content.find((b) => b.type === 'text')?.text?.trim();
    if (careSafe(reply)) return { reply, source: 'claude' };
    return { reply: fallback, source: 'filtered' };
  } catch (err) {
    console.error('npc: claude call failed', err?.status || err?.message);
    return { reply: fallback, source: 'fallback' };
  }
}

app.post('/api/npc', async (req, res) => {
  res.json(await npcReply(String(req.body?.npc || 'gus'), String(req.body?.message || '').slice(0, 300)));
});

// Do an NPC's habit with them (Gus: water or a cooked meal, Bastien: strength, Mo: a Long Rest).
// It counts as "together" when another Hero stands near that NPC in town: meet up, do it, both earn Écus.
app.post('/api/npc/:id/do', (req, res) => {
  const npc = NPCS[req.params.id];
  const type = String(req.body?.type || '');
  if (!npc?.acts?.includes(type)) return res.status(400).json({ error: 'not something to do here' });
  const code = codeOf(req.body?.code);
  const p = code && profileFor(code);
  if (!p) return res.status(404).json({ error: 'no Hero with that code' });
  const at = town?.state.npcs?.get(req.params.id) || npc.routine[0];
  const withOthers = type !== 'water' && (town?.othersNear(code, at) ?? 0) > 0; // a glass of water is just a glass of water
  const r = logActivity(p, { type, withOthers });
  if (type === 'water' && r.counted) town?.applySummary(code, merge(code, { checkin: 'water' }).next);
  town?.refresh(code);
  res.json({ ...r, withOthers });
});

// Madame Colette's Boutique: cosmetic gear for Écus.
app.post('/api/shop/buy', (req, res) => {
  const code = codeOf(req.body?.code);
  const p = code && profileFor(code);
  if (!p) return res.status(404).json({ error: 'no Hero with that code' });
  const r = buy(p.hero, String(req.body?.id || ''));
  if (!r.ok) return res.status(400).json(r);
  town?.refresh(code);
  res.json(r);
});

// A gift, in person: both Heroes stand close together in town. Écus and/or one Boutique piece.
app.post('/api/gift', (req, res) => {
  const code = codeOf(req.body?.code);
  const p = code && profileFor(code);
  const me = code && town?.heroByCode(code);
  const them = town?.heroByName(req.body?.to);
  if (!p || !me) return res.status(404).json({ error: 'Enter the town first.' });
  if (!them || !profiles.has(them.code)) return res.status(404).json({ error: 'That Hero is not in town.' });
  if (Math.hypot(me.x - them.hero.x, me.z - them.hero.z) > 6) return res.status(400).json({ error: `Walk over to ${them.hero.name} first: gifts are given in person.` });
  const r = give(p, profiles.get(them.code), { ecus: req.body?.ecus, item: String(req.body?.item || '') });
  if (!r.ok) return res.status(400).json(r);
  town.refresh(code);
  town.refresh(them.code);
  town.broadcast('chat', { id: 'town', name: 'Town', system: true, text: `${me.name} gave ${them.hero.name} a gift. Generous!` });
  res.json(r);
});

// Companion -> world. Daily summaries and Check-ins; the Hero updates live if it's in town.
let town = null;
// Everyone in town sees a Hero react when something real lands for it (Hero.jsx: jump, bubble, sound).
const cheer = (code, r, kind = 'grow') => {
  if (r?.counted && r.entry) town?.cheer(code, { text: r.entry.label, gains: r.entry.gains, kind: r.entry.together ? 'together' : kind });
  return r;
};

app.post('/api/ingest', (req, res) => {
  const s = parseSummary(req.body);
  if (!s) return res.status(400).json({ error: 'expected { code, steps? | sleepMinutes? | restingHr? | checkin: "water" }' });
  const { prev, next } = merge(s.code, s);
  const live = town?.applySummary(s.code, next) ?? false;
  // Walking grows the Hero at every 2,500 steps of the day (limited per day like any activity).
  const p = profileFor(s.code);
  if (p) p.summary = { ...next };
  const grown = [];
  if (p) for (let i = 0; i < stepMilestones(prev.steps || 0, next.steps || 0); i++) {
    const r = cheer(s.code, logActivity(p, { type: 'steps' }));
    if (r.counted) grown.push(r.entry);
  }
  // ...and every 250 steps gives a little XP and a cheer, so walking shows in town as it happens (capped per day).
  if (p) for (let i = 0; i < strides(prev.steps || 0, next.steps || 0); i++) cheer(s.code, logActivity(p, { type: 'stride' }), 'stride');
  // Workouts from a wearable or another app (any sport name, see sportActivity), each counted once by its id.
  if (p) for (const w of s.workouts || []) {
    p.seenWorkouts ??= [];
    if (p.seenWorkouts.includes(w.id)) continue;
    p.seenWorkouts = [w.id, ...p.seenWorkouts].slice(0, 50);
    const r = cheer(s.code, logActivity(p, { type: sportActivity(w.type), withOthers: w.withOthers }));
    if (r.counted) grown.push(r.entry);
  }
  if (grown.length) town?.refresh(s.code);
  res.json({ ok: true, live, day: next, grown });
});

// "Create my Hero" on the phone makes a real game account, so the same name and password log in on the web.
app.post('/api/companion/register', (req, res) => {
  const { username, password, color } = req.body || {};
  const r = authStore.register(username, password, { color });
  if (!r.ok) return res.status(r.status).json({ error: r.error });
  const code = issueCode(undefined, { isBound: (c) => !!town?.heroByCode(c) });
  if (!code) return res.status(503).json({ error: 'Too many new Heroes right now, try again in a minute.' });
  codeByUser.set(r.user.username.toLowerCase(), code);
  getProfile(code, { hero: createStarterHero(), name: r.user.username, color: r.user.color });
  res.json({ code, name: r.user.username });
});

// The phone signs in with the same account as the game and gets its Hero's code (the Hero must have entered town once).
app.post('/api/companion/signin', (req, res) => {
  const { username, password } = req.body || {};
  const r = authStore.login(username, password);
  if (!r.ok) return res.status(r.status).json({ error: r.error });
  const code = codeByUser.get(r.user.username.toLowerCase());
  if (!code) return res.status(404).json({ error: 'Enter the town once in the browser with this account, then sign in here.' });
  res.json({ code });
});

// The Companion checks its code before streaming: which Hero is it, and is it in town?
// Phone-first pairing: the app asks for a code (or re-registers the one it remembered), then the world binds to it.
app.post('/api/companion/new', (req, res) => {
  const code = issueCode(req.body?.code, { isBound: (c) => !!town?.heroByCode(c) });
  if (!code) return res.status(503).json({ error: 'too many unused codes, try later' });
  res.json({ code });
});

// The whole Hero menu for a code: stats, gear, look. The profile exists from the first time the phone
// or the world uses the code, so the phone can grow the Hero before it ever enters town.
function profileFor(code) {
  const live = town?.heroByCode(code);
  if (profiles.has(code)) return profiles.get(code);
  if (!live && !issued.has(code) && !latest.has(code)) return null;
  return getProfile(code, { hero: createStarterHero(), name: live?.name || 'Your Hero', color: live?.color || '#6fa8dc' });
}
const companion = (req, res, next) => {
  req.code = String(req.params.code).toUpperCase();
  req.profile = profileFor(req.code);
  if (!req.profile) return res.status(404).json({ error: 'no Hero with that code' });
  next();
};
const sheet = (req) => {
  const live = town?.heroByCode(req.code);
  const day = latest.get(req.code);
  return { ...view(req.profile), quest: todaysQuest(req.profile, day), online: !!live, steps: live?.steps ?? day?.steps ?? 0, mana: live?.mana ?? day?.water ?? 0 };
};

app.get('/api/companion/:code', companion, (req, res) => res.json(sheet(req)));

// Where each kind of real-life activity happens in Lumière: the Hero walks there when its player does it.
const PLACE_FOR = {
  quiz: 'cafe', mind: 'cafe', social: 'cafe', cooking: 'cafe', water: 'plaza', meditate: 'parvis',
  gym: 'arc', pushups: 'arc', run: 'champDeMars', walk: 'champDeMars', cycling: 'champDeMars', team: 'champDeMars',
  swim: 'plaza', yoga: 'parvis', sleep: 'alanHq',
};

app.post('/api/companion/:code/activity', companion, (req, res) => {
  const type = String(req.body?.type);
  const { withOthers, minutes, note } = req.body || {};
  const r = cheer(req.code, logActivity(req.profile, { type, withOthers: withOthers === true, minutes, note, source: 'manual' }));
  if (r.error) return res.status(400).json(r);
  if (r.counted) town?.goTo(req.code, PLACE_FOR[type]);
  if (type === 'water' && r.counted) town?.applySummary(req.code, merge(req.code, { checkin: 'water' }).next);
  town?.refresh(req.code);
  res.json({ ...r, sheet: sheet(req) });
});

// Live town quiz (questions written by Claude, checked in code). A right answer grows Intelligence.
const reward = (code, type, withOthers = false) => {
  const p = profileFor(code);
  if (!p) return null;
  const r = cheer(code, logActivity(p, { type, withOthers }));
  town?.refresh(code);
  return r;
};

// Live push-ups from the phone's nose-tap counter: every rep swells the Hero in town, every 10 is a set (+1 STR).
app.post('/api/companion/:code/pushups', companion, (req, res) => {
  const reps = Math.max(1, Math.min(20, Math.round(Number(req.body?.reps) || 1)));
  const p = req.profile;
  const day = Math.floor(Date.now() / 86_400_000);
  if (p.pushDay !== day) { p.pushDay = day; p.pushups = 0; }
  const before = p.pushups;
  p.pushups += reps;
  town?.pump(req.code, reps);
  if (before === 0 || p.pushups % 10 === 1) town?.goTo(req.code, 'arc'); // Maître Bastien's strength yard
  town?.cheer(req.code, { text: `${p.pushups} push-up${p.pushups === 1 ? '' : 's'}`, kind: 'rep' });
  let set = null;
  for (let i = 0; i < Math.floor(p.pushups / 10) - Math.floor(before / 10); i++) set = reward(req.code, 'pushups');
  res.json({ today: p.pushups, set, sheet: sheet(req) });
});
const quiz = createQuiz({ claude, onCorrect: (code) => reward(code, 'quiz') });
const codeOf = (v) => { const c = String(v || '').toUpperCase(); return /^[A-HJ-NP-Z2-9]{5}$/.test(c) ? c : null; };
app.get('/api/quiz', (req, res) => {
  const code = codeOf(req.query.code);
  res.json({ ...quiz.current(), mine: code ? quiz.myAnswer(code) ?? null : null });
});
// Edit or delete something the player logged themselves (What grew your Hero today).
app.post('/api/companion/:code/log/:id', companion, (req, res) => {
  const e = editEntry(req.profile, String(req.params.id), req.body || {});
  if (!e) return res.status(404).json({ error: 'only entries you logged yourself can be edited' });
  res.json({ entry: e, sheet: sheet(req) });
});
app.post('/api/companion/:code/log/:id/delete', companion, (req, res) => {
  const e = deleteEntry(req.profile, String(req.params.id));
  if (!e) return res.status(404).json({ error: 'only entries you logged yourself can be deleted' });
  town?.refresh(req.code);
  res.json({ removed: e, sheet: sheet(req) });
});

app.post('/api/quiz/answer', (req, res) => {
  const code = codeOf(req.body?.code);
  if (!code || !profileFor(code)) return res.status(404).json({ error: 'no Hero with that code' });
  town?.goTo(code, 'cafe'); // quiz night is at Gus's café
  res.json(quiz.answer(code, String(req.body?.id), Number(req.body?.choice)));
});

// Gatherings (server/paris.js): Père Anselme's one-minute breath circle, and the Seine Run Club, which counts
// once your Companion's steps rose by minSteps since you joined. Whoever is there at the same time counts as together.
const circles = Object.fromEntries(Object.entries(GATHERINGS).map(([id, g]) => [id, createCircle({ minMs: g.minMs ?? 0 })]));
const stepsNow = (code) => latest.get(code)?.steps ?? 0;
const gatherStatus = (id, code) => {
  const st = circles[id].status(code);
  const need = GATHERINGS[id].minSteps;
  return need ? { ...st, minSteps: need, steps: st.meditating ? stepsNow(code) - (st.extra?.steps ?? 0) : 0 } : st;
};
const gatherGet = (id, req, res) => {
  if (!circles[id]) return res.status(404).json({ error: 'no such gathering' });
  const code = codeOf(req.query.code);
  res.json(code ? gatherStatus(id, code) : { meditating: false, others: circles[id].names() });
};
const gatherPost = (id, action, req, res) => {
  const g = GATHERINGS[id];
  if (!g) return res.status(404).json({ error: 'no such gathering' });
  const code = codeOf(req.body?.code);
  const p = code && profileFor(code);
  if (!p) return res.status(404).json({ error: 'no Hero with that code' });
  if (action === 'start') { town?.setGathering(code, id); circles[id].start(code, p.name, { steps: stepsNow(code) }); return res.json(gatherStatus(id, code)); }
  if (action !== 'finish' && action !== 'leave') return res.status(404).json({ error: 'unknown action' });
  const st = gatherStatus(id, code);
  // Not enough steps yet: stay in the club and keep going (or 'leave', which is always fine).
  if (action === 'finish' && st.meditating && g.minSteps && st.steps < g.minSteps) return res.json({ counted: false, reason: 'steps', steps: st.steps, minSteps: g.minSteps });
  const done = circles[id].finish(code);
  town?.setGathering(code, '');
  if (action === 'leave' || !done.counted) return res.json({ ...done, counted: false });
  res.json({ ...done, ...reward(code, g.activity, done.withOthers) });
};
app.get('/api/gather/:id/status', (req, res) => gatherGet(req.params.id, req, res));
app.post('/api/gather/:id/:action', (req, res) => gatherPost(req.params.id, req.params.action, req, res));
// The Companion's Meditate screen predates gatherings: same breath circle, old paths.
app.get('/api/meditate/status', (req, res) => gatherGet('meditate', req, res));
app.post('/api/meditate/:action', (req, res) => gatherPost('meditate', req.params.action, req, res));
app.get('/api/town/activity', (_req, res) => res.json({ meditating: circles.meditate.names(), runclub: circles.runclub.names() }));

app.post('/api/companion/:code/equip', companion, (req, res) => {
  if (!equip(req.profile, String(req.body?.slot), String(req.body?.id || ''))) return res.status(400).json({ error: 'cannot equip that' });
  town?.refresh(req.code);
  res.json(sheet(req));
});

app.post('/api/companion/:code/look', companion, (req, res) => {
  setLook(req.profile, req.body || {});
  town?.refresh(req.code);
  res.json(sheet(req));
});

// Runtime wearable dataset seeding for Synthetic Heroes (never committed to git; loaded from disk or pushed from laptop).
const wearableDir = process.env.WEARABLE_DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'context', 'data', 'thryve');
let syntheticState = loadSyntheticFromDir(wearableDir);

const seedSummary = () => ({
  source: syntheticState.source,
  count: syntheticState.heroes.length,
  heroes: syntheticState.heroes.map((h) => ({
    name: h.name, level: h.level, heroClass: h.heroClass, quest: h.quest, steps: h.steps, homeZone: h.homeZone,
  })),
});

app.get('/api/seed/synthetic', (_req, res) => res.json(seedSummary()));
app.post('/api/seed/synthetic', express.json({ limit: '2mb' }), (req, res) => {
  const auth = seedAuth(req.headers.authorization, process.env.SEED_TOKEN);
  if (auth !== 'ok') return res.status(auth === 'disabled' ? 503 : 401).json({ error: auth === 'disabled' ? 'seeding disabled: SEED_TOKEN not set' : 'unauthorized' });
  const raw = req.body?.profiles ?? req.body?.csv ?? req.body;
  const parsed = parseWearableProfiles(raw);
  if (parsed.length === 0) return res.status(400).json({ error: 'no wearable profiles found in payload' });
  syntheticState = { source: 'api-seed', heroes: buildSyntheticHeroes(parsed) };
  town?.loadSyntheticHeroes(syntheticState.heroes);
  res.json(seedSummary());
});

// Dev (`npm run dev`): Vite runs inside this server, one port, hot reload. Prod serves the built dist/.
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(dist));
  app.get('/{*splat}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, hmr: { port: 24678 } }, appType: 'spa' });
  app.use(vite.middlewares);
}

const httpServer = http.createServer(app);
const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer }), greet: false });
gameServer.define('town', TownRoom).on('create', (room) => {
  town = room;
  room.loadSyntheticHeroes(syntheticState.heroes);
  room.npcReply = async (npc, text) => (await npcReply(npc, text)).reply;
  room.onMeet = (a, b) => { reward(a, 'meet', true); reward(b, 'meet', true); }; // Gus introduced them at his café
  room.onHeroJoined = (name, color) =>
    db?.query('insert into heroes (name, color) values ($1, $2) on conflict (name) do nothing', [name, color])
      .catch((e) => console.error('db: hero insert failed', e.message));
});
DungeonRoom.prototype.onEarn = (code) => town?.refresh(code); // Écus from the Catacombs show in town at once
gameServer.define('dungeon', DungeonRoom).filterBy(['biome', 'partyCode']);
// Qovery stops the old container with SIGTERM on redeploy: save the last few seconds of progress first.
if (flushProfiles) gameServer.onShutdown(() => flushProfiles());
await gameServer.listen(PORT);
console.log(`listening on :${PORT}`);
