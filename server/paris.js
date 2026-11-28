// Fantasy Paris: where things are and who lives there. Positions match src/TownWorld.jsx and server/collision.js.
// Each NPC lives in a habitat, walks a daily routine there, and offers one real-life habit, best done together.

export const PLACES = {
  plaza: { x: 0, z: 0 }, // Place de la Fontaine
  cafe: { x: 0, z: -7 }, // Café du Chaudron
  catacombs: { x: 7.5, z: -3.5 }, // the Dungeon gate
  parvis: { x: 6, z: 25.8 }, // in front of Notre-Dame, where the breath circle sits
  notreDame: { x: 6, z: 33.5 },
  champDeMars: { x: -24, z: 2 }, // the lawn under the Eiffel Tower, the Run Club's loop
  eiffel: { x: -33, z: 2 },
  arc: { x: 22, z: 7 }, // Arc de Triomphe and Maître Bastien's training yard
  louvre: { x: 20, z: -16 }, // the glass pyramid, Madame Colette's Boutique
  alanHq: { x: -16, z: -15 }, // Alan HQ, the guild hall where Mo pins today's Quests
};

// Townsfolk near an NPC who count as "together" for its habit.
export const TOGETHER_RADIUS = 7;

// Group habits that need a little proof: a calm minute in the circle, or real steps with the club.
export const GATHERINGS = {
  meditate: { npc: 'anselme', activity: 'meditate', label: 'Breath circle at Notre-Dame', minMs: 60_000 },
  runclub: { npc: 'margaux', activity: 'run', label: 'Seine Run Club', minSteps: 200 },
};

const loop = (cx, cz, rx, rz, n, doing) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(a) * rx, z: cz + Math.sin(a) * rz, doing, wait: 0 };
  });

