import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MapSchema } from '@colyseus/schema';

// town.js loads auth.js, which refuses to load without a secret.
process.env.AUTH_SECRET ??= 'test-only-secret';
const { TownRoom, codeByUser } = await import('./town.js');
const { latest } = await import('./ingest.js');
const { profiles } = await import('./profile.js');

const town = () => {
  const room = new TownRoom();
  room.state.heroes = new MapSchema();
  room.clients = [];
  codeByUser.clear(); // a fresh server remembers no accounts
  return room;
};
const join = (room, sessionId, options) => {
  const client = { sessionId, auth: { username: options.name || 'Hero' } }; // what onAuth sets from the token
  room.clients.push(client);
  room.onJoin(client, options);
  return client;
};
const drop = (room, client) => room.clients.splice(room.clients.indexOf(client), 1); // what Colyseus does before onDrop

test('two live players with the same name both keep their Hero', () => {
  const room = town();
  join(room, 'a', { player: 'browser-a' });
  join(room, 'b', { player: 'browser-b' }); // both fall back to the name "Hero"
  join(room, 'c', { name: 'Hero' }); // no player id at all
  assert.deepEqual([...room.state.heroes.keys()].sort(), ['a', 'b', 'c']);
});

test('a reload replaces only its own stale Hero, never a live one', () => {
  const room = town();
  const a = join(room, 'a1', { name: 'Ana', player: 'browser-a' });
  join(room, 'b', { name: 'Ana', player: 'browser-b' });
  join(room, 'a2', { name: 'Ana', player: 'browser-a' }); // second tab, a1 still live
  assert.deepEqual([...room.state.heroes.keys()].sort(), ['a1', 'a2', 'b']);

  drop(room, a); // page reload: a1's socket closes, reconnection window open
  join(room, 'a3', { name: 'Ana', player: 'browser-a' });
  assert.deepEqual([...room.state.heroes.keys()].sort(), ['a2', 'a3', 'b']);
  assert.equal(room.players.has('a1'), false);
});

test('a Hero can bind to a code made on the phone, and the phone data shows up', () => {
  const room = town();
  join(room, 'a', { code: 'AAAAA' });
  latest.set('BBBBB', { steps: 500, water: 2 });
  assert.equal(room.bind('a', 'BBBBB'), true);
  const hero = room.state.heroes.get('a');
  assert.deepEqual([hero.steps, hero.mana, hero.linked], [500, 2, true]);
  assert.equal(room.heroByCode('AAAAA'), undefined); // old code released
  assert.equal(room.heroByCode('BBBBB'), hero);
  assert.equal(room.bind('a', 'nope'), false);
});

test('a code held by another live Hero cannot be taken over, but a gone Hero frees it', () => {
  const room = town();
  join(room, 'a', { code: 'AAAAA' });
  join(room, 'b', { code: 'BBBBB' });
  assert.equal(room.bind('b', 'AAAAA'), false);
  assert.equal(room.heroByCode('AAAAA'), room.state.heroes.get('a'));
  room.forget('a');
  assert.equal(room.bind('b', 'AAAAA'), true);
});

test('chat reaches everyone, is rate limited, kept kind, and Gus answers when named', async () => {
  const room = town();
  const sent = [];
  room.broadcast = (type, m) => sent.push([type, m]);
  const a = join(room, 'a', { name: 'Ana' });
  const priv = [];
  a.send = (type, m) => priv.push([type, m]);
  room.npcReply = async () => 'Welcome!';
  assert.equal(room.chat(a, '  hello\nthere '), true);
  assert.deepEqual(sent[0][1], { id: 'a', name: 'Ana', text: 'hello there' });
  assert.equal(room.chat(a, 'again'), false); // too fast
  room.lastChat.clear();
  assert.equal(room.chat(a, 'you are so lazy'), false); // shaming never reaches others
  assert.equal(priv[0][1].system, true);
  room.lastChat.clear();
  room.chat(a, 'hi Gus!');
  await new Promise((r) => setImmediate(r));
  assert.equal(sent.at(-1)[1].name, 'Gus');
  assert.equal(room.chat({ sessionId: 'ghost' }, 'hi'), false); // not in town
});

