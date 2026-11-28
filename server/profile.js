// One profile per pairing code: the Hero's progression, gear and look. The Companion edits it, the town shows it.
// ponytail: in-memory like ingest.js; move to the heroes table in Postgres if progress must survive a restart.
import { applyDay, generateQuest, XP_PER_LEVEL, ATTRIBUTES, ATTRIBUTE_INFO } from './hero.js';
import { ECUS, SHOP, discount, earn, priceOf } from './shop.js';
import { DEFAULT_LOADOUT, GEAR, GEAR_BY_ID, HAIRS, SLOTS, TUNICS, isUnlocked, progress, unlockedIds } from './gear.js';

export const profiles = new Map(); // code -> profile

// Look: everything the player can change about their Hero's appearance (gear is separate and earned).
export const SKINS = ['#ffe0c7', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21'];
export const HAIR_STYLES = ['short', 'long', 'bun', 'mohawk', 'bald'];
export const BOOTS = ['#4a3728', '#2b2b2b', '#7a5c3e', '#3b4d6b', '#8e2f2f'];
export const EYES = ['#5b3a29', '#2e6fb5', '#3f8f5a', '#8a5a2b', '#6b6f78'];
export const GLASSES = ['none', 'round', 'square'];
export const MODELS = ['knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded']; // KayKit Adventurers bodies (src/KayKitBody.jsx)
export const BEARDS = ['none', 'stubble', 'beard'];

// What a player can register. `grows` is shown on the phone so the effect is clear before tapping.
// Sports go through hero.js applyDay (Constitution from any sport, Strength or Dexterity by kind, Charisma with others).
// Anything done together (withOthers, or a team sport) also earns Écus to spend at the Boutique.
export const ACTIVITIES = {
  run: { kind: 'sport', label: 'Run', as: 'run', grows: ['dexterity', 'constitution'] },
  walk: { kind: 'sport', label: 'Walk', as: 'walk', grows: ['dexterity', 'constitution'] },
  cycling: { kind: 'sport', label: 'Cycling', as: 'cycling', grows: ['dexterity', 'constitution'] },
  swim: { kind: 'sport', label: 'Swim', as: 'cardio', grows: ['dexterity', 'constitution'] },
  gym: { kind: 'sport', label: 'Gym', as: 'gym', grows: ['strength', 'constitution'] },
  yoga: { kind: 'sport', label: 'Yoga', as: 'yoga', grows: ['constitution', 'wisdom'], extra: 'wisdom' },
  team: { kind: 'sport', label: 'Team sport', as: 'cardio', grows: ['dexterity', 'constitution', 'charisma'], together: true },
  water: { kind: 'checkin', label: 'Glass of water', grows: ['mana'] },
  cooking: { kind: 'checkin', label: 'Cooked a healthy meal', grows: ['cooking'] },
  mind: { kind: 'checkin', label: 'Read or learned', grows: ['intelligence'] },
  social: { kind: 'checkin', label: 'Time with friends', grows: ['charisma'] },
  sleep: { kind: 'rest', label: 'Good night of sleep', grows: ['wisdom'] },
  meditate: { kind: 'calm', label: 'Meditated', grows: ['intelligence'] },
  quiz: { kind: 'mind', label: 'Quiz answer', grows: ['intelligence'] },
  steps: { kind: 'steps', label: '2,500 steps', as: 'walk', grows: ['dexterity', 'constitution'] },
  // Live, for the town to see: a little XP every 250 steps, push-ups in sets of 10, meeting people at Gus's café.
  stride: { kind: 'stride', label: '250 more steps', grows: ['xp'] },
  pushups: { kind: 'strength', label: '10 push-ups', grows: ['strength'] },
  meet: { kind: 'meet', label: 'Met someone at the café', grows: ['charisma'], together: true },
};
// Workout names as wearables and health stores write them (HealthKit, Health Connect, Thryve) -> an activity above.
// Any sport we don't know still counts as a walk: Constitution grows from every sport.
const SPORTS = {
  running: 'run', run: 'run', jogging: 'run', trailrunning: 'run',
  walking: 'walk', walk: 'walk', hiking: 'walk',
  cycling: 'cycling', biking: 'cycling', spinning: 'cycling',
  swimming: 'swim', swim: 'swim',
  gym: 'gym', strength: 'gym', traditionalstrengthtraining: 'gym', functionalstrengthtraining: 'gym', weightlifting: 'gym', crossfit: 'gym', hiit: 'gym',
  yoga: 'yoga', pilates: 'yoga', stretching: 'yoga', mindandbody: 'yoga',
  football: 'team', soccer: 'team', basketball: 'team', volleyball: 'team', rugby: 'team', handball: 'team', tennis: 'team', badminton: 'team', padel: 'team',
};
export const sportActivity = (name) => SPORTS[String(name || '').toLowerCase().replace(/[^a-z]/g, '')] || 'walk';

// How many times a day each kind grows the Hero. Consistency over volume; rest is a valid day.
export const DAILY_LIMIT = { sport: 2, checkin: 3, rest: 1, calm: 2, mind: 3, steps: 4, stride: 40, strength: 5, meet: 3 }; // stride: 40 x 250 = 10k steps, then rest
export const WATER_LIMIT = 8;
const SPORT_XP = 10;
const CALM_XP = 10;
const STRIDE_XP = 2;
const SET_XP = 10;
const LOG_SIZE = 20;

const today = () => Math.floor(Date.now() / 86_400_000);

export function getProfile(code, { hero, name, color, model, loadout }) {
  let p = profiles.get(code);
  if (!p) {
    const initialLoadout = { ...DEFAULT_LOADOUT };
    if (loadout) {
      for (const slot of SLOTS) {
        if (slot in loadout) {
          const id = loadout[slot];
          if (id === '') initialLoadout[slot] = '';
          else {
            const item = GEAR_BY_ID[id];
            if (item && item.slot === slot && isUnlocked(item, hero)) initialLoadout[slot] = id;
          }
        }
      }
    }
    p = {
      hero, name, color: TUNICS.includes(color) ? color : TUNICS[0], hair: HAIRS[0], skin: SKINS[0], hairStyle: 'short', boots: BOOTS[0], eyes: EYES[0], glasses: 'none', beard: 'none', model: MODELS.includes(model) ? model : MODELS[0],
      loadout: initialLoadout, day: 0, counts: {}, log: [], introDone: false, bestWaves: {},
    };
    profiles.set(code, p);
  }
  if (!p.bestWaves) p.bestWaves = {};
  if (name) p.name = name;
  return p;
}

const snapshot = (h) => ({ xp: h.xp, level: h.level, mana: h.mana, ecus: h.ecus ?? 0, cooking: h.professions?.cooking ?? 0, ...h.attributes });

// Register something the player really did. Returns exactly what it changed, so the phone can show it.
// source: 'manual' when the player logged it on the phone (editable, deletable), 'auto' when tracked for them.
export function logActivity(p, { type, withOthers = false, minutes, note, source = 'auto' }, day = today()) {
  const a = ACTIVITIES[type];
  if (!a) return { error: 'unknown activity' };
  withOthers = !!withOthers || !!a.together;
  if (p.day !== day) { p.day = day; p.counts = {}; }
  const limit = type === 'water' ? WATER_LIMIT : DAILY_LIMIT[a.kind];
  const key = type === 'water' ? 'water' : a.kind;
  if ((p.counts[key] || 0) >= limit) {
    return { counted: false, message: a.kind === 'sport' ? 'That counts for today already. Rest is progress too.' : 'Already counted today. See you tomorrow.' };
  }

  const before = snapshot(p.hero);
  const unlockedBefore = new Set(unlockedIds(p.hero));
  const h = p.hero;
  const grow = (attr, n = 1) => { h.attributes[attr] += n; h.lastGrown[attr] = day; };

  if (a.kind === 'sport' || a.kind === 'steps') {
    p.hero = applyDay(h, { dayIndex: day, workouts: [{ type: a.as, withOthers: !!withOthers }] }, [], false).hero;
    p.hero.xp += SPORT_XP;
    if (a.extra) { p.hero.attributes[a.extra] += 1; p.hero.lastGrown[a.extra] = day; }
  } else if (a.kind === 'checkin') {
    p.hero = applyDay(h, { dayIndex: day, checkins: { [type]: 1 } }, [], false).hero;
  } else if (a.kind === 'rest') {
    p.hero = applyDay(h, { dayIndex: day, sleepMin: 450 }, [], false).hero;
  } else if (a.kind === 'calm') {
    grow('intelligence'); // a calm mind: Père Anselme's breath circle
    if (withOthers) grow('charisma');
    h.xp += withOthers ? CALM_XP * 2 : CALM_XP; // together counts double
  } else if (a.kind === 'stride') {
    h.xp += STRIDE_XP;
  } else if (a.kind === 'strength') {
    grow('strength');
    h.xp += SET_XP;
  } else if (a.kind === 'meet') {
    grow('charisma');
    h.xp += SET_XP;
  } else if (a.kind === 'mind') {
    p.hero = applyDay(h, { dayIndex: day, checkins: { mind: 1 } }, [], false).hero;
  }
  if (withOthers) earn(p.hero, ECUS.together);
  p.hero.level = 1 + Math.floor(p.hero.xp / XP_PER_LEVEL);
  p.counts[key] = (p.counts[key] || 0) + 1;

  const after = snapshot(p.hero);
  const gains = Object.fromEntries(Object.keys(after).filter((k) => k !== 'level' && after[k] > before[k]).map((k) => [k, after[k] - before[k]]));
  const unlocked = unlockedIds(p.hero).filter((id) => !unlockedBefore.has(id));
  const entry = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), type, label: a.label + (withOthers && !a.together ? ' with others' : ''), gains, unlocked, together: withOthers, source, ...cleanDetails({ minutes, note }) };
  // Strides (every 250 steps) cheer in town but stay out of the log, so real activities aren't pushed out.
  if (a.kind !== 'stride') p.log = [entry, ...p.log].slice(0, LOG_SIZE);
  return { counted: true, entry, gains, leveledUp: after.level > before.level, unlocked };
}

