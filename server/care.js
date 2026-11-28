// Care rules, enforced in code (CLAUDE.md): no medical advice or diagnosis, no shaming.
// Anything Claude writes passes through here before a player sees it.
// ponytail: keyword list, swap for a classifier call if NPC lines get longer than a sentence or two.
const BLOCKED = [
  /\bdiagnos/i, /\bdisease\b/i, /\bdisorder\b/i, /\bsymptom/i, /\bmedication\b/i, /\bdosage\b/i,
  /\bprescri/i, /\bdoctor says\b/i, /\byou (are|look|seem) (sick|ill|unwell)\b/i,
  /\b(lazy|fat|pathetic|weak|failure|disgusting)\b/i, /\bcalorie/i, /\blose weight\b/i,
];

export function careSafe(text) {
  if (typeof text !== 'string') return false;
  const t = text.trim();
  return t.length > 0 && t.length <= 400 && !BLOCKED.some((re) => re.test(t));
}

export const FALLBACK_LINES = [
  'Welcome, traveller! The hearth is warm and the soup is suspiciously green. Rest a while.',
  'Ah, a hero! Every step out there makes the legends a little longer.',
  'Long rest last night? The best adventurers know when to put their boots up.',
];