test('a Hero created on the phone comes into town when its account logs in on any browser', () => {
  const room = town();
  codeByUser.set('phoneperson', 'PH0NE'.replace('0', 'Q')); // what /api/companion/register records
  const sent = [];
  const client = { sessionId: 's-phone', auth: { username: 'PhonePerson' }, send: (type, v) => sent.push([type, v]) };
  room.clients.push(client);
  room.onJoin(client, { code: 'BRWSR' }); // this browser had its own random code
  assert.equal(room.heroByCode('PHQNE')?.name, 'PhonePerson');
  assert.deepEqual(sent[0], ['code', 'PHQNE']); // the browser switches to the account's code
  assert.deepEqual(sent[1], ['profile_meta', { introDone: false, bestWaves: {} }]);
});

test('NPCs walk their routine in their habitat, and Run Club members jog behind the coach', () => {
  const room = new TownRoom();
  room.setSimulationInterval = () => {};
  room.onCreate();
  room.clients = [];
  const anselme = room.state.npcs.get('anselme');
  assert.equal(anselme.sitting, true); // starts by leading the breath circle on the parvis
  for (let i = 0; i < 400; i++) room.tick(0.05); // 20 s: done sitting, off to light candles
  assert.equal(anselme.sitting, false);
  assert.notEqual(anselme.doing, 'Leading the breath circle');

  join(room, 'r', { name: 'Runner', code: 'RUNAA' });
  room.setGathering('RUNAA', 'runclub');
  for (let i = 0; i < 200; i++) room.tick(0.05);
  const coach = room.state.npcs.get('margaux');
  const me = room.state.heroes.get('r');
  assert.ok(Math.hypot(me.x - coach.x, me.z - coach.z) < 3);
  assert.equal(room.othersNear('RUNAA', coach), 0); // NPCs don't count as company, only other Heroes
});

test('joining with customized model, starter gear, and playstyle applies them to the Hero in town', () => {
  const room = town();
  join(room, 'custom', {
    name: 'Sora',
    code: 'CCCCC',
    color: '#8e7cc3',
    model: 'rogue_hooded',
    head: 'leather_cap',
    cape: '',
    focus: 'mind',
    sleep: 'steady',
    activity: 'high',
  });
  const hero = room.state.heroes.get('custom');
  assert.equal(hero.model, 'rogue_hooded');
  assert.equal(hero.color, '#8e7cc3');
  assert.equal(hero.head, 'leather_cap');
  assert.equal(hero.cape, '');
  assert.equal(hero.heroClass, 'Sage');
  assert.equal(hero.intelligence, 1);
  assert.equal(hero.wisdom, 1);
  assert.equal(hero.constitution, 1);
});

test("Gus introduces real Heroes at his café once per pair, and the town hears it", () => {
  const room = town();
  const chats = [];
  room.broadcast = (type, m) => type === 'chat' && chats.push(m);
  const met = [];
  room.onMeet = (a, b) => met.push([a, b].sort().join('+'));
  join(room, 'a', { name: 'Ana', code: 'AAAAA' });
  join(room, 'b', { name: 'Ben', code: 'BBBBB' });
  for (const id of ['a', 'b']) Object.assign(room.state.heroes.get(id), { x: 0.5, z: -7 }); // on the terrace
  room.introduce();
  room.introduce(); // the same pair is introduced once a day
  assert.deepEqual(met, ['AAAAA+BBBBB']);
  assert.equal(chats.length, 1);
  assert.match(chats[0].text, /Ana, meet Ben/);
});

test('live push-ups swell the Hero and it settles back; a cheer reaches everyone', () => {
  const room = town();
  const sent = [];
  room.broadcast = (type, m) => sent.push([type, m]);
  room.setSimulationInterval = () => {};
  join(room, 'p', { name: 'Pia', code: 'PPPPP' });
  room.pump('PPPPP', 5);
  assert.ok(room.state.heroes.get('p').pump > 0.3);
  room.cheer('PPPPP', { text: '5 push-ups', kind: 'rep' });
  assert.deepEqual(sent.at(-1), ['cheer', { id: 'p', text: '5 push-ups', kind: 'rep' }]);
});

