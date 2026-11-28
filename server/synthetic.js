// Drives wandering Synthetic Heroes from real wearable datasets (loaded at runtime from disk or POST /api/seed/synthetic).
// Zero licensed dataset rows live in this repo: when no runtime dataset is present, generated fixtures keep the town alive
// through the exact same progression pipeline (server/hero.js applyDay + computeBaseline + pickQuestDifficulty).
import { timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { applyDay, computeBaseline, createHero, pickQuestDifficulty } from './hero.js';
import { DEFAULT_LOADOUT, GEAR, HAIRS, TUNICS, isUnlocked } from './gear.js';
import { sportActivity } from './profile.js';
import { PLACES } from './paris.js';

const ARCHETYPE_NAMES = [
  'Early Bird Elsa',
  'Night Owl Nico',
  'Gym Lover Gus',
  'Couch Hero Camille',
  'Trail Runner Theo',
  'Zen Walker Zoe',
  'Morning Mover Maya',
  'Steady Strider Sam',
];

const CLASS_META = {
  strength: { heroClass: 'Vanguard', model: 'barbarian', zone: 'arc' },
  dexterity: { heroClass: 'Ranger', model: 'rogue', zone: 'champDeMars' },
  constitution: { heroClass: 'Guardian', model: 'knight', zone: 'plaza' },
  wisdom: { heroClass: 'Sage', model: 'mage', zone: 'parvis' },
  intelligence: { heroClass: 'Arcanist', model: 'mage', zone: 'alanHq' },
  charisma: { heroClass: 'Bard', model: 'rogue_hooded', zone: 'cafe' },
};

// Generated 14-day fixtures (never rows from any external dataset) used only until runtime wearable data is seeded.
const makeDays = (baseSteps, baseSleep, baseHr, workoutPattern, lastDayOverride = {}) =>
  Array.from({ length: 14 }, (_, i) => {
    const isLast = i === 13;
    const wave = Math.sin(i * 0.9) * 0.08;
    const workouts = workoutPattern[i % workoutPattern.length] || [];
    const base = {
      dayIndex: i + 1,
      steps: Math.round(baseSteps * (1 + wave)),
      sleepMin: Math.round(baseSleep + Math.cos(i * 0.7) * 18),
      restingHr: Math.round(baseHr + Math.sin(i * 0.6) * 2),
      workouts,
      checkins: { water: 4 + (i % 3), mind: i % 3 === 0 ? 1 : 0, social: i % 4 === 0 ? 1 : 0 },
    };
    return isLast ? { ...base, ...lastDayOverride } : base;
  });

export const DEFAULT_SYNTHETIC_PROFILES = [
  {
    id: 'fixture-elsa',
    name: 'Early Bird Elsa',
    color: '#f6b26b',
    days: makeDays(8800, 470, 58, [['running'], ['walking'], ['running'], ['yoga']], { steps: 9600, sleepMin: 485, restingHr: 57 }),
  },
  {
    id: 'fixture-nico',
    name: 'Night Owl Nico',
    color: '#8e7cc3',
    days: makeDays(5200, 390, 66, [[], ['yoga'], ['walking'], []], { steps: 3900, sleepMin: 285, restingHr: 73 }),
  },
  {
    id: 'fixture-gus',
    name: 'Gym Lover Gus',
    color: '#e06666',
    days: makeDays(7400, 445, 60, [['gym'], ['walking'], ['strength'], ['gym']], { steps: 7900, sleepMin: 455, restingHr: 59 }),
  },
  {
    id: 'fixture-camille',
    name: 'Couch Hero Camille',
    color: '#76a5af',
    days: makeDays(3400, 440, 64, [['walking'], [], ['walking'], ['stretching']], { steps: 4200, sleepMin: 450, restingHr: 63 }),
  },
];

// Parse simple RFC-4180 CSV into an array of keyed objects.
export function parseCsv(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim());
  if (lines.length < 2) return [];
  const splitRow = (line) => {
    const out = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === ',' && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitRow(lines[0]).map((h) => h.replace(/^"|"$/g, '').trim());
  return lines.slice(1).map((line) => {
    const cols = splitRow(line);
    const row = {};
    headers.forEach((h, i) => { row[h] = cols[i] ?? ''; });
    return row;
  });
}

const num = (v) => {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

// Normalize sleep into minutes (handles minutes, hours < 24, or seconds > 1440).
function normalizeSleepMin(raw) {
  const n = num(raw);
  if (n === undefined || n <= 0) return undefined;
  if (n <= 24) return Math.round(n * 60);
  if (n > 1440) return Math.round(n / 60);
  return Math.round(n);
}

function normalizeWorkouts(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((w) => {
      const name = typeof w === 'string' ? w : (w?.type || w?.activityType || w?.sport || w?.name || 'walk');
      return { type: sportActivity(name) };
    });
  }
  if (typeof raw === 'string') {
    return raw.split(/[;|]/).map((s) => s.trim()).filter(Boolean).map((name) => ({ type: sportActivity(name) }));
  }
  return [];
}

function normalizeDayRow(row, idx = 0) {
  const date = row.date || row.day || row.calendarDate || row.timestamp || row.startTimestamp || `day-${idx + 1}`;
  const steps = num(row.steps ?? row.stepCount ?? row.steps_count ?? row.dailySteps ?? row['1000']) ?? 0;
  const sleepMin = normalizeSleepMin(row.sleepMin ?? row.sleepMinutes ?? row.sleep_minutes ?? row.sleepDuration ?? row.sleep_duration ?? row.sleep ?? row['2000']);
  const restingHr = num(row.restingHr ?? row.restingHeartRate ?? row.resting_heart_rate ?? row.rhr ?? row.heartRateResting ?? row['3000']);
  const workouts = normalizeWorkouts(row.workouts ?? row.activities ?? row.workout ?? row.activityType ?? row.sport);
  return { date: String(date), steps: Math.max(0, Math.round(steps)), sleepMin, restingHr, workouts, checkins: row.checkins };
}

// Handles epoch/dynamic-value arrays: { endUserId, data: [{ dataTypeId/type, value, startTimestamp }] }.
function collapseEpochData(id, name, entries = []) {
  const byDay = new Map();
  for (const e of entries) {
    const ts = e.startTimestamp || e.timestamp || e.date || 'day-1';
    const dayKey = String(ts).slice(0, 10);
    if (!byDay.has(dayKey)) byDay.set(dayKey, { date: dayKey, steps: 0, sleepMin: undefined, restingHr: undefined, workouts: [] });
    const d = byDay.get(dayKey);
    const kind = String(e.dataTypeId ?? e.type ?? e.metric ?? '').toLowerCase();
    const val = num(e.value ?? e.numericValue);
    if (kind === '1000' || kind.includes('step')) {
      if (val !== undefined) d.steps += Math.max(0, Math.round(val));
    } else if (kind === '2000' || kind === '2001' || kind.includes('sleep')) {
      const m = normalizeSleepMin(val);
      if (m !== undefined) d.sleepMin = (d.sleepMin ?? 0) + m;
    } else if (kind === '3000' || kind === '3001' || kind.includes('resting') || kind === 'rhr') {
      if (val !== undefined) d.restingHr = val;
    } else if (kind === '5000' || kind.includes('workout') || kind.includes('activity')) {
      const sport = e.activityType || e.sport || e.stringValue || e.value;
      if (sport) d.workouts.push({ type: sportActivity(String(sport)) });
    }
  }
  const days = [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)).map((d, i) => ({ ...d, dayIndex: i + 1 }));
  return { id, name, days };
}

