// Gear catalog. Gear is earned by real-life Attribute growth, never bought, never lost.
// Plain data + functions, imported by the server, the web client (3D look) and tested directly.

export const SLOTS = ['weapon', 'shield', 'head', 'cape'];
export const TUNICS = ['#6fa8dc', '#e06666', '#93c47d', '#f6b26b', '#8e7cc3', '#ffd966'];
export const HAIRS = ['#5c4033', '#2b2b2b', '#e8c36a', '#c0392b', '#d9d9d9', '#3b82f6'];

// icon: a Phosphor icon name, drawn by src/icons.jsx (web) and companion/HeroHome.js (phone).
// req: { attr, min } | { level } | null (always available). kind/color drive the 3D model.
const g = (id, slot, name, icon, rarity, kind, color, req = null, glow = false) =>
  ({ id, slot, name, icon, rarity, kind, color, req, glow });

export const GEAR = [
  g('wood_sword', 'weapon', 'Wooden Sword', 'Sword', 'common', 'sword', '#b08968'),
  g('iron_sword', 'weapon', 'Iron Sword', 'Sword', 'rare', 'sword', '#e2e8f0', { attr: 'strength', min: 2 }),
  g('sun_blade', 'weapon', 'Sun Blade', 'Sun', 'epic', 'sword', '#ffd166', { attr: 'strength', min: 5 }, true),
  g('hunter_bow', 'weapon', 'Hunter Bow', 'Crosshair', 'rare', 'bow', '#8d6e63', { attr: 'dexterity', min: 2 }),
  g('sage_staff', 'weapon', 'Sage Staff', 'MagicWand', 'rare', 'staff', '#7e57c2', { attr: 'intelligence', min: 2 }, true),

  g('plank_shield', 'shield', 'Plank Shield', 'Shield', 'common', 'round', '#a47551'),
  g('iron_shield', 'shield', 'Iron Shield', 'ShieldCheck', 'rare', 'round', '#b0b8c4', { attr: 'constitution', min: 2 }),
  g('aegis', 'shield', 'Aegis', 'ShieldStar', 'epic', 'round', '#4dd0e1', { attr: 'constitution', min: 5 }, true),

  g('leather_cap', 'head', 'Bear Hood', 'PawPrint', 'common', 'cap', '#8d5a3b'),
  g('iron_helm', 'head', 'Iron Helm', 'HardHat', 'rare', 'helm', '#b0b8c4', { attr: 'strength', min: 3 }),
  g('wizard_hat', 'head', 'Wizard Hat', 'Sparkle', 'rare', 'wizard', '#5c6bc0', { attr: 'intelligence', min: 3 }),
  g('laurel', 'head', 'Laurel Wreath', 'Leaf', 'rare', 'laurel', '#66bb6a', { attr: 'wisdom', min: 3 }),
  g('crown', 'head', 'Hero Crown', 'Crown', 'epic', 'crown', '#ffd166', { level: 5 }, true),

  g('traveler', 'cape', 'Traveler Cape', 'Wind', 'common', 'cape', '#3b4d6b'),
  g('azure', 'cape', 'Azure Cape', 'Waves', 'rare', 'cape', '#4aa3df', { attr: 'wisdom', min: 2 }),
  g('royal', 'cape', 'Royal Cape', 'Diamond', 'rare', 'cape', '#8e44ad', { attr: 'charisma', min: 3 }),
  g('ember', 'cape', 'Ember Cape', 'Fire', 'epic', 'cape', '#e8590c', { attr: 'dexterity', min: 4 }, true),
];

export const GEAR_BY_ID = Object.fromEntries(GEAR.map((x) => [x.id, x]));
export const DEFAULT_LOADOUT = { weapon: 'wood_sword', shield: 'plank_shield', head: '', cape: 'traveler' };

const cap = (s) => s[0].toUpperCase() + s.slice(1);

// What the Hero has toward an item's requirement, for progress bars: { have, need, label }.
export function progress(item, hero) {
  if (!item.req) return { have: 1, need: 1, label: 'Starter gear' };
  if (item.req.level) return { have: hero.level, need: item.req.level, label: `Level ${item.req.level}` };
  return { have: hero.attributes[item.req.attr] ?? 0, need: item.req.min, label: `${cap(item.req.attr)} ${item.req.min}` };
}

export const isUnlocked = (item, hero) => { const p = progress(item, hero); return p.have >= p.need; };
export const unlockedIds = (hero) => GEAR.filter((x) => isUnlocked(x, hero)).map((x) => x.id);
