import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSummary, merge, latest, issueCode, CODE, WATER_CAP } from './ingest.js';

test('rejects bad codes and empty payloads', () => {
  assert.equal(parseSummary({ code: 'abc', steps: 10 }), null);
  assert.equal(parseSummary({ code: 'O0I1Z', steps: 10 }), null); // ambiguous characters are never issued
  assert.equal(parseSummary({ code: 'ABCDE' }), null);
  assert.equal(parseSummary({ code: 'ABCDE', steps: -5 }), null);
});

test('keeps only plausible values', () => {
  const s = parseSummary({ code: 'abcde', steps: 1234.4, restingHr: 900, checkin: 'beer' });
  assert.deepEqual(s, { code: 'ABCDE', steps: 1234, sleepMinutes: undefined, restingHr: undefined, checkin: undefined });
});

test('steps never go down, water is capped', () => {
  latest.clear();
  merge('ABCDE', { steps: 500 });
  assert.equal(merge('ABCDE', { steps: 300 }).next.steps, 500);
  for (let i = 0; i < WATER_CAP + 5; i++) merge('ABCDE', { checkin: 'water' });
  assert.equal(latest.get('ABCDE').water, WATER_CAP);
});

test('issueCode makes valid unique codes and re-issues a remembered one', () => {
  const a = issueCode(), b = issueCode();
  assert.match(a, CODE);
  assert.notEqual(a, b);
  assert.equal(issueCode('abcde'), 'ABCDE');
});