/**
 * Normalize raw wearable JSON objects/arrays or CSV text into an array of `{ id, name, color?, days[] }` profiles.
 */
export function parseWearableProfiles(input) {
  let payload = input;
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      payload = JSON.parse(trimmed);
    } else {
      payload = parseCsv(trimmed);
    }
  }
  if (!payload) return [];

  // Unwrap wrapper objects like { profiles: [...] } or { users: [...] } or { data: [...] }
  if (!Array.isArray(payload) && typeof payload === 'object') {
    if (Array.isArray(payload.profiles)) payload = payload.profiles;
    else if (Array.isArray(payload.users)) payload = payload.users;
    else if (Array.isArray(payload.data) && (payload.endUserId || payload.userId || payload.id)) {
      return [collapseEpochData(String(payload.endUserId || payload.userId || payload.id), payload.name, payload.data)];
    } else if (Array.isArray(payload.data)) {
      payload = payload.data;
    } else if (Array.isArray(payload.days)) {
      payload = [payload];
    } else {
      return [];
    }
  }

  if (!Array.isArray(payload) || payload.length === 0) return [];

  // Case 1: Array of per-user objects that already contain `days` or `data` arrays.
  if (payload.some((p) => Array.isArray(p?.days) || Array.isArray(p?.data))) {
    return payload
      .map((p, idx) => {
        const id = String(p.id || p.endUserId || p.userId || `wearable-${idx + 1}`);
        if (Array.isArray(p.data) && !Array.isArray(p.days)) {
          return collapseEpochData(id, p.name, p.data);
        }
        const days = (p.days || []).map((d, i) => ({ ...normalizeDayRow(d, i), dayIndex: d.dayIndex ?? i + 1 }));
        return { id, name: p.name, color: p.color, days };
      })
      .filter((p) => p.days.length > 0);
  }

  // Case 2: Flat array of daily rows or epoch rows across 1+ users.
  const grouped = new Map();
  for (const row of payload) {
    if (!row || typeof row !== 'object') continue;
    const id = String(row.endUserId || row.userId || row.user_id || row.personId || row.id || 'wearable-1');
    if (!grouped.has(id)) grouped.set(id, { id, name: row.name || row.displayName, rows: [] });
    grouped.get(id).rows.push(row);
  }

  return [...grouped.values()]
    .map(({ id, name, rows }) => {
      const isEpoch = rows.some((r) => r.dataTypeId !== undefined || (r.metric !== undefined && r.value !== undefined));
      if (isEpoch) return collapseEpochData(id, name, rows);
      const days = rows
        .map((r, i) => normalizeDayRow(r, i))
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d, i) => ({ ...d, dayIndex: i + 1 }));
      return { id, name, days };
    })
    .filter((p) => p.days.length > 0);
}

