import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildSyntheticHero,
  buildSyntheticHeroes,
  DEFAULT_SYNTHETIC_PROFILES,
  loadSyntheticFromDir,
  parseCsv,
  parseWearableProfiles,
  seedAuth,
} from './synthetic.js';

test('parseWearableProfiles parses multi-user CSV rows and normalizes sleep units', () => {
  const csv = [
    'endUserId,date,steps,sleepMinutes,restingHeartRate,workout',
    'u1,2026-11-01,8200,460,58,running',
    'u1,2026-11-02,9100,7.5,57,running;yoga',
    'u2,2026-11-01,3100,280,74,',
  ].join('\n');

  const profiles = parseWearableProfiles(csv);
  assert.equal(profiles.length, 2);
  assert.equal(profiles[0].id, 'u1');
  assert.equal(profiles[0].days.length, 2);
  assert.equal(profiles[0].days[1].sleepMin, 450); // 7.5 hours -> 450 min
  assert.equal(profiles[0].days[1].workouts.length, 2);
  assert.equal(profiles[1].days[0].restingHr, 74);
});

test('parseWearableProfiles collapses epoch dataTypeId records (1000/2000/3000/5000)', () => {
  const epochPayload = {
    endUserId: 'wearable-42',
    data: [
      { dataTypeId: 1000, value: 4500, startTimestamp: '2026-11-10T09:00:00Z' },
      { dataTypeId: 1000, value: 3200, startTimestamp: '2026-11-10T18:00:00Z' },
      { dataTypeId: 2000, value: 27000, startTimestamp: '2026-11-10T07:00:00Z' }, // seconds -> 450 min
      { dataTypeId: 3000, value: 59, startTimestamp: '2026-11-10T07:05:00Z' },
      { dataTypeId: 5000, value: 'TraditionalStrengthTraining', startTimestamp: '2026-11-10T17:30:00Z' },
    ],
  };

  const profiles = parseWearableProfiles(epochPayload);
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].days[0].steps, 7700);
  assert.equal(profiles[0].days[0].sleepMin, 450);
  assert.equal(profiles[0].days[0].restingHr, 59);
  assert.equal(profiles[0].days[0].workouts[0].type, 'gym');
});

test('buildSyntheticHero computes real progression, quest tier, class, and habitat', () => {
  const restedRunner = {
    id: 'runner-1',
    name: 'Test Runner',
    days: Array.from({ length: 14 }, (_, i) => ({
      dayIndex: i + 1,
      steps: 9000,
      sleepMin: 470,
      restingHr: 58,
      workouts: [{ type: 'run' }],
    })),
  };
  const h1 = buildSyntheticHero(restedRunner, 0);
  assert.equal(h1.name, 'Test Runner');
  assert.ok(h1.level >= 2, '14 active days should level up hero');
  assert.equal(h1.quest, 'Bold');
  assert.ok(h1.dexterity > 0);
  assert.equal(h1.steps, 9000);

  const fatiguedUser = {
    id: 'tired-1',
    name: 'Tired Hero',
    days: [
      ...Array.from({ length: 13 }, (_, i) => ({ dayIndex: i + 1, steps: 5000, sleepMin: 440, restingHr: 60, workouts: [] })),
      { dayIndex: 14, steps: 2100, sleepMin: 260, restingHr: 71, workouts: [] },
    ],
  };
  const h2 = buildSyntheticHero(fatiguedUser, 1);
  assert.equal(h2.quest, 'Rest');
  assert.ok(['parvis', 'cafe'].includes(h2.homeZone), 'Rest-tier hero should relax at Notre-Dame or Café');
});

test('loadSyntheticFromDir falls back to generated fixtures when missing and loads files when present', () => {
  const fallback = loadSyntheticFromDir('/nonexistent-wearable-dir-12345');
  assert.equal(fallback.source, 'generated-fixture');
  assert.equal(fallback.heroes.length, DEFAULT_SYNTHETIC_PROFILES.length);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wearable-test-'));
  try {
    fs.writeFileSync(path.join(tmp, 'sample.json'), JSON.stringify([
      {
        endUserId: 'demo-user-1',
        name: 'Runtime Athlete',
        days: Array.from({ length: 7 }, (_, i) => ({ date: `2026-11-0${i + 1}`, steps: 8000, sleepMin: 460, restingHr: 58, workouts: ['gym'] })),
      },
    ]));
    const loaded = loadSyntheticFromDir(tmp);
    assert.equal(loaded.source, 'runtime-file');
    assert.equal(loaded.heroes.length, 1);
    assert.equal(loaded.heroes[0].name, 'Runtime Athlete');
    assert.ok(loaded.heroes[0].strength > 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('parseCsv handles quoted fields cleanly', () => {
  const rows = parseCsv('id,name\n1,"Alice, Jr."\n2,Bob');
  assert.equal(rows[0].name, 'Alice, Jr.');
  assert.equal(rows[1].name, 'Bob');
});

test('buildSyntheticHeroes respects maxHeroes cap', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({
    id: `u-${i}`,
    days: [{ steps: 5000, sleepMin: 430, restingHr: 62 }],
  }));
  assert.equal(buildSyntheticHeroes(many, 6).length, 6);
});

test('seedAuth refuses seeding when SEED_TOKEN is unset and checks the Bearer token otherwise', () => {
  assert.equal(seedAuth(undefined, undefined), 'disabled');
  assert.equal(seedAuth('Bearer anything', ''), 'disabled');
  assert.equal(seedAuth(undefined, 's3cret'), 'unauthorized');
  assert.equal(seedAuth('Bearer wrong', 's3cret'), 'unauthorized');
  assert.equal(seedAuth('Bearer s3cret', 's3cret'), 'ok');
});