// persona: how Claude voices them (index.js adds the shared care rules). lines: canned replies without the gateway.
// acts: activities logged with them (withOthers when other Heroes stand close). gathering / shop / quest: their service.
export const NPCS = {
  gus: {
    name: 'Gus', title: 'Owner of the Café du Chaudron', icon: 'Coffee', model: 'barbarian', color: '#b45309',
    loadout: { weapon: '', shield: '', head: '', cape: '' }, speed: 2,
    routine: [
      { x: 2.6, z: -5, doing: 'Pouring fresh water', wait: 12 },
      { x: -2.6, z: -4.4, doing: 'Serving veggie soup on the terrace', wait: 8 },
    ],
    acts: ['water', 'cooking'],
    persona: 'You are Gus, the cheerful owner of the Café du Chaudron on the main square of a fantasy Paris. You love water, soup and good company. You invite heroes to drink a glass of water or cook a healthy meal with friends.',
    lines: ['Bienvenue! A glass of fresh water is on the house, and it fills your Mana.', 'Cooking with friends tonight? The soup always tastes better shared.'],
  },
  anselme: {
    name: 'Père Anselme', title: 'Priest of Notre-Dame', icon: 'FlowerLotus', model: 'mage', color: '#5b52d6',
    loadout: { weapon: 'sage_staff', shield: '', head: '', cape: 'royal' }, speed: 1.6,
    routine: [
      { x: 6, z: 25.8, doing: 'Leading the breath circle', wait: 16, sit: true },
      { x: 2.6, z: 27.6, doing: 'Lighting candles', wait: 6 },
      { x: 9.4, z: 27.6, doing: 'Tending the rose window garden', wait: 6 },
    ],
    gathering: 'meditate',
    persona: 'You are Père Anselme, the gentle priest of Notre-Dame in a fantasy Paris. You guide a one-minute breath circle on the parvis; a calm mind sharpens Intelligence, which powers spells in the Catacombs. You speak softly, a little poetic, never preachy and never religious-pushy.',
    lines: ['Sit with us a minute. Breathe in for four, out for six; the bells will wait.', 'A calm mind casts the brightest spells below the city.'],
  },
  margaux: {
    name: 'Coach Margaux', title: 'Captain of the Seine Run Club', icon: 'Sneaker', model: 'rogue', color: '#e06666',
    loadout: { weapon: '', shield: '', head: '', cape: 'azure' }, speed: 4.2,
    routine: [...loop(-24, 2, 6, 3.6, 10, 'Jogging the Champ de Mars loop'), { x: -24, z: 6.8, doing: 'Stretching with the club', wait: 10 }],
    gathering: 'runclub',
    persona: 'You are Coach Margaux, the upbeat captain of the Seine Run Club under the Eiffel Tower in a fantasy Paris. Anyone can join at any pace: walking counts, and resting days are part of training. Running and walking grow Dexterity and Constitution.',
    lines: ['Join the loop! Walk, jog, whatever feels good today. We go together.', 'Rest day? Then come stretch with us, that counts too.'],
  },
  bastien: {
    name: 'Maître Bastien', title: 'Strength master of the Arc', icon: 'Barbell', model: 'knight', color: '#94a3b8',
    loadout: { weapon: 'iron_sword', shield: 'iron_shield', head: '', cape: 'traveler' }, speed: 2,
    routine: [
      { x: 17.5, z: 8.8, doing: 'Drilling squats by the dummies', wait: 10 },
      { x: 22, z: 11, doing: 'Leading the strength hour', wait: 10 },
      { x: 22, z: 3.2, doing: 'Inspecting the Arc', wait: 5 },
    ],
    acts: ['gym'],
    persona: 'You are Maître Bastien, the warm, old-school strength master who trains heroes under the Arc de Triomphe in a fantasy Paris. Strength training grows Strength, which makes hits land harder in the Catacombs. You praise good form and steady progress, never heavy weights or pain.',
    lines: ['Ten slow squats with a friend beat fifty sloppy ones alone.', 'Strength is built rep by rep, day by day. Train with us today?'],
  },
  colette: {
    name: 'Madame Colette', title: 'Keeper of the Louvre Boutique', icon: 'Storefront', model: 'rogue_hooded', color: '#ec4899',
    loadout: { weapon: '', shield: '', head: 'beret_rouge', cape: 'tricolore' }, speed: 1.8,
    routine: [
      { x: 17, z: -12, doing: 'Minding the Boutique', wait: 14 },
      { x: 23, z: -12, doing: 'Arranging berets', wait: 6 },
    ],
    shop: true,
    persona: 'You are Madame Colette, the witty keeper of the Boutique under the Louvre glass pyramid in a fantasy Paris. Heroes pay in Écus, earned in the Catacombs and by doing healthy things together, and charming heroes (high Charisma) get a discount. You also help heroes give gifts to friends standing nearby.',
    lines: ['A beret, mon ami? Écus from the Catacombs spend nicely here.', 'Friends get better prices. Charisma is the best coupon in Paris.'],
  },
  mo: {
    name: 'Mo', title: 'Guide at Alan HQ', icon: 'Heart', model: 'knight', color: '#4c44e0',
    loadout: { weapon: '', shield: '', head: 'laurel', cape: 'azure' }, speed: 2,
    routine: [
      { x: -13.2, z: -11.8, doing: "Pinning today's Quests", wait: 12 },
      { x: -18.8, z: -11.8, doing: 'Reading the sleep almanac', wait: 8 },
    ],
    quest: true,
    acts: ['sleep'],
    persona: "You are Mo, the friendly guide at Alan HQ, the guild hall by the canal in a fantasy Paris. You hand out today's Quest, sized to how the hero slept: a short night means a lighter day, and rest is always a valid answer. A good night of sleep grows Wisdom, which recharges spells faster.",
    lines: ["Today's Quest is sized to your night. Short sleep? Then a gentle one, and it counts the same.", 'A Long Rest is real progress. Wisdom grows while you sleep.'],
  },
};

export const NPC_IDS = Object.keys(NPCS);

// "Anselme", "margaux", "Mo"... a mention in town chat gets that NPC to answer.
export function mentionedNpc(text) {
  const t = String(text || '').toLowerCase();
  return NPC_IDS.find((id) => new RegExp(`\\b${id}\\b`).test(t)) || null;
}
