// Hero progression, Quest difficulty, and Attribute growth rules.
// Plain functions; no 3D or DB dependencies.

export const DIFFICULTIES = ['Rest', 'Light', 'Normal', 'Bold'];

export const ATTRIBUTES = [
  'constitution',
  'strength',
  'dexterity',
  'wisdom',
  'intelligence',
  'charisma',
];

export const XP_PER_LEVEL = 100;

// Each Attribute: the real-life sport that grows it (any source: the Companion, a wearable workout, a check-in),
// the townsfolk who helps with it, and what it means in play. Single source for the world and the Companion.
export const ATTRIBUTE_INFO = {
  strength: { short: 'STR', sport: 'Gym and strength training', npc: 'bastien', power: 'Harder hits, higher jumps' },
  dexterity: { short: 'DEX', sport: 'Running, cycling, brisk walks', npc: 'margaux', power: 'Quicker feet and dash' },
  constitution: { short: 'CON', sport: 'Any sport, swimming included', npc: 'margaux', power: 'More HP' },
  wisdom: { short: 'WIS', sport: 'A good night of sleep, yoga', npc: 'mo', power: 'Spell recharges faster, stronger shield' },
  intelligence: { short: 'INT', sport: 'Meditation, reading, the town quiz', npc: 'anselme', power: 'Sharper crits, more spell bolts; spell kills drop Écus' },
  charisma: { short: 'CHA', sport: 'Doing any of it with others', npc: 'colette', power: 'Faster revives, bigger heals, lower Boutique prices' },
};

export function createHero(overrides = {}) {
  return {
    xp: 0,
    level: 1,
    streak: 0,
    mana: 0,
    maxMana: 100,
    ecus: 0, // the town's coin (server/shop.js)
    owned: [], // Boutique items bought or received
    attributes: {
      constitution: 0,
      strength: 0,
      dexterity: 0,
      wisdom: 0,
      intelligence: 0,
      charisma: 0,
    },
    lastGrown: {
      constitution: -1,
      strength: -1,
      dexterity: -1,
      wisdom: -1,
      intelligence: -1,
      charisma: -1,
    },
    professions: {
      cooking: 0,
    },
    dayIndex: 0,
    lastActiveDay: null,
    ...overrides,
  };
}

/**
 * Compute a 14-day baseline from recent daily summaries.
 * @param {Array<object>} history - Up to 14 recent day summaries.
 */
export function computeBaseline(history = []) {
  const window = history.slice(-14);
  if (window.length === 0) {
    return { steps: 0, sleepMin: 420, restingHr: 65 };
  }
  const avg = (key, fallback) => {
    const vals = window.map((d) => d?.[key]).filter((v) => typeof v === 'number' && !Number.isNaN(v));
    if (vals.length === 0) return fallback;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };
  return {
    steps: avg('steps', 0),
    sleepMin: avg('sleepMin', 420),
    restingHr: avg('restingHr', 65),
  };
}

/**
 * Pick today's Quest difficulty ('Rest', 'Light', 'Normal', 'Bold')
 * from last night's sleep and resting HR compared with the 14-day baseline.
 * Poor sleep or a raised resting HR caps it at Light or Rest.
 */
export function pickQuestDifficulty(day, baseline) {
  const sleepMin = day?.sleepMin ?? baseline.sleepMin;
  const restingHr = day?.restingHr ?? baseline.restingHr;

  const sleepRatio = baseline.sleepMin > 0 ? sleepMin / baseline.sleepMin : 1;
  const hrDelta = restingHr - baseline.restingHr;

  // Severe fatigue or elevated HR -> Rest
  if (sleepRatio < 0.75 || sleepMin < 300 || hrDelta >= 6) {
    return 'Rest';
  }
  // Moderate fatigue or mildly elevated HR -> Light
  if (sleepRatio < 0.9 || sleepMin < 390 || hrDelta >= 3) {
    return 'Light';
  }
  // Well-rested and calm HR -> Bold
  if (sleepRatio >= 1.0 && sleepMin >= 450 && hrDelta <= 1) {
    return 'Bold';
  }
  return 'Normal';
}

/**
 * Pick the Attribute neglected longest.
 */
export function pickNeglectedAttribute(hero) {
  let chosen = ATTRIBUTES[0];
  let oldest = Infinity;
  for (const attr of ATTRIBUTES) {
    const last = hero.lastGrown?.[attr] ?? -1;
    if (last < oldest) {
      oldest = last;
      chosen = attr;
    }
  }
  return chosen;
}

/**
 * Generate today's Quest for the Hero.
 */
