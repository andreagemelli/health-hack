// End-to-end check of the dual connection: everything the Companion does must show on the Hero in town.
// A scripted browser player joins the town, a scripted phone does what the app does, and we read the town's live state.
// Usage: node scripts/e2e-link.mjs [server]   (default http://localhost:8080; works against a Qovery preview URL too)
import { Client } from '@colyseus/sdk';
import { randomUUID } from 'node:crypto';

const base = (process.argv[2] || 'http://localhost:8080').replace(/\/$/, '');
const ws = base.replace(/^http/, 'ws');
const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
const get = (path) => fetch(base + path).then((r) => r.json());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = 0;
const results = [];
async function expect(label, read, ok, wait = 3000) {
  const end = Date.now() + wait;
  let v;
  do { v = read(); if (ok(v)) break; await sleep(100); } while (Date.now() < end);
  const pass = ok(v);
  if (!pass) failed++;
  results.push(`${pass ? 'PASS' : 'FAIL'}  ${label}${pass ? '' : `  (town shows: ${JSON.stringify(v)})`}`);
}

// 1. A player signs up in the browser; the phone creates a code first (phone-first flow), the world binds to it.
const user = `e2e${Date.now() % 1e6}`;
const password = process.env.E2E_PASSWORD || `e2e-${randomUUID()}`;
const { token, error } = await post('/api/auth/register', { username: user, password, color: '#6fa8dc' });
if (!token) { console.error('register failed:', error); process.exit(2); }
const { code } = await post('/api/companion/new', {});
const room = await new Client(ws).joinOrCreate('town', { token, code, color: '#6fa8dc', player: user });
const cheers = [];
room.onMessage('code', () => {});
room.onMessage('chat', () => {});
room.onMessage('cheer', (m) => cheers.push(m));
const hero = () => room.state.heroes?.get(room.sessionId);
await expect('world Hero exists after join', () => !!hero(), Boolean);
const start = { ...hero()?.toJSON?.() ?? hero() };

// The phone signs in with the same game account and finds this Hero's code.
const signin = await post('/api/companion/signin', { username: user, password });
results.push(`${signin.code === code ? 'PASS' : 'FAIL'}  the phone signs in with the game account and gets this Hero's code`);
if (signin.code !== code) failed++;
const wrong = await post('/api/companion/signin', { username: user, password: 'not-the-password' });
results.push(`${wrong.code ? 'FAIL' : 'PASS'}  a wrong password gets no code`);
if (wrong.code) failed++;

// 2. The phone: everything the Companion can do, one by one.
await post('/api/ingest', { code, steps: 2600 });
await expect('steps from the phone reach the town Hero', () => hero()?.steps, (v) => v === 2600);
await expect('the Hero is shown as linked', () => hero()?.linked, (v) => v === true);
await expect('2,500 steps grow Dexterity in town', () => hero()?.dexterity, (v) => v > start.dexterity);

await post(`/api/companion/${code}/activity`, { type: 'water' });
await expect('a water Check-in fills Mana in town', () => hero()?.mana, (v) => v >= 1);

const str = hero()?.strength;
await post(`/api/companion/${code}/activity`, { type: 'gym' });
await expect('gym on the phone grows Strength in town', () => hero()?.strength, (v) => v > str);
await expect('XP in town matches the phone', () => hero()?.xp, (v) => v > start.xp);

const cha = hero()?.charisma;
await post(`/api/companion/${code}/activity`, { type: 'run', withOthers: true });
await expect('a run with friends grows Charisma in town', () => hero()?.charisma, (v) => v > cha);

await post(`/api/companion/${code}/activity`, { type: 'sleep' });
await expect('a good night (Check-in) grows Wisdom in town', () => hero()?.wisdom, (v) => v > start.wisdom);

await post(`/api/companion/${code}/look`, { model: 'mage', color: '#e06666' });
await expect('model chosen on the phone shows in town', () => hero()?.model, (v) => v === 'mage');
await expect('banner colour chosen on the phone shows in town', () => hero()?.color, (v) => v === '#e06666');

const s = await get(`/api/companion/${code}`);
const gear = s.gear.find((g) => g.unlocked && g.slot === 'weapon' && g.id !== s.loadout.weapon) || s.gear.find((g) => g.unlocked && g.slot === 'weapon');
await post(`/api/companion/${code}/equip`, { slot: 'weapon', id: gear.id });
await expect(`equipping ${gear.name} on the phone shows in town`, () => hero()?.weapon, (v) => v === gear.id);

