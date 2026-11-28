import test from 'node:test';
import assert from 'node:assert/strict';
import { createStarterHero } from './party.js';
import { getProfile, logActivity, editEntry, deleteEntry, equip, setLook, todaysQuest, view, DAILY_LIMIT } from './profile.js';

const fresh = (code) => getProfile(code, { hero: createStarterHero({ focus: 'cardio' }), name: 'Tess', color: '#6fa8dc' });

test('gym workouts grow Strength and unlock the Iron Sword', () => {
  const p = fresh('AAAAA');
  assert.equal(equip(p, 'weapon', 'iron_sword'), false); // locked
  logActivity(p, { type: 'gym' }, 1);
  const r = logActivity(p, { type: 'gym' }, 1);
  assert.deepEqual(r.gains, { xp: 10, constitution: 1, strength: 1 }); // the phone shows exactly this
  assert.deepEqual(r.unlocked, ['iron_sword', 'iron_shield']); // any sport also grows Constitution
  assert.equal(equip(p, 'weapon', 'iron_sword'), true);
  assert.equal(p.loadout.weapon, 'iron_sword');
});

test('equip rejects the wrong slot and allows unequipping', () => {
  const p = fresh('BBBBB');
  assert.equal(equip(p, 'head', 'wood_sword'), false);
  assert.equal(equip(p, 'cape', ''), true);
  assert.equal(p.loadout.cape, '');
});

test('only a few activities grow the Hero per day, then a new day resets', () => {
  const p = fresh('CCCCC');
  for (let i = 0; i < DAILY_LIMIT.sport; i++) assert.equal(logActivity(p, { type: 'walk' }, 5).counted, true);
  assert.equal(logActivity(p, { type: 'run' }, 5).counted, false); // sports share one daily limit
  assert.equal(view(p, 5).activities.find((a) => a.id === 'run').left, 0);
  assert.equal(logActivity(p, { type: 'water' }, 5).counted, true); // other kinds still count
  assert.equal(logActivity(p, { type: 'walk' }, 6).counted, true);
});

test('look only accepts the palette; view marks locked gear', () => {
  const p = fresh('DDDDD');
  setLook(p, { color: '#000000', hair: '#2b2b2b', hairStyle: 'bun', skin: '#123456' });
  assert.equal(p.color, '#6fa8dc');
  assert.equal(p.hair, '#2b2b2b');
  assert.equal(p.hairStyle, 'bun');
  assert.equal(p.skin, '#ffe0c7');
  setLook(p, { glasses: 'round', beard: 'beard', eyes: '#2e6fb5' });
  assert.deepEqual([p.glasses, p.beard, p.eyes], ['round', 'beard', '#2e6fb5']);
  setLook(p, { model: 'mage' });
  assert.equal(p.model, 'mage');
  setLook(p, { model: 'dragon', glasses: 'monocle' });
  assert.equal(p.model, 'mage');
  assert.equal(p.glasses, 'round');
  const v = view(p);
  assert.equal(v.gear.find((g) => g.id === 'crown').unlocked, false);
  assert.equal(v.gear.find((g) => g.id === 'wood_sword').unlocked, true);
});

test('meditating with others grows Intelligence and Charisma, counts double XP, earns Écus, and lands in the log', () => {
  const p = fresh('EEEEE');
  const r = logActivity(p, { type: 'meditate', withOthers: true }, 7);
  assert.deepEqual(r.gains, { xp: 20, ecus: 5, intelligence: 1, charisma: 1 }); // together: double the calm XP
  assert.equal(p.log[0].label, 'Meditated with others');
  assert.equal(logActivity(p, { type: 'nap' }, 7).error, 'unknown activity');
});

test("today's Quest never pushes after a short night, and suggests what grows the neglected Attribute", () => {
  const p = fresh('QQQQQ');
  const tired = todaysQuest(p, { sleepMinutes: 280 }, 9);
  assert.equal(tired.difficulty, 'Rest');
  assert.deepEqual(tired.suggest, ['meditate', 'sleep']);
  const fresh8h = todaysQuest(p, { sleepMinutes: 480, restingHr: 60 }, 9);
  assert.equal(fresh8h.difficulty, 'Bold');
  assert.match(todaysQuest(p, {}, 9).why, /Apple Watch/); // no data: no guess, an invitation
  const light = todaysQuest(p, { sleepMinutes: 360 }, 9);
  assert.equal(light.difficulty, 'Light');
  assert.ok(light.suggest.every((id) => ['walk', 'yoga', 'mind', 'meditate', 'sleep', 'social', 'quiz'].includes(id)));
});

test('live activities: strides give small capped XP, a set of push-ups grows Strength, meeting at the café grows Charisma', () => {
  const p = fresh('LLLLL');
  assert.deepEqual(logActivity(p, { type: 'stride' }, 3).gains, { xp: 2 });
  for (let i = 1; i < DAILY_LIMIT.stride; i++) logActivity(p, { type: 'stride' }, 3);
  assert.equal(logActivity(p, { type: 'stride' }, 3).counted, false); // 10k steps of XP a day, then rest is progress too
  assert.equal(logActivity(p, { type: 'pushups' }, 3).gains.strength, 1);
  const met = logActivity(p, { type: 'meet' }, 3);
  assert.equal(met.gains.charisma, 1);
  assert.equal(met.entry.label, 'Met someone at the café');
  assert.equal(met.entry.together, true);
});

test('strides cheer in town but never crowd real activities out of the log', () => {
  const p = fresh('SSSSS');
  logActivity(p, { type: 'gym' }, 4);
  for (let i = 0; i < 30; i++) logActivity(p, { type: 'stride' }, 4);
  assert.equal(p.log[0].type, 'gym');
  assert.equal(p.log.filter((e) => e.type === 'stride').length, 0);
});

test('entries you logged yourself can be edited and deleted; deleting gives back exactly what it gave', () => {
  const p = fresh('MMMMM');
  const before = JSON.stringify(p.hero.attributes) + p.hero.xp;
  const r = logActivity(p, { type: 'gym', minutes: 45, note: 'legs day', source: 'manual' }, 6);
  assert.equal(r.entry.minutes, 45);
  assert.equal(editEntry(p, r.entry.id, { minutes: 30, note: '' }).minutes, 30);
  assert.equal(p.log[0].note, undefined);
  deleteEntry(p, r.entry.id, 6);
  assert.equal(JSON.stringify(p.hero.attributes) + p.hero.xp, before); // as if it never happened
  assert.equal(p.log.length, 0);
  assert.equal(logActivity(p, { type: 'gym', source: 'manual' }, 6).counted, true); // the daily slot is free again
  const auto = logActivity(p, { type: 'quiz' }, 6); // tracked for you: not editable
  assert.equal(editEntry(p, auto.entry.id, { minutes: 5 }), null);
  assert.equal(deleteEntry(p, auto.entry.id, 6), null);
});
