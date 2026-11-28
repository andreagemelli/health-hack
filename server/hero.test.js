import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createHero,
  computeBaseline,
  pickQuestDifficulty,
  pickNeglectedAttribute,
  generateQuest,
  applyDay,
} from './hero.js';

const makeHistory = (days, overrides = {}) =>
  Array.from({ length: days }, (_, i) => ({
    dayIndex: i + 1,
    steps: 6000,
    sleepMin: 450,
    restingHr: 60,
    workouts: [],
    checkins: {},
    ...overrides,
  }));

test('a bad night gives Rest', () => {
  const baseline = computeBaseline(makeHistory(14, { sleepMin: 460, restingHr: 58 }));
  assert.equal(
    pickQuestDifficulty({ sleepMin: 280, restingHr: 59 }, baseline),
    'Rest',
  );
  assert.equal(
    pickQuestDifficulty({ sleepMin: 460, restingHr: 66 }, baseline),
    'Rest',
  );
});

test('a good night gives Bold', () => {
  const baseline = computeBaseline(makeHistory(14, { sleepMin: 450, restingHr: 60 }));
  assert.equal(
    pickQuestDifficulty({ sleepMin: 480, restingHr: 59 }, baseline),
    'Bold',
  );
});

test('a rest day keeps the streak and loses nothing', () => {
  const hero = createHero({ streak: 4, xp: 50, dayIndex: 10, lastActiveDay: 10 });
  const history = makeHistory(14, { sleepMin: 460, restingHr: 58 });
  const restDay = { dayIndex: 11, steps: 2000, sleepMin: 290, restingHr: 65, workouts: [], checkins: {} };

  const res = applyDay(hero, restDay, history, true);
  assert.equal(res.quest.difficulty, 'Rest');
  assert.equal(res.hero.streak, 5);
  assert.ok(res.hero.xp > hero.xp);
});

test('a 3,000-steps improver levels as fast as a 12,000-steps player who stays flat', () => {
  let improver = createHero();
  let flatPlayer = createHero();

  const improverHistory = makeHistory(14, { steps: 2500, sleepMin: 450, restingHr: 60 });
  const flatHistory = makeHistory(14, { steps: 12000, sleepMin: 450, restingHr: 60 });

  for (let d = 15; d <= 20; d++) {
    const impRes = applyDay(
      improver,
      { dayIndex: d, steps: 3000, sleepMin: 450, restingHr: 60, workouts: [], checkins: {} },
      improverHistory,
    );
    improver = impRes.hero;

    const flatRes = applyDay(
      flatPlayer,
      { dayIndex: d, steps: 12000, sleepMin: 450, restingHr: 60, workouts: [], checkins: {} },
      flatHistory,
    );
    flatPlayer = flatRes.hero;
  }

  assert.ok(improver.level >= flatPlayer.level);
  assert.ok(improver.xp >= flatPlayer.xp);
});

test('attributes, cooking profession, mana, and neglected attribute targeting work', () => {
  const hero = createHero();
  const day = {
    dayIndex: 1,
    steps: 5000,
    sleepMin: 460,
    restingHr: 58,
    workouts: [
      { type: 'gym', withOthers: true },
      { type: 'cardio' },
    ],
    checkins: { water: 2, mind: 1, cooking: 1 },
  };

  const { hero: updated } = applyDay(hero, day, []);
  assert.equal(updated.attributes.constitution, 2);
  assert.equal(updated.attributes.strength, 1);
  assert.equal(updated.attributes.dexterity, 1);
  assert.equal(updated.attributes.wisdom, 1);
  assert.equal(updated.attributes.intelligence, 1);
  assert.equal(updated.attributes.charisma, 1);
  assert.equal(updated.professions.cooking, 1);
  assert.equal(updated.mana, 20);

  // If intelligence is oldest, generateQuest targets intelligence on a Normal/Bold day
  updated.lastGrown.intelligence = -1;
  const quest = generateQuest(updated, { sleepMin: 460, restingHr: 58 }, []);
  assert.equal(quest.targetAttribute, 'intelligence');
});

test('coming back after days away gives a welcome back reward', () => {
  const hero = createHero({ dayIndex: 5, lastActiveDay: 5, xp: 40 });
  const res = applyDay(hero, { dayIndex: 9, steps: 4000, sleepMin: 450, restingHr: 60 }, []);
  assert.equal(res.welcomeBack, true);
  assert.ok(res.hero.xp >= hero.xp + 15);
});