const cleanDetails = ({ minutes, note }) => ({
  ...(Number.isFinite(Number(minutes)) && minutes !== '' && minutes !== null && minutes !== undefined ? { minutes: Math.max(1, Math.min(600, Math.round(Number(minutes)))) } : {}),
  ...(typeof note === 'string' && note.trim() ? { note: note.trim().slice(0, 80) } : {}),
});

// Fix the details of something the player logged themselves (how long, a note). Rewards don't change: consistency, not volume.
export function editEntry(p, id, details) {
  const e = p.log.find((x) => x.id === id);
  if (!e || e.source !== 'manual') return null;
  delete e.minutes; delete e.note;
  Object.assign(e, cleanDetails(details));
  return e;
}

// Remove something logged by mistake: give back exactly what it gave, and free its daily slot.
export function deleteEntry(p, id, day = today()) {
  const i = p.log.findIndex((x) => x.id === id);
  const e = p.log[i];
  if (!e || e.source !== 'manual') return null;
  const h = p.hero;
  for (const [k, v] of Object.entries(e.gains || {})) {
    if (k === 'xp') h.xp = Math.max(0, h.xp - v);
    else if (k === 'mana') h.mana = Math.max(0, h.mana - v);
    else if (k === 'ecus') h.ecus = Math.max(0, (h.ecus ?? 0) - v);
    else if (k === 'cooking') h.professions.cooking = Math.max(0, (h.professions?.cooking ?? 0) - v);
    else if (k in h.attributes) h.attributes[k] = Math.max(0, h.attributes[k] - v);
  }
  h.level = 1 + Math.floor(h.xp / XP_PER_LEVEL);
  const a = ACTIVITIES[e.type];
  const key = e.type === 'water' ? 'water' : a?.kind;
  if (p.day === day && Math.floor(e.at / 86_400_000) === day && p.counts[key]) p.counts[key] -= 1;
  p.log.splice(i, 1);
  return e;
}

