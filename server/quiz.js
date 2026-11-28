// Live town quiz: everyone in town answers the same health-prevention question at once.
// Claude writes the questions (through the hackathon gateway); code validates them, runs the round and rewards.
// Care rules in code: general prevention knowledge only, every string passes careSafe(), no scores shown per player.
import { careSafe } from './care.js';

export const ROUND_MS = 20_000; // time to answer
export const REVEAL_MS = 8_000; // answer + fact stay on screen before the next round can start

// Used when Claude is unavailable or returns something we can't trust.
export const FALLBACK_QUESTIONS = [
  { question: 'Which habit helps most people fall asleep more easily?', options: ['Screens off an hour before bed', 'A big meal at midnight', 'Coffee after dinner'], answer: 0, fact: 'Dimming screens before bed helps your body get ready for sleep.' },
  { question: 'How much moderate activity per week does the WHO suggest for adults?', options: ['30 minutes', '150 minutes', '600 minutes'], answer: 1, fact: 'The WHO suggests at least 150 minutes of moderate activity a week, spread over several days.' },
  { question: 'What is a simple way to stay hydrated through the day?', options: ['Keep a water bottle in sight', 'Only drink when very thirsty', 'Swap water for soda'], answer: 0, fact: 'Having water within reach makes it easy to sip regularly.' },
  { question: 'Which of these counts as a rest day for a Hero?', options: ['A gentle stretch and a good sleep', 'Skipping sleep to train more', 'Nothing counts as rest'], answer: 0, fact: 'Rest is part of getting stronger. Recovery days are real progress.' },
  { question: 'A short walk after a meal is mostly good for…', options: ['Feeling lighter and more awake', 'Nothing at all', 'Making you more tired'], answer: 0, fact: 'Even ten easy minutes of walking after eating can feel refreshing.' },
  { question: 'Which breathing pattern is often used to calm down?', options: ['Slow breaths, longer out than in', 'Holding your breath as long as possible', 'Very fast shallow breaths'], answer: 0, fact: 'Slow breathing with a longer exhale helps many people relax.' },
  { question: 'What helps keep a new habit going?', options: ['Starting small and repeating it', 'Doing everything at once', 'Only trying on perfect days'], answer: 0, fact: 'Small, regular steps beat big bursts. Consistency wins.' },
  { question: 'Which snack gives steady energy for an afternoon walk?', options: ['A piece of fruit and some nuts', 'Three energy drinks', 'Nothing for the whole day'], answer: 0, fact: 'Fruit and nuts pair quick and slow energy.' },
];

const PROMPT = `Write ONE multiple-choice quiz question about everyday health prevention
(sleep, hydration, movement, stress, healthy routines) for a friendly fantasy health game.
Rules: general well-known knowledge only, no medical advice, no diagnosis, no medication, no weight,
calories or body talk, no shaming. Exactly 3 short options (max 8 words each), one correct.
Reply with JSON only: {"question": "...", "options": ["...","...","..."], "answer": 0, "fact": "one encouraging sentence"}`;

// Accepts Claude's text and returns a clean question, or null if anything is off.
export function parseQuestion(text) {
  let q;
  try { q = JSON.parse(String(text).match(/\{[\s\S]*\}/)?.[0]); } catch { return null; }
  if (!q || typeof q.question !== 'string' || !Array.isArray(q.options) || q.options.length !== 3) return null;
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 2) return null;
  const clean = { question: q.question.trim(), options: q.options.map((o) => String(o).trim()), answer: q.answer, fact: String(q.fact || '').trim() };
  const strings = [clean.question, clean.fact, ...clean.options];
  if (!strings.every((s) => careSafe(s)) || clean.options.some((o) => o.length > 60)) return null;
  return clean;
}

export async function askClaude(claude) {
  if (!claude) return null;
  try {
    const out = await claude.messages.create(
      { model: 'claude-sonnet', max_tokens: 300, messages: [{ role: 'user', content: PROMPT }] },
      { timeout: 12_000 },
    );
    return parseQuestion(out.content.find((b) => b.type === 'text')?.text);
  } catch (e) {
    console.error('quiz: claude call failed', e?.status || e?.message);
    return null;
  }
}

// The live quiz. One round at a time; a new round starts on demand once the previous reveal is over.
// ponytail: one global quiz for one town; key by room if there are ever several towns.
export function createQuiz({ claude = null, onCorrect = () => {}, now = () => Date.now() } = {}) {
  const buffer = []; // questions written ahead so a round never waits on Claude
  let round = null;
  let fallbackIndex = 0;
  let refilling = false;

  const refill = async () => {
    if (refilling || buffer.length >= 3) return;
    refilling = true;
    const q = await askClaude(claude);
    if (q) buffer.push({ ...q, source: 'claude' });
    refilling = false;
  };

  const nextQuestion = () => {
    const q = buffer.shift() || { ...FALLBACK_QUESTIONS[fallbackIndex++ % FALLBACK_QUESTIONS.length], source: 'fallback' };
    refill();
    return q;
  };

  const settle = () => {
    if (!round || round.settled || now() < round.endsAt) return;
    round.settled = true;
    for (const [code, choice] of round.answers) if (choice === round.q.answer) onCorrect(code);
  };

  // What players see. The correct answer is only revealed after the round ends.
  const current = () => {
    settle();
    const t = now();
    if (!round || t >= round.endsAt + REVEAL_MS) {
      round = { id: `${t}`, q: nextQuestion(), endsAt: t + ROUND_MS, answers: new Map(), settled: false };
    }
    const open = t < round.endsAt;
    const counts = [0, 0, 0];
    for (const c of round.answers.values()) counts[c] += 1;
    return {
      id: round.id, question: round.q.question, options: round.q.options, source: round.q.source,
      open, secondsLeft: Math.max(0, Math.ceil((round.endsAt - t) / 1000)), players: round.answers.size,
      ...(open ? {} : { answer: round.q.answer, fact: round.q.fact, counts }),
    };
  };

  const answer = (code, id, choice) => {
    settle();
    if (!round || round.id !== id || now() >= round.endsAt) return { ok: false, reason: 'round closed' };
    if (!Number.isInteger(choice) || choice < 0 || choice > 2) return { ok: false, reason: 'bad choice' };
    if (round.answers.has(code)) return { ok: false, reason: 'already answered' };
    round.answers.set(code, choice);
    return { ok: true };
  };

  refill();
  return { current, answer, myAnswer: (code) => round?.answers.get(code) };
}
