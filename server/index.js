import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pg from 'pg';
import Anthropic from '@anthropic-ai/sdk';
import { Server } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { TownRoom } from './town.js';
import { careSafe, FALLBACK_LINES } from './care.js';
import { createHero, generateQuest, applyDay } from './hero.js';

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

const heroStore = new Map();
function getHeroRecord(name) {
  if (!heroStore.has(name)) {
    heroStore.set(name, { hero: createHero(), history: [] });
  }
  return heroStore.get(name);
}

app.get('/api/hero/:name', (req, res) => {
  const name = String(req.params.name || '').trim().slice(0, 64);
  if (!name) return res.status(400).json({ error: 'missing hero name' });
  res.json(getHeroRecord(name));
});

app.post('/api/hero/:name/quest', (req, res) => {
  const name = String(req.params.name || '').trim().slice(0, 64);
  if (!name) return res.status(400).json({ error: 'missing hero name' });
  const record = getHeroRecord(name);
  const day = req.body?.day || {};
  res.json(generateQuest(record.hero, day, record.history));
});

app.post('/api/hero/:name/day', (req, res) => {
  const name = String(req.params.name || '').trim().slice(0, 64);
  if (!name) return res.status(400).json({ error: 'missing hero name' });
  const record = getHeroRecord(name);
  const day = req.body?.day || req.body || {};
  if (typeof day.dayIndex !== 'number' || !Number.isInteger(day.dayIndex)) {
    return res.status(400).json({ error: 'dayIndex (integer) is required' });
  }
  if (record.hero.lastActiveDay !== null && day.dayIndex <= record.hero.lastActiveDay) {
    return res.status(409).json({ error: 'dayIndex must be greater than lastActiveDay' });
  }
  const questCompleted = req.body?.questCompleted !== false;
  const result = applyDay(record.hero, day, record.history, questCompleted);
  record.hero = result.hero;
  record.history = [...record.history, day].slice(-14);
  res.json(result);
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

app.use(express.static(dist));
app.get('/{*splat}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));

const httpServer = http.createServer(app);
const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer }), greet: false });
gameServer.define('town', TownRoom).on('create', (room) => {
  room.onHeroJoined = (name, color) =>
    db?.query('insert into heroes (name, color) values ($1, $2) on conflict (name) do nothing', [name, color])
      .catch((e) => console.error('db: hero insert failed', e.message));
});
await gameServer.listen(PORT);
console.log(`listening on :${PORT}`);
