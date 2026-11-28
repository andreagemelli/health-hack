// Gear catalog. Most gear is earned by real-life Attribute growth and is never lost or traded.
// Boutique pieces (with a `price`) are cosmetic, bought with Écus (server/shop.js), and can be given to another Hero.
// Plain data + functions, imported by the server, the web client (3D look) and tested directly.

export const SLOTS = ['weapon', 'shield', 'head', 'cape'];
export const TUNICS = ['#6fa8dc', '#e06666', '#93c47d', '#f6b26b', '#8e7cc3', '#ffd966'];
export const HAIRS = ['#5c4033', '#2b2b2b', '#e8c36a', '#c0392b', '#d9d9d9', '#3b82f6'];

// req: { attr, min } | { level } | null (always available). kind/color drive the 3D model.
const g = (id, slot, name, icon, rarity, kind, color, req = null, glow = false) =>
  ({ id, slot, name, icon, rarity, kind, color, req, glow });

const shop = (id, slot, name, icon, rarity, kind, color, price, glow = false) =>
  ({ id, slot, name, icon, rarity, kind, color, req: null, price, glow });

export const GEAR = [
  g('wood_sword', 'weapon', 'Wooden Sword', '🗡️', 'common', 'sword', '#b08968'),
  g('iron_sword', 'weapon', 'Iron Sword', '⚔️', 'rare', 'sword', '#e2e8f0', { attr: 'strength', min: 2 }),
  g('sun_blade', 'weapon', 'Sun Blade', '☀️', 'epic', 'sword', '#ffd166', { attr: 'strength', min: 5 }, true),
  g('hunter_bow', 'weapon', 'Hunter Bow', '🏹', 'rare', 'bow', '#8d6e63', { attr: 'dexterity', min: 2 }),
  g('sage_staff', 'weapon', 'Sage Staff', '🪄', 'rare', 'staff', '#7e57c2', { attr: 'intelligence', min: 2 }, true),

  g('plank_shield', 'shield', 'Plank Shield', '🪵', 'common', 'round', '#a47551'),
  g('iron_shield', 'shield', 'Iron Shield', '🛡️', 'rare', 'round', '#b0b8c4', { attr: 'constitution', min: 2 }),
  g('aegis', 'shield', 'Aegis', '💠', 'epic', 'round', '#4dd0e1', { attr: 'constitution', min: 5 }, true),

  g('leather_cap', 'head', 'Bear Hood', '🐻', 'common', 'cap', '#8d5a3b'),
  g('iron_helm', 'head', 'Iron Helm', '⛑️', 'rare', 'helm', '#b0b8c4', { attr: 'strength', min: 3 }),
  g('wizard_hat', 'head', 'Wizard Hat', '🧙', 'rare', 'wizard', '#5c6bc0', { attr: 'intelligence', min: 3 }),
  g('laurel', 'head', 'Laurel Wreath', '🌿', 'rare', 'laurel', '#66bb6a', { attr: 'wisdom', min: 3 }),
  g('crown', 'head', 'Hero Crown', '👑', 'epic', 'crown', '#ffd166', { level: 5 }, true),

  g('traveler', 'cape', 'Traveler Cape', '🧣', 'common', 'cape', '#3b4d6b'),
  g('azure', 'cape', 'Azure Cape', '🌊', 'rare', 'cape', '#4aa3df', { attr: 'wisdom', min: 2 }),
  g('royal', 'cape', 'Royal Cape', '🔮', 'rare', 'cape', '#8e44ad', { attr: 'charisma', min: 3 }),
  g('ember', 'cape', 'Ember Cape', '🔥', 'epic', 'cape', '#e8590c', { attr: 'dexterity', min: 4 }, true),

  // Madame Colette's Boutique under the Louvre pyramid
  shop('beret', 'head', 'Painter Beret', '🎨', 'common', 'beret', '#1f2937', 20),
  shop('beret_rouge', 'head', 'Rose Beret', '🌹', 'rare', 'beret', '#c0392b', 30),
  shop('baguette', 'weapon', 'Baguette Blade', '🥖', 'rare', 'sword', '#d9a55b', 35),
  shop('lattice_shield', 'shield', 'Iron Lattice Shield', '🗼', 'rare', 'round', '#6b7280', 50),
  shop('tricolore', 'cape', 'Tricolore Cape', '🎏', 'rare', 'cape', '#1d4ed8', 45),
  shop('seine_cape', 'cape', 'Seine Mist Cape', '🌫️', 'epic', 'cape', '#7dd3fc', 70, true),
];

export const GEAR_BY_ID = Object.fromEntries(GEAR.map((x) => [x.id, x]));
export const DEFAULT_LOADOUT = { weapon: 'wood_sword', shield: 'plank_shield', head: '', cape: 'traveler' };

const cap = (s) => s[0].toUpperCase() + s.slice(1);

// What the Hero has toward an item's requirement, for progress bars: { have, need, label }.
export function progress(item, hero) {
  if (item.price) return { have: hero.owned?.includes(item.id) ? 1 : 0, need: 1, label: `${item.price} Écus at the Boutique` };
  if (!item.req) return { have: 1, need: 1, label: 'Starter gear' };
  if (item.req.level) return { have: hero.level, need: item.req.level, label: `Level ${item.req.level}` };
  return { have: hero.attributes[item.req.attr] ?? 0, need: item.req.min, label: `${cap(item.req.attr)} ${item.req.min}` };
}

export const isUnlocked = (item, hero) => { const p = progress(item, hero); return p.have >= p.need; };
export const unlockedIds = (hero) => GEAR.filter((x) => isUnlocked(x, hero)).map((x) => x.id);
