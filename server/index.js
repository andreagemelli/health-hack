import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pg from 'pg';
import Anthropic from '@anthropic-ai/sdk';
import { Server } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { TownRoom } from './town.js';
import { DungeonRoom } from './dungeonRoom.js';
import { careSafe, FALLBACK_LINES } from './care.js';
import { parseSummary, merge, issueCode, issued, latest } from './ingest.js';
import { createDungeon, stepDungeon, triggerAbility } from './dungeon.js';
import { createStarterHero, matchParty } from './party.js';
import { createAuthStore, verifyToken } from './auth.js';

const PORT = Number(process.env.PORT || 8080);
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

// Database is optional locally; on Qovery DATABASE_URL is an alias to the Postgres service.
const db = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 }) : null;
if (db) {
  await db.query(`create table if not exists heroes (
    name text primary key, color text not null, first_seen timestamptz not null default now())`);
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

const authStore = createAuthStore();

app.post('/api/auth/register', (req, res) => {
  const { username, password, color, focus, sleep } = req.body || {};
  const result = authStore.register(username, password, { color, focus, sleep });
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

app.post('/api/npc', async (req, res) => {
  const message = String(req.body?.message || '').slice(0, 300);
  const fallback = FALLBACK_LINES[Math.floor(Math.random() * FALLBACK_LINES.length)];
  if (!claude || !message) return res.json({ reply: fallback, source: 'fallback' });
  try {
    const out = await claude.messages.create(
      { model: 'claude-sonnet', max_tokens: 200, system: NPC_SYSTEM, messages: [{ role: 'user', content: message }] },
      { timeout: 10_000 },
    );
    const reply = out.content.find((b) => b.type === 'text')?.text?.trim();
    if (careSafe(reply)) return res.json({ reply, source: 'claude' });
    res.json({ reply: fallback, source: 'filtered' });
  } catch (err) {
    console.error('npc: claude call failed', err?.status || err?.message);
    res.json({ reply: fallback, source: 'fallback' });
  }
});

// Companion -> world. Daily summaries and Check-ins; the Hero updates live if it's in town.
let town = null;
app.post('/api/ingest', (req, res) => {
  const s = parseSummary(req.body);
  if (!s) return res.status(400).json({ error: 'expected { code, steps? | sleepMinutes? | restingHr? | checkin: "water" }' });
  const { next } = merge(s.code, s);
  const live = town?.applySummary(s.code, next) ?? false;
  res.json({ ok: true, live, day: next });
});

// The Companion checks its code before streaming: which Hero is it, and is it in town?
app.get('/api/companion/:code', (req, res) => {
  const code = String(req.params.code).toUpperCase();
  const hero = town?.heroByCode(code);
  if (hero) return res.json({ name: hero.name, color: hero.color, steps: hero.steps, mana: hero.mana, online: true });
  // Phone-first: the code exists, the world has not bound to it yet.
  if (issued.has(code) || latest.has(code)) {
    const day = latest.get(code);
    return res.json({ name: 'Your Hero', color: '#6fa8dc', steps: day?.steps ?? 0, mana: day?.water ?? 0, online: false });
  }
  res.status(404).json({ error: 'no Hero with that code' });
});

// Phone-first pairing: the app asks for a code (or re-registers the one it remembered), then the world binds to it.
app.post('/api/companion/new', (req, res) => {
  const code = issueCode(req.body?.code, { isBound: (c) => !!town?.heroByCode(c) });
  if (!code) return res.status(503).json({ error: 'too many unused codes, try later' });
  res.json({ code });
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
  room.onHeroJoined = (name, color) =>
    db?.query('insert into heroes (name, color) values ($1, $2) on conflict (name) do nothing', [name, color])
      .catch((e) => console.error('db: hero insert failed', e.message));
});
gameServer.define('dungeon', DungeonRoom);
await gameServer.listen(PORT);
console.log(`listening on :${PORT}`);
