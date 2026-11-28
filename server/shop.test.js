import test from 'node:test';
import assert from 'node:assert/strict';
import { createStarterHero } from './party.js';
import { getProfile, logActivity, equip, sportActivity } from './profile.js';
import { buy, give, priceOf, earn } from './shop.js';
import { GEAR_BY_ID } from './gear.js';
import { mentionedNpc } from './paris.js';

const fresh = (code) => getProfile(code, { hero: createStarterHero({ focus: 'social' }), name: code, color: '#6fa8dc' });

test('Écus come from doing things together, not from doing more alone', () => {
  const p = fresh('SHOPA');
  logActivity(p, { type: 'run' }, 3);
  assert.equal(p.hero.ecus, 0);
  logActivity(p, { type: 'team' }, 3); // a team sport is always together
  assert.equal(p.hero.ecus, 5);
});

test('the Boutique sells with a Charisma discount, then the piece can be worn', () => {
  const p = fresh('SHOPB');
  assert.equal(buy(p.hero, 'beret').ok, false); // no Écus yet
  assert.equal(equip(p, 'head', 'beret'), false);
  p.hero.attributes.charisma = 5; // 15% off
  earn(p.hero, 20);
  assert.equal(priceOf(GEAR_BY_ID.beret, p.hero), 17);
  assert.deepEqual(buy(p.hero, 'beret'), { ok: true, cost: 17, ecus: 3 });
  assert.equal(buy(p.hero, 'beret').ok, false); // only once
  assert.equal(buy(p.hero, 'iron_sword').ok, false); // earned gear is never for sale
  assert.equal(equip(p, 'head', 'beret'), true);
});

test('a gift moves Écus and a Boutique piece, unequips it, and never moves earned gear', () => {
  const a = fresh('SHOPC'); const b = fresh('SHOPD');
  earn(a.hero, 50);
  buy(a.hero, 'baguette');
  equip(a, 'weapon', 'baguette');
  const left = a.hero.ecus;
  assert.equal(give(a, b, { ecus: 500 }).ok, false);
  assert.equal(give(a, b, { item: 'wood_sword' }).ok, false);
  assert.equal(give(a, b, { ecus: 5, item: 'baguette' }).ok, true);
  assert.equal(a.hero.ecus, left - 5);
  assert.equal(b.hero.ecus, 5);
  assert.deepEqual(b.hero.owned, ['baguette']);
  assert.equal(a.loadout.weapon, 'wood_sword');
});

test('wearable workout names map to activities; unknown sports still count', () => {
  assert.equal(sportActivity('TraditionalStrengthTraining'), 'gym');
  assert.equal(sportActivity('Running'), 'run');
  assert.equal(sportActivity('soccer'), 'team');
  assert.equal(sportActivity('kayaking'), 'walk');
});

test('naming an NPC in chat finds them', () => {
  assert.equal(mentionedNpc('hey Margaux, run today?'), 'margaux');
  assert.equal(mentionedNpc('Anselme!'), 'anselme');
  assert.equal(mentionedNpc('moments of calm'), null);
});
