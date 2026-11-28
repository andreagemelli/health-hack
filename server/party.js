import { createHero } from './hero.js';

export const STARTER_CLASSES = {
  strength: { heroClass: 'Guardian', ability: 'Shield Wall', primary: 'strength' },
  cardio: { heroClass: 'Ranger', ability: 'Swift Volley', primary: 'dexterity' },
  mind: { heroClass: 'Sage', ability: 'Calm Aura', primary: 'intelligence' },
  social: { heroClass: 'Bard', ability: 'Rally Song', primary: 'charisma' },
};

/**
 * Create a Starter Hero from a few lifestyle questions when a player shares no wearable data.
 * @param {{ focus?: string, sleep?: string, activity?: string }} answers
 */
export function createStarterHero(answers = {}) {
  const preset = STARTER_CLASSES[answers.focus] || STARTER_CLASSES.cardio;
  const hero = createHero({
    heroClass: preset.heroClass,
    ability: preset.ability,
  });
  hero.attributes[preset.primary] = 1;
  if (answers.sleep === 'steady') hero.attributes.wisdom = 1;
  if (answers.activity === 'high' || answers.activity === 'moderate') {
    hero.attributes.constitution = 1;
  }
  return hero;
}

/**
 * Match a Party of Heroes by Level so players play with Heroes at their own Level.
 * @param {Array<{ id: string, level: number }>} pool
 * @param {number} targetLevel
 * @param {number} maxSize
 */
export function matchParty(pool = [], targetLevel = 1, maxSize = 4) {
  if (pool.length === 0 || maxSize <= 0) return [];
  const sorted = [...pool].sort((a, b) => {
    const da = Math.abs((a.level ?? 1) - targetLevel);
    const db = Math.abs((b.level ?? 1) - targetLevel);
    if (da !== db) return da - db;
    return (a.level ?? 1) - (b.level ?? 1);
  });
  return sorted.slice(0, maxSize);
}

/**
 * Pick a Dungeon tier from the Party's average Level.
 */
export function pickDungeonTier(party = []) {
  if (party.length === 0) return 'Meadow';
  const avg = party.reduce((s, h) => s + (h.level ?? 1), 0) / party.length;
  if (avg >= 10) return 'Citadel';
  if (avg >= 6) return 'Keep';
  if (avg >= 3) return 'Cavern';
  return 'Meadow';
}
