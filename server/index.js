import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pg from 'pg';
import Anthropic from '@anthropic-ai/sdk';
import { Server } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { TownRoom, codeByUser } from './town.js';
import { DungeonRoom } from './dungeonRoom.js';
import { careSafe, FALLBACK_LINES } from './care.js';
import { parseSummary, merge, issueCode, issued, latest } from './ingest.js';
import { createDungeon, stepDungeon, triggerAbility } from './dungeon.js';
import { createStarterHero, matchParty } from './party.js';
import { createAuthStore, verifyToken } from './auth.js';
import { profiles, getProfile, logActivity, equip, setLook, todaysQuest, view } from './profile.js';
import { createQuiz } from './quiz.js';
import { createCircle, stepMilestones } from './meditation.js';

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
    model text not null default 'knight',
    created_at timestamptz not null default now())`);
  await db.query(`alter table users add column if not exists model text not null default 'knight'`);
}

// Claude only through the hackathon gateway (CLAUDE.md). Without a key the NPC uses canned lines.
const claude = process.env.HACKATHON_AI_KEY
  ? new Anthropic({ baseURL: process.env.HACKATHON_AI_BASE_URL, apiKey: process.env.HACKATHON_AI_KEY })
  : null;
const NPC_SYSTEM = `You are Gus, the cheerful innkeeper of a cosy fantasy town in a health-prevention game.
Reply in at most two short sentences, warm and lightly parodic. Never give medical advice, never diagnose,
never comment on weight, food quantities or anyone's body, never shame. Resting is always a good choice.`;

const app = express();
app.use(express.json({ limit: '4kb' }));

const authStore = createAuthStore({
  onSave: (u) =>
    db?.query(
      'insert into users (username_key, username, password_hash, color, focus, sleep, model) values ($1, $2, $3, $4, $5, $6, $7) on conflict (username_key) do nothing',
      [u.username.toLowerCase(), u.username, u.passwordHash, u.color, u.focus, u.sleep, u.model],
    ).catch((e) => console.error('db: user insert failed', e.message)),
});
if (db) {
  const { rows } = await db.query('select username, password_hash, color, focus, sleep, model from users');
  authStore.load(rows);
}

app.post('/api/auth/register', (req, res) => {
  const { username, password, color, focus, sleep, activity, model, head, cape } = req.body || {};
  const result = authStore.register(username, password, { color, focus, sleep, activity, model, head, cape });
  if (!result.ok) return res.status(result.status).json({ error: result.error });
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

// One Gus line for a message: Claude through the gateway, canned lines without a key or when care rules reject it.
async function npcReply(message) {
  const fallback = FALLBACK_LINES[Math.floor(Math.random() * FALLBACK_LINES.length)];
  if (!claude || !message) return { reply: fallback, source: 'fallback' };
  try {
    const out = await claude.messages.create(
      { model: 'claude-sonnet', max_tokens: 200, system: NPC_SYSTEM, messages: [{ role: 'user', content: message }] },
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
  res.json(await npcReply(String(req.body?.message || '').slice(0, 300)));
});

// Companion -> world. Daily summaries and Check-ins; the Hero updates live if it's in town.
let town = null;
app.post('/api/ingest', (req, res) => {
  const s = parseSummary(req.body);
  if (!s) return res.status(400).json({ error: 'expected { code, steps? | sleepMinutes? | restingHr? | checkin: "water" }' });
  const { prev, next } = merge(s.code, s);
  const live = town?.applySummary(s.code, next) ?? false;
  // Walking grows the Hero at every 2,500 steps of the day (limited per day like any activity).
  const p = profileFor(s.code);
  const grown = [];
  if (p) for (let i = 0; i < stepMilestones(prev.steps || 0, next.steps || 0); i++) {
    const r = logActivity(p, { type: 'steps' });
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

app.post('/api/companion/:code/activity', companion, (req, res) => {
  const type = String(req.body?.type);
  const r = logActivity(req.profile, { type, withOthers: req.body?.withOthers === true });
  if (r.error) return res.status(400).json(r);
  if (type === 'water' && r.counted) town?.applySummary(req.code, merge(req.code, { checkin: 'water' }).next);
  town?.refresh(req.code);
  res.json({ ...r, sheet: sheet(req) });
});

// Live town quiz (questions written by Claude, checked in code). A right answer grows Intelligence.
const reward = (code, type, withOthers = false) => {
  const p = profileFor(code);
  if (!p) return null;
  const r = logActivity(p, { type, withOthers });
  town?.refresh(code);
  return r;
};
const quiz = createQuiz({ claude, onCorrect: (code) => reward(code, 'quiz') });
const codeOf = (v) => { const c = String(v || '').toUpperCase(); return /^[A-HJ-NP-Z2-9]{5}$/.test(c) ? c : null; };
app.get('/api/quiz', (req, res) => {
  const code = codeOf(req.query.code);
  res.json({ ...quiz.current(), mine: code ? quiz.myAnswer(code) ?? null : null });
});
app.post('/api/quiz/answer', (req, res) => {
  const code = codeOf(req.body?.code);
  if (!code || !profileFor(code)) return res.status(404).json({ error: 'no Hero with that code' });
  res.json(quiz.answer(code, String(req.body?.id), Number(req.body?.choice)));
});

// Meditate with the Sage: a minute of breathing, together with whoever else is in the circle.
const circle = createCircle();
app.get('/api/meditate/status', (req, res) => {
  const code = codeOf(req.query.code);
  res.json(code ? circle.status(code) : { meditating: false, others: circle.names() });
});
app.post('/api/meditate/:action', (req, res) => {
  const code = codeOf(req.body?.code);
  const p = code && profileFor(code);
  if (!p) return res.status(404).json({ error: 'no Hero with that code' });
  if (req.params.action === 'start') { town?.setMeditating(code, true); return res.json(circle.start(code, p.name)); }
  if (req.params.action !== 'finish') return res.status(404).json({ error: 'unknown action' });
  const done = circle.finish(code);
  town?.setMeditating(code, false);
  if (!done.counted) return res.json(done);
  res.json({ ...done, ...reward(code, 'meditate', done.withOthers) });
});
app.get('/api/town/activity', (_req, res) => res.json({ meditating: circle.names() }));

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
  room.npcReply = async (text) => (await npcReply(text)).reply;
  room.onHeroJoined = (name, color) =>
    db?.query('insert into heroes (name, color) values ($1, $2) on conflict (name) do nothing', [name, color])
      .catch((e) => console.error('db: hero insert failed', e.message));
});
gameServer.define('dungeon', DungeonRoom).filterBy(['biome', 'partyCode']);
await gameServer.listen(PORT);
console.log(`listening on :${PORT}`);
