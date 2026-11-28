// Design tokens. Inspired by alan.com's health tone (warm peach page, soft lavender surfaces, one indigo accent),
// without using Alan's brand assets. One accent; radius rule: buttons pill, cards 24, chips 14.
export const THEMES = {
  light: {
    bg: '#fbf5ef', stage: '#f6dfcd', surface: '#ffffff', line: '#ebe6f5', text: '#1d1b3a', muted: '#5f5c7b',
    accent: '#4c44e0', onAccent: '#ffffff', soft: '#efedff', ok: '#1f8a5b', warn: '#b4561f',
  },
  dark: {
    bg: '#121128', stage: '#25213f', surface: '#1c1a38', line: '#2e2b55', text: '#f2f1ff', muted: '#b0add3',
    accent: '#a29cff', onAccent: '#14122c', soft: '#272452', ok: '#5fd39b', warn: '#f0a36d',
  },
};

export const F = { regular: 'Nunito_400Regular', medium: 'Nunito_600SemiBold', semi: 'Nunito_700Bold', bold: 'Nunito_800ExtraBold' };

export const ATTR = {
  strength: { short: 'STR', name: 'Strength', from: 'Gym' },
  dexterity: { short: 'DEX', name: 'Dexterity', from: 'Cardio and steps' },
  constitution: { short: 'CON', name: 'Constitution', from: 'Any sport' },
  wisdom: { short: 'WIS', name: 'Wisdom', from: 'Sleep and yoga' },
  intelligence: { short: 'INT', name: 'Intelligence', from: 'Meditation, reading, quizzes' },
  charisma: { short: 'CHA', name: 'Charisma', from: 'Doing it together' },
};

// "+1 DEX", "+10 XP", "+10 Mana": how a contribution reads everywhere in the app.
export function gainLabels(gains = {}) {
  return Object.entries(gains).map(([k, v]) => {
    if (k === 'xp') return `+${v} XP`;
    if (k === 'mana') return `+${v} Mana`;
    if (k === 'ecus') return `+${v} Écus`;
    if (k === 'cooking') return `+${v} Cooking`;
    return `+${v} ${ATTR[k]?.short ?? k}`;
  });
}

export const readableOn = (hex) => {
  const n = parseInt(String(hex).slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? '#1d1b3a' : '#ffffff';
};