function bestUnlockedGear(hero) {
  const loadout = { ...DEFAULT_LOADOUT };
  const rarityRank = { common: 1, rare: 2, epic: 3 };
  for (const g of GEAR) {
    if (g.price) continue;
    if (!isUnlocked(g, hero)) continue;
    const cur = GEAR.find((x) => x.id === loadout[g.slot]);
    if (!cur || (rarityRank[g.rarity] || 0) >= (rarityRank[cur.rarity] || 0)) {
      loadout[g.slot] = g.id;
    }
  }
  return loadout;
}

/**
 * Simulate a wearable profile's multi-day history through server/hero.js to produce a live TownRoom Synthetic Hero spec.
 */
export function buildSyntheticHero(profile, index = 0) {
  let hero = createHero();
  const days = Array.isArray(profile?.days) ? profile.days : [];
  const history = [];
  for (let i = 0; i < days.length; i++) {
    const day = { ...days[i], dayIndex: days[i].dayIndex ?? i + 1 };
    const res = applyDay(hero, day, history, true);
    hero = res.hero;
    history.push(day);
  }
  const latestDay = days[days.length - 1] || { steps: 0, sleepMin: 420, restingHr: 65 };
  const baseline = computeBaseline(history.slice(0, -1));
  const quest = pickQuestDifficulty(latestDay, baseline);

  // Pick dominant attribute to determine class, 3D model, and favorite Paris district.
  const entries = Object.entries(hero.attributes);
  entries.sort((a, b) => b[1] - a[1]);
  const topAttr = entries[0]?.[1] > 0 ? entries[0][0] : ['dexterity', 'wisdom', 'strength', 'constitution'][index % 4];
  const meta = CLASS_META[topAttr] || CLASS_META.constitution;
  const homeZone = quest === 'Rest' ? (index % 2 === 0 ? 'parvis' : 'cafe') : meta.zone;
  const anchor = PLACES[homeZone] || PLACES.plaza;

  const loadout = bestUnlockedGear(hero);
  const name = profile?.name || ARCHETYPE_NAMES[index % ARCHETYPE_NAMES.length];
  const color = profile?.color || TUNICS[index % TUNICS.length];

  return {
    id: `synthetic-${index}`,
    sourceId: profile?.id || `synthetic-${index}`,
    name,
    color,
    model: meta.model,
    heroClass: meta.heroClass,
    hair: HAIRS[index % HAIRS.length],
    level: hero.level,
    xp: hero.xp,
    steps: Math.max(0, Math.round(latestDay.steps || 0)),
    mana: hero.mana,
    quest,
    ...hero.attributes,
    cooking: hero.professions?.cooking ?? 0,
    ...loadout,
    anchor,
    homeZone,
  };
}

export function buildSyntheticHeroes(profiles, maxHeroes = 8) {
  return (profiles || []).slice(0, maxHeroes).map((p, i) => buildSyntheticHero(p, i));
}

/**
 * Load wearable dataset files (.json / .csv) from a runtime directory if present; otherwise fall back to generated fixtures.
 */
export function loadSyntheticFromDir(dirPath, maxHeroes = 8) {
  if (dirPath && fs.existsSync(dirPath)) {
    const stat = fs.statSync(dirPath);
    const files = stat.isDirectory()
      ? fs.readdirSync(dirPath)
          .filter((f) => /\.(json|csv)$/i.test(f))
          .sort()
          .map((f) => path.join(dirPath, f))
      : [dirPath];

    const profiles = [];
    for (const file of files) {
      try {
        const text = fs.readFileSync(file, 'utf8');
        profiles.push(...parseWearableProfiles(text));
      } catch (err) {
        console.warn(`synthetic: skipping ${path.basename(file)}: ${err.message}`);
      }
    }
    if (profiles.length > 0) {
      return { source: 'runtime-file', heroes: buildSyntheticHeroes(profiles, maxHeroes) };
    }
  }
  return { source: 'generated-fixture', heroes: buildSyntheticHeroes(DEFAULT_SYNTHETIC_PROFILES, maxHeroes) };
}

// POST /api/seed/synthetic replaces every Synthetic Hero, so it is closed unless SEED_TOKEN is set.
export function seedAuth(header, token) {
  if (!token) return 'disabled';
  const got = Buffer.from(String(header || ''));
  const want = Buffer.from(`Bearer ${token}`);
  return got.length === want.length && timingSafeEqual(got, want) ? 'ok' : 'unauthorized';
}