test('stats grow only from real life: no in-game checkin mana, no CHA for cheering', async () => {
  assert.equal(town().messages.checkin, undefined); // the water checkin message is gone
  // index.js starts the server on import, so read the cheer handler as text.
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('./index.js', import.meta.url), 'utf8');
  const cheer = src.slice(src.indexOf("'/api/friends/cheer'"), src.indexOf("'/api/friends/invite'"));
  assert.ok(cheer.length > 0);
  assert.doesNotMatch(cheer, /reward\(/);
});

test('the Hero walks to where its player is: the café for the quiz, Notre-Dame for calm, wandering with real steps', () => {
  const room = town();
  join(room, 'g', { name: 'Goer', code: 'GGGGG' });
  assert.equal(room.goTo('GGGGG', 'cafe'), true);
  const t = room.targets.get('g');
  assert.ok(Math.hypot(t.x - 0, t.z - -7) <= 2.01); // around Gus's café
  room.setGathering('GGGGG', 'meditate');
  assert.equal(room.goTo('GGGGG', 'cafe'), false); // sitting in the breath circle: stays there
  room.setGathering('GGGGG', '');
  const h = room.state.heroes.get('g');
  room.applySummary('GGGGG', { steps: 300, water: 0 });
  const w = room.targets.get('g');
  assert.ok(Math.hypot(w.x - h.x, w.z - h.z) > 1); // real steps: the Hero sets off on its own
});

test('different accounts on the same browser never inherit each other’s code, stats, or intro state', () => {
  const room = town();
  const aliceSent = [];
  const aliceClient = { sessionId: 'a1', auth: { username: 'AliceOne' }, send: (t, p) => aliceSent.push([t, p]) };
  room.onJoin(aliceClient, { code: 'AAAAA', focus: 'strength', sleep: 'steady', activity: 'high' });
  const aliceCode = aliceSent.find(([t]) => t === 'code')[1];
  assert.equal(aliceCode, 'AAAAA');

  // Alice finishes intro, logs wearable data, and clears wave 3 in meadow
  room.messages.intro_done(aliceClient);
  room.applySummary(aliceCode, { steps: 4200, water: 3, sleepMinutes: 480, restingHr: 58 });
  const aliceProfile = profiles.get(aliceCode);
  aliceProfile.hero.attributes.strength = 7;
  aliceProfile.bestWaves.meadow = 3;
  room.refresh(aliceCode);

  // Alice logs out
  room.onLeave(aliceClient);

  // Bob logs in on the SAME browser passing Alice's old code 'AAAAA' -> must get a fresh isolated code & fresh stats!
  const bobSent = [];
  const bobClient = { sessionId: 'b1', auth: { username: 'BobTwo' }, send: (t, p) => bobSent.push([t, p]) };
  room.onJoin(bobClient, { code: 'AAAAA', focus: 'mind', sleep: 'short', activity: 'light' });
  const bobCode = bobSent.find(([t]) => t === 'code')[1];
  const bobMeta = bobSent.find(([t]) => t === 'profile_meta')[1];
  assert.notEqual(bobCode, aliceCode);
  assert.equal(bobMeta.introDone, false);
  assert.deepEqual(bobMeta.bestWaves, {});
  assert.equal(room.state.heroes.get('b1').strength, 0);
  assert.equal(room.state.heroes.get('b1').steps, 0);

  // Alice logs back in from a DIFFERENT browser passing a random new code 'ZZZZZ' -> gets ALL her exact state back!
  const alice2Sent = [];
  const alice2Client = { sessionId: 'a2', auth: { username: 'AliceOne' }, send: (t, p) => alice2Sent.push([t, p]) };
  room.onJoin(alice2Client, { code: 'ZZZZZ' });
  const alice2Code = alice2Sent.find(([t]) => t === 'code')[1];
  const alice2Meta = alice2Sent.find(([t]) => t === 'profile_meta')[1];
  assert.equal(alice2Code, aliceCode);
  assert.equal(alice2Meta.introDone, true);
  assert.equal(alice2Meta.bestWaves.meadow, 3);
  assert.equal(room.state.heroes.get('a2').strength, 7);
  assert.equal(room.state.heroes.get('a2').steps, 4200);
});