export function generateQuest(hero, day, history = []) {
  const baseline = computeBaseline(history);
  const difficulty = pickQuestDifficulty(day, baseline);
  const targetAttribute = difficulty === 'Rest' ? 'wisdom' : pickNeglectedAttribute(hero);
  return {
    difficulty,
    targetAttribute,
    baseline,
  };
}

function normalizeCheckins(checkins) {
  if (!checkins) return { water: 0, mind: 0, cooking: 0, social: 0 };
  if (Array.isArray(checkins)) {
    const counts = { water: 0, mind: 0, cooking: 0, social: 0 };
    for (const c of checkins) {
      const type = typeof c === 'string' ? c : c?.type;
      if (type && type in counts) counts[type] += 1;
    }
    return counts;
  }
  return {
    water: checkins.water || 0,
    mind: checkins.mind || 0,
    cooking: checkins.cooking || 0,
    social: checkins.social || 0,
  };
}

function normalizeWorkouts(workouts) {
  if (!Array.isArray(workouts)) return [];
  return workouts.map((w) => (typeof w === 'string' ? { type: w } : w));
}

const QUEST_XP = { Rest: 20, Light: 25, Normal: 30, Bold: 40 };

/**
 * Apply one day's summary to the Hero.
 * Nothing is ever lost. Rest days count for streaks.
 * Coming back after days away gives a small "welcome back" reward.
 */
export function applyDay(hero, day, history = [], questCompleted = true) {
  const next = structuredClone(hero);
  const currentDay = day?.dayIndex ?? next.dayIndex + 1;
  const baseline = computeBaseline(history);
  const quest = generateQuest(next, day, history);

  let xpEarned = 0;
  let welcomeBack = false;

  // Welcome back reward if returning after 2+ days away
  if (next.lastActiveDay !== null && currentDay - next.lastActiveDay >= 2) {
    xpEarned += 15;
    welcomeBack = true;
  }

  // Quest completion (Rest quests count!)
  if (questCompleted) {
    xpEarned += QUEST_XP[quest.difficulty] ?? 25;
    next.streak += 1;
    // Streak bonus (capped so it stays steady)
    xpEarned += Math.min(next.streak * 2, 20);
  }

  // Beating own baseline (relative improvement, never raw volume)
  if (typeof day?.steps === 'number' && baseline.steps > 0 && day.steps > baseline.steps) {
    xpEarned += 15;
  }
  if (typeof day?.sleepMin === 'number' && baseline.sleepMin > 0 && day.sleepMin > baseline.sleepMin) {
    xpEarned += 10;
  }

  // Workouts -> Attributes
  const workouts = normalizeWorkouts(day?.workouts);
  for (const w of workouts) {
    const t = (w.type || '').toLowerCase();
    // Constitution grows from any sport
    next.attributes.constitution += 1;
    next.lastGrown.constitution = currentDay;

    if (t === 'gym' || t === 'strength') {
      next.attributes.strength += 1;
      next.lastGrown.strength = currentDay;
    } else if (t === 'cardio' || t === 'run' || t === 'walk' || t === 'cycling') {
      next.attributes.dexterity += 1;
      next.lastGrown.dexterity = currentDay;
    }

    if (w.withOthers) {
      next.attributes.charisma += 1;
      next.lastGrown.charisma = currentDay;
    }
  }

  // Wisdom grows from Long Rest (sleep)
  if (typeof day?.sleepMin === 'number' && day.sleepMin >= 360) {
    next.attributes.wisdom += 1;
    next.lastGrown.wisdom = currentDay;
  }

  // Check-ins -> Intelligence, Charisma, Cooking (Profession), Mana (water), small XP
  const checkins = normalizeCheckins(day?.checkins);
  if (checkins.mind > 0) {
    next.attributes.intelligence += checkins.mind;
    next.lastGrown.intelligence = currentDay;
    xpEarned += 5 * Math.min(checkins.mind, 3);
  }
  if (checkins.social > 0) {
    next.attributes.charisma += checkins.social;
    next.lastGrown.charisma = currentDay;
    xpEarned += 5 * Math.min(checkins.social, 3);
  }
  if (checkins.cooking > 0) {
    next.professions.cooking += checkins.cooking;
    xpEarned += 5 * Math.min(checkins.cooking, 3);
  }
  if (checkins.water > 0) {
    next.mana = Math.min(next.maxMana, next.mana + checkins.water * 10);
    xpEarned += 2 * Math.min(checkins.water, 5);
  }

  next.xp += xpEarned;
  next.level = 1 + Math.floor(next.xp / XP_PER_LEVEL);
  next.dayIndex = currentDay;
  next.lastActiveDay = currentDay;

  return {
    hero: next,
    quest,
    xpEarned,
    welcomeBack,
  };
}