export function equip(p, slot, id) {
  if (!SLOTS.includes(slot)) return false;
  if (id) {
    const item = GEAR_BY_ID[id];
    if (!item || item.slot !== slot || !isUnlocked(item, p.hero)) return false;
  }
  p.loadout[slot] = id || '';
  return true;
}

export function setLook(p, { color, hair, skin, hairStyle, boots, eyes, glasses, beard, model }) {
  if (TUNICS.includes(color)) p.color = color;
  if (HAIRS.includes(hair)) p.hair = hair;
  if (SKINS.includes(skin)) p.skin = skin;
  if (HAIR_STYLES.includes(hairStyle)) p.hairStyle = hairStyle;
  if (BOOTS.includes(boots)) p.boots = boots;
  if (EYES.includes(eyes)) p.eyes = eyes;
  if (GLASSES.includes(glasses)) p.glasses = glasses;
  if (BEARDS.includes(beard)) p.beard = beard;
  if (MODELS.includes(model)) p.model = model;
}

// Everything the phone needs to draw the Hero menu.
export function view(p, day = today()) {
  const { hero } = p;
  const counts = p.day === day ? p.counts : {};
  return {
    name: p.name, color: p.color, hair: p.hair, skin: p.skin, hairStyle: p.hairStyle, boots: p.boots, eyes: p.eyes, glasses: p.glasses, beard: p.beard, model: p.model || MODELS[0], loadout: p.loadout,
    heroClass: hero.heroClass || 'Adventurer', level: hero.level,
    xp: hero.xp, xpInto: hero.xp % XP_PER_LEVEL, xpPerLevel: XP_PER_LEVEL,
    attributes: Object.fromEntries(ATTRIBUTES.map((k) => [k, hero.attributes[k] ?? 0])),
    cooking: hero.professions?.cooking ?? 0, manaPool: hero.mana, maxMana: hero.maxMana,
    ecus: hero.ecus ?? 0, discount: discount(hero), attributeInfo: ATTRIBUTE_INFO,
    shop: SHOP.map((x) => ({ id: x.id, slot: x.slot, name: x.name, icon: x.icon, rarity: x.rarity, price: priceOf(x, hero), owned: (hero.owned ?? []).includes(x.id) })),
    activities: Object.entries(ACTIVITIES).map(([id, a]) => ({
      id, label: a.label, kind: a.kind, grows: a.grows,
      left: Math.max(0, (id === 'water' ? WATER_LIMIT : DAILY_LIMIT[a.kind]) - (counts[id === 'water' ? 'water' : a.kind] || 0)),
    })),
    log: p.log,
    introDone: Boolean(p.introDone),
    bestWaves: p.bestWaves || {},
    gear: GEAR.map((x) => ({ id: x.id, slot: x.slot, name: x.name, icon: x.icon, rarity: x.rarity, kind: x.kind, color: x.color, glow: !!x.glow, ...progress(x, hero), unlocked: isUnlocked(x, hero) })),
    look: { tunics: TUNICS, hairs: HAIRS, skins: SKINS, hairStyles: HAIR_STYLES, boots: BOOTS, eyes: EYES, glasses: GLASSES, beards: BEARDS, models: MODELS },
  };
}

