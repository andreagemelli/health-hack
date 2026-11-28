import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadProfiles, makeFlusher } from './persist.js';

// A tiny in-memory stand-in for pg: enough for the two queries persist.js makes.
function fakeDb() {
  const rows = new Map();
  return {
    rows,
    writes: 0,
    async query(sql, params = []) {
      if (sql.startsWith('select')) return { rows: [...rows.values()] };
      if (sql.includes('insert into hero_profiles')) {
        this.writes += 1;
        rows.set(params[0], { code: params[0], username_key: params[1], data: JSON.parse(params[2]) });
      }
      return { rows: [] };
    },
  };
}

test('a Hero saved before a redeploy comes back with its progress and account link', async () => {
  const db = fakeDb();
  const before = { profiles: new Map([['ABCDE', { name: 'Mira', hero: { level: 4, xp: 340 } }]]), codeByUser: new Map([['mira', 'ABCDE']]) };
  await makeFlusher(db, before)();

  const after = { profiles: new Map(), codeByUser: new Map() }; // fresh process
  assert.equal(await loadProfiles(db, after), 1);
  assert.equal(after.profiles.get('ABCDE').hero.level, 4);
  assert.equal(after.codeByUser.get('mira'), 'ABCDE');
});

test('only changed profiles are written again', async () => {
  const db = fakeDb();
  const state = { profiles: new Map([['ABCDE', { hero: { xp: 1 } }], ['FGHJK', { hero: { xp: 2 } }]]), codeByUser: new Map() };
  const flush = makeFlusher(db, state);
  assert.equal(await flush(), 2);
  assert.equal(await flush(), 0);
  state.profiles.get('ABCDE').hero.xp = 50;
  assert.equal(await flush(), 1);
  assert.equal(db.rows.get('ABCDE').data.hero.xp, 50);
});

test('profiles just loaded are not rewritten', async () => {
  const db = fakeDb();
  db.rows.set('ABCDE', { code: 'ABCDE', username_key: 'mira', data: { hero: { xp: 9 } } });
  const state = { profiles: new Map(), codeByUser: new Map() };
  await loadProfiles(db, state);
  const flush = makeFlusher(db, state);
  flush.markSaved();
  assert.equal(await flush(), 0);
});

test('wearable summary, introDone, and bestWaves survive a redeploy', async () => {
  const db = fakeDb();
  const summary = { steps: 6400, water: 4, sleepMinutes: 460, restingHr: 60 };
  const before = {
    profiles: new Map([['KLMNP', { name: 'Leo', hero: { level: 3, xp: 210 }, introDone: true, bestWaves: { crypt: 4 }, summary }]]),
    codeByUser: new Map([['leo', 'KLMNP']]),
  };
  await makeFlusher(db, before)();

  const after = { profiles: new Map(), codeByUser: new Map(), latest: new Map() };
  assert.equal(await loadProfiles(db, after), 1);
  assert.equal(after.profiles.get('KLMNP').introDone, true);
  assert.equal(after.profiles.get('KLMNP').bestWaves.crypt, 4);
  assert.deepEqual(after.latest.get('KLMNP'), summary);
});
