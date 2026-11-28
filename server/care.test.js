import { test } from 'node:test';
import assert from 'node:assert/strict';
import { careSafe } from './care.js';
import { NPCS } from './paris.js';

test('blocks medical advice and shaming', () => {
  for (const bad of [
    'Your heart rate suggests a disorder, see someone.',
    'You look sick today, hero.',
    'Stop being lazy and walk more.',
    'Count every calorie, adventurer!',
    'I would diagnose you with tiredness.',
  ]) assert.equal(careSafe(bad), false, bad);
});

test('lets friendly lines through, including every fallback', () => {
  assert.equal(careSafe('The road north is lovely at dawn. Fancy a stroll?'), true);
  for (const npc of Object.values(NPCS)) for (const line of npc.lines) assert.equal(careSafe(line), true, line);
});

test('rejects empty and overlong output', () => {
  assert.equal(careSafe(''), false);
  assert.equal(careSafe('a'.repeat(401)), false);
  assert.equal(careSafe(undefined), false);
});