// Today's Just-Right Quest for the phone: the tier comes from last night's sleep and resting HR (hero.js),
// the target is the Attribute neglected longest, and the suggestions are real activities that grow it.
// Wording stays descriptive and kind: a short night means a lighter day, never "you're unwell".
const SUGGEST = {
  strength: ['gym', 'yoga'], dexterity: ['walk', 'run', 'cycling', 'swim'], constitution: ['walk', 'swim', 'yoga'],
  wisdom: ['sleep', 'yoga'], intelligence: ['meditate', 'quiz', 'mind'], charisma: ['social', 'team', 'walk'],
};
const GENTLE = new Set(['walk', 'yoga', 'mind', 'meditate', 'sleep', 'social', 'quiz']);
const HOW = {
  Rest: 'Rest day. A calm minute or an early night is the whole Quest, and it counts.',
  Light: 'Keep it easy today: 10 to 20 gentle minutes is plenty.',
  Normal: 'A usual session, at your own pace.',
  Bold: 'You look well rested. Go a little further than usual if it feels good.',
};
export function todaysQuest(p, summary = {}, day = today()) {
  // ponytail: no 14-day history in memory yet, so the baseline is hero.js's default (7h sleep, 65 bpm)
  const q = generateQuest(p.hero, { sleepMin: summary.sleepMinutes, restingHr: summary.restingHr }, []);
  const attr = q.targetAttribute;
  const suggest = q.difficulty === 'Rest' ? ['meditate', 'sleep']
    : (q.difficulty === 'Light' ? SUGGEST[attr].filter((id) => GENTLE.has(id)) : SUGGEST[attr]).slice(0, 3);
  const s = summary.sleepMinutes;
  const why = s === undefined
    ? 'No sleep data yet. Link your Apple Watch in Settings and the Quest sizes itself to your night.'
    : `You slept ${Math.floor(s / 60)}h ${String(s % 60).padStart(2, '0')}m${summary.restingHr ? ` and your resting heart rate was ${summary.restingHr}` : ''}.`;
  const done = p.day === day && p.log.some((e) => Math.floor(e.at / 86_400_000) === day && (
    e.gains?.[attr]
    || (q.difficulty === 'Rest' && (e.gains?.wisdom || e.type === 'meditate' || e.type === 'sleep'))
  ));
  return { difficulty: q.difficulty, attribute: attr, suggest: suggest.length ? suggest : ['walk'], how: HOW[q.difficulty], why, done };
}
