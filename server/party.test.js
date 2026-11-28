import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStarterHero, matchParty, pickDungeonTier } from './party.js';

test('createStarterHero maps lifestyle answers to a class and initial attributes', () => {
  const sage = createStarterHero({ focus: 'mind', sleep: 'steady', activity: 'low' });
  assert.equal(sage.heroClass, 'Sage');
  assert.equal(sage.ability, 'Calm Aura');
  assert.equal(sage.attributes.intelligence, 1);
  assert.equal(sage.attributes.wisdom, 1);
  assert.equal(sage.attributes.constitution, 0);
});

test('matchParty groups Heroes closest to targetLevel', () => {
  const pool = [
    { id: 'a', level: 12 },
    { id: 'b', level: 2 },
    { id: 'c', level: 3 },
    { id: 'd', level: 1 },
    { id: 'e', level: 8 },
  ];
  const party = matchParty(pool, 2, 3);
  assert.deepEqual(party.map((h) => h.id), ['b', 'd', 'c']);
});

test('pickDungeonTier scales with party average level', () => {
  assert.equal(pickDungeonTier([{ level: 1 }, { level: 2 }]), 'Meadow');
  assert.equal(pickDungeonTier([{ level: 3 }, { level: 4 }]), 'Cavern');
  assert.equal(pickDungeonTier([{ level: 6 }, { level: 7 }]), 'Keep');
  assert.equal(pickDungeonTier([{ level: 10 }, { level: 12 }]), 'Citadel');
});
