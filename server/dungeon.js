import { pickDungeonTier } from './party.js';

const TIER_SCALE = {
  Meadow: 1,
  Cavern: 1.5,
  Keep: 2.2,
  Citadel: 3.2,
};

export function createDungeon(party = [], tier = pickDungeonTier(party)) {
  const scale = TIER_SCALE[tier] ?? 1;
  return {
    tier,
    wave: 1,
    enemies: Math.round(4 * scale),
    enemyHp: Math.round(20 * scale),
    heroes: party.map((h) => ({
      id: h.id,
      heroClass: h.heroClass || 'Ranger',
      ability: h.ability || 'Swift Volley',
      hp: 100 + (h.attributes?.constitution ?? 0) * 10,
      maxHp: 100 + (h.attributes?.constitution ?? 0) * 10,
      attack: 8 + (h.attributes?.strength ?? 0) * 2 + (h.attributes?.dexterity ?? 0) * 2,
      cooldown: 0,
      shield: 0,
    })),
    status: 'active',
  };
}

export function stepDungeon(state, dt = 1) {
  if (state.status !== 'active') return state;
  const next = structuredClone(state);

  // Heroes auto-attack
  const totalDps = next.heroes.reduce((sum, h) => sum + (h.hp > 0 ? h.attack : 0), 0);
  next.enemyHp = Math.max(0, next.enemyHp - totalDps * dt);

  for (const h of next.heroes) {
    h.cooldown = Math.max(0, h.cooldown - dt);
  }

  if (next.enemyHp === 0) {
    next.wave += 1;
    const scale = TIER_SCALE[next.tier] ?? 1;
    next.enemies = Math.round((3 + next.wave) * scale);
    next.enemyHp = Math.round((15 + next.wave * 5) * scale);
  }

  return next;
}

export function triggerAbility(state, heroId) {
  const next = structuredClone(state);
  const hero = next.heroes.find((h) => h.id === heroId);
  if (!hero || hero.hp <= 0 || hero.cooldown > 0) return { state: next, triggered: false };

  hero.cooldown = 5;
  if (hero.ability === 'Shield Wall') {
    for (const h of next.heroes) h.shield += 20;
  } else if (hero.ability === 'Calm Aura') {
    for (const h of next.heroes) h.hp = Math.min(h.maxHp, h.hp + 20);
  } else if (hero.ability === 'Rally Song') {
    for (const h of next.heroes) h.attack += 3;
  } else {
    // Swift Volley
    next.enemyHp = Math.max(0, next.enemyHp - hero.attack * 2.5);
  }

  return { state: next, triggered: true };
}
