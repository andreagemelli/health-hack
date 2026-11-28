import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuestion, createQuiz, FALLBACK_QUESTIONS, ROUND_MS, REVEAL_MS } from './quiz.js';
import { careSafe } from './care.js';
import { createCircle, MIN_MS, stepMilestones } from './meditation.js';

test('parses good Claude output and rejects unsafe or malformed questions', () => {
  const good = parseQuestion('Sure! {"question":"Which helps sleep?","options":["Dim lights","Loud music","Coffee"],"answer":0,"fact":"Dim light helps."}');
  assert.equal(good.answer, 0);
  assert.equal(parseQuestion('{"question":"Q?","options":["a","b"],"answer":0}'), null); // 2 options
  assert.equal(parseQuestion('{"question":"Q?","options":["a","b","c"],"answer":3}'), null); // bad index
  assert.equal(parseQuestion('{"question":"Which medication helps?","options":["a","b","c"],"answer":0}'), null); // care filter
  assert.equal(parseQuestion('not json'), null);
});

test('every fallback question passes the care filter', () => {
  for (const q of FALLBACK_QUESTIONS) for (const s of [q.question, q.fact, ...q.options]) assert.ok(careSafe(s), s);
});

test('a round hides the answer while open, rewards correct players once after it closes', () => {
  let t = 1_000_000;
  const rewarded = [];
  const quiz = createQuiz({ now: () => t, onCorrect: (code) => rewarded.push(code) });
  const r = quiz.current();
  assert.equal(r.open, true);
  assert.equal(r.answer, undefined);
  const right = FALLBACK_QUESTIONS[0].answer;
  assert.deepEqual(quiz.answer('AAAAA', r.id, right), { ok: true });
  assert.equal(quiz.answer('AAAAA', r.id, right).ok, false); // one answer each
  quiz.answer('BBBBB', r.id, (right + 1) % 3);
  t += ROUND_MS;
  assert.equal(quiz.answer('CCCCC', r.id, right).ok, false); // too late
  const closed = quiz.current();
  assert.equal(closed.answer, right);
  quiz.current();
  assert.deepEqual(rewarded, ['AAAAA']);
  t += REVEAL_MS;
  assert.notEqual(quiz.current().id, r.id); // next round
});

test('meditation counts after a minute, and together when someone else joins', () => {
  let t = 0;
  const circle = createCircle({ now: () => t });
  circle.start('AAAAA', 'Andrea');
  t += 10_000;
  circle.start('BBBBB', 'Danny');
  assert.deepEqual(circle.status('AAAAA').others, ['Danny']);
  t += MIN_MS;
  assert.deepEqual(circle.finish('AAAAA'), { counted: true, withOthers: true, extra: {} });
  circle.start('CCCCC', 'Solo');
  t += 5_000;
  assert.equal(circle.finish('CCCCC').counted, false); // too short, no penalty
});

test('steps count at milestones, not per step', () => {
  assert.equal(stepMilestones(0, 2_499), 0);
  assert.equal(stepMilestones(2_400, 2_600), 1);
  assert.equal(stepMilestones(0, 7_600), 3);
  assert.equal(stepMilestones(8_000, 7_000), 0);
});
