// Écus, the town's coin. Earned in play (Catacombs waves, spell kills) and by doing healthy things together,
// never from raw volume. Spent at Madame Colette's Boutique on cosmetic gear, or given to another Hero in person.
import { DEFAULT_LOADOUT, GEAR, GEAR_BY_ID } from './gear.js';

export const ECUS = { together: 5, wave: 2, spellKill: 1 };
export const MAX_GIFT = 100;
export const SHOP = GEAR.filter((g) => g.price);

// Charisma (doing things with others) makes the Boutique cheaper: 3% per point, at most 30%.
export const discount = (hero) => Math.min(0.3, (hero.attributes?.charisma ?? 0) * 0.03);
export const priceOf = (item, hero) => Math.ceil(item.price * (1 - discount(hero)));

export function earn(hero, n) {
  hero.ecus = (hero.ecus ?? 0) + Math.max(0, Math.floor(n));
  return hero.ecus;
}

export function buy(hero, id) {
  const item = GEAR_BY_ID[id];
  if (!item?.price) return { ok: false, error: 'That is not for sale.' };
  hero.owned ??= [];
  if (hero.owned.includes(id)) return { ok: false, error: 'Already yours.' };
  const cost = priceOf(item, hero);
  if ((hero.ecus ?? 0) < cost) return { ok: false, error: `That one is ${cost} Écus.` };
  hero.ecus -= cost;
  hero.owned.push(id);
  return { ok: true, cost, ecus: hero.ecus };
}

// A gift between two profiles: some Écus and/or one Boutique item. Earned gear never changes hands.
export function give(from, to, { ecus = 0, item = '' } = {}) {
  const n = Math.floor(Number(ecus) || 0);
  if (from === to) return { ok: false, error: 'Pick another Hero.' };
  if (!n && !item) return { ok: false, error: 'Nothing to give.' };
  if (n < 0 || n > MAX_GIFT || n > (from.hero.ecus ?? 0)) return { ok: false, error: 'Not enough Écus for that.' };
  if (item && !GEAR_BY_ID[item]?.price) return { ok: false, error: 'Only Boutique pieces can be given.' };
  if (item && !(from.hero.owned ?? []).includes(item)) return { ok: false, error: 'That piece is not yours to give.' };
  if (item && (to.hero.owned ?? []).includes(item)) return { ok: false, error: 'They already have that piece.' };
  from.hero.ecus -= n;
  earn(to.hero, n);
  if (item) {
    from.hero.owned = from.hero.owned.filter((i) => i !== item);
    (to.hero.owned ??= []).push(item);
    for (const slot of Object.keys(from.loadout)) if (from.loadout[slot] === item) from.loadout[slot] = DEFAULT_LOADOUT[slot];
  }
  return { ok: true };
}