for (let i = 0; i < 10; i++) await post(`/api/companion/${code}/pushups`, { reps: 1 });
await expect('live push-ups swell the Hero in town', () => hero()?.pump, (v) => v > 0.5);
await expect('a set of 10 push-ups grows Strength in town', () => hero()?.strength, (v) => v > str);
await expect('everyone in town gets a cheer for each push-up', () => cheers.filter((c) => c.kind === 'rep').length, (v) => v === 10);

// The Train tab: log with details, the Hero walks to where it happens, then edit and delete the entry.
const logged = await post(`/api/companion/${code}/activity`, { type: 'cooking', minutes: 25, note: 'park', withOthers: false });
await expect('a logged activity keeps its minutes and note', () => logged.entry?.minutes === 25 && logged.entry?.note === 'park', Boolean);
await expect('the Hero walks to Gus\'s café after cooking', () => hero() && Math.hypot(hero().x - 0, hero().z + 7), (d) => d < 6, 8000);
const edited = await post(`/api/companion/${code}/log/${logged.entry.id}`, { minutes: 40, note: '' });
await expect('editing an entry changes its minutes', () => edited.entry?.minutes, (v) => v === 40);
const cookBefore = (await get(`/api/companion/${code}`)).cooking;
await post(`/api/companion/${code}/log/${logged.entry.id}/delete`, {});
const cookAfter = (await get(`/api/companion/${code}`)).cooking;
await expect('deleting an entry gives back exactly what it gave', () => cookAfter, (v) => v === cookBefore - 1);
const round = await get(`/api/quiz?code=${code}`);
if (round.open) await post("/api/quiz/answer", { code, id: round.id, choice: 0 });
await expect('answering the quiz walks the Hero to Gus\'s café', () => (round.open ? hero() && Math.hypot(hero().x - 0, hero().z + 7) : 0), (d) => d < 6, 8000);
const anselme = await post('/api/npc', { npc: 'anselme', message: 'How do I breathe calmly?' });
await expect('Père Anselme answers from the phone', () => anselme.reply, (v) => typeof v === 'string' && v.length > 3);

await post('/api/meditate/start', { code });
await expect('starting Calm on the phone sits the Hero in the circle', () => hero()?.meditating, (v) => v === true);
await post('/api/meditate/finish', { code });
await expect('finishing Calm stands the Hero back up', () => hero()?.meditating, (v) => v === false);

const after = await get(`/api/companion/${code}`);
await expect('town Level equals the phone Level', () => hero()?.level, (v) => v === after.level);
for (const a of ['strength', 'dexterity', 'constitution', 'wisdom', 'intelligence', 'charisma']) {
  await expect(`town ${a} equals the phone`, () => hero()?.[a], (v) => v === after.attributes[a], 500);
}

// Apple Watch data (sleep, resting HR) changes the Quest on the phone; the town has no field for it yet.
await post('/api/ingest', { code, sleepMinutes: 290, restingHr: 72 });
const q = (await get(`/api/companion/${code}`)).quest;
results.push(`${q?.difficulty === 'Rest' ? 'PASS' : 'FAIL'}  a short night from the Watch makes today a Rest Quest on the phone`);
if (q?.difficulty !== 'Rest') failed++;

await expect('the same short night shows over the Hero in town as a Rest day', () => hero()?.quest, (v) => v === 'Rest');
await post('/api/ingest', { code, sleepMinutes: 480, restingHr: 60 });
await expect('a good night turns the town Hero into a Bold day', () => hero()?.quest, (v) => v === 'Bold');

await room.leave();

// Phone first: "Create my Hero" on the phone, then log into the game with the same name and password.
const phoneUser = `ph${Date.now() % 1e6}`;
const created = await post('/api/companion/register', { username: phoneUser, password });
await post(`/api/companion/${created.code}/activity`, { type: 'gym' }); // something done on the phone before ever opening the game
const login = await post('/api/auth/login', { username: phoneUser, password });
const room2 = await new Client(ws).joinOrCreate('town', { token: login.token, code: 'ZZZZZ', color: '#6fa8dc', player: phoneUser }); // this browser had another code
let told = null;
room2.onMessage('code', (c) => { told = c; });
room2.onMessage('cheer', () => {});
room2.onMessage('chat', () => {});
const hero2 = () => room2.state.heroes?.get(room2.sessionId);
await expect('a Hero created on the phone has a name and an account', () => created.name, (v) => v === phoneUser);
await expect('logging into the game with that account brings in the phone Hero', () => told, (v) => v === created.code);
await expect('…with what was done on the phone already on it', () => hero2()?.strength, (v) => v >= 1);
await room2.leave();
console.log(`\nDual connection: ${base}  (code ${code})\n${results.join('\n')}\n\n${failed ? `${failed} FAILED` : 'all passed'}`);
process.exit(failed ? 1 : 0);
