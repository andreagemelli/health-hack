import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDungeon, stepDungeon, triggerAbility } from './dungeon.js';

test('createDungeon scales with party tier and hero attributes', () => {
  const party = [
    { id: 'h1', level: 2, heroClass: 'Guardian', ability: 'Shield Wall', attributes: { constitution: 2, strength: 1 } },
    { id: 'h2', level: 2, heroClass: 'Ranger', ability: 'Swift Volley', attributes: { dexterity: 2 } },
  ];
  const d = createDungeon(party);
  assert.equal(d.tier, 'Meadow');
  assert.equal(d.heroes[0].hp, 120);
  assert.equal(d.heroes[1].attack, 12);
});

test('stepDungeon auto-attacks enemies and advances waves', () => {
  const d = createDungeon([{ id: 'h1', level: 1, attributes: { strength: 5 } }], 'Meadow');
  const after = stepDungeon(d, 2);
  assert.equal(after.wave, 2);
});

test('triggerAbility applies class effect and sets cooldown', () => {
  const d = createDungeon([{ id: 'h1', level: 1, ability: 'Shield Wall' }], 'Meadow');
  const { state: after, triggered } = triggerAbility(d, 'h1');
  assert.equal(triggered, true);
  assert.equal(after.heroes[0].shield, 20);
  assert.equal(after.heroes[0].cooldown, 5);

  const second = triggerAbility(after, 'h1');
  assert.equal(second.triggered, false);
});
